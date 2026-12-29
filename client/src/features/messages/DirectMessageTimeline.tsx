import { Fragment, type ReactNode } from 'react'
import AvatarImage from '../../components/AvatarImage.js'
import ReactionList from '../../components/ReactionList.js'
import MessageContextMenu from '../../components/MessageContextMenu.js'
import { isEmojiOnly } from '../../utils/message.js'
import { reactionEmojis, messageActionStyle } from '../../utils/messageConfig.js'
import type { AppearanceSettings, DirectMessage, MessageAttachment, MessageReply } from '../../types.js'

type MessageProfile = {
  id?: string
  name: string
  serverName?: string
  color?: string
  avatarUrl?: string
}

type Props = {
  messages: DirectMessage[]
  myId: string
  accountUsername: string
  name: string
  serverUrl: string
  appearanceSettings: AppearanceSettings
  unreadDividerRef: { current: HTMLDivElement | null }
  getProfile: (accountId?: string) => MessageProfile | undefined
  editingDmId: string | null
  editDraft: string
  setEditDraft: (value: string) => void
  setEditingDmId: (value: string | null) => void
  saveDmEdit: (message: DirectMessage) => void
  renderAttachments: (attachments: MessageAttachment[] | undefined) => ReactNode
  toggleDmReaction: (message: DirectMessage, emoji: string) => void
  setReplyTo: (reply: MessageReply | null) => void
  openMessageMenu: string | null
  setOpenMessageMenu: (value: string | null) => void
  startEditDm: (message: DirectMessage) => void
  deleteDmMessage: (message: DirectMessage) => void
}

export default function DirectMessageTimeline({
  messages, myId, accountUsername, name, serverUrl, appearanceSettings,
  unreadDividerRef, getProfile, editingDmId, editDraft, setEditDraft,
  setEditingDmId, saveDmEdit, renderAttachments, toggleDmReaction,
  setReplyTo, openMessageMenu, setOpenMessageMenu, startEditDm, deleteDmMessage
}: Props) {
  return (
    <>
      {messages.map((message, index) => {
        const isGroupedMessage = appearanceSettings.groupMessages && index > 0 && messages[index - 1].fromId === message.fromId
        const isMine = message.fromId === myId
        const showUnreadDivider = !isMine && !message.readAt && !messages.some((previous, previousIndex) =>
          previous.fromId !== myId && !previous.readAt && previousIndex < index
        )
        const sender = getProfile(message.fromId)

        return (
          <Fragment key={message.id}>
            {showUnreadDivider && (
              <div className="unread-divider" ref={unreadDividerRef}><span>Новые сообщения</span></div>
            )}
            <article className={`message ${isGroupedMessage ? "message-grouped" : ""}`} data-message-id={message.id}>
              <AvatarImage
                serverUrl={serverUrl}
                url={sender?.avatarUrl}
                token={localStorage.getItem('spirit-token') || ''}
                fallback={sender?.name || message.fromName}
                className="avatar message-avatar"
              />

              <div className="message-body">
                <div className="message-meta">
                  <b>{getProfile(message.fromId)?.name || message.fromName}</b>
                  <time>{message.time}</time>
                </div>
                {message.replyTo && (
                  <div style={{
                    display: 'flex', alignItems: 'stretch', gap: 9, marginTop: 7, marginBottom: 8,
                    padding: '8px 11px',
                    background: 'linear-gradient(90deg, rgba(156,130,255,0.13), rgba(156,130,255,0.045))',
                    border: '1px solid rgba(156,130,255,0.13)',
                    borderLeft: '3px solid #9c82ff', borderRadius: '4px 9px 9px 4px'
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: '#b9a7ff', fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                        ↩ {message.replyTo.user}
                      </div>
                      <div style={{
                        color: '#aaa0bd', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis',
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere'
                      }}>
                        {message.replyTo.text}
                      </div>
                    </div>
                  </div>
                )}

                {editingDmId === message.id ? (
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
                    <button onClick={() => saveDmEdit(message)} style={{
                      background: '#8b6cf0', color: '#ffffff', border: 'none', borderRadius: 7,
                      padding: '7px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap'
                    }}>Сохранить</button>
                    <button onClick={() => setEditingDmId(null)} style={{
                      background: '#302a43', color: '#eee9ff', border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 7, padding: '7px 12px', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap'
                    }}>Отмена</button>
                  </div>
                ) : (
                  <>
                    {message.text && <p className={isEmojiOnly(message.text) ? 'message-emoji-only' : undefined}>{message.text}</p>}
                    {renderAttachments(message.attachments)}
                    {message.editedAt && <small style={{ color: '#8e88a6', fontSize: 10 }}>изменено</small>}
                  </>
                )}

                <ReactionList
                  reactions={message.reactions}
                  myId={myId}
                  onReact={emoji => toggleDmReaction(message, emoji)}
                />

                {editingDmId !== message.id && (
                  <div className="message-inline-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo({ messageId: message.id, user: isMine ? (accountUsername || name) : message.fromName, text: message.text })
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
                      onClick={() => setOpenMessageMenu(openMessageMenu === `dm:${message.id}` ? null : `dm:${message.id}`)}
                      title="Действия с сообщением"
                      style={{
                        background: 'transparent', color: '#9188a8', border: '1px solid transparent',
                        borderRadius: 6, padding: '1px 5px', cursor: 'pointer', fontSize: 16,
                        lineHeight: 1.2, opacity: 0.72
                      }}
                    >⋯</button>

                    {openMessageMenu === `dm:${message.id}` && (
                      <MessageContextMenu
                        reactionEmojis={reactionEmojis}
                        onReact={emoji => toggleDmReaction(message, emoji)}
                        onClose={() => setOpenMessageMenu(null)}
                      >
                        {isMine && (
                          <>
                            <button type="button" onClick={() => { startEditDm(message); setOpenMessageMenu(null) }} style={messageActionStyle}>
                              Изменить
                            </button>
                            <button type="button" onClick={() => { deleteDmMessage(message); setOpenMessageMenu(null) }} style={messageActionStyle}>
                              Удалить
                            </button>
                          </>
                        )}
                      </MessageContextMenu>
                    )}
                  </div>
                )}

                {isMine && (
                  <small style={{ color: '#9b91b8', fontSize: 10 }}>
                    {message.readAt ? 'Прочитано' : 'Отправлено'}
                  </small>
                )}
              </div>
            </article>
          </Fragment>
        )
      })}
    </>
  )
}
