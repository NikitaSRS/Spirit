import type { AttachmentHistoryItem } from '../types.js'

export async function loadAttachmentHistoryRequest(
  serverUrl: string,
  token: string,
  scope: 'channels' | 'dms'
): Promise<AttachmentHistoryItem[]> {
  const response = await fetch(
    `${serverUrl}/api/attachment-history?scope=${scope}`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || 'Не удалось загрузить историю вложений')
  }
  return Array.isArray(data.items) ? data.items as AttachmentHistoryItem[] : []
}
