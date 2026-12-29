import type { Channel, ChannelCategory } from '../../types.js'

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

export async function loadChannelsRequest(
  serverUrl: string,
  token: string
): Promise<{ channels: Channel[]; categories: ChannelCategory[] }> {
  const data = await channelRequest<{
    channels?: Channel[]
    categories?: ChannelCategory[]
  }>(serverUrl, token, '/api/channels', {}, 'Не удалось загрузить каналы')
  return {
    channels: Array.isArray(data.channels) ? data.channels : [],
    categories: Array.isArray(data.categories) ? data.categories : []
  }
}

export async function createChannelRequest(
  serverUrl: string,
  token: string,
  name: string,
  categoryId: string | null
): Promise<{ channels: Channel[]; channel: Channel }> {
  const data = await channelRequest<{ channels?: Channel[]; channel: Channel }>(
    serverUrl,
    token,
    '/api/channels',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, categoryId }) },
    'Не удалось создать канал'
  )
  return { channels: Array.isArray(data.channels) ? data.channels : [], channel: data.channel }
}

export async function updateChannelRequest(
  serverUrl: string,
  token: string,
  channelId: string,
  updates: { name: string; description: string; categoryId: string | null }
): Promise<{ channels: Channel[]; channel: Channel }> {
  const data = await channelRequest<{ channels?: Channel[]; channel: Channel }>(
    serverUrl,
    token,
    `/api/channels/${encodeURIComponent(channelId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    },
    'Не удалось сохранить канал'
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

export async function createChannelCategoryRequest(
  serverUrl: string,
  token: string,
  name: string
): Promise<ChannelCategory[]> {
  const data = await channelRequest<{ categories?: ChannelCategory[] }>(
    serverUrl,
    token,
    '/api/channel-categories',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) },
    'Не удалось создать категорию'
  )
  return Array.isArray(data.categories) ? data.categories : []
}

export async function renameChannelCategoryRequest(
  serverUrl: string,
  token: string,
  categoryId: string,
  name: string
): Promise<ChannelCategory[]> {
  const data = await channelRequest<{ categories?: ChannelCategory[] }>(
    serverUrl,
    token,
    `/api/channel-categories/${encodeURIComponent(categoryId)}`,
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) },
    'Не удалось переименовать категорию'
  )
  return Array.isArray(data.categories) ? data.categories : []
}

export async function deleteChannelCategoryRequest(
  serverUrl: string,
  token: string,
  categoryId: string,
  moveToCategoryId: string | null
): Promise<{ categories: ChannelCategory[]; channels: Channel[] }> {
  const data = await channelRequest<{
    categories?: ChannelCategory[]
    channels?: Channel[]
  }>(
    serverUrl,
    token,
    `/api/channel-categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moveToCategoryId })
    },
    'Не удалось удалить категорию'
  )
  return {
    categories: Array.isArray(data.categories) ? data.categories : [],
    channels: Array.isArray(data.channels) ? data.channels : []
  }
}
