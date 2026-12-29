import type { Dispatch, FormEvent, SetStateAction } from 'react'
import AttachmentImage from '../../components/AttachmentImage.js'
import { BookmarkPlus } from 'lucide-react'
import type { ChatMessage, MessageAttachment, SavedGif, MessageReply, DmUser, PresenceUser, Channel, UserRole, ViewMode } from '../../types.js'

type AppActionsOptions = {
  serverUrl: string
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  setOpenMessageMenu: Dispatch<SetStateAction<string | null>>
  saveProfileRequest: (event: FormEvent<HTMLFormElement>, drafts: { name: string; bio: string; customStatus: string }) => Promise<boolean>
  profileNameDraft: string
  profileBioDraft: string
  profileStatusDraft: string
  setShowProfileSettings: Dispatch<SetStateAction<boolean>>
  setPendingFiles: Dispatch<SetStateAction<MessageAttachment[]>>
  setReplyTo: Dispatch<SetStateAction<MessageReply | null>>
  setSelectedUserCard: Dispatch<SetStateAction<DmUser | null>>
  setUsers: Dispatch<SetStateAction<PresenceUser[]>>
  setChannels: Dispatch<SetStateAction<Channel[]>>
  resetRuntime: () => void
  resetAuthState: () => void
  resetDirectMessages: () => void
  setDmSearch: Dispatch<SetStateAction<string>>
  setShowNewMessage: Dispatch<SetStateAction<boolean>>
  setRole: Dispatch<SetStateAction<UserRole>>
  setActiveChannel: Dispatch<SetStateAction<string>>
  setViewMode: Dispatch<SetStateAction<ViewMode>>
  cancelEdit: () => void
  setImageViewer: Dispatch<SetStateAction<{ images: MessageAttachment[]; index: number } | null>>
  scrollToLatestAttachment: (attachmentId: string) => void
  savedGifs: SavedGif[]
  savingGifIds: string[]
  toggleMessageGifFavorite: (attachmentId: string) => void | Promise<void>
  downloadAttachment: (attachment: MessageAttachment) => void | Promise<void>
}

export function useAppActions(options: AppActionsOptions) {
  const {
    serverUrl, setMessages, setOpenMessageMenu,
    saveProfileRequest, profileNameDraft, profileBioDraft, profileStatusDraft,
    setShowProfileSettings, setPendingFiles, setReplyTo, setSelectedUserCard,
    setUsers, setChannels, resetRuntime, resetAuthState,
    resetDirectMessages, setDmSearch, setShowNewMessage, setRole,
    setActiveChannel, setViewMode, cancelEdit,
    setImageViewer, scrollToLatestAttachment, savedGifs, savingGifIds,
    toggleMessageGifFavorite, downloadAttachment
  } = options

  async function togglePinnedMessage(message: ChatMessage) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const response = await fetch(`${serverUrl}/api/messages/${encodeURIComponent(message.id)}/pin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pinned: !message.pinnedAt })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить закрепление')
      setMessages((prev: ChatMessage[]) => prev.map((item: ChatMessage) => item.id === data.message.id ? data.message : item))
      setOpenMessageMenu(null)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка закрепления')
    }
  }


  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    const saved = await saveProfileRequest(event, {
      name: profileNameDraft,
      bio: profileBioDraft,
      customStatus: profileStatusDraft
    })
    if (saved) setShowProfileSettings(false)
  }


  function renderAttachments(attachments: MessageAttachment[] | undefined) {
    if (!attachments?.length) return null
    const images = attachments.filter(file => file.mimeType.startsWith('image/'))
    return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      {attachments.map(file => {
        const url = `${serverUrl}${file.url}`
        const token = localStorage.getItem('spirit-token') || ''
        const isImage = file.mimeType.startsWith('image/')
        const isSticker = file.originalName.startsWith('sticker-')
        return isImage ? (
          file.mimeType === 'image/gif' ? (
            <div key={file.id} className="message-gif-wrap">
              <button type="button" onClick={() => setImageViewer({ images, index: images.findIndex(image => image.id === file.id) })}
                aria-label="Открыть GIF" className="message-gif-attachment"
                style={{ display: 'inline-block', width: 'fit-content', maxWidth: '100%', padding: 0, border: 0, borderRadius: 0, background: 'transparent', cursor: 'zoom-in', textAlign: 'left', verticalAlign: 'top' }}>
                <AttachmentImage url={url} token={token} alt="GIF" large onLoad={() => scrollToLatestAttachment(file.id)} />
              </button>
              <button type="button" className={`message-gif-save ${savedGifs.some((gif: SavedGif) => gif.id === file.id) ? 'is-saved' : ''}`} onClick={() => void toggleMessageGifFavorite(file.id)}
                disabled={savingGifIds.includes(file.id)} title={savedGifs.some((gif: SavedGif) => gif.id === file.id) ? "Убрать из избранного" : "Сохранить в мои GIF"} aria-label={savedGifs.some((gif: SavedGif) => gif.id === file.id) ? "Убрать GIF из избранного" : "Сохранить GIF"}>
                {savingGifIds.includes(file.id) ? '…' : savedGifs.some((gif: SavedGif) => gif.id === file.id) ? '★' : <BookmarkPlus size={15} />}
              </button>
            </div>
          ) : (
            <div key={file.id} className={`message-gif-wrap ${isSticker ? "message-sticker-wrap" : ""}`}>
              <button type="button" onClick={() => setImageViewer({ images, index: images.findIndex(image => image.id === file.id) })}
                aria-label={isSticker ? "Открыть стикер" : `Открыть изображение ${file.originalName}`} className="message-gif-attachment"
                style={{ display: 'block', width: 'fit-content', maxWidth: '100%', padding: 0, border: 0, borderRadius: 0, background: 'transparent', cursor: 'zoom-in', textAlign: 'left' }}>
                <AttachmentImage url={url} token={token} alt={file.originalName} large onLoad={() => scrollToLatestAttachment(file.id)} />
              </button>
            </div>
          )
        ) : (
          <button key={file.id} type="button" onClick={() => void downloadAttachment(file)}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5, maxWidth: 220,
              padding: 8, border: '1px solid rgba(156,130,255,0.28)', borderRadius: 8,
              background: 'rgba(156,130,255,0.07)', color: '#c9bcff', cursor: 'pointer', textAlign: 'left', fontSize: 12 }}>
            <span style={{ fontSize: 22 }}>📎</span>
            <span style={{ overflowWrap: 'anywhere' }}>{file.originalName}</span>
            <small style={{ color: '#9187aa' }}>{(file.size / 1024 / 1024).toFixed(2)} МБ · скачать</small>
          </button>
        )
      })}
    </div>
  }


  function logout() {
    setPendingFiles([])
    setReplyTo(null)
    setOpenMessageMenu(null)
    localStorage.removeItem('spirit-token')
    localStorage.removeItem('spirit-name')

    resetRuntime()
    resetAuthState()
    setSelectedUserCard(null)
    setMessages([])
    setUsers([])
    setChannels([])
    resetDirectMessages()
    setDmSearch('')
    setShowNewMessage(false)
    setRole('member')
    setActiveChannel('general')
    setViewMode('server')
    cancelEdit()
  }

  return { togglePinnedMessage, saveProfile, renderAttachments, logout }
}
