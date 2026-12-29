import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  defaultChannelCategories,
  defaultNotificationSettings,
  type Account,
  type Channel,
  type ChannelCategory,
  type ChatMessage,
  type Database,
  type DirectMessage
} from '../types.js'
import { LEGACY_WORKSPACE_ID, migrateWorkspaceData } from './migrations/workspaces.js'

const dataDir = path.join(process.cwd(), 'server', 'data')
const dataFile = path.join(dataDir, 'spirit.json')

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const ADMIN_EMAIL = 'admin@admin.com'

const defaultChannels: Channel[] = [
  {
    id: 'general',
    workspaceId: LEGACY_WORKSPACE_ID,
    name: 'общий',
    createdAt: new Date().toISOString(),
    categoryId: 'community',
    order: 0
  },
  {
    id: 'games',
    workspaceId: LEGACY_WORKSPACE_ID,
    name: 'игры',
    createdAt: new Date().toISOString(),
    categoryId: 'games',
    order: 0
  },
  {
    id: 'memes',
    workspaceId: LEGACY_WORKSPACE_ID,
    name: 'мемы',
    createdAt: new Date().toISOString(),
    categoryId: 'misc',
    order: 0
  }
]

function createDefaultCategories(): ChannelCategory[] {
  return defaultChannelCategories.map(category => ({
    ...category,
    workspaceId: LEGACY_WORKSPACE_ID
  }))
}

function createEmptyDatabaseData() {
  return {
    accounts: [],
    channels: defaultChannels,
    categories: createDefaultCategories(),
    messages: [],
    directMessages: [],
    attachments: [],
    stickers: []
  }
}

function loadDatabase(): Database {
  try {
    const rawData = fs.existsSync(dataFile)
      ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
      : createEmptyDatabaseData()

    const data = migrateWorkspaceData(rawData, fs.existsSync(dataFile) ? dataFile : undefined)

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

    const storedCategories = Array.isArray(data.categories)
      ? data.categories
      : createDefaultCategories()

    const validWorkspaceIds = (data.workspaces || []).map((workspace: { id: string }) => workspace.id)

    const categories: ChannelCategory[] = storedCategories
      .filter((category: { id?: unknown; name?: unknown; workspaceId?: unknown }) =>
        typeof category.id === 'string' &&
        typeof category.name === 'string' &&
        typeof category.workspaceId === 'string' &&
        validWorkspaceIds.includes(category.workspaceId)
      )
      .map((category: { id: string; workspaceId: string; name: string; order?: number }, index: number) => ({
        id: category.id,
        workspaceId: category.workspaceId,
        name: category.name,
        order: Number.isFinite(category.order) ? category.order : index
      }))

    const validCategoryIds = categories.map(category => category.id)
    const storedChannels: Channel[] =
      Array.isArray(data.channels) && data.channels.length > 0
        ? data.channels
        : defaultChannels

    const channels: Channel[] = storedChannels
      .filter(channel =>
        typeof channel.workspaceId === 'string' &&
        validWorkspaceIds.includes(channel.workspaceId)
      )
      .map((channel, index) => {
        const legacyCategoryId = channel.id === 'games'
          ? 'games'
          : channel.id === 'general'
            ? 'community'
            : 'misc'
        const categoryId = typeof channel.categoryId === 'string' &&
          validCategoryIds.includes(channel.categoryId) &&
          categories.some(category =>
            category.id === channel.categoryId && category.workspaceId === channel.workspaceId
          )
          ? channel.categoryId
          : validCategoryIds.includes(legacyCategoryId) &&
            categories.some(category =>
              category.id === legacyCategoryId && category.workspaceId === channel.workspaceId
            )
            ? legacyCategoryId
            : null

        return {
          ...channel,
          categoryId,
          order: Number.isFinite(channel.order) ? channel.order : index
        }
      })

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
      schemaVersion: data.schemaVersion || 1,
      accounts,
      workspaces: Array.isArray(data.workspaces) ? data.workspaces : [],
      workspaceMembers: Array.isArray(data.workspaceMembers) ? data.workspaceMembers : [],
      workspaceInvites: Array.isArray(data.workspaceInvites) ? data.workspaceInvites : [],
      messages,
      channels,
      categories,
      directMessages,
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
      stickers: Array.isArray(data.stickers) ? data.stickers : []
    }
  } catch (error) {
    console.error('Failed to load Spirit database:', error)
    throw error
  }
}

export const database: Database = loadDatabase()

export function saveDatabase() {
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2))
}
