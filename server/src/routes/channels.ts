import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import type { Server } from 'socket.io'
import type { Request } from 'express'
import type { Account, Channel, ChatMessage, Database } from '../types.js'
import { LEGACY_WORKSPACE_ID } from '../storage/migrations/workspaces.js'

type AuthAccess = {
  getRequestAccount(req: Request): Account | null
}

type ChannelRouteDependencies = {
  database: Database
  saveDatabase: () => void
  authAccess: AuthAccess
  io: Server
  removeUnusedAttachments: (attachmentIds: string[]) => Promise<void>
}

function normalizeEmoji(value: unknown): string {
  return String(value || '').trim().slice(0, 16)
}

export function createChannelRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  removeUnusedAttachments
}: ChannelRouteDependencies) {
  const router = Router()

  function emitChannelMessageUpdate(message: ChatMessage) {
    io.to(message.channel).emit('message:updated', message)
  }

  function emitChannelMessageDelete(channelId: string, messageId: string) {
    io.to(channelId).emit('message:deleted', { messageId })
  }

  router.get('/channels', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    res.json({
      channels: database.channels,
      categories: database.categories
    })
  })

  router.post('/channels', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    if (account.role !== 'admin') {
      return res.status(403).json({
        error: 'Создавать каналы может только администратор'
      })
    }

    const name = String(req.body?.name || '').trim()

    if (name.length < 2 || name.length > 30) {
      return res.status(400).json({
        error: 'Название канала должно содержать от 2 до 30 символов'
      })
    }

    const requestedCategoryId = req.body?.categoryId
    const categoryId = requestedCategoryId === null
      ? null
      : typeof requestedCategoryId === 'string' &&
        database.categories.some(category => category.id === requestedCategoryId)
        ? requestedCategoryId
        : database.categories[0]?.id || null
    const order = Math.max(
      -1,
      ...database.channels
        .filter(channel => channel.categoryId === categoryId)
        .map(channel => channel.order)
    ) + 1

    const channel: Channel = {
      id: `channel-${randomUUID()}`,
      workspaceId: LEGACY_WORKSPACE_ID,
      name,
      description: '',
      createdAt: new Date().toISOString(),
      categoryId,
      order
    }

    database.channels.push(channel)
    saveDatabase()

    io.emit('channels:updated', database.channels)

    res.status(201).json({
      channel,
      channels: database.channels
    })
  })

  router.patch('/channels/:id', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({ error: 'Необходима авторизация' })
    }

    if (account.role !== 'admin') {
      return res.status(403).json({ error: 'Изменять каналы может только администратор' })
    }

    const channel = database.channels.find(item => item.id === req.params.id)
    if (!channel) {
      return res.status(404).json({ error: 'Канал не найден' })
    }

    const hasName = Object.prototype.hasOwnProperty.call(req.body || {}, 'name')
    const hasDescription = Object.prototype.hasOwnProperty.call(req.body || {}, 'description')
    const hasCategory = Object.prototype.hasOwnProperty.call(req.body || {}, 'categoryId')

    if (!hasName && !hasDescription && !hasCategory) {
      return res.status(400).json({ error: 'Нет изменений для сохранения' })
    }

    if (hasName) {
      const name = String(req.body.name || '').trim()
      if (name.length < 2 || name.length > 30) {
        return res.status(400).json({ error: 'Название канала должно содержать от 2 до 30 символов' })
      }
      channel.name = name
    }

    if (hasDescription) {
      const description = String(req.body.description || '').trim()
      if (description.length > 300) {
        return res.status(400).json({ error: 'Описание канала не должно превышать 300 символов' })
      }
      channel.description = description
    }

    if (hasCategory) {
      const categoryId = req.body.categoryId
      if (categoryId !== null && (
        typeof categoryId !== 'string' ||
        !database.categories.some(category =>
          category.id === categoryId && category.workspaceId === channel.workspaceId
        )
      )) {
        return res.status(400).json({ error: 'Выбрана несуществующая категория' })
      }

      if (channel.categoryId !== categoryId) {
        const nextOrder = Math.max(
          -1,
          ...database.channels
            .filter(item => item.id !== channel.id &&
              item.workspaceId === channel.workspaceId &&
              item.categoryId === categoryId)
            .map(item => item.order)
        ) + 1
        channel.categoryId = categoryId
        channel.order = nextOrder
      }
    }

    saveDatabase()
    io.emit('channels:updated', database.channels)
    res.json({ channel, channels: database.channels })
  })

  router.delete('/channels/:id', async (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    if (account.role !== 'admin') {
      return res.status(403).json({
        error: 'Удалять каналы может только администратор'
      })
    }

    const channelId = req.params.id
    const channelIndex = database.channels.findIndex(
      channel => channel.id === channelId
    )

    if (channelIndex === -1) {
      return res.status(404).json({
        error: 'Канал не найден'
      })
    }

    if (database.channels.filter(channel =>
      channel.workspaceId === database.channels[channelIndex].workspaceId
    ).length <= 1) {
      return res.status(400).json({
        error: 'Нельзя удалить последний канал'
      })
    }

    database.channels.splice(channelIndex, 1)

    const removedMessages = database.messages.filter(message => message.channel === channelId)
    const removedAttachmentIds = removedMessages.flatMap(message =>
      (message.attachments || []).map(file => file.id)
    )
    database.messages = database.messages.filter(
      message => message.channel !== channelId
    )

    saveDatabase()
    await removeUnusedAttachments(removedAttachmentIds)

    io.in(channelId).socketsLeave(channelId)

    io.emit('channel:deleted', { channelId })
    io.emit('channels:updated', database.channels)

    res.json({
      ok: true,
      channels: database.channels
    })
  })

  router.patch('/messages/:messageId', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    const message = database.messages.find(
      item => item.id === req.params.messageId
    )

    if (!message) {
      return res.status(404).json({
        error: 'Сообщение не найдено'
      })
    }

    if (message.authorId !== account.id) {
      return res.status(403).json({
        error: 'Редактировать можно только свои сообщения'
      })
    }

    const text = String(req.body?.text || '').trim()

    if (!text || text.length > 2000) {
      return res.status(400).json({
        error: 'Сообщение должно содержать от 1 до 2000 символов'
      })
    }

    message.text = text
    message.editedAt = new Date().toISOString()

    saveDatabase()
    emitChannelMessageUpdate(message)

    res.json({ message })
  })

  router.delete('/messages/:messageId', async (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    const index = database.messages.findIndex(
      item => item.id === req.params.messageId
    )

    if (index === -1) {
      return res.status(404).json({
        error: 'Сообщение не найдено'
      })
    }

    const message = database.messages[index]

    if (message.authorId !== account.id) {
      return res.status(403).json({
        error: 'Удалять можно только свои сообщения'
      })
    }

    database.messages.splice(index, 1)
    saveDatabase()
    await removeUnusedAttachments((message.attachments || []).map(file => file.id))

    emitChannelMessageDelete(message.channel, message.id)

    res.json({ ok: true })
  })

  router.patch('/messages/:messageId/pin', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({ error: 'Необходима авторизация' })
    }

    const message = database.messages.find(item => item.id === req.params.messageId)
    if (!message) {
      return res.status(404).json({ error: 'Сообщение не найдено' })
    }

    const pinned = req.body?.pinned
    if (typeof pinned !== 'boolean') {
      return res.status(400).json({ error: 'Некорректное действие' })
    }

    if (pinned) {
      const channelPins = database.messages.filter(item => item.channel === message.channel && item.pinnedAt)
      if (!message.pinnedAt && channelPins.length >= 50) {
        return res.status(400).json({ error: 'В канале может быть не более 50 закреплённых сообщений' })
      }
      message.pinnedAt = new Date().toISOString()
      message.pinnedBy = account.id
    } else {
      message.pinnedAt = null
      message.pinnedBy = undefined
    }

    saveDatabase()
    emitChannelMessageUpdate(message)
    res.json({ message })
  })

  router.post('/messages/:messageId/reactions', (req, res) => {
    const account = authAccess.getRequestAccount(req)

    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }

    const message = database.messages.find(
      item => item.id === req.params.messageId
    )

    if (!message) {
      return res.status(404).json({
        error: 'Сообщение не найдено'
      })
    }

    const emoji = normalizeEmoji(req.body?.emoji)

    if (!emoji || emoji.length > 16) {
      return res.status(400).json({
        error: 'Некорректная реакция'
      })
    }

    if (!message.reactions) {
      message.reactions = []
    }

    const existingIndex = message.reactions.findIndex(
      reaction =>
        reaction.userId === account.id &&
        reaction.emoji === emoji
    )

    let added = false

    if (existingIndex !== -1) {
      message.reactions.splice(existingIndex, 1)
    } else {
      const userReactionCount = message.reactions.filter(
        reaction => reaction.userId === account.id
      ).length

      if (userReactionCount >= 20) {
        return res.status(400).json({
          error: 'Можно поставить не более 20 реакций на одно сообщение'
        })
      }

      message.reactions.push({
        userId: account.id,
        userName: account.name,
        emoji
      })

      added = true
    }

    saveDatabase()
    emitChannelMessageUpdate(message)

    res.json({
      added,
      message
    })
  })

  return router
}
