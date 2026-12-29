import express, { Router } from 'express'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { saveUploadedFile, getStoredFilePath, MAX_UPLOAD_SIZE } from '../fileStorage.js'
import type { Account, Attachment, ChannelSticker, Database } from '../types.js'
import type { createAuthAccess } from '../middleware/auth.js'
import type { createAttachmentService } from '../services/attachments.js'

type AuthAccess = ReturnType<typeof createAuthAccess>
type AttachmentService = ReturnType<typeof createAttachmentService>

type MediaRouterOptions = {
  database: Database
  saveDatabase: () => void
  authAccess: AuthAccess
  removeUnusedAttachments: AttachmentService['removeUnusedAttachments']
}

export function createMediaRouter({
  database,
  saveDatabase,
  authAccess,
  removeUnusedAttachments
}: MediaRouterOptions) {
  const router = Router()

  // SPIRIT 1.4.1 — ЗАГРУЗКА И ХРАНЕНИЕ ФАЙЛОВ
  // ================================
  
  router.post(
    '/uploads',
    express.raw({ type: '*/*', limit: MAX_UPLOAD_SIZE }),
    async (req, res) => {
      const account = authAccess.getRequestAccount(req)
  
      if (!account) {
        return res.status(401).json({
          error: 'Необходима авторизация'
        })
      }
  
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({
          error: 'Файл не получен'
        })
      }
  
      const targetType = String(req.headers['x-spirit-target-type'] || '')
      const targetId = String(req.headers['x-spirit-target-id'] || '')
  
      let originalName = ''
  
      try {
        originalName = decodeURIComponent(
          String(req.headers['x-file-name'] || '')
        )
      } catch {
        return res.status(400).json({
          error: 'Некорректное имя файла'
        })
      }
  
      originalName = path.basename(path.win32.basename(originalName))
        .replace(/[\x00-\x1f\x7f]/g, '')
        .trim()
        .slice(0, 180)
  
      if (!originalName || originalName === '.' || originalName === '..') {
        return res.status(400).json({
          error: 'Некорректное имя файла'
        })
      }
  
      if (targetType !== 'channel' && targetType !== 'dm') {
        return res.status(400).json({
          error: 'Некорректный тип назначения файла'
        })
      }
  
      if (
        targetType === 'channel' &&
        !database.channels.some(channel => channel.id === targetId)
      ) {
        return res.status(404).json({
          error: 'Канал не найден'
        })
      }
  
      if (
        targetType === 'dm' &&
        (
          targetId === account.id ||
          !database.accounts.some(user => user.id === targetId)
        )
      ) {
        return res.status(404).json({
          error: 'Получатель не найден'
        })
      }
  
      try {
        const stored = await saveUploadedFile(originalName, req.body)
  
        const attachment: Attachment = {
          id: randomUUID(),
          ownerId: account.id,
          targetType,
          targetId,
          originalName,
          storedName: stored.storedName,
          mimeType: stored.mimeType,
          size: stored.size,
          createdAt: new Date().toISOString()
        }
  
        database.attachments.push(attachment)
        saveDatabase()
  
        res.status(201).json({
          attachment: {
            id: attachment.id,
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            size: attachment.size,
            url: `/api/attachments/${attachment.id}`
          }
        })
      } catch (error) {
        const message = error instanceof Error
          ? error.message
          : 'Не удалось сохранить файл'
  
        const status = [
          'Файл пустой',
          'Максимальный размер файла — 25 МБ',
          'Этот тип файла пока не поддерживается',
          'Содержимое файла не соответствует его типу'
        ].includes(message) ? 400 : 500
  
        res.status(status).json({ error: message })
      }
    }
  )
  
  router.get('/api/attachments/:attachmentId', (req, res) => {
    const account = authAccess.getRequestAccount(req)
  
    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }
  
    const attachment = database.attachments.find(
      item => item.id === req.params.attachmentId
    )
  
    if (!attachment) {
      return res.status(404).json({
        error: 'Файл не найден'
      })
    }
  
    const canAccess =
      attachment.ownerId === account.id ||
      (account.savedGifIds || []).includes(attachment.id) ||
      (
        attachment.targetType === 'dm' &&
        database.directMessages.some(message =>
          (message.fromId === account.id || message.toId === account.id) &&
          (message.attachments || []).some(file => file.id === attachment.id)
        )
      ) ||
      (
        attachment.targetType === 'channel' &&
        database.channels.some(channel => channel.id === attachment.targetId)
      )
  
    if (!canAccess) {
      return res.status(403).json({
        error: 'Нет доступа к этому файлу'
      })
    }
  
    res.setHeader('Content-Type', attachment.mimeType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, no-store')
  
    const disposition = attachment.mimeType.startsWith('image/')
      ? 'inline'
      : 'attachment'
  
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`
    )
  
    try {
      res.sendFile(getStoredFilePath(attachment.storedName), error => {
        if (error && !res.headersSent) {
          res.status(404).json({
            error: 'Файл отсутствует на сервере'
          })
        }
      })
    } catch {
      res.status(404).json({
        error: 'Некорректный путь к файлу'
      })
    }
  })
  
  // ================================
  // SPIRIT 1.7.13 — СТИКЕРЫ КАНАЛОВ
  // ================================
  
  router.get('/api/channels/:channelId/stickers', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const channelId = req.params.channelId
    if (!database.channels.some(channel => channel.id === channelId)) {
      return res.status(404).json({ error: 'Канал не найден' })
    }
    const stickers = database.stickers
      .filter(sticker => sticker.channelId === channelId)
      .map(sticker => {
        const attachment = database.attachments.find(item => item.id === sticker.attachmentId)
        return attachment ? {
          id: sticker.id, channelId, name: sticker.name,
          createdBy: sticker.createdBy, createdAt: sticker.createdAt,
          attachment: { id: attachment.id, originalName: attachment.originalName,
            mimeType: attachment.mimeType, size: attachment.size,
            url: '/api/attachments/' + attachment.id }
        } : null
      }).filter(Boolean)
    res.json({ stickers })
  })
  
  router.post('/api/channels/:channelId/stickers', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const channelId = req.params.channelId
    if (!database.channels.some(channel => channel.id === channelId)) {
      return res.status(404).json({ error: 'Канал не найден' })
    }
    const attachmentId = String(req.body?.attachmentId || '')
    const name = String(req.body?.name || '').trim().slice(0, 40)
    const attachment = database.attachments.find(item =>
      item.id === attachmentId && item.ownerId === account.id &&
      item.targetType === 'channel' && item.targetId === channelId
    )
    if (!attachment || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(attachment.mimeType) || attachment.size > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Стикер должен быть PNG, JPG, WebP или GIF до 5 МБ' })
    }
    if (database.stickers.filter(item => item.channelId === channelId).length >= 100) {
      return res.status(400).json({ error: 'В канале уже достигнут лимит в 100 стикеров' })
    }
    if (database.stickers.some(item => item.channelId === channelId && item.attachmentId === attachmentId)) {
      return res.status(409).json({ error: 'Этот стикер уже добавлен' })
    }
    const sticker: ChannelSticker = {
      id: randomUUID(), channelId, attachmentId,
      name: name || path.parse(attachment.originalName).name.slice(0, 40),
      createdBy: account.id, createdAt: new Date().toISOString()
    }
    database.stickers.push(sticker)
    saveDatabase()
    res.status(201).json({ sticker })
  })
  
  router.delete('/api/channels/:channelId/stickers/:stickerId', async (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const index = database.stickers.findIndex(item =>
      item.id === req.params.stickerId && item.channelId === req.params.channelId
    )
    if (index < 0) return res.status(404).json({ error: 'Стикер не найден' })
    const [sticker] = database.stickers.splice(index, 1)
    saveDatabase()
    await removeUnusedAttachments([sticker.attachmentId])
    res.json({ success: true })
  })
  
  // ================================
  // ИСТОРИЯ ВЛОЖЕНИЙ
  // ================================
  
  router.get('/api/attachment-history', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) {
      return res.status(401).json({ error: 'Необходима авторизация' })
    }
  
    const scope = String(req.query.scope || 'channels')
    if (scope !== 'channels' && scope !== 'dms') {
      return res.status(400).json({ error: 'Неизвестная область истории' })
    }
  
    const items = scope === 'channels'
      ? database.messages.flatMap(message => (message.attachments || []).map(file => ({
          ...file,
          messageId: message.id,
          messageText: message.text,
          authorId: message.authorId || '',
          authorName: message.user,
          channelId: message.channel,
          channelName: database.channels.find(channel => channel.id === message.channel)?.name || 'канал',
          createdAt: message.createdAt || database.attachments.find(attachment => attachment.id === file.id)?.createdAt || ''
        })))
      : database.directMessages
          .filter(message => message.fromId === account.id || message.toId === account.id)
          .flatMap(message => (message.attachments || []).map(file => ({
            ...file,
            messageId: message.id,
            messageText: message.text,
            authorId: message.fromId,
            authorName: message.fromName,
            otherUserId: message.fromId === account.id ? message.toId : message.fromId,
            otherUserName: database.accounts.find(user => user.id === (message.fromId === account.id ? message.toId : message.fromId))?.name || 'пользователь',
            createdAt: message.createdAt || database.attachments.find(attachment => attachment.id === file.id)?.createdAt || ''
          })))
  
    items.sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''))
    res.json({ items: items.slice(0, 300), total: items.length, limited: items.length > 300 })
  })
  
  // ================================
  // API КАНАЛОВ
  // ================================
  
  // ================================
  // SPIRIT 1.6 SUN — ПОИСК СООБЩЕНИЙ
  // ================================
  
  router.get('/api/search', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) {
      return res.status(401).json({ error: 'Необходима авторизация' })
    }
  
    const query = String(req.query.q || '').trim().slice(0, 100)
    if (query.length < 2) {
      return res.status(400).json({ error: 'Для поиска введи минимум 2 символа' })
    }
  
    const scope = String(req.query.scope || 'all')
    if (!['all', 'channels', 'dms'].includes(scope)) {
      return res.status(400).json({ error: 'Неизвестная область поиска' })
    }
  
    const channelId = String(req.query.channelId || '')
    const userId = String(req.query.userId || '')
    const authorId = String(req.query.authorId || '')
    const dateFrom = String(req.query.dateFrom || '')
    const dateTo = String(req.query.dateTo || '')
    const fromTime = dateFrom ? Date.parse(dateFrom + 'T00:00:00.000Z') : NaN
    const toTime = dateTo ? Date.parse(dateTo + 'T23:59:59.999Z') : NaN
  
    if ((dateFrom && !Number.isFinite(fromTime)) || (dateTo && !Number.isFinite(toTime))) {
      return res.status(400).json({ error: 'Некорректный диапазон дат' })
    }
    if (Number.isFinite(fromTime) && Number.isFinite(toTime) && fromTime > toTime) {
      return res.status(400).json({ error: 'Начальная дата позже конечной' })
    }
  
    const needle = query.toLocaleLowerCase()
    const matchesDate = (createdAt?: string) => {
      if (!dateFrom && !dateTo) return true
      if (!createdAt) return false
      const timestamp = Date.parse(createdAt)
      if (!Number.isFinite(timestamp)) return false
      if (Number.isFinite(fromTime) && timestamp < fromTime) return false
      if (Number.isFinite(toTime) && timestamp > toTime) return false
      return true
    }
  
    const channelResults = scope === 'dms' ? [] : database.messages
      .filter(message => !channelId || message.channel === channelId)
      .filter(message => !authorId || message.authorId === authorId)
      .filter(message => message.text.toLocaleLowerCase().includes(needle))
      .filter(message => matchesDate(message.createdAt))
      .map(message => ({
        type: 'channel' as const,
        message,
        channel: database.channels.find(channel => channel.id === message.channel) || null
      }))
  
    const dmResults = scope === 'channels' ? [] : database.directMessages
      .filter(message => message.fromId === account.id || message.toId === account.id)
      .filter(message => !userId || message.fromId === userId || message.toId === userId)
      .filter(message => !authorId || message.fromId === authorId)
      .filter(message => message.text.toLocaleLowerCase().includes(needle))
      .filter(message => matchesDate(message.createdAt))
      .map(message => {
        const otherId = message.fromId === account.id ? message.toId : message.fromId
        const other = database.accounts.find(user => user.id === otherId)
        return {
          type: 'dm' as const,
          message,
          user: other ? { id: other.id, name: other.username || other.name } : null
        }
      })
  
    const allResults = [...channelResults, ...dmResults]
      .sort((a, b) => {
        const at = Date.parse(a.message.createdAt || '')
        const bt = Date.parse(b.message.createdAt || '')
        return (Number.isFinite(bt) ? bt : 0) - (Number.isFinite(at) ? at : 0)
      })
  
    res.json({
      results: allResults.slice(0, 100),
      total: allResults.length,
      limited: allResults.length > 100
    })
  })
  
  // ================================
  // API ПОЛЬЗОВАТЕЛЕЙ
  // ================================
  
  router.get('/api/users', (req, res) => {
    const account = authAccess.getRequestAccount(req)
  
    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }
  
    const onlineIds = getOnlineAccountIds()
  
    const result = database.accounts
      .filter(user => user.id !== account.id)
      .map(user => ({
        id: user.id,
        name: user.username || user.name,
        serverName: user.name,
        color: user.color,
        avatarUrl: user.avatarStoredName ? '/api/avatars/' + user.id : '',
        bio: (user.privacySettings?.showBio ?? true) ? (user.bio || '') : '',
        customStatus: (user.privacySettings?.showCustomStatus ?? true) ? (user.customStatus || '') : '',
        role: user.role,
        online: onlineIds.has(user.id),
        presenceStatus: onlineIds.has(user.id)
          ? [...users.values()].find(online => online.accountId === user.id)?.presenceStatus || 'online'
          : 'invisible'
      }))
  
    res.json({ users: result })
  })

  return router
}
