import type { SearchResult } from '../types.js'

export type MessageSearchParams = {
  q: string
  scope: 'channels' | 'dms'
  channelId?: string
  userId?: string
  authorId?: string
  dateFrom?: string
  dateTo?: string
}

export async function searchMessagesRequest(
  serverUrl: string,
  token: string,
  search: MessageSearchParams
): Promise<SearchResult[]> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value) params.set(key, value)
  }

  const response = await fetch(`${serverUrl}/api/search?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить поиск')
  return Array.isArray(data.results) ? data.results as SearchResult[] : []
}
