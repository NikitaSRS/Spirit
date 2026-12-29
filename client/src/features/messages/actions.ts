import type { Socket } from 'socket.io-client'
import type { ChatMessage, DirectMessage, MessageAttachment } from '../../types.js'

async function requestMessageAction<T>(
  serverUrl: string,
  token: string,
  path: string,
  options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> },
  fallback: string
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

export async function sendDirectMessageRequest(
  serverUrl: string,
  token: string,
  recipientId: string,
  payload: { text: string; replyToMessageId: string | null; attachmentIds: string[] }
): Promise<DirectMessage> {
  const data = await requestMessageAction<{ message: DirectMessage }>(
    serverUrl,
    token,
    `/api/dms/${encodeURIComponent(recipientId)}`,
    { method: 'POST', headers: jsonHeaders, body: JSON.stringify(payload) },
    'Не удалось отправить сообщение'
  )
  return data.message
}

export async function editChannelMessageRequest(
  serverUrl: string,
  token: string,
  messageId: string,
  text: string
): Promise<ChatMessage> {
  const data = await requestMessageAction<{ message: ChatMessage }>(
    serverUrl,
    token,
    `/api/messages/${encodeURIComponent(messageId)}`,
    { method: 'PATCH', headers: jsonHeaders, body: JSON.stringify({ text }) },
    'Не удалось изменить сообщение'
  )
  return data.message
}

export async function editDirectMessageRequest(
  serverUrl: string,
  token: string,
  recipientId: string,
  messageId: string,
  text: string
): Promise<DirectMessage> {
  const data = await requestMessageAction<{ message: DirectMessage }>(
    serverUrl,
    token,
    `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}`,
    { method: 'PATCH', headers: jsonHeaders, body: JSON.stringify({ text }) },
    'Не удалось изменить сообщение'
  )
  return data.message
}

export async function deleteChannelMessageRequest(
  serverUrl: string,
  token: string,
  messageId: string
): Promise<void> {
  await requestMessageAction<unknown>(
    serverUrl,
    token,
    `/api/messages/${encodeURIComponent(messageId)}`,
    { method: 'DELETE' },
    'Не удалось удалить сообщение'
  )
}

export async function deleteDirectMessageRequest(
  serverUrl: string,
  token: string,
  recipientId: string,
  messageId: string
): Promise<void> {
  await requestMessageAction<unknown>(
    serverUrl,
    token,
    `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}`,
    { method: 'DELETE' },
    'Не удалось удалить сообщение'
  )
}

export async function toggleChannelReactionRequest(
  serverUrl: string,
  token: string,
  messageId: string,
  emoji: string
): Promise<ChatMessage> {
  const data = await requestMessageAction<{ message: ChatMessage }>(
    serverUrl,
    token,
    `/api/messages/${encodeURIComponent(messageId)}/reactions`,
    { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ emoji }) },
    'Не удалось поставить реакцию'
  )
  return data.message
}

export async function toggleDirectMessageReactionRequest(
  serverUrl: string,
  token: string,
  recipientId: string,
  messageId: string,
  emoji: string
): Promise<DirectMessage> {
  const data = await requestMessageAction<{ message: DirectMessage }>(
    serverUrl,
    token,
    `/api/dms/${encodeURIComponent(recipientId)}/${encodeURIComponent(messageId)}/reactions`,
    { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ emoji }) },
    'Не удалось поставить реакцию'
  )
  return data.message
}

export async function sendChannelMessage(
  socket: Socket,
  channelId: string,
  text: string,
  replyToMessageId: string | null,
  attachments: MessageAttachment[]
) {
  socket.emit('chat:send', {
    text,
    channel: channelId,
    replyToMessageId,
    attachmentIds: attachments.map(file => file.id)
  })
}
