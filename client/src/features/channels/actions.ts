import type { Channel } from '../../types.js'

async function channelRequest<T>(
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

export async function loadChannelsRequest(serverUrl: string, token: string): Promise<Channel[]> {
  const data = await channelRequest<{ channels?: Channel[] }>(
    serverUrl, token, '/api/channels', {}, 'Не удалось загрузить каналы'
  )
  return Array.isArray(data.channels) ? data.channels : []
}

export async function createChannelRequest(
  serverUrl: string,
  token: string,
  name: string
): Promise<{ channels: Channel[]; channel: Channel }> {
  const data = await channelRequest<{ channels?: Channel[]; channel: Channel }>(
    serverUrl,
    token,
    '/api/channels',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) },
    'Не удалось создать канал'
  )
  return { channels: Array.isArray(data.channels) ? data.channels : [], channel: data.channel }
}

export async function deleteChannelRequest(
  serverUrl: string,
  token: string,
  channelId: string
): Promise<Channel[]> {
  const data = await channelRequest<{ channels?: Channel[] }>(
    serverUrl,
    token,
    `/api/channels/${encodeURIComponent(channelId)}`,
    { method: 'DELETE' },
    'Не удалось удалить канал'
  )
  return Array.isArray(data.channels) ? data.channels : []
}
