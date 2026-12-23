import type { MessageAttachment } from '../types.js'

export type GiphySearchResult = {
  id: string
  title: string
  previewUrl: string
  originalUrl: string
}

export async function searchGifsRequest(
  serverUrl: string,
  token: string,
  query: string
): Promise<GiphySearchResult[]> {
  const response = await fetch(
    `${serverUrl}/api/gifs/search?q=${encodeURIComponent(query)}`,
    { headers: { Authorization: 'Bearer ' + token } }
  )
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось найти GIF')
  return Array.isArray(data.gifs) ? data.gifs as GiphySearchResult[] : []
}

export async function uploadMediaAttachment(
  serverUrl: string,
  token: string,
  blob: Blob,
  targetType: 'channel' | 'dm',
  targetId: string,
  filename: string,
  mimeType: string
): Promise<MessageAttachment> {
  const response = await fetch(serverUrl + '/api/uploads', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': mimeType || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(filename),
      'X-Spirit-Target-Type': targetType,
      'X-Spirit-Target-Id': targetId
    },
    body: blob
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось загрузить вложение')
  return data.attachment as MessageAttachment
}

export async function fetchMediaBlob(
  serverUrl: string,
  token: string,
  path: string
): Promise<Blob> {
  const response = await fetch(serverUrl + path, {
    headers: { Authorization: 'Bearer ' + token }
  })
  if (!response.ok) throw new Error('Не удалось загрузить вложение')
  return response.blob()
}
