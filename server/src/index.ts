function loadLocalEnv() {
  const candidates = [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), 'server', '.env')]
  const envPath = candidates.find(candidate => fs.existsSync(candidate))
  if (!envPath) return
  const contents = fs.readFileSync(envPath, 'utf8')
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const separator = trimmed.indexOf('=')
    if (separator <= 0) continue
    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    if (key && process.env[key] === undefined) process.env[key] = value
  }
}

loadLocalEnv()

import express, { Request } from 'express'
import cors from 'cors'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHmac
} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { saveUploadedFile, deleteStoredFile, getStoredFilePath, MAX_UPLOAD_SIZE } from './fileStorage.js'

const app = express()

app.use(cors({ origin: true }))
app.use(express.json())

// ================================
// БАЗА ДАННЫХ
// ================================

const dataDir = path.join(process.cwd(), 'server', 'data')
const dataFile = path.join(dataDir, 'spirit.json')

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const ADMIN_EMAIL = 'admin@admin.com'

type Channel = {
  id: string
  name: string
  createdAt: string
}

type NotificationSettings = {
  enabled: boolean
  directMessages: boolean
  channelMessages: boolean
  soundEnabled: boolean
  sound: 'soft' | 'chime' | 'pop'
}

type PrivacySettings = {
  showOnlineStatus: boolean
  showCustomStatus: boolean
  showBio: boolean
}

type AppearanceSettings = {
  density: 'comfortable' | 'compact'
  textSize: 'small' | 'medium' | 'large'
  showAvatars: boolean
  showTimestamps: boolean
  groupMessages: boolean
  sidebarWidth: 'narrow' | 'standard' | 'wide'
}

const defaultAppearanceSettings: AppearanceSettings = {
  density: 'comfortable',
  textSize: 'medium',
  showAvatars: true,
  showTimestamps: true,
  groupMessages: false,
  sidebarWidth: 'standard'
}

const defaultPrivacySettings: PrivacySettings = {
  showOnlineStatus: true,
  showCustomStatus: true,
  showBio: true
}

const defaultNotificationSettings: NotificationSettings = {
  enabled: true,
  directMessages: true,
  channelMessages: true,
  soundEnabled: true,
  sound: 'soft'
}

type Account = {
  id: string
  name: string
  username?: string
  email: string
  passwordHash: string
  salt: string
  color: string
  bio?: string
  customStatus?: string
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
  notificationSettings?: NotificationSettings
  privacySettings?: PrivacySettings
  appearanceSettings?: AppearanceSettings
  savedGifIds?: string[]
  channelReadMessageIds?: Record<string, string>
  avatarStoredName?: string
  avatarMimeType?: string
  role: 'admin' | 'member'
}

type Reaction = {
  userId: string
  userName: string
  emoji: string
}

type MessageReply = {
  messageId: string
  user: string
  text: string
}

