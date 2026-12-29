import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { defaultNotificationSettings, type Account, type Channel, type ChatMessage, type Database, type DirectMessage } from '../types.js'

const dataDir = path.join(process.cwd(), 'server', 'data')
const dataFile = path.join(dataDir, 'spirit.json')

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const ADMIN_EMAIL = 'admin@admin.com'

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

export const database: Database = loadDatabase()

export function saveDatabase() {
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2))
}
