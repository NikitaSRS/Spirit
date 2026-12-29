import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const LEGACY_WORKSPACE_ID = 'legacy-workspace'
export const CURRENT_DATABASE_SCHEMA_VERSION = 1

type LegacyAccount = {
  id?: string
  email?: string
}

type LegacyData = Record<string, any> & {
  schemaVersion?: number
  accounts?: LegacyAccount[]
  channels?: Array<Record<string, any>>
  categories?: Array<Record<string, any>>
  workspaces?: Array<Record<string, any>>
  workspaceMembers?: Array<Record<string, any>>
  workspaceInvites?: Array<Record<string, any>>
}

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
export function migrateWorkspaceData(
  source: LegacyData,
  sourceFile?: string
): LegacyData {
  if (source.schemaVersion !== undefined &&
      source.schemaVersion >= CURRENT_DATABASE_SCHEMA_VERSION) {
    return source
  }

  if (sourceFile && fs.existsSync(sourceFile)) {
    createMigrationBackup(sourceFile)
  }

  const accounts = Array.isArray(source.accounts) ? source.accounts : []
  const channels = Array.isArray(source.channels) ? source.channels : []
  const categories = Array.isArray(source.categories) ? source.categories : []
  const now = new Date().toISOString()

  const owner = accounts.find(account =>
    account.email?.toLowerCase() === 'admin@admin.com'
  ) || accounts[0]

  const workspace = {
    id: LEGACY_WORKSPACE_ID,
    name: 'Основное пространство',
    description: 'Пространство, перенесённое из предыдущей версии Spirit',
    icon: null,
    ownerId: owner?.id || null,
    createdAt: now
  }

  const existingWorkspaces = Array.isArray(source.workspaces)
    ? source.workspaces.filter(item => item && typeof item.id === 'string')
    : []

  const workspaces = existingWorkspaces.length > 0
    ? existingWorkspaces
    : [workspace]

  const targetWorkspaceId = workspaces.some(item => item.id === LEGACY_WORKSPACE_ID)
    ? LEGACY_WORKSPACE_ID
    : workspaces[0].id

  const workspaceMembers = Array.isArray(source.workspaceMembers)
    ? [...source.workspaceMembers]
    : []

  for (const account of accounts) {
    if (typeof account.id !== 'string') continue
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

  const migratedCategories = categories.map(category => ({
    ...category,
    workspaceId: typeof category.workspaceId === 'string'
      ? category.workspaceId
      : targetWorkspaceId
  }))

  const migratedChannels = channels.map(channel => ({
    ...channel,
    workspaceId: typeof channel.workspaceId === 'string'
      ? channel.workspaceId
      : targetWorkspaceId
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
