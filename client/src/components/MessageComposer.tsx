import type { FormEvent, RefObject } from 'react'
import { Plus, Send, Smile } from 'lucide-react'
import AttachmentImage from './AttachmentImage.js'
import GifPicker from './GifPicker.js'
import StickerPicker from './StickerPicker.js'
import type { ChannelSticker, DmUser, MessageAttachment, MessageReply, SavedGif, ViewMode } from '../types.js'
import type { GiphySearchResult } from '../services/media.js'
import { composerEmojis, messageActionStyle } from '../utils/messageConfig.js'

type Props = {
  viewMode: ViewMode
  isDmOpen: boolean
  activeDmUser: DmUser | null
  channelName: string
  serverUrl: string
  token: string
  connected: boolean
  draft: string
  dmDraft: string
  setDmDraft: (value: string | ((previous: string) => string)) => void
  setDraft: (value: string) => void
  onDmDraftChange: (value: string) => void
  onSendChannel: (event: FormEvent<HTMLFormElement>) => void
  onSendDm: (event: FormEvent<HTMLFormElement>) => void
  pendingFiles: MessageAttachment[]
  setPendingFiles: (updater: (previous: MessageAttachment[]) => MessageAttachment[]) => void
  uploadingFiles: boolean
  onUploadFiles: (files: FileList) => void | Promise<void>
  onAddChannelSticker: (file: File) => void | Promise<void>
  fileInputRef: RefObject<HTMLInputElement | null>
  stickerInputRef: RefObject<HTMLInputElement | null>
  composerInputRef: RefObject<HTMLInputElement | null>
  replyTo: MessageReply | null
  setReplyTo: (reply: MessageReply | null) => void
  showEmojiPicker: boolean
  setShowEmojiPicker: (value: boolean | ((previous: boolean) => boolean)) => void
  showGifPicker: boolean
  setShowGifPicker: (value: boolean | ((previous: boolean) => boolean)) => void
  showStickerPicker: boolean
  setShowStickerPicker: (value: boolean | ((previous: boolean) => boolean)) => void
  gifTab: 'search' | 'saved'
  setGifTab: (tab: 'search' | 'saved') => void
  gifQuery: string
  setGifQuery: (query: string) => void
  gifResults: GiphySearchResult[]
  gifLoading: boolean
  savedGifs: SavedGif[]
  savedGifsLoading: boolean
  savingGiphyIds: string[]
  onSearchGifs: () => void | Promise<void>
  onLoadSavedGifs: () => void | Promise<void>
  onSelectGif: (gif: GiphySearchResult) => void | Promise<void>
  onToggleGifFavorite: (gif: GiphySearchResult) => void | Promise<void>
  onSelectSavedGif: (gif: SavedGif) => void | Promise<void>
  onRemoveSavedGif: (id: string) => void | Promise<void>
  channelStickers: ChannelSticker[]
  stickersLoading: boolean
  stickerUploading: boolean
  onLoadStickers: () => void | Promise<void>
  onSendSticker: (sticker: ChannelSticker) => void | Promise<void>
  onDeleteSticker: (sticker: ChannelSticker) => void | Promise<void>
}

