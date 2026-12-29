import { randomUUID } from 'node:crypto'
import type { Server } from 'socket.io'
import { publicAccount } from '../services/profile.js'
import type { Account, ChatMessage, Database, MessageAttachment, MessageReply } from '../types.js'

export type OnlineUser = {
  id: string
  accountId: string
  name: string
  color: string
  avatarUrl: string
  presenceStatus: 'online' | 'dnd' | 'away' | 'invisible'
}

type SocketAuthAccess = {
  getAccountFromToken(token: string): Account | null
}

type SocketRuntimeOptions = {
  io: Server
  database: Database
  saveDatabase: () => void
  authAccess: SocketAuthAccess
  getMessageAttachments: (
    ids: unknown,
    ownerId: string,
    targetType: 'channel' | 'dm',
    targetId: string
  ) => MessageAttachment[] | null
  formatTime: () => string
}

export function createSocketRuntime({
  io,
  database,
  saveDatabase,
  authAccess,
  getMessageAttachments,
  formatTime
}: SocketRuntimeOptions) {
  type OnlineUser = {
    id: string
    accountId: string
    name: string
    color: string
    avatarUrl: string
    presenceStatus: 'online' | 'dnd' | 'away' | 'invisible'
  }
  
  const users = new Map<string, OnlineUser>()
  
  function getPublicPresence() {
    return [...new Map(
      [...users.values()]
        .filter(user => {
          const account = database.accounts.find(item => item.id === user.accountId)
          return user.presenceStatus !== 'invisible' && (account?.privacySettings?.showOnlineStatus ?? true)
        })
        .map(user => [user.accountId, user])
    ).values()]
  }
  
  function broadcastPresence() {
    io.emit('presence', getPublicPresence())
  }

  function getOnlineAccountIds() {
    return new Set(
      [...users.values()]
        .filter(user => {
          const account = database.accounts.find(item => item.id === user.accountId)
          return user.presenceStatus !== 'invisible' && (account?.privacySettings?.showOnlineStatus ?? true)
        })
        .map(user => user.accountId)
    )
  }

  // ================================
  // SOCKET.IO АВТОРИЗАЦИЯ
  // ================================
  
  io.use((socket, next) => {
    const token = String(socket.handshake.auth?.token || '')
    const account = authAccess.getAccountFromToken(token)
  
    if (!account) {
      return next(new Error('Необходима авторизация'))
    }
  
    socket.data.account = publicAccount(account)
  
    next()
  })
  
  // ================================
  // КАНАЛЫ, ЛИЧНЫЕ СООБЩЕНИЯ И ПРИСУТСТВИЕ
  // ================================
  
  io.on('connection', socket => {
    const authenticatedAccount = socket.data.account as ReturnType<typeof publicAccount>
    const account = database.accounts.find(item => item.id === authenticatedAccount.id)
  
    if (!account) {
      socket.disconnect(true)
      return
    }
  
    socket.join(`user:${account.id}`)
  
    const onlineUser: OnlineUser = {
      id: socket.id,
      accountId: account.id,
      name: account.name,
      color: account.color,
      avatarUrl: account.avatarStoredName ? '/api/avatars/' + account.id : '',
      presenceStatus: account.presenceStatus || 'online'
    }
  
    users.set(socket.id, onlineUser)
    broadcastPresence()
  
    socket.on('presence:set', (value: unknown) => {
      if (value !== 'online' && value !== 'dnd' && value !== 'away' && value !== 'invisible') return
      const storedAccount = database.accounts.find(item => item.id === account.id)
      if (!storedAccount) return
      storedAccount.presenceStatus = value
      saveDatabase()
      for (const online of users.values()) {
        if (online.accountId === account.id) online.presenceStatus = value
      }
      socket.emit('presence:changed', value)
      broadcastPresence()
    })
  
    // =================================
    // SPIRIT 0.9 — ИНДИКАТОР ПЕЧАТИ
    // =================================
  
  socket.on('disconnect', () => {
    const typingTo = socket.data.typingTo as string | undefined
  
    if (typingTo) {
      io.to(`user:${typingTo}`).emit('dm:typing', {
        userId: account.id,
        isTyping: false
      })
    }
  
    users.delete(socket.id)
  
    // Проверяем, остались ли у пользователя другие подключения
    const stillOnline = [...users.values()].some(
      user => user.accountId === account.id
    )
  
    // Обновляем статусы у всех клиентов
    broadcastPresence()
  
    console.log(
      stillOnline
        ? `${account.name}: закрыто одно подключение`
        : `${account.name}: вышел из сети`
    )
  })
  
    // =================================
    // ПОДКЛЮЧЕНИЕ К КАНАЛУ
    // =================================
  
    socket.on('channel:join', async (payload: { channel?: string }) => {
      const channel = payload?.channel
  
      if (
        !channel ||
        !database.channels.some(item => item.id === channel)
      ) {
        return
      }
  
      const previousChannel = socket.data.channel as string | undefined
  
      if (previousChannel) {
        await socket.leave(previousChannel)
      }
  
      await socket.join(channel)
  
      socket.data.channel = channel
  
      const history = database.messages.filter(
        message => message.channel === channel
      )
      const readMessageId = account.channelReadMessageIds?.[channel]
      const readIndex = readMessageId
        ? history.findIndex(message => message.id === readMessageId)
        : -1
      const unreadMessageId = readIndex >= 0
        ? history[readIndex + 1]?.id || null
        : null
  
      socket.emit('channel:history', {
        channel,
        messages: history,
        unreadMessageId
      })
  
      const latestMessage = history[history.length - 1]
      if (latestMessage) {
        account.channelReadMessageIds = {
          ...(account.channelReadMessageIds || {}),
          [channel]: latestMessage.id
        }
        saveDatabase()
      }
    })
  
    socket.on('channel:read', (payload: { channel?: string; messageId?: string }) => {
      const channel = payload?.channel
      const messageId = payload?.messageId
      if (!channel || !messageId || socket.data.channel !== channel) return
      const message = database.messages.find(item => item.id === messageId && item.channel === channel)
      if (!message) return
      account.channelReadMessageIds = {
        ...(account.channelReadMessageIds || {}),
        [channel]: messageId
      }
      saveDatabase()
    })
  
    // =================================
    // ОТПРАВКА СООБЩЕНИЯ В КАНАЛ
    // =================================
  
  socket.on('chat:send', (payload: {
    text?: string
    channel?: string
    replyToMessageId?: string | null
    attachmentIds?: string[]
  }) => {
    const channel = socket.data.channel as string | undefined
    const text = String(payload?.text || '').trim().slice(0, 2000)
  
    if (!channel || (!text && (!Array.isArray(payload?.attachmentIds) || payload.attachmentIds.length === 0))) return
    if (payload?.channel !== channel) return
  
    if (!database.channels.some(item => item.id === channel)) {
      return
    }
  
    const attachments = getMessageAttachments(payload.attachmentIds, account.id, 'channel', channel)
    if (!attachments) return
  
    let replyTo: MessageReply | null = null
  
    if (payload.replyToMessageId) {
      const original = database.messages.find(
        item =>
          item.id === payload.replyToMessageId &&
          item.channel === channel
      )
  
      if (!original) return
  
      replyTo = {
        messageId: original.id,
        user: original.user,
        text: original.text
      }
    }
  
    const message: ChatMessage = {
      id: randomUUID(),
      user: account.name,
      authorId: account.id,
      text,
      channel,
      time: formatTime(),
      createdAt: new Date().toISOString(),
      editedAt: null,
      reactions: [],
      replyTo,
      attachments
    }
  
    database.messages.push(message)
    account.channelReadMessageIds = {
      ...(account.channelReadMessageIds || {}),
      [channel]: message.id
    }
  
    const channelMessages = database.messages.filter(
      item => item.channel === channel
    )
  
    if (channelMessages.length > 150) {
      const oldestIndex = database.messages.findIndex(
        item => item.channel === channel
      )
  
      if (oldestIndex !== -1) {
        database.messages.splice(oldestIndex, 1)
      }
    }
  
    saveDatabase()
  
    io.to(channel).emit('message', message)
  })
  
  
  })

  return { users, broadcastPresence, getOnlineAccountIds }
}
