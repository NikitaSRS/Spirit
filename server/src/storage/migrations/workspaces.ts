import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type {
  Account,
  Attachment,
  Channel,
  ChannelSticker,
  ChannelCategory,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  ChatMessage,
  DirectMessage
} from '../../types.js'

export const LEGACY_WORKSPACE_ID = 'legacy-workspace'
export const CURRENT_DATABASE_SCHEMA_VERSION = 1

type LegacyData = {
  schemaVersion?: number
  accounts?: Account[]
  channels?: Channel[]
  categories?: ChannelCategory[]
  workspaces?: Workspace[]
  workspaceMembers?: WorkspaceMember[]
  workspaceInvites?: WorkspaceInvite[]
  messages?: ChatMessage[]
  directMessages?: DirectMessage[]
  attachments?: Attachment[]
  stickers?: ChannelSticker[]
  [key: string]: unknown
}

const fallbackCategories: Array<Omit<ChannelCategory, 'workspaceId'> & { workspaceId?: string }> = [
  { id: 'community', name: 'Общение', order: 0 },
  { id: 'games', name: 'Игры', order: 1 },
  { id: 'news', name: 'Новости', order: 2 },
  { id: 'moderation', name: 'Модерация', order: 3 },
  { id: 'misc', name: 'Разное', order: 4 }
]

function createMigrationBackup(sourceFile: string) {
  const directory = path.dirname(sourceFile)
  const extension = path.extname(sourceFile)
  const baseName = path.basename(sourceFile, extension)
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupPath = path.join(
    directory,
    `${baseName}.before-workspaces-${timestamp}-${randomUUID().slice(0, 8)}${extension || '.json'}`
  )

  fs.copyFileSync(sourceFile, backupPath, fs.constants.COPYFILE_EXCL)
  return backupPath
}

/**
 * Converts the single-server database to the first workspace-aware schema.
 * The migration is guarded by schemaVersion and preserves every existing entity ID.
 */
export function migrateWorkspaceData(source: LegacyData, sourceFile?: string): LegacyData {
  if (typeof source.schemaVersion === 'number' &&
      source.schemaVersion >= CURRENT_DATABASE_SCHEMA_VERSION) {
    return source
  }

  if (sourceFile && fs.existsSync(sourceFile)) {
    createMigrationBackup(sourceFile)
  }

  const accounts = Array.isArray(source.accounts) ? source.accounts : []
  const channels = Array.isArray(source.channels) ? source.channels : []
  const categories = Array.isArray(source.categories)
    ? source.categories
    : fallbackCategories
  const now = new Date().toISOString()

  const owner = accounts.find(account =>
    account.email?.toLowerCase() === 'admin@admin.com'
  ) || accounts[0]

  const legacyWorkspace: Workspace = {
    id: LEGACY_WORKSPACE_ID,
    name: 'Основное пространство',
    description: 'Пространство, перенесённое из предыдущей версии Spirit',
    icon: null,
    ownerId: owner?.id || null,
    createdAt: now
  }

  const existingWorkspaces = Array.isArray(source.workspaces)
    ? source.workspaces.filter(workspace => workspace && typeof workspace.id === 'string')
    : []

  const workspaces = existingWorkspaces.length > 0
    ? existingWorkspaces
    : [legacyWorkspace]

  const targetWorkspaceId = workspaces.some(workspace =>
    workspace.id === LEGACY_WORKSPACE_ID
  )
    ? LEGACY_WORKSPACE_ID
    : workspaces[0].id

  const workspaceMembers = Array.isArray(source.workspaceMembers)
    ? [...source.workspaceMembers]
    : []

  for (const account of accounts) {
    const exists = workspaceMembers.some(member =>
      member.workspaceId === targetWorkspaceId && member.accountId === account.id
    )
    if (!exists) {
      workspaceMembers.push({
        id: `${targetWorkspaceId}:${account.id}`,
        workspaceId: targetWorkspaceId,
        accountId: account.id,
        joinedAt: now
      })
    }
  }

  const migratedCategories: ChannelCategory[] = categories.map(category => ({
    ...category,
    workspaceId: category.workspaceId || targetWorkspaceId
  }))

  const migratedChannels: Channel[] = channels.map(channel => ({
    ...channel,
    workspaceId: channel.workspaceId || targetWorkspaceId
  }))

  return {
    ...source,
    schemaVersion: CURRENT_DATABASE_SCHEMA_VERSION,
    workspaces,
    workspaceMembers,
    workspaceInvites: Array.isArray(source.workspaceInvites)
      ? source.workspaceInvites
      : [],
    categories: migratedCategories,
    channels: migratedChannels
  }
}
