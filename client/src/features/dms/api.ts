import type { DmConversation, DmUser, DirectMessage } from '../../types.js'

async function requestDm<T>(
  serverUrl: string,
  token: string,
  path: string,
  options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {},
  fallback = 'Не удалось выполнить операцию с личными сообщениями'
): Promise<T> {
  const response = await fetch(serverUrl + path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`
    }
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || fallback)
  return data as T
}

const jsonHeaders = { 'Content-Type': 'application/json' }

export async function loadDmUsersRequest(serverUrl: string, token: string): Promise<DmUser[]> {
  const data = await requestDm<{ users?: DmUser[] }>(
    serverUrl, token, '/api/users', {}, 'Не удалось загрузить пользователей'
  )
  return Array.isArray(data.users) ? data.users : []
}

export async function loadDmConversationsRequest(serverUrl: string, token: string): Promise<DmConversation[]> {
  const data = await requestDm<{ conversations?: DmConversation[] }>(
    serverUrl, token, '/api/dms', {}, 'Не удалось загрузить диалоги'
  )
  return Array.isArray(data.conversations) ? data.conversations : []
}

export async function loadUnreadMessagesRequest(serverUrl: string, token: string): Promise<Record<string, number>> {
  const data = await requestDm<{ unread?: Record<string, number> }>(
    serverUrl, token, '/api/dms/unread', {}, 'Не удалось загрузить непрочитанные сообщения'
  )
  return data.unread && typeof data.unread === 'object' ? data.unread : {}
}

export async function loadDirectMessagesRequest(serverUrl: string, token: string, userId: string): Promise<DirectMessage[]> {
  const data = await requestDm<{ messages?: DirectMessage[] }>(
    serverUrl, token, `/api/dms/${encodeURIComponent(userId)}`, {}, 'Не удалось открыть диалог'
  )
  return Array.isArray(data.messages) ? data.messages : []
}

export async function markDirectMessagesReadRequest(serverUrl: string, token: string, userId: string): Promise<void> {
  const response = await fetch(
    `${serverUrl}/api/dms/${encodeURIComponent(userId)}/read`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
  )
  if (!response.ok) {
    const data = await response.json()
    throw new Error(data.error || 'Не удалось отметить сообщения прочитанными')
  }
}

export async function sendDirectMessageRequest(
  serverUrl: string,
  token: string,
  recipientId: string,
  payload: { text: string; replyToMessageId: string | null; attachmentIds: string[] }
): Promise<DirectMessage> {
  const data = await requestDm<{ message: DirectMessage }>(
    serverUrl, token, `/api/dms/${encodeURIComponent(recipientId)}`,
    { method: 'POST', headers: jsonHeaders, body: JSON.stringify(payload) },
    'Не удалось отправить сообщение'
  )
  return data.message
}

export async function editDirectMessageRequest(
  serverUrl: string, token: string, recipientId: string, messageId: string, text: string
): Promise<DirectMessage> {
  const data = await requestDm<{ message: DirectMessage }>(
    serverUrl, token, `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}`,
    { method: 'PATCH', headers: jsonHeaders, body: JSON.stringify({ text }) },
    'Не удалось изменить сообщение'
  )
  return data.message
}

export async function deleteDirectMessageRequest(
  serverUrl: string, token: string, recipientId: string, messageId: string
): Promise<void> {
  await requestDm<unknown>(
    serverUrl, token, `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}`,
    { method: 'DELETE' }, 'Не удалось удалить сообщение'
  )
}

export async function toggleDirectMessageReactionRequest(
  serverUrl: string, token: string, recipientId: string, messageId: string, emoji: string
): Promise<DirectMessage> {
  const data = await requestDm<{ message: DirectMessage }>(
    serverUrl, token, `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}/reactions`,
    { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ emoji }) },
    'Не удалось поставить реакцию'
  )
  return data.message
}
