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

import express from 'express'
import cors from 'cors'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { randomUUID, randomBytes, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { type Channel, type Account, type Reaction, type MessageReply, type ChatMessage, type DirectMessage, type MessageAttachment, type Database } from './types.js'
import { database, saveDatabase } from './storage/jsonDatabase.js'
import { createAuthAccess } from './middleware/auth.js'
import { createAttachmentService } from './services/attachments.js'
import { publicAccount } from './services/profile.js'
import { createProfileRouter } from './routes/profile.js'
import { createChannelRouter } from './routes/channels.js'
import { createDirectMessageRouter } from './routes/directMessages.js'
import { createMediaRouter } from './routes/media.js'
import { createDiscoveryRouter } from './routes/discovery.js'
import { createSocketRuntime } from './socket/runtime.js'
import { createToken, hashPassword } from './services/auth.js'

const ADMIN_EMAIL = 'admin@admin.com'
const authAccess = createAuthAccess(database)
const { removeUnusedAttachments, getMessageAttachments } = createAttachmentService(database, saveDatabase)

const app = express()

app.use(cors({ origin: true }))
app.use(express.json())

// ================================
// БАЗА ДАННЫХ
// ================================

saveDatabase()

const colors = [
  '#9c82ff',
  '#55c6b0',
  '#f0a36d',
  '#e879a9',
  '#70a5f5'
]



function formatTime() {
  return new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

// ================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ 1.0
// ================================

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

const { users, broadcastPresence, getOnlineAccountIds } = createSocketRuntime({
  io,
  database,
  saveDatabase,
  authAccess,
  getMessageAttachments,
  formatTime
})

app.use('/api', createProfileRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  users,
  broadcastPresence
}))

app.use('/api', createChannelRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  removeUnusedAttachments
}))

app.use('/api', createDirectMessageRouter({
  database,
  saveDatabase,
  authAccess,
  io,
  users,
  getOnlineAccountIds,
  getMessageAttachments,
  removeUnusedAttachments,
  formatTime
}))

app.use('/api', createMediaRouter({
  database,
  saveDatabase,
  authAccess,
  removeUnusedAttachments
}))

app.use('/api', createDiscoveryRouter({
  database,
  authAccess,
  users,
  getOnlineAccountIds
}))


// ================================
// HTTP API
// ================================

// GIPHY: ключ хранится только на сервере; клиент получает только публичные данные GIF.
app.get('/api/gifs/search', async (req, res) => {
  const account = authAccess.getRequestAccount(req)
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

// ================================
// ================================
// API КАНАЛОВ
// ================================

const port = Number(process.env.PORT || 3001)

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Spirit server 1.0.0 is running at http://localhost:${port}`)
})
