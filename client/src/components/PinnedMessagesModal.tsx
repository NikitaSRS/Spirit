import type { ChatMessage } from '../types.js'

type PinnedMessagesModalProps = {
  messages: ChatMessage[]
  channelName: string
  onClose: () => void
  onOpen: (message: ChatMessage) => void
}

export default function PinnedMessagesModal({ messages, channelName, onClose, onOpen }: PinnedMessagesModalProps) {
  const pinnedMessages = messages
    .filter(message => message.pinnedAt)
    .sort((a, b) => Date.parse(b.pinnedAt || '') - Date.parse(a.pinnedAt || ''))

  return (
    <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Закреплённые сообщения" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <section className="search-modal">
        <div className="search-modal-header">
          <div><b>📌 Закреплённые сообщения</b><small>Канал #{channelName}</small></div>
          <button type="button" className="icon-button" onClick={onClose} title="Закрыть"><span aria-hidden="true">×</span></button>
        </div>
        <div className="search-results">
          {pinnedMessages.map(message => (
            <button type="button" className="search-result" key={message.id} onClick={() => onOpen(message)}>
              <span className="search-result-meta">{message.user} · {message.time}</span>
              <span className="search-result-text">{message.text || 'Вложение'}</span>
            </button>
          ))}
          {pinnedMessages.length === 0 && <p className="search-feedback">В этом канале пока нет закреплённых сообщений.</p>}
        </div>
      </section>
    </div>
  )
}
