import { Router, raw, type Request } from 'express'
import type { Server } from 'socket.io'
import type { Account, AppearanceSettings, Attachment, Database } from '../types.js'
import type { StoredUpload } from '../fileStorage.js'
import { defaultAppearanceSettings, defaultNotificationSettings, defaultPrivacySettings } from '../types.js'
import { deleteStoredFile, getStoredFilePath, saveUploadedFile } from '../fileStorage.js'
import { publicAccount, updateProfile } from '../services/profile.js'

type OnlineUser = {
  id: string
  accountId: string
  name: string
  color: string
  avatarUrl: string
  presenceStatus: 'online' | 'dnd' | 'away' | 'invisible'
}

type AuthAccess = {
  getRequestAccount(req: Request): Account | null
}

type ProfileRouteDependencies = {
  database: Database
  saveDatabase: () => void
  authAccess: AuthAccess
  io: Server
  users: Map<string, OnlineUser>
  broadcastPresence: () => void
}

function canAccountAccessAttachment(database: Database, accountId: string, attachment: Attachment) {
  return attachment.ownerId === accountId ||
    (attachment.targetType === 'dm' && database.directMessages.some(message =>
      (message.fromId === accountId || message.toId === accountId) &&
      (message.attachments || []).some(file => file.id === attachment.id)
    )) ||
    (attachment.targetType === 'channel' && database.channels.some(channel => channel.id === attachment.targetId))
}

