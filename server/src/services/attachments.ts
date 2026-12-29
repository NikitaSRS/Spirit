import { deleteStoredFile } from '../fileStorage.js'
import type { Attachment, Database, MessageAttachment } from '../types.js'

export function createAttachmentService(database: Database, saveDatabase: () => void) {
  async function removeUnusedAttachments(attachmentIds: string[]) {
    const uniqueIds = [...new Set(attachmentIds)]
    const stillReferenced = new Set([
      ...database.messages.flatMap(message => (message.attachments || []).map(file => file.id)),
      ...database.directMessages.flatMap(message => (message.attachments || []).map(file => file.id)),
      ...database.accounts.flatMap(account => account.savedGifIds || [])
    ])
    const removable = database.attachments.filter(item =>
      uniqueIds.includes(item.id) && !stillReferenced.has(item.id)
    )
    if (!removable.length) return

    const removableIds = new Set(removable.map(item => item.id))
    database.attachments = database.attachments.filter(item => !removableIds.has(item.id))
    saveDatabase()

    await Promise.all(removable.map(async item => {
      try {
        await deleteStoredFile(item.storedName)
      } catch (error) {
        console.error('Не удалось удалить файл вложения:', item.id, error)
      }
    }))
  }

  function getMessageAttachments(
    ids: unknown,
    ownerId: string,
    targetType: 'channel' | 'dm',
    targetId: string
  ): MessageAttachment[] | null {
    if (ids === undefined || ids === null) return []
    if (!Array.isArray(ids) || ids.length > 10) return null

    const uniqueIds = [...new Set(ids.filter((id): id is string => typeof id === 'string'))]
    if (uniqueIds.length !== ids.length) return null

    const found = uniqueIds.map(id => database.attachments.find(item =>
      item.id === id && item.ownerId === ownerId && item.targetType === targetType && item.targetId === targetId
    ))

    if (found.some(item => !item)) return null
    return found.map(item => ({
      id: item!.id,
      originalName: item!.originalName,
      mimeType: item!.mimeType,
      size: item!.size,
      url: `/api/attachments/${item!.id}`
    }))
  }

  return { removeUnusedAttachments, getMessageAttachments }
}
