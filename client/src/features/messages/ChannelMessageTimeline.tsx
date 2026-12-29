import { Fragment, type ReactNode } from 'react'
import AvatarImage from '../../components/AvatarImage.js'
import ReactionList from '../../components/ReactionList.js'
import MessageContextMenu from '../../components/MessageContextMenu.js'
import { isEmojiOnly } from '../../utils/message.js'
import { reactionEmojis, messageActionStyle } from '../../utils/messageConfig.js'
import type { AppearanceSettings, ChatMessage, MessageAttachment, MessageReply } from '../../types.js'

type MessageProfile = {
  id?: string
  name: string
  serverName?: string
  color?: string
  avatarUrl?: string
}

type Props = {
  messages: ChatMessage[]
  unreadMessageId: string | null
  myId: string
  serverUrl: string
  appearanceSettings: AppearanceSettings
  unreadDividerRef: { current: HTMLDivElement | null }
  getProfile: (accountId?: string) => MessageProfile | undefined
  editingChannelId: string | null
  editDraft: string
  setEditDraft: (value: string) => void
  saveChannelEdit: (messageId: string) => void
  cancelEdit: () => void
  renderAttachments: (attachments: MessageAttachment[] | undefined) => ReactNode
  toggleChannelReaction: (message: ChatMessage, emoji: string) => void
  setReplyTo: (reply: MessageReply | null) => void
  openMessageMenu: string | null
  setOpenMessageMenu: (value: string | null) => void
  togglePinnedMessage: (message: ChatMessage) => void
  startEditChannel: (message: ChatMessage) => void
  deleteChannelMessage: (message: ChatMessage) => void
}

export default function ChannelMessageTimeline({
  messages, unreadMessageId, myId, serverUrl, appearanceSettings, unreadDividerRef,
  getProfile, editingChannelId, editDraft, setEditDraft, saveChannelEdit, cancelEdit,
  renderAttachments, toggleChannelReaction, setReplyTo, openMessageMenu, setOpenMessageMenu,
  togglePinnedMessage, startEditChannel, deleteChannelMessage
}: Props) {
  return (
    <>
      {messages.map((message, index) => {
        const isGroupedMessage = appearanceSettings.groupMessages && index > 0 && Boolean(message.authorId) && messages[index - 1].authorId === message.authorId
        return (
          <Fragment key={message.id || index}>
            {message.id === unreadMessageId && (
              <div className="unread-divider" ref={unreadDividerRef}><span>Новые сообщения</span></div>
            )}
            <article
              className={`message ${message.system ? 'system-message' : ''} ${isGroupedMessage ? 'message-grouped' : ''}`}
              data-message-id={message.id}
            >
              <AvatarImage
                serverUrl={serverUrl}
                url={getProfile(message.authorId)?.avatarUrl}
                token={localStorage.getItem('spirit-token') || ''}
                fallback={getProfile(message.authorId)?.serverName || getProfile(message.authorId)?.name || message.user}
                className="avatar message-avatar"
              />

              <div className="message-body">
                {message.replyTo && (
                  <div style={{
                    marginBottom: 7, padding: '7px 10px', borderLeft: '3px solid #9c82ff',
                    background: 'rgba(156,130,255,0.08)', borderRadius: 5, fontSize: 12
                  }}>
                    <b style={{ color: '#b9a7ff' }}>{message.replyTo.user}</b>
                    <div style={{ color: '#aaa0bd', marginTop: 3 }}>{message.replyTo.text}</div>
                  </div>
                )}
                <div className="message-meta">
                  <b>{getProfile(message.authorId)?.serverName || getProfile(message.authorId)?.name || message.user}</b>
                  {message.pinnedAt && <small className="message-pinned-label">📌 Закреплено</small>}
                  <time>{message.time}</time>
                </div>

                {editingChannelId === message.id ? (
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <input
                      value={editDraft}
                      onChange={event => setEditDraft(event.target.value)}
                      maxLength={2000}
                      autoFocus
                      style={{
                        flex: 1, minWidth: 0, background: '#211d30', color: '#eee9ff',
                        border: '1px solid #9c82ff', borderRadius: 6, padding: 7
                      }}
                    />
                    <button type="button" onClick={() => saveChannelEdit(message.id)}>Сохранить</button>
                    <button type="button" onClick={cancelEdit}>Отмена</button>
                  </div>
                ) : (
                  <>
                    {message.text && <p className={isEmojiOnly(message.text) ? 'message-emoji-only' : undefined}>{message.text}</p>}
                    {renderAttachments(message.attachments)}
                    {message.editedAt && <small style={{ color: '#8e88a6', fontSize: 10 }}>изменено</small>}
                  </>
                )}

                {!message.system && (
                  <ReactionList
                    reactions={message.reactions}
                    myId={myId}
                    onReact={emoji => toggleChannelReaction(message, emoji)}
                  />
                )}

                {!message.system && editingChannelId !== message.id && (
                  <div className="message-inline-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo({ messageId: message.id, user: message.user, text: message.text })
                        setOpenMessageMenu(null)
                      }}
                      title="Ответить"
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 6px', border: '1px solid transparent', borderRadius: 6, background: 'transparent', color: '#9188a8', cursor: 'pointer', fontSize: 10, fontWeight: 500, opacity: 0.78 }}
                    >
                      <span style={{ fontSize: 15 }}>↩</span>
                      Ответить
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenMessageMenu(openMessageMenu === `channel:${message.id}` ? null : `channel:${message.id}`)}
                      title="Действия с сообщением"
                      style={{
                        background: 'transparent', color: '#9188a8', border: '1px solid transparent',
                        borderRadius: 6, padding: '1px 5px', cursor: 'pointer', fontSize: 16,
                        lineHeight: 1.2, opacity: 0.72
                      }}
                    >⋯</button>

                    {openMessageMenu === `channel:${message.id}` && (
                      <MessageContextMenu
                        reactionEmojis={reactionEmojis}
                        onReact={emoji => toggleChannelReaction(message, emoji)}
                        onClose={() => setOpenMessageMenu(null)}
                      >
                        <button type="button" onClick={() => togglePinnedMessage(message)} style={messageActionStyle}>
                          {message.pinnedAt ? 'Открепить сообщение' : 'Закрепить сообщение'}
                        </button>
                        {message.authorId === myId && (
                          <>
                            <button type="button" onClick={() => { startEditChannel(message); setOpenMessageMenu(null) }} style={messageActionStyle}>
                              Изменить
                            </button>
                            <button type="button" onClick={() => { deleteChannelMessage(message); setOpenMessageMenu(null) }} style={messageActionStyle}>
                              Удалить
                            </button>
                          </>
                        )}
                      </MessageContextMenu>
                    )}
                  </div>
                )}
              </div>
            </article>
          </Fragment>
        )
      })}
    </>
  )
}