type ChatMessage = {
  id: string
  user: string
  authorId?: string
  text: string
  time: string
  createdAt?: string
  channel: string
  editedAt?: string | null
  pinnedAt?: string | null
  pinnedBy?: string | null
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

type DirectMessage = {
  id: string
  fromId: string
  toId: string
  fromName: string
  text: string
  time: string
  createdAt?: string
  readAt: string | null
  editedAt?: string | null
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

type Attachment = {
  id: string
  ownerId: string
  targetType: 'channel' | 'dm'
  targetId: string
  originalName: string
  storedName: string
  mimeType: string
  size: number
  createdAt: string
}

type MessageAttachment = {
  id: string
  originalName: string
  mimeType: string
  size: number
  url: string
}

type ChannelSticker = { id: string; channelId: string; attachmentId: string; name: string; createdBy: string; createdAt: string }

type Database = {
  accounts: Account[]
  messages: ChatMessage[]
  channels: Channel[]
  directMessages: DirectMessage[]
  attachments: Attachment[]
  stickers: ChannelSticker[]
}

const defaultChannels: Channel[] = [
  {
    id: 'general',
    name: 'общий',
    createdAt: new Date().toISOString()
  },
  {
    id: 'games',
    name: 'игры',
    createdAt: new Date().toISOString()
  },
  {
    id: 'memes',
    name: 'мемы',
    createdAt: new Date().toISOString()
  }
]

function loadDatabase(): Database {
  if (!fs.existsSync(dataFile)) {
    return {
      accounts: [],
      messages: [],
      channels: defaultChannels,
      directMessages: [],
      attachments: [],
      stickers: []
    }
  }

  try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'))

    const accounts: Account[] = (data.accounts || []).map(
      (account: Account) => ({
        ...account,
        username: account.username || account.name,
        notificationSettings: {
          ...defaultNotificationSettings,
          ...(account.notificationSettings || {})
        },
        channelReadMessageIds: account.channelReadMessageIds || {},
        role: account.email?.toLowerCase() === ADMIN_EMAIL
          ? 'admin'
          : 'member'
      })
    )

    const channels: Channel[] =
      Array.isArray(data.channels) && data.channels.length > 0
        ? data.channels
        : defaultChannels

    const validChannelIds = channels.map(channel => channel.id)

    const messages: ChatMessage[] = (data.messages || []).map(
      (message: Partial<ChatMessage>) => ({
        id: message.id || randomUUID(),
        user: message.user || 'Неизвестный',
        authorId: message.authorId || undefined,
        text: message.text || '',
        time: message.time || '',
        channel: message.channel && validChannelIds.includes(message.channel)
          ? message.channel
          : 'general',
        editedAt: message.editedAt || null,
        pinnedAt: message.pinnedAt || null,
        pinnedBy: message.pinnedBy || undefined,
        reactions: Array.isArray(message.reactions)
          ? message.reactions
          : [],
        replyTo: message.replyTo || null,
        attachments: Array.isArray(message.attachments) ? message.attachments : []
      })
    )

    const directMessages: DirectMessage[] =
      Array.isArray(data.directMessages)
        ? data.directMessages
            .filter((message: Partial<DirectMessage>) =>
              accounts.some(user => user.id === message.fromId) &&
              accounts.some(user => user.id === message.toId)
            )
            .map((message: Partial<DirectMessage>) => ({
              id: message.id || randomUUID(),
              fromId: message.fromId!,
              toId: message.toId!,
              fromName: accounts.find(user => user.id === message.fromId)?.username || message.fromName || 'Неизвестный',
              text: message.text || '',
              time: message.time || '',
              readAt: message.readAt || null,
              editedAt: message.editedAt || null,
              reactions: Array.isArray(message.reactions)
                ? message.reactions
                : [],
              replyTo: message.replyTo || null,
              attachments: Array.isArray(message.attachments) ? message.attachments : []
            }))
        : []

    return {
      accounts,
      messages,
      channels,
      directMessages,
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
      stickers: Array.isArray(data.stickers) ? data.stickers : []
    }
  } catch {
    return {
      accounts: [],
      messages: [],
      channels: defaultChannels,
      directMessages: [],
      attachments: [],
      stickers: []
    }
  }
}

let database = loadDatabase()

function saveDatabase() {
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2))
}

async function removeUnusedAttachments(attachmentIds: string[]) {
  const uniqueIds = [...new Set(attachmentIds)]
  const stillReferenced = new Set([
    ...database.messages.flatMap(message => (message.attachments || []).map(file => file.id)),
    ...database.directMessages.flatMap(message => (message.attachments || []).map(file => file.id)),
    ...database.accounts.flatMap(account => account.savedGifIds || [])
  ])
  const removable = database.attachments.filter(item =>
    uniqueIds.includes(item.id) && !stillReferenced.has(item.id)
  )
  if (!removable.length) return

  const removableIds = new Set(removable.map(item => item.id))
  database.attachments = database.attachments.filter(item => !removableIds.has(item.id))
  saveDatabase()

  await Promise.all(removable.map(async item => {
    try {
      await deleteStoredFile(item.storedName)
    } catch (error) {
      console.error('Не удалось удалить файл вложения:', item.id, error)
    }
  }))
}