export function createProfileRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  users,
  broadcastPresence
}: ProfileRouteDependencies) {
  const router = Router()

  router.get('/me/saved-gifs', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const savedIds = account.savedGifIds || []
    const gifs = savedIds.map(id => database.attachments.find(item => item.id === id))
      .filter((item): item is Attachment => Boolean(item && item.mimeType === 'image/gif'))
      .map(item => ({
        id: item.id,
        originalName: item.originalName,
        mimeType: item.mimeType,
        size: item.size,
        url: `/api/attachments/${item.id}`
      }))
    res.json({ gifs })
  })

  router.post('/me/saved-gifs/:attachmentId', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const attachment = database.attachments.find(item => item.id === req.params.attachmentId)
    if (!attachment || attachment.mimeType !== 'image/gif') return res.status(404).json({ error: 'GIF не найден' })
    if (!canAccountAccessAttachment(database, account.id, attachment)) return res.status(403).json({ error: 'Нет доступа к этому GIF' })
    const saved = new Set(account.savedGifIds || [])
    saved.add(attachment.id)
    account.savedGifIds = [...saved].slice(-200)
    saveDatabase()
    res.json({ savedGifIds: account.savedGifIds })
  })

  router.delete('/me/saved-gifs/:attachmentId', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    account.savedGifIds = (account.savedGifIds || []).filter(id => id !== req.params.attachmentId)
    saveDatabase()
    res.json({ savedGifIds: account.savedGifIds })
  })

  router.post('/me/avatar', raw({ type: () => true, limit: '5mb' }), async (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Выбери изображение для аватара' })
    if (req.body.length > 5 * 1024 * 1024) return res.status(413).json({ error: 'Аватар не должен превышать 5 МБ' })

    const originalName = String(req.headers['x-file-name'] || 'avatar.png')
    try {
      const stored: StoredUpload = await saveUploadedFile(originalName, req.body)
      if (!stored.mimeType.startsWith('image/')) {
        await deleteStoredFile(stored.storedName)
        return res.status(400).json({ error: 'Для аватара можно использовать только изображение' })
      }
      const previous = account.avatarStoredName
      account.avatarStoredName = stored.storedName
      account.avatarMimeType = stored.mimeType
      saveDatabase()
      if (previous) {
        try { await deleteStoredFile(previous) } catch (error) { console.error('Не удалось удалить старый аватар:', error) }
      }
      for (const online of users.values()) {
        if (online.accountId === account.id) online.avatarUrl = '/api/avatars/' + account.id + '?v=' + Date.now()
      }
      io.emit('profile:updated', publicAccount(account))
      broadcastPresence()
      res.json({ user: publicAccount(account) })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось сохранить аватар'
      const status = ['Файл пустой', 'Максимальный размер файла — 25 МБ', 'Этот тип файла пока не поддерживается', 'Содержимое файла не соответствует его типу'].includes(message) ? 400 : 500
      res.status(status).json({ error: message })
    }
  })

  router.delete('/me/avatar', async (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const previous = account.avatarStoredName
    delete account.avatarStoredName
    delete account.avatarMimeType
    saveDatabase()
    if (previous) {
      try { await deleteStoredFile(previous) } catch (error) { console.error('Не удалось удалить аватар:', error) }
    }
    for (const online of users.values()) if (online.accountId === account.id) online.avatarUrl = ''
    io.emit('profile:updated', publicAccount(account))
    broadcastPresence()
    res.json({ user: publicAccount(account) })
  })

  router.get('/avatars/:accountId', (req, res) => {
    const viewer = authAccess.getRequestAccount(req)
    if (!viewer) return res.status(401).json({ error: 'Необходима авторизация' })
    const account = database.accounts.find(item => item.id === req.params.accountId)
    if (!account?.avatarStoredName || !account.avatarMimeType) return res.status(404).json({ error: 'Аватар не найден' })
    res.setHeader('Content-Type', account.avatarMimeType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, no-cache')
    res.sendFile(getStoredFilePath(account.avatarStoredName))
  })

  router.get('/me', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }
    res.json({ user: publicAccount(account) })
  })

  router.patch('/me/notifications', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })

    const current = {
      ...defaultNotificationSettings,
      ...(account.notificationSettings || {})
    }
    const input = req.body || {}
    const booleanKeys = ['enabled', 'directMessages', 'channelMessages', 'soundEnabled'] as const

    for (const key of booleanKeys) {
      if (input[key] !== undefined && typeof input[key] !== 'boolean') {
        return res.status(400).json({ error: 'Некорректная настройка уведомлений: ' + key })
      }
    }

    if (
      input.sound !== undefined &&
      !['soft', 'chime', 'pop'].includes(input.sound)
    ) {
      return res.status(400).json({ error: 'Неизвестный звук уведомления' })
    }

    account.notificationSettings = {
      ...current,
      ...Object.fromEntries(booleanKeys
        .filter(key => input[key] !== undefined)
        .map(key => [key, input[key]])),
      ...(input.sound !== undefined ? { sound: input.sound } : {})
    }

    saveDatabase()
    res.json({ notificationSettings: account.notificationSettings })
  })

  router.patch('/me/privacy', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    const input = req.body || {}
    const keys = ['showOnlineStatus', 'showCustomStatus', 'showBio'] as const
    for (const key of keys) {
      if (input[key] !== undefined && typeof input[key] !== 'boolean') {
        return res.status(400).json({ error: 'Некорректная настройка приватности: ' + key })
      }
    }
    account.privacySettings = {
      ...defaultPrivacySettings,
      ...(account.privacySettings || {}),
      ...Object.fromEntries(keys.filter(key => input[key] !== undefined).map(key => [key, input[key]]))
    }
    saveDatabase()
    broadcastPresence()
    res.json({ privacySettings: account.privacySettings })
  })

  router.patch('/me/appearance', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })

    const input = req.body || {}
    const current = { ...defaultAppearanceSettings, ...(account.appearanceSettings || {}) }
    const enumValues = {
      density: ['comfortable', 'compact'],
      textSize: ['small', 'medium', 'large'],
      sidebarWidth: ['narrow', 'standard', 'wide']
    } as const

    for (const key of Object.keys(enumValues) as Array<keyof typeof enumValues>) {
      const allowedValues: readonly string[] = enumValues[key]
      if (input[key] !== undefined && !allowedValues.includes(String(input[key]))) {
        return res.status(400).json({ error: 'Некорректное значение настройки: ' + key })
      }
    }
    for (const key of ['showAvatars', 'showTimestamps', 'groupMessages'] as const) {
      if (input[key] !== undefined && typeof input[key] !== 'boolean') {
        return res.status(400).json({ error: 'Некорректное значение настройки: ' + key })
      }
    }

    account.appearanceSettings = {
      ...current,
      ...Object.fromEntries(
        [...Object.keys(enumValues), 'showAvatars', 'showTimestamps', 'groupMessages']
          .filter(key => input[key] !== undefined)
          .map(key => [key, input[key]])
      )
    } as AppearanceSettings
    saveDatabase()
    res.json({ appearanceSettings: account.appearanceSettings })
  })

  router.patch('/me', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })

    const result = updateProfile(database, account, req.body)
    if (result.error) return res.status(400).json({ error: result.error })

    for (const online of users.values()) {
      if (online.accountId === account.id) online.name = account.name
    }

    saveDatabase()
    io.emit('profile:updated', { ...publicAccount(account), authoredMessageIds: result.authoredMessageIds })
    broadcastPresence()
    res.json({ user: publicAccount(account) })
  })

  return router
}
