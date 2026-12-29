import { Router, type Request } from 'express'
import type { Server } from 'socket.io'
import { randomUUID } from 'node:crypto'
import type { Account, Database, DirectMessage, MessageReply } from '../types.js'

type AuthAccess = {
  getRequestAccount(req: Request): Account | null
}

type OnlineUser = {
  id: string
  accountId: string
  name: string
  color: string
  avatarUrl: string
  presenceStatus: 'online' | 'dnd' | 'away' | 'invisible'
}

type DirectMessageRouteDependencies = {
  database: Database
  saveDatabase: () => void
  authAccess: AuthAccess
  io: Server
  users: Map<string, OnlineUser>
  getOnlineAccountIds: () => Set<string>
  getMessageAttachments: (attachmentIds: unknown, ownerId: string, targetType: 'channel' | 'dm', targetId: string) => DirectMessage['attachments'] | null
  removeUnusedAttachments: (attachmentIds: string[]) => Promise<void>
  formatTime: () => string
}

function normalizeEmoji(value: unknown): string {
  return String(value || '').trim().slice(0, 16)
}

export function createDirectMessageRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  users,
  getOnlineAccountIds,
  getMessageAttachments,
  removeUnusedAttachments,
  formatTime
}: DirectMessageRouteDependencies) {
  const router = Router()

  function emitDmMessageUpdate(message: DirectMessage) {
    io.to(`user:${message.fromId}`).emit('dm:updated', message)
    io.to(`user:${message.toId}`).emit('dm:updated', message)
  }

  function emitDmMessageDelete(message: DirectMessage) {
    const payload = {
      messageId: message.id,
      fromId: message.fromId,
      toId: message.toId
    }

    io.to(`user:${message.fromId}`).emit('dm:deleted', payload)
    io.to(`user:${message.toId}`).emit('dm:deleted', payload)
  }

// ================================
// SPIRIT 0.8 — СПИСОК ДИАЛОГОВ
// ================================

router.get('/dms', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const onlineIds = getOnlineAccountIds()

  const conversations = new Map<string, {
    lastMessage: DirectMessage
    lastIndex: number
    unreadCount: number
  }>()

  for (const [index, message] of database.directMessages.entries()) {
    let otherUserId: string | null = null

    if (message.fromId === account.id) {
      otherUserId = message.toId
    } else if (message.toId === account.id) {
      otherUserId = message.fromId
    }

    if (!otherUserId) continue

    const existing = conversations.get(otherUserId)

    const unreadIncrement =
      message.toId === account.id && !message.readAt ? 1 : 0

    if (existing) {
      existing.lastMessage = message
      existing.lastIndex = index
      existing.unreadCount += unreadIncrement
    } else {
      conversations.set(otherUserId, {
        lastMessage: message,
        lastIndex: index,
        unreadCount: unreadIncrement
      })
    }
  }

  const result = [...conversations.entries()]
    .sort((a, b) => b[1].lastIndex - a[1].lastIndex)
    .map(([userId, conversation]) => {
      const user = database.accounts.find(item => item.id === userId)

      if (!user) return null

      return {
        user: {
          id: user.id,
          name: user.username || user.name,
          serverName: user.name,
          color: user.color,
          role: user.role,
          online: onlineIds.has(user.id),
          avatarUrl: user.avatarStoredName ? '/api/avatars/' + user.id : '',
          presenceStatus: onlineIds.has(user.id)
            ? [...users.values()].find(online => online.accountId === user.id)?.presenceStatus || 'online'
            : 'invisible'
        },
        lastMessage: conversation.lastMessage,
        unreadCount: conversation.unreadCount
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  res.json({ conversations: result })
})

// ================================
// НЕПРОЧИТАННЫЕ СООБЩЕНИЯ
// ================================

router.get('/dms/unread', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const unread: Record<string, number> = {}

  for (const message of database.directMessages) {
    if (message.toId === account.id && !message.readAt) {
      unread[message.fromId] = (unread[message.fromId] || 0) + 1
    }
  }

  res.json({ unread })
})

// ================================
// ИСТОРИЯ ДИАЛОГА
// ================================

router.get('/dms/:userId', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const otherUserId = req.params.userId

  if (otherUserId === account.id) {
    return res.status(400).json({
      error: 'Нельзя открыть диалог с самим собой'
    })
  }

  const otherUser = database.accounts.find(
    user => user.id === otherUserId
  )

  if (!otherUser) {
    return res.status(404).json({
      error: 'Пользователь не найден'
    })
  }

  const messages = database.directMessages.filter(message =>
    (message.fromId === account.id && message.toId === otherUserId) ||
    (message.fromId === otherUserId && message.toId === account.id)
  )

  res.json({
    user: {
      id: otherUser.id,
      name: otherUser.username || otherUser.name,
      serverName: otherUser.name,
      color: otherUser.color
    },
    messages
  })
})

// ================================
// ОТПРАВКА ЛИЧНОГО СООБЩЕНИЯ
// ================================

router.post('/dms/:userId', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const otherUserId = req.params.userId
  const text = String(req.body?.text || '').trim().slice(0, 2000)

  const replyToMessageId = String(
  req.body?.replyToMessageId || ''
).trim()
  const attachments = getMessageAttachments(req.body?.attachmentIds, account.id, 'dm', otherUserId)

  if (!attachments) {
    return res.status(400).json({ error: 'Одно или несколько вложений недоступны' })
  }

  if (otherUserId === account.id) {
    return res.status(400).json({
      error: 'Нельзя отправить сообщение самому себе'
    })
  }

  if (!text && (!Array.isArray(req.body?.attachmentIds) || req.body.attachmentIds.length === 0)) {
    return res.status(400).json({ error: 'Сообщение не может быть пустым' })
  }

  const otherUser = database.accounts.find(
    user => user.id === otherUserId
  )

  if (!otherUser) {
    return res.status(404).json({
      error: 'Получатель не найден'
    })
  }
  let replyTo: MessageReply | null = null

if (replyToMessageId) {
  const original = database.directMessages.find(
    item =>
      item.id === replyToMessageId &&
      (
        (item.fromId === account.id && item.toId === otherUser.id) ||
        (item.fromId === otherUser.id && item.toId === account.id)
      )
  )

  if (!original) {
    return res.status(404).json({
      error: 'Сообщение для ответа не найдено'
    })
  }

  replyTo = {
    messageId: original.id,
    user: original.fromName,
    text: original.text
  }
}

  const message: DirectMessage = {
    id: randomUUID(),
    fromId: account.id,
    toId: otherUser.id,
    fromName: account.username || account.name,
    text,
    time: formatTime(),
    createdAt: new Date().toISOString(),
    readAt: null,
    editedAt: null,
    reactions: [],
    replyTo,
    attachments
  }

  database.directMessages.push(message)
  saveDatabase()

  io.to(`user:${account.id}`).emit('dm:message', message)
  io.to(`user:${otherUser.id}`).emit('dm:message', message)

  res.status(201).json({ message })
})