saveDatabase()

const colors = [
  '#9c82ff',
  '#55c6b0',
  '#f0a36d',
  '#e879a9',
  '#70a5f5'
]

const SECRET =
  process.env.SPIRIT_SECRET || 'change-this-secret-before-deployment'

// ================================
// АВТОРИЗАЦИЯ
// ================================

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString('hex')
}

function createToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({
    userId,
    expires: Date.now() + 30 * 24 * 60 * 60 * 1000
  })).toString('base64url')

  const signature = createHmac('sha256', SECRET)
    .update(payload)
    .digest('base64url')

  return `${payload}.${signature}`
}

function verifyToken(token: string): string | null {
  try {
    const [payload, signature] = token.split('.')

    if (!payload || !signature) return null

    const expected = createHmac('sha256', SECRET)
      .update(payload)
      .digest('base64url')

    const a = Buffer.from(signature)
    const b = Buffer.from(expected)

    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null
    }

    const data = JSON.parse(
      Buffer.from(payload, 'base64url').toString()
    )

    if (
      typeof data.userId !== 'string' ||
      typeof data.expires !== 'number' ||
      data.expires < Date.now()
    ) {
      return null
    }

    return data.userId
  } catch {
    return null
  }
}

function publicAccount(account: Account) {
  return {
    id: account.id,
    name: account.name,
    username: account.username || account.name,
    email: account.email,
    color: account.color,
    bio: account.bio || '',
    customStatus: account.customStatus || '',
    avatarUrl: account.avatarStoredName ? '/api/avatars/' + account.id : '',
    presenceStatus: account.presenceStatus || 'online',
    notificationSettings: {
      ...defaultNotificationSettings,
      ...(account.notificationSettings || {})
    },
    privacySettings: {
      ...defaultPrivacySettings,
      ...(account.privacySettings || {})
    },
    appearanceSettings: {
      ...defaultAppearanceSettings,
      ...(account.appearanceSettings || {})
    },
    role: account.role
  }
}

function getAccountFromToken(token: string) {
  const userId = verifyToken(token)

  if (!userId) return null

  return database.accounts.find(user => user.id === userId) || null
}

function getRequestAccount(req: Request) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : ''

  return getAccountFromToken(token)
}

function formatTime() {
  return new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

function getMessageAttachments(ids: unknown, ownerId: string, targetType: 'channel' | 'dm', targetId: string): MessageAttachment[] | null {
  if (ids === undefined || ids === null) return []
  if (!Array.isArray(ids) || ids.length > 10) return null

  const uniqueIds = [...new Set(ids.filter((id): id is string => typeof id === 'string'))]
  if (uniqueIds.length !== ids.length) return null

  const found = uniqueIds.map(id => database.attachments.find(item =>
    item.id === id && item.ownerId === ownerId && item.targetType === targetType && item.targetId === targetId
  ))

  if (found.some(item => !item)) return null
  return found.map(item => ({
    id: item!.id,
    originalName: item!.originalName,
    mimeType: item!.mimeType,
    size: item!.size,
    url: `/api/attachments/${item!.id}`
  }))
}

// ================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ 1.0
// ================================

function normalizeEmoji(value: unknown): string {
  return String(value || '').trim().slice(0, 16)
}

function emitChannelMessageUpdate(message: ChatMessage) {
  io.to(message.channel).emit('message:updated', message)
}

function emitChannelMessageDelete(channelId: string, messageId: string) {
  io.to(channelId).emit('message:deleted', { messageId })
}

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
// SOCKET.IO
// ================================

const httpServer = createServer(app)

const io = new Server(httpServer, {
  cors: {
    origin: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE']
  },
  maxHttpBufferSize: 1e6
})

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
// HTTP API
// ================================

// GIPHY: ключ хранится только на сервере; клиент получает только публичные данные GIF.
app.get('/api/gifs/search', async (req, res) => {
  const account = getRequestAccount(req)
  if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
  const apiKey = process.env.GIPHY_API_KEY
  if (!apiKey) return res.status(503).json({ error: 'GIPHY_API_KEY не настроен на сервере' })
  const query = String(req.query.q || '').trim().slice(0, 100)
  if (query.length < 2) return res.status(400).json({ error: 'Введи минимум 2 символа для поиска' })
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 24))
  try {
    const url = new URL('https://api.giphy.com/v1/gifs/search')
    url.searchParams.set('api_key', apiKey)
    url.searchParams.set('q', query)
    url.searchParams.set('limit', String(limit))
    url.searchParams.set('rating', 'g')
    url.searchParams.set('lang', 'ru')
    const response = await fetch(url)
    if (!response.ok) return res.status(502).json({ error: 'GIPHY временно недоступен' })
    const payload = await response.json() as { data?: Array<{ id?: string; title?: string; images?: { fixed_width?: { url?: string }; original?: { url?: string } } }> }
    const gifs = (payload.data || []).map(item => ({
      id: item.id || '',
      title: item.title || 'GIF',
      previewUrl: item.images?.fixed_width?.url || '',
      originalUrl: item.images?.original?.url || item.images?.fixed_width?.url || ''
    })).filter(item => item.id && item.previewUrl && item.originalUrl)
    res.setHeader('Cache-Control', 'public, max-age=60')
    res.json({ gifs })
  } catch (error) {
    console.error('GIPHY search failed:', error)
    res.status(502).json({ error: 'Не удалось выполнить поиск GIF' })
  }
})
 
