import type { Account, Database, WorkspaceMember } from '../types.js'

/**
 * Claims the unowned legacy workspace for the first account created after
 * an empty installation is initialized. The synchronous mutation is atomic
 * within Node's single event loop.
 */
export function claimUnownedLegacyWorkspace(database: Database, account: Account) {
  const workspace = database.workspaces.find(item => item.id === 'legacy-workspace')
  if (!workspace || workspace.ownerId || database.workspaceMembers.some(
    member => member.workspaceId === workspace.id
  )) {
    return false
  }

  workspace.ownerId = account.id
  const member: WorkspaceMember = {
    id: `${workspace.id}:${account.id}`,
    workspaceId: workspace.id,
    accountId: account.id,
    joinedAt: new Date().toISOString()
  }
  database.workspaceMembers.push(member)
  return true
}
