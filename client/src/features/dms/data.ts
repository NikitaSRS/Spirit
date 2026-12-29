import type { DmConversation, DmUser, DirectMessage } from '../../types.js'

async function getDmData<T>(
  serverUrl: string,
  token: string,
  path: string,
  fallback: string
): Promise<T> {
  const response = await fetch(serverUrl + path, {
    headers: { Authorization: `Bearer ${token}` }
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || fallback)
  return data as T
}

export async function loadDmUsersRequest(serverUrl: string, token: string): Promise<DmUser[]> {
  const data = await getDmData<{ users?: DmUser[] }>(
    serverUrl, token, '/api/users', 'Не удалось загрузить пользователей'
  )
  return Array.isArray(data.users) ? data.users : []
}

export async function loadDmConversationsRequest(
  serverUrl: string,
  token: string
): Promise<DmConversation[]> {
  const data = await getDmData<{ conversations?: DmConversation[] }>(
    serverUrl, token, '/api/dms', 'Не удалось загрузить диалоги'
  )
  return Array.isArray(data.conversations) ? data.conversations : []
}

export async function loadUnreadMessagesRequest(
  serverUrl: string,
  token: string
): Promise<Record<string, number>> {
  const data = await getDmData<{ unread?: Record<string, number> }>(
    serverUrl, token, '/api/dms/unread', 'Не удалось загрузить непрочитанные сообщения'
  )
  return data.unread && typeof data.unread === 'object' ? data.unread : {}
}

export async function loadDirectMessagesRequest(
  serverUrl: string,
  token: string,
  userId: string
): Promise<DirectMessage[]> {
  const data = await getDmData<{ messages?: DirectMessage[] }>(
    serverUrl,
    token,
    `/api/dms/${encodeURIComponent(userId)}`,
    'Не удалось открыть диалог'
  )
  return Array.isArray(data.messages) ? data.messages : []
}

export async function markDirectMessagesReadRequest(
  serverUrl: string,
  token: string,
  userId: string
): Promise<void> {
  const response = await fetch(
    `${serverUrl}/api/dms/${encodeURIComponent(userId)}/read`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
  )
  if (!response.ok) {
    const data = await response.json()
    throw new Error(data.error || 'Не удалось отметить сообщения прочитанными')
  }
}