// Личная коллекция GIF: сохраняем ссылки на уже загруженные вложения.
function canAccountAccessAttachment(accountId: string, attachment: Attachment) {
  return attachment.ownerId === accountId ||
    (attachment.targetType === 'dm' && database.directMessages.some(message =>
      (message.fromId === accountId || message.toId === accountId) &&
      (message.attachments || []).some(file => file.id === attachment.id)
    )) ||
    (attachment.targetType === 'channel' && database.channels.some(channel => channel.id === attachment.targetId))
}

app.get('/api/me/saved-gifs', (req, res) => {
  const account = getRequestAccount(req)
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

app.post('/api/me/saved-gifs/:attachmentId', (req, res) => {
  const account = getRequestAccount(req)
  if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
  const attachment = database.attachments.find(item => item.id === req.params.attachmentId)
  if (!attachment || attachment.mimeType !== 'image/gif') return res.status(404).json({ error: 'GIF не найден' })
  if (!canAccountAccessAttachment(account.id, attachment)) return res.status(403).json({ error: 'Нет доступа к этому GIF' })
  const saved = new Set(account.savedGifIds || [])
  saved.add(attachment.id)
  account.savedGifIds = [...saved].slice(-200)
  saveDatabase()
  res.json({ savedGifIds: account.savedGifIds })
})

app.delete('/api/me/saved-gifs/:attachmentId', (req, res) => {
  const account = getRequestAccount(req)
  if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
  account.savedGifIds = (account.savedGifIds || []).filter(id => id !== req.params.attachmentId)
  saveDatabase()
  res.json({ savedGifIds: account.savedGifIds })
})


app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'Spirit',
    version: '1.0.0'
  })
})

// ================================
// РЕГИСТРАЦИЯ И ВХОД
// ================================

app.post('/api/register', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 24)
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')

  if (name.length < 2) {
    return res.status(400).json({
      error: 'Никнейм должен содержать минимум 2 символа'
    })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      error: 'Укажи корректный email'
    })
  }

  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({
      error: 'Пароль должен содержать от 8 до 128 символов'
    })
  }

  if (database.accounts.some(user => user.email === email)) {
    return res.status(409).json({
      error: 'Аккаунт с таким email уже существует'
    })
  }

  const salt = randomBytes(16).toString('hex')

  const account: Account = {
    id: randomUUID(),
    name,
    username: name,
    email,
    salt,
    passwordHash: hashPassword(password, salt),
    color: colors[Math.floor(Math.random() * colors.length)],
    bio: '',
    customStatus: '',
    role: email === ADMIN_EMAIL ? 'admin' : 'member'
  }

  database.accounts.push(account)
  saveDatabase()

  res.status(201).json({
    token: createToken(account.id),
    user: publicAccount(account)
  })
})