export default function MessageComposer(props: Props) {
  const {
    viewMode, isDmOpen, activeDmUser, channelName, serverUrl, token, connected,
    draft, dmDraft, setDmDraft, setDraft, onDmDraftChange, onSendChannel, onSendDm,
    pendingFiles, setPendingFiles, uploadingFiles, onUploadFiles, onAddChannelSticker,
    fileInputRef, stickerInputRef, composerInputRef, replyTo, setReplyTo,
    showEmojiPicker, setShowEmojiPicker, showGifPicker, setShowGifPicker,
    showStickerPicker, setShowStickerPicker, gifTab, setGifTab, gifQuery, setGifQuery,
    gifResults, gifLoading, savedGifs, savedGifsLoading, savingGiphyIds,
    onSearchGifs, onLoadSavedGifs, onSelectGif, onToggleGifFavorite, onSelectSavedGif,
    onRemoveSavedGif, channelStickers, stickersLoading, stickerUploading,
    onLoadStickers, onSendSticker, onDeleteSticker
  } = props

  if (viewMode === 'whatsNew') return null

  const canCompose = isDmOpen || viewMode === 'server'

  const appendEmoji = (emoji: string) => {
    if (isDmOpen) setDmDraft(value => value + emoji)
    else setDraft(draft + emoji)
    setShowEmojiPicker(false)
    composerInputRef.current?.focus()
  }

  const replyPreview = replyTo && (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
      padding: '9px 12px', marginBottom: 8,
      background: 'rgba(156,130,255,0.09)', borderLeft: '3px solid #9c82ff', borderRadius: 7
    }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: '#b9a7ff', fontSize: 12, fontWeight: 600 }}>Ответ для: {replyTo.user}</div>
        <div style={{ color: '#aaa0bd', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {replyTo.text}
        </div>
      </div>
      <button type="button" onClick={() => setReplyTo(null)} title="Отменить ответ" style={messageActionStyle}>✕</button>
    </div>
  )

  return (
    <div className="composer-wrap">
      {pendingFiles.length > 0 && <div className="pending-attachments">
        {pendingFiles.map(file => <div className="pending-attachment" key={file.id}>
          {file.mimeType.startsWith('image/') ? (
            <AttachmentImage url={serverUrl + file.url} token={token} alt={file.originalName} />
          ) : <span className="pending-file-icon">📎</span>}
          <span className="pending-file-name" title={file.originalName}>{file.originalName}</span>
          <button type="button" aria-label={`Убрать ${file.originalName}`} title="Убрать файл"
            onClick={() => setPendingFiles(previous => previous.filter(item => item.id !== file.id))}>×</button>
        </div>)}
      </div>}
      {uploadingFiles && <div className="upload-status">Загружаем файлы…</div>}
      <input ref={stickerInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" style={{ display: 'none' }}
        onChange={event => { const file = event.target.files?.[0]; if (file) void onAddChannelSticker(file) }} />
      <input ref={fileInputRef} type="file" multiple accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.zip,.docx,.xlsx,.pptx"
        style={{ display: 'none' }} onChange={event => { if (event.target.files) void onUploadFiles(event.target.files) }} />

      {canCompose && <>
      {replyPreview}

      {showEmojiPicker && <div className="emoji-picker" role="dialog" aria-label="Выбор эмодзи">
        <div className="emoji-picker-heading"><b>Эмодзи</b>
          <button type="button" onClick={() => setShowEmojiPicker(false)} aria-label="Закрыть выбор эмодзи">×</button>
        </div>
        <div className="emoji-picker-grid">
          {composerEmojis.map((emoji, index) => <button type="button" key={emoji + index}
            onMouseDown={event => event.preventDefault()} onClick={() => appendEmoji(emoji)}
            aria-label={`Добавить эмодзи ${emoji}`}>{emoji}</button>)}
        </div>
      </div>}

      {showStickerPicker && <StickerPicker
        channelName={channelName} stickers={channelStickers} loading={stickersLoading}
        uploading={stickerUploading} serverUrl={serverUrl} token={token}
        onClose={() => setShowStickerPicker(false)} onAdd={() => stickerInputRef.current?.click()}
        onSend={onSendSticker} onDelete={onDeleteSticker}
      />}

      {showGifPicker && <GifPicker
        tab={gifTab} onTabChange={setGifTab} query={gifQuery} onQueryChange={setGifQuery}
        results={gifResults} loading={gifLoading} savedGifs={savedGifs} savedLoading={savedGifsLoading}
        uploading={uploadingFiles} savingGiphyIds={savingGiphyIds} serverUrl={serverUrl} token={token}
        onClose={() => setShowGifPicker(false)} onSearch={onSearchGifs} onLoadSaved={onLoadSavedGifs}
        onSelect={onSelectGif} onToggleFavorite={onToggleGifFavorite}
        onSelectSaved={onSelectSavedGif} onRemoveSaved={onRemoveSavedGif}
      />}

      <form className="composer" onSubmit={isDmOpen ? onSendDm : onSendChannel}>
        <button type="button" className="composer-plus" title="Прикрепить файл" disabled={uploadingFiles}
          onClick={() => fileInputRef.current?.click()}><Plus size={20} /></button>
        <input ref={composerInputRef} value={isDmOpen ? dmDraft : draft}
          onChange={event => isDmOpen ? onDmDraftChange(event.target.value) : setDraft(event.target.value)}
          placeholder={isDmOpen ? `Написать ${activeDmUser?.name}...` : `Написать в #${channelName}...`}
          maxLength={2000} />
        <button type="button" className={`icon-button composer-tool ${showEmojiPicker ? 'active' : ''}`}
          title="Выбрать эмодзи" aria-label="Выбрать эмодзи" aria-expanded={showEmojiPicker}
          onClick={() => setShowEmojiPicker(value => !value)}><Smile size={19} /></button>
        <button type="button" className={`icon-button composer-tool ${showGifPicker ? 'active' : ''}`}
          title="Найти GIF" aria-label="Найти GIF" aria-expanded={showGifPicker}
          onClick={() => { setShowGifPicker(value => !value); setShowEmojiPicker(false); setGifTab('search') }}>GIF</button>
        <button type="button" className={`icon-button composer-tool ${showStickerPicker ? 'active' : ''}`}
          title="Стикеры канала" aria-label="Стикеры канала" aria-expanded={showStickerPicker}
          onClick={() => {
            setShowStickerPicker(value => !value); setShowGifPicker(false); setShowEmojiPicker(false)
            void onLoadStickers()
          }}>✦</button>
        <button className="send-button" type="submit"
          disabled={(!(isDmOpen ? dmDraft : draft).trim() && pendingFiles.length === 0) || !connected || uploadingFiles}
          title="Отправить"><Send size={18} /></button>
      </form>

      <div className="composer-foot">
        <span><kbd>Enter</kbd> чтобы отправить</span>
        <span>Будь добр к своим ✦</span>
      </div>
      </>}
    </div>
  )
}
