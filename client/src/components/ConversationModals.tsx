import { X } from 'lucide-react'
import ImageViewer from './ImageViewer.js'
import PinnedMessagesModal from './PinnedMessagesModal.js'
import type { AttachmentHistoryItem, ChatMessage, MessageAttachment } from '../types.js'

type ImageViewerState = { images: MessageAttachment[]; index: number } | null

type Props = {
  showAttachmentHistory: boolean
  setShowAttachmentHistory: (value: boolean) => void
  attachmentHistoryScope: 'channels' | 'dms'
  attachmentHistory: AttachmentHistoryItem[]
  attachmentHistoryLoading: boolean
  attachmentHistoryError: string
  loadAttachmentHistory: (scope: 'channels' | 'dms') => void | Promise<void>
  openHistoryAttachment: (item: AttachmentHistoryItem) => void
  showPinnedMessages: boolean
  viewMode: string
  messages: ChatMessage[]
  channelName: string
  onClosePinned: () => void
  onOpenPinned: (message: ChatMessage) => void
  imageViewer: ImageViewerState
  setImageViewer: (value: ImageViewerState | ((current: ImageViewerState) => ImageViewerState)) => void
  downloadAttachment: (attachment: MessageAttachment) => void | Promise<void>
  serverUrl: string
  token: string
}

export default function ConversationModals({
  showAttachmentHistory, setShowAttachmentHistory, attachmentHistoryScope, attachmentHistory,
  attachmentHistoryLoading, attachmentHistoryError, loadAttachmentHistory, openHistoryAttachment,
  showPinnedMessages, viewMode, messages, channelName, onClosePinned, onOpenPinned,
  imageViewer, setImageViewer, downloadAttachment, serverUrl, token
}: Props) {
  return (
    <>
      {showAttachmentHistory && (
        <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="История вложений" onMouseDown={event => { if (event.target === event.currentTarget) setShowAttachmentHistory(false) }}>
          <section className="search-modal">
            <div className="search-modal-header">
              <div><b>📎 История вложений</b><small>{attachmentHistoryScope === 'channels' ? 'Файлы из каналов сервера' : 'Файлы из твоих личных диалогов'}</small></div>
              <button type="button" className="icon-button" onClick={() => setShowAttachmentHistory(false)} title="Закрыть"><X size={18} /></button>
            </div>
            <div className="search-filters">
              <button type="button" className="search-filter-reset" onClick={() => void loadAttachmentHistory('channels')}>Каналы</button>
              <button type="button" className="search-filter-reset" onClick={() => void loadAttachmentHistory('dms')}>Личные сообщения</button>
            </div>
            {attachmentHistoryLoading && <p className="search-feedback">Загружаем вложения…</p>}
            {attachmentHistoryError && <p className="search-feedback error">{attachmentHistoryError}</p>}
            {!attachmentHistoryLoading && !attachmentHistoryError && attachmentHistory.length === 0 && <p className="search-feedback">Вложений пока нет.</p>}
            <div className="search-results">
              {attachmentHistory.map(item => (
                <button type="button" className="search-result" key={item.id + '-' + item.messageId} onClick={() => openHistoryAttachment(item)}>
                  <span className="search-result-meta">{attachmentHistoryScope === 'channels' ? '#' + item.channelName : item.otherUserName} · {item.authorName} · {item.createdAt ? new Date(item.createdAt).toLocaleString('ru-RU') : ''}</span>
                  <span className="search-result-text">{item.mimeType.startsWith('image/') ? '🖼️ ' : '📎 '}{item.originalName} · {(item.size / 1024 / 1024).toFixed(2)} МБ</span>
                  {item.messageText && <span className="search-result-time">{item.messageText}</span>}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {showPinnedMessages && viewMode === 'server' && (
        <PinnedMessagesModal messages={messages} channelName={channelName} onClose={onClosePinned} onOpen={onOpenPinned} />
      )}
      {imageViewer && (
        <ImageViewer
          images={imageViewer.images}
          index={imageViewer.index}
          onClose={() => setImageViewer(null)}
          onMove={direction => setImageViewer(current => current
            ? { ...current, index: (current.index + direction + current.images.length) % current.images.length }
            : null)}
          onDownload={downloadAttachment}
          serverUrl={serverUrl}
          token={token}
        />
      )}
    </>
  )
}