app.post('/api/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')

  const account = database.accounts.find(user => user.email === email)

  if (!account) {
    return res.status(401).json({
      error: 'Неверный email или пароль'
    })
  }

  const hash = Buffer.from(hashPassword(password, account.salt), 'hex')
  const savedHash = Buffer.from(account.passwordHash, 'hex')

  if (
    hash.length !== savedHash.length ||
    !timingSafeEqual(hash, savedHash)
  ) {
    return res.status(401).json({
      error: 'Неверный email или пароль'
    })
  }

  res.json({
    token: createToken(account.id),
    user: publicAccount(account)
  })
})

app.post('/api/me/avatar', express.raw({ type: () => true, limit: '5mb' }), async (req, res) => {
  const account = getRequestAccount(req)
  if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Выбери изображение для аватара' })
  if (req.body.length > 5 * 1024 * 1024) return res.status(413).json({ error: 'Аватар не должен превышать 5 МБ' })

  const originalName = String(req.headers['x-file-name'] || 'avatar.png')
  try {
    const stored = await saveUploadedFile(originalName, req.body)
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

app.delete('/api/me/avatar', async (req, res) => {
  const account = getRequestAccount(req)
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

app.get('/api/avatars/:accountId', (req, res) => {
  const viewer = getRequestAccount(req)
  if (!viewer) return res.status(401).json({ error: 'Необходима авторизация' })
  const account = database.accounts.find(item => item.id === req.params.accountId)
  if (!account?.avatarStoredName || !account.avatarMimeType) return res.status(404).json({ error: 'Аватар не найден' })
  res.setHeader('Content-Type', account.avatarMimeType)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'private, no-cache')
  res.sendFile(getStoredFilePath(account.avatarStoredName))
})

app.get('/api/me', (req, res) => {
  const account = getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  res.json({ user: publicAccount(account) })
})

app.patch('/api/me/notifications', (req, res) => {
  const account = getRequestAccount(req)

  if (!account) {
    return res.status(401).json({ error: 'Необходима авторизация' })
  }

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

app.patch('/api/me/privacy', (req, res) => {
  const account = getRequestAccount(req)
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

app.patch('/api/me/appearance', (req, res) => {
  const account = getRequestAccount(req)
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

app.patch('/api/me', (req, res) => {
  const account = getRequestAccount(req)

  if (!account) {
    return res.status(401).json({ error: 'Необходима авторизация' })
  }

  const name = String(req.body?.name ?? account.name).trim()
  const bio = String(req.body?.bio ?? account.bio ?? '').trim()
  const customStatus = String(req.body?.customStatus ?? account.customStatus ?? '').trim()

  if (name.length < 2 || name.length > 24) {
    return res.status(400).json({ error: 'Никнейм должен содержать от 2 до 24 символов' })
  }
  if (bio.length > 160) {
    return res.status(400).json({ error: 'Информация о себе не должна превышать 160 символов' })
  }
  if (customStatus.length > 60) {
    return res.status(400).json({ error: 'Статус не должен превышать 60 символов' })
  }

  account.name = name
  account.bio = bio
  account.customStatus = customStatus

  // Keep author labels in stored history in sync with the current profile.
  const authoredMessageIds = new Set(
    database.messages.filter(message => message.authorId === account.id).map(message => message.id)
  )
  for (const message of database.messages) {
    if (message.authorId === account.id) message.user = name
    if (message.replyTo && authoredMessageIds.has(message.replyTo.messageId)) {
      message.replyTo.user = name
    }
  }
  for (const online of users.values()) {
    if (online.accountId === account.id) online.name = name
  }

  saveDatabase()
  io.emit('profile:updated', { ...publicAccount(account), authoredMessageIds: [...authoredMessageIds] })
  broadcastPresence()

  res.json({ user: publicAccount(account) })
})


// ================================
// SPIRIT 1.4.1 — ЗАГРУЗКА И ХРАНЕНИЕ ФАЙЛОВ
// ================================

app.post(
  '/api/uploads',
  express.raw({ type: '*/*', limit: MAX_UPLOAD_SIZE }),
  async (req, res) => {
    const account = getRequestAccount(req)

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

app.get('/api/attachments/:attachmentId', (req, res) => {
  const account = getRequestAccount(req)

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

app.get('/api/channels/:channelId/stickers', (req, res) => {
  const account = getRequestAccount(req)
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

app.post('/api/channels/:channelId/stickers', (req, res) => {
  const account = getRequestAccount(req)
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

app.delete('/api/channels/:channelId/stickers/:stickerId', async (req, res) => {
  const account = getRequestAccount(req)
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

app.get('/api/attachment-history', (req, res) => {
  const account = getRequestAccount(req)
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

app.get('/api/search', (req, res) => {
  const account = getRequestAccount(req)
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

app.get('/api/channels', (req, res) => {
  const account = getRequestAccount(req)

  if (!account) {
    return res.status(401).json({
      error: 'Необходима авторизация'
    })
  }

  res.json({
    channels: database.channels
  })
})

app.post('/api/channels', (req, res) => {
  const account = getRequestAccount(req)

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

  const channel: Channel = {
    id: `channel-${randomUUID()}`,
    name,
    createdAt: new Date().toISOString()
  }

  database.channels.push(channel)
  saveDatabase()

  io.emit('channels:updated', database.channels)

  res.status(201).json({
    channel,
    channels: database.channels
  })
})

app.delete('/api/channels/:id', async (req, res) => {
  const account = getRequestAccount(req)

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

  if (database.channels.length <= 1) {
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

// ================================
// API ПОЛЬЗОВАТЕЛЕЙ
// ================================

app.get('/api/users', (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// SPIRIT 1.0 — РЕДАКТИРОВАНИЕ СООБЩЕНИЙ КАНАЛОВ
// ================================

app.patch('/api/messages/:messageId', (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// УДАЛЕНИЕ СООБЩЕНИЙ КАНАЛОВ
// ================================

app.delete('/api/messages/:messageId', async (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// ЗАКРЕПЛЕНИЕ СООБЩЕНИЙ КАНАЛОВ
// ================================

app.patch('/api/messages/:messageId/pin', (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// РЕАКЦИИ НА СООБЩЕНИЯ КАНАЛОВ
// ================================

app.post('/api/messages/:messageId/reactions', (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// SPIRIT 0.8 — СПИСОК ДИАЛОГОВ
// ================================

app.get('/api/dms', (req, res) => {
  const account = getRequestAccount(req)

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

app.get('/api/dms/unread', (req, res) => {
  const account = getRequestAccount(req)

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

app.get('/api/dms/:userId', (req, res) => {
  const account = getRequestAccount(req)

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

app.post('/api/dms/:userId', (req, res) => {
  const account = getRequestAccount(req)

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

app.patch('/api/dms/:userId/:messageId', (req, res) => {
  const account = getRequestAccount(req)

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

app.delete('/api/dms/:userId/:messageId', async (req, res) => {
  const account = getRequestAccount(req)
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

app.post('/api/dms/:userId/:messageId/reactions', (req, res) => {
  const account = getRequestAccount(req)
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

app.post('/api/dms/:userId/read', (req, res) => {
  const account = getRequestAccount(req)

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

// ================================
// SOCKET.IO АВТОРИЗАЦИЯ
// ================================

io.use((socket, next) => {
  const token = String(socket.handshake.auth?.token || '')
  const account = getAccountFromToken(token)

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

  // =================================
  // ОТКЛЮЧЕНИЕ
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

    io.emit('presence', [...users.values()])
  })
})

// ================================
// ЗАПУСК
// ================================

const port = Number(process.env.PORT || 3001)

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Spirit server 1.0.0 is running at http://localhost:${port}`)
})
