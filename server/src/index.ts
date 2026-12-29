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
import fs from 'node:fs'
import path from 'node:path'
import { database, saveDatabase } from './storage/jsonDatabase.js'
import { createAuthAccess } from './middleware/auth.js'
import { createAttachmentService } from './services/attachments.js'
import { createProfileRouter } from './routes/profile.js'
import { createChannelRouter } from './routes/channels.js'
import { createDirectMessageRouter } from './routes/directMessages.js'
import { createMediaRouter } from './routes/media.js'
import { createDiscoveryRouter } from './routes/discovery.js'
import { createSocketRuntime } from './socket/runtime.js'
import { createAuthRouter } from './routes/auth.js'
import { createGiphyRouter } from './routes/giphy.js'

const authAccess = createAuthAccess(database)
const { removeUnusedAttachments, getMessageAttachments } = createAttachmentService(database, saveDatabase)

const app = express()

app.use(cors({ origin: true }))
app.use(express.json())

// ================================
// БАЗА ДАННЫХ
// ================================

saveDatabase()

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

app.use('/api', createAuthRouter({ database, saveDatabase }))
app.use('/api', createGiphyRouter({ authAccess }))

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

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'Spirit',
    version: '1.0.0'
  })
})

// ================================
const port = Number(process.env.PORT || 3001)

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`Spirit server 1.0.0 is running at http://localhost:${port}`)
})