// ================================
// SPIRIT 1.0 — РЕДАКТИРОВАНИЕ ЛИЧНЫХ СООБЩЕНИЙ
// ================================

router.patch('/dms/:userId/:messageId', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const otherUserId = req.params.userId

  const message = database.directMessages.find(
    item =>
      item.id === req.params.messageId &&
      (
        (item.fromId === account.id && item.toId === otherUserId) ||
        (item.fromId === otherUserId && item.toId === account.id)
      )
  )

  if (!message) {
    return res.status(404).json({
      error: 'Сообщение не найдено'
    })
  }

  if (message.fromId !== account.id) {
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
  emitDmMessageUpdate(message)

  res.json({ message })
})

// ================================
// УДАЛЕНИЕ ЛИЧНЫХ СООБЩЕНИЙ
// ================================

router.delete('/dms/:userId/:messageId', async (req, res) => {
  const account = authAccess.getRequestAccount(req)
  const otherUserId = req.params.userId

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const index = database.directMessages.findIndex(
    item =>
      item.id === req.params.messageId &&
      (
        (item.fromId === account.id && item.toId === otherUserId) ||
        (item.fromId === otherUserId && item.toId === account.id)
      )
  )

  if (index === -1) {
    return res.status(404).json({
      error: 'Сообщение не найдено'
    })
  }

  const message = database.directMessages[index]

  if (message.fromId !== account.id) {
    return res.status(403).json({
      error: 'Удалять можно только свои сообщения'
    })
  }

  database.directMessages.splice(index, 1)
  saveDatabase()
  await removeUnusedAttachments((message.attachments || []).map(file => file.id))

  emitDmMessageDelete(message)

  res.json({ ok: true })
})

// ================================
// РЕАКЦИИ НА ЛИЧНЫЕ СООБЩЕНИЯ
// ================================

router.post('/dms/:userId/:messageId/reactions', (req, res) => {
  const account = authAccess.getRequestAccount(req)
  const otherUserId = req.params.userId

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const message = database.directMessages.find(
    item =>
      item.id === req.params.messageId &&
      (
        (item.fromId === account.id && item.toId === otherUserId) ||
        (item.fromId === otherUserId && item.toId === account.id)
      )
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
  emitDmMessageUpdate(message)

  res.json({
    added,
    message
  })
})

// ================================
// ПРОЧИТАННЫЕ СООБЩЕНИЯ
// ================================

router.post('/dms/:userId/read', (req, res) => {
  const account = authAccess.getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  const otherUserId = req.params.userId

  if (!database.accounts.some(user => user.id === otherUserId)) {
    return res.status(404).json({
      error: 'Пользователь не найден'
    })
  }

  const readAt = new Date().toISOString()
  let changed = false

  for (const message of database.directMessages) {
    if (
      message.fromId === otherUserId &&
      message.toId === account.id &&
      !message.readAt
    ) {
      message.readAt = readAt
      changed = true
    }
  }

  if (changed) {
    saveDatabase()

    io.to(`user:${otherUserId}`).emit('dm:read', {
      userId: account.id,
      readAt
    })
  }

  res.json({ ok: true })
})


  return router
}
