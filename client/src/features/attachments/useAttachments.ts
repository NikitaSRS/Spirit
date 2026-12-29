import { useRef, useState } from 'react'
import type { DragEvent, RefObject } from 'react'
import type { Socket } from 'socket.io-client'
import type {
  MessageAttachment, SavedGif, ChannelSticker, AttachmentHistoryItem,
  DmUser, DirectMessage
} from '../../types.js'
import { searchGifsRequest, uploadMediaAttachment, fetchMediaBlob } from '../../services/media.js'
import { loadAttachmentHistoryRequest } from '../../services/attachments.js'

type UseAttachmentsOptions = {
  serverUrl: string
  activeChannel: string
  activeDmUser: DmUser | null
  isDmOpen: boolean
  socket: Socket | null
  connected: boolean
  addDmMessage: (message: DirectMessage) => void
  refreshDmData: () => void | Promise<void>
  unreadDividerRef: RefObject<HTMLDivElement | null>
  messagesContainerRef: RefObject<HTMLElement | null>
}

export function useAttachments({
  serverUrl, activeChannel, activeDmUser, isDmOpen, socket, connected,
  addDmMessage, refreshDmData, unreadDividerRef, messagesContainerRef
}: UseAttachmentsOptions) {
  const [showAttachmentHistory, setShowAttachmentHistory] = useState(false)
  const [attachmentHistoryScope, setAttachmentHistoryScope] = useState<'channels' | 'dms'>('channels')
  const [attachmentHistory, setAttachmentHistory] = useState<AttachmentHistoryItem[]>([])
  const [attachmentHistoryLoading, setAttachmentHistoryLoading] = useState(false)
  const [attachmentHistoryError, setAttachmentHistoryError] = useState('')
  const [pendingFiles, setPendingFiles] = useState<MessageAttachment[]>([])
  const [showGifPicker, setShowGifPicker] = useState(false)
  const [showStickerPicker, setShowStickerPicker] = useState(false)
  const [channelStickers, setChannelStickers] = useState<ChannelSticker[]>([])
  const [stickersLoading, setStickersLoading] = useState(false)
  const [stickerUploading, setStickerUploading] = useState(false)
  const stickerInputRef = useRef<HTMLInputElement | null>(null)
  const [gifQuery, setGifQuery] = useState('')
  const [gifResults, setGifResults] = useState<Array<{ id: string; title: string; previewUrl: string; originalUrl: string }>>([])
  const [gifLoading, setGifLoading] = useState(false)
  const [gifTab, setGifTab] = useState<'search' | 'saved'>('search')
  const [savedGifs, setSavedGifs] = useState<SavedGif[]>([])
  const [savedGifsLoading, setSavedGifsLoading] = useState(false)
  const [savingGifIds, setSavingGifIds] = useState<string[]>([])
  const [savingGiphyIds, setSavingGiphyIds] = useState<string[]>([])
  const composerInputRef = useRef<HTMLInputElement | null>(null)
  const [imageViewer, setImageViewer] = useState<{ images: MessageAttachment[]; index: number } | null>(null)
  const [uploadingFiles, setUploadingFiles] = useState(false)
  const [isDragActive, setIsDragActive] = useState(false)
  const dragDepthRef = useRef(0)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function loadAttachmentHistory(scope: 'channels' | 'dms') {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAttachmentHistoryScope(scope)
    setShowAttachmentHistory(true)
    setAttachmentHistoryLoading(true)
    setAttachmentHistoryError('')
    try {
      const items = await loadAttachmentHistoryRequest(serverUrl, token, scope)
      setAttachmentHistory(items)
    } catch (error) {
      setAttachmentHistoryError(error instanceof Error ? error.message : 'Ошибка загрузки истории')
      setAttachmentHistory([])
    } finally {
      setAttachmentHistoryLoading(false)
    }
  }

  function openHistoryAttachment(item: AttachmentHistoryItem) {
    if (item.mimeType.startsWith('image/')) {
      setImageViewer({ images: [item], index: 0 })
      setShowAttachmentHistory(false)
      return
    }
    void downloadAttachment(item)
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    if (!event.dataTransfer.types.includes('Files')) return
    dragDepthRef.current += 1
    setIsDragActive(true)
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    if (event.dataTransfer.types.includes('Files')) event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDragActive(false)
  }

  function handleFileDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    dragDepthRef.current = 0
    setIsDragActive(false)
    if (event.dataTransfer.files.length) void uploadSelectedFiles(event.dataTransfer.files)
  }

  async function uploadSelectedFiles(files: FileList | File[]) {
    const targetType = isDmOpen ? 'dm' : 'channel'
    const targetId = isDmOpen ? activeDmUser?.id : activeChannel
    if (!targetId || uploadingFiles) return
    const selected = Array.from(files)
    if (!selected.length) return
    if (selected.length + pendingFiles.length > 10) {
      window.alert('К одному сообщению можно прикрепить не более 10 файлов'); return
    }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setUploadingFiles(true)
    try {
      const uploaded: MessageAttachment[] = []
      for (const file of selected) {
        try {
          const attachment = await uploadMediaAttachment(
            serverUrl, token, file, targetType, targetId, file.name, file.type || 'application/octet-stream'
          )
          uploaded.push(attachment)
        } catch (error) {
          throw new Error(error instanceof Error ? error.message : `Не удалось загрузить ${file.name}`)
        }
      }
      setPendingFiles(prev => [...prev, ...uploaded])
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка загрузки файла')
    } finally {
      setUploadingFiles(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
      window.requestAnimationFrame(() => composerInputRef.current?.focus())
    }
  }

  async function downloadAttachment(file: MessageAttachment) {
    const token = localStorage.getItem('spirit-token') || ''
    try {
      const blob = await fetchMediaBlob(serverUrl, token, file.url)
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = file.originalName
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка скачивания файла')
    }
  }

  function scrollToLatestAttachment(_attachmentId: string) {
    if (unreadDividerRef.current) return
    const container = messagesContainerRef.current
    if (!container) return
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (messagesContainerRef.current === container && !unreadDividerRef.current) {
          container.scrollTop = container.scrollHeight
        }
      })
    })
  }

  async function searchGifs() {
    const query = gifQuery.trim()
    if (query.length < 2) return
    setGifLoading(true)
    try {
      const token = localStorage.getItem('spirit-token')
      if (!token) return
      setGifResults(await searchGifsRequest(serverUrl, token, query))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка поиска GIF')
    } finally {
      setGifLoading(false)
    }
  }

  async function loadSavedGifs() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setSavedGifsLoading(true)
    try {
      const response = await fetch(serverUrl + '/api/me/saved-gifs', { headers: { Authorization: 'Bearer ' + token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить коллекцию GIF')
      setSavedGifs(Array.isArray(data.gifs) ? data.gifs : [])
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка загрузки коллекции GIF')
    } finally {
      setSavedGifsLoading(false)
    }
  }

  async function saveGifAttachment(attachmentId: string) {
    const token = localStorage.getItem('spirit-token')
    if (!token || savingGifIds.includes(attachmentId)) return
    setSavingGifIds(current => [...current, attachmentId])
    try {
      const response = await fetch(`${serverUrl}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить GIF')
      await loadSavedGifs()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка сохранения GIF')
    } finally {
      setSavingGifIds(current => current.filter(id => id !== attachmentId))
    }
  }

  async function toggleMessageGifFavorite(attachmentId: string) {
    if (savingGifIds.includes(attachmentId)) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setSavingGifIds(current => [...current, attachmentId])
    try {
      const response = await fetch(serverUrl + '/api/me/saved-gifs', { headers: { Authorization: 'Bearer ' + token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось проверить избранное')
      const isSaved = Array.isArray(data.gifs) && data.gifs.some((gif: SavedGif) => gif.id === attachmentId)
      setSavedGifs(Array.isArray(data.gifs) ? data.gifs : [])
      if (isSaved) {
        const removeResponse = await fetch(`${serverUrl}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
          method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
        })
        const removeData = await removeResponse.json()
        if (!removeResponse.ok) throw new Error(removeData.error || 'Не удалось убрать GIF из избранного')
        setSavedGifs(current => current.filter(gif => gif.id !== attachmentId))
      } else {
        const saveResponse = await fetch(`${serverUrl}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
          method: 'POST', headers: { Authorization: 'Bearer ' + token }
        })
        const saveData = await saveResponse.json()
        if (!saveResponse.ok) throw new Error(saveData.error || 'Не удалось сохранить GIF')
        await loadSavedGifs()
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка изменения избранного')
    } finally {
      setSavingGifIds(current => current.filter(id => id !== attachmentId))
    }
  }

  async function removeSavedGif(attachmentId: string) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const response = await fetch(`${serverUrl}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить GIF')
      setSavedGifs(current => current.filter(gif => gif.id !== attachmentId))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления GIF')
    }
  }

  async function loadChannelStickers(channelId: string = activeChannel) {
    const token = localStorage.getItem('spirit-token')
    if (!token || !channelId) return
    setStickersLoading(true)
    try {
      const response = await fetch(serverUrl + '/api/channels/' + encodeURIComponent(channelId) + '/stickers', { headers: { Authorization: 'Bearer ' + token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить стикеры')
      setChannelStickers(Array.isArray(data.stickers) ? data.stickers : [])
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка загрузки стикеров') }
    finally { setStickersLoading(false) }
  }

  async function addChannelSticker(file: File) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    if (!activeChannel) { window.alert('Сначала выбери канал.'); return }
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) { window.alert('Поддерживаются PNG, JPG, WebP и GIF.'); return }
    if (file.size > 5 * 1024 * 1024) { window.alert('Размер стикера не должен превышать 5 МБ.'); return }
    setStickerUploading(true)
    try {
      const attachment = await uploadMediaAttachment(serverUrl, token, file, 'channel', activeChannel, file.name, file.type)
      const response = await fetch(serverUrl + '/api/channels/' + encodeURIComponent(activeChannel) + '/stickers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ attachmentId: attachment.id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось добавить стикер')
      await loadChannelStickers(activeChannel)
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка добавления стикера') }
    finally { setStickerUploading(false); if (stickerInputRef.current) stickerInputRef.current.value = '' }
  }

  async function deleteChannelSticker(sticker: ChannelSticker) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    if (!window.confirm('Удалить стикер «' + sticker.name + '» из канала?')) return
    try {
      const response = await fetch(serverUrl + '/api/channels/' + encodeURIComponent(sticker.channelId) + '/stickers/' + encodeURIComponent(sticker.id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить стикер')
      setChannelStickers(current => current.filter(item => item.id !== sticker.id))
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка удаления стикера') }
  }

  async function sendChannelSticker(sticker: ChannelSticker) {
    const token = localStorage.getItem('spirit-token')
    const targetType = isDmOpen ? 'dm' : 'channel'
    const targetId = isDmOpen ? activeDmUser?.id : activeChannel
    if (!token || !targetId) return
    setUploadingFiles(true)
    try {
      if (!isDmOpen && (!socket || !connected)) throw new Error('Нет соединения с сервером')
      const blob = await fetchMediaBlob(serverUrl, token, sticker.attachment.url)
      const attachment = await uploadMediaAttachment(
        serverUrl, token, blob, targetType, targetId,
        'sticker-' + sticker.attachment.originalName, sticker.attachment.mimeType
      )
      await sendUploadedGif(attachment, targetType, targetId)
      setShowStickerPicker(false)
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка отправки стикера') }
    finally { setUploadingFiles(false) }
  }

  async function sendUploadedGif(attachment: MessageAttachment, targetType: 'channel' | 'dm', targetId: string) {
    const token = localStorage.getItem('spirit-token')
    if (!token) throw new Error('Необходима авторизация')
    if (targetType === 'dm') {
      const recipient = activeDmUser
      if (!recipient || recipient.id !== targetId) throw new Error('Личный чат уже изменился. Выбери GIF ещё раз.')
      const response = await fetch(`${serverUrl}/api/dms/${encodeURIComponent(targetId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ text: '', replyToMessageId: null, attachmentIds: [attachment.id] })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить GIF')
      addDmMessage(data.message)
      refreshDmData()
    } else {
      if (!socket || !connected) throw new Error('Нет соединения с сервером')
      socket.emit('chat:send', { text: '', channel: targetId, replyToMessageId: null, attachmentIds: [attachment.id] })
    }
    setShowGifPicker(false)
    setGifResults([])
    setGifQuery('')
  }

  async function uploadGifBlob(blob: Blob, token: string, targetType: 'channel' | 'dm', targetId: string, filename: string) {
    if (blob.size > 25 * 1024 * 1024) throw new Error('GIF превышает лимит 25 МБ')
    return uploadMediaAttachment(serverUrl, token, blob, targetType, targetId, filename, 'image/gif')
  }

  async function toggleSearchGifFavorite(gif: { id: string; title: string; originalUrl: string }) {
    if (savingGiphyIds.includes(gif.id)) return
    setSavingGiphyIds(current => [...current, gif.id])
    try {
      const existing = savedGifs.find(item => item.originalName === 'giphy-' + gif.id + '.gif')
      if (existing) await removeSavedGif(existing.id)
      else await selectGif(gif, true)
    } finally {
      setSavingGiphyIds(current => current.filter(id => id !== gif.id))
    }
  }

  async function selectSavedGif(gif: SavedGif) {
    const token = localStorage.getItem('spirit-token')
    const targetType = isDmOpen ? 'dm' : 'channel'
    const targetId = isDmOpen ? activeDmUser?.id : activeChannel
    if (!token || !targetId) return
    setUploadingFiles(true)
    try {
      const gifResponse = await fetch(serverUrl + gif.url, { headers: { Authorization: 'Bearer ' + token } })
      if (!gifResponse.ok) throw new Error('Не удалось получить сохранённый GIF')
      const blob = await gifResponse.blob()
      const attachment = await uploadGifBlob(blob, token, targetType, targetId, 'saved-gif-' + Date.now() + '.gif')
      await sendUploadedGif(attachment, targetType, targetId)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка отправки GIF')
    } finally {
      setUploadingFiles(false)
    }
  }

  async function selectGif(gif: { id: string; title: string; originalUrl: string }, saveOnly = false) {
    const token = localStorage.getItem('spirit-token')
    const targetType = isDmOpen ? 'dm' : 'channel'
    const targetId = isDmOpen ? activeDmUser?.id : activeChannel
    if (!token || !targetId) return
    setUploadingFiles(true)
    try {
      const gifResponse = await fetch(gif.originalUrl)
      if (!gifResponse.ok) throw new Error('Не удалось загрузить GIF из GIPHY')
      const blob = await gifResponse.blob()
      const attachment = await uploadGifBlob(blob, token, targetType, targetId, 'giphy-' + gif.id + '.gif')
      if (saveOnly) await saveGifAttachment(attachment.id)
      else await sendUploadedGif(attachment, targetType, targetId)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка добавления GIF')
    } finally {
      setUploadingFiles(false)
    }
  }

  return {
    showAttachmentHistory, setShowAttachmentHistory, attachmentHistoryScope, attachmentHistory,
    attachmentHistoryLoading, attachmentHistoryError, pendingFiles, setPendingFiles,
    showGifPicker, setShowGifPicker, showStickerPicker, setShowStickerPicker,
    channelStickers, stickersLoading, stickerUploading, stickerInputRef,
    gifQuery, setGifQuery, gifResults, gifLoading, gifTab, setGifTab,
    savedGifs, savedGifsLoading, savingGifIds, savingGiphyIds,
    composerInputRef, imageViewer, setImageViewer, uploadingFiles,
    isDragActive, fileInputRef, loadAttachmentHistory, openHistoryAttachment,
    handleDragEnter, handleDragOver, handleDragLeave, handleFileDrop,
    uploadSelectedFiles, downloadAttachment, scrollToLatestAttachment,
    searchGifs, loadSavedGifs, saveGifAttachment, toggleMessageGifFavorite,
    removeSavedGif, loadChannelStickers, addChannelSticker, deleteChannelSticker,
    sendChannelSticker, sendUploadedGif, toggleSearchGifFavorite, selectSavedGif, selectGif
  }
}
