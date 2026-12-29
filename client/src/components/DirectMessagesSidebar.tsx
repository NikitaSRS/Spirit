import { MessageCircle, Plus, Search, UserPlus, X } from 'lucide-react'
import AvatarImage from './AvatarImage.js'
import type { DmConversation, DmUser } from '../types.js'

type DirectMessagesSidebarProps = {
  serverUrl: string
  token: string
  myId: string
  dmSearch: string
  onSearchChange: (value: string) => void
  showNewMessage: boolean
  onStartNewMessage: () => void
  onCloseNewMessage: () => void
  onClearSearch: () => void
  users: DmUser[]
  filteredUsers: DmUser[]
  usersLoading: boolean
  usersError: string
  conversations: DmConversation[]
  conversationsLoading: boolean
  conversationsError: string
  activeDmUserId?: string
  onOpenDm: (user: DmUser) => void
  onRefresh: () => void
  onRetryUsers: () => void
  onRetryConversations: () => void
}

export default function DirectMessagesSidebar({
  serverUrl, token, myId, dmSearch, onSearchChange, showNewMessage,
  onStartNewMessage, onCloseNewMessage, onClearSearch,
  users, filteredUsers, usersLoading, usersError,
  conversations, conversationsLoading, conversationsError,
  activeDmUserId, onOpenDm, onRefresh, onRetryUsers, onRetryConversations
}: DirectMessagesSidebarProps) {
  return (
    <>
      <div className="section-label">
        ЛИЧНЫЕ СООБЩЕНИЯ
        <button title="Новое сообщение" onClick={onStartNewMessage}>
          <UserPlus size={15} />
        </button>
      </div>

      <button
        className="channel"
        onClick={onStartNewMessage}
        style={{ width: '100%', color: '#b9a7ff', marginBottom: 10 }}
      >
        <Plus size={17} />
        Новое сообщение
      </button>

      <div style={{ position: 'relative', margin: '0 0 16px' }}>
        <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: '#8e88a6' }} />
        <input
          value={dmSearch}
          onChange={event => onSearchChange(event.target.value)}
          placeholder="Поиск участников..."
          style={{
            width: '100%', boxSizing: 'border-box', padding: '9px 30px 9px 34px',
            borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)',
            background: 'rgba(255,255,255,0.04)', color: '#eee9ff',
            outline: 'none', fontSize: 12
          }}
        />
        {dmSearch && (
          <button onClick={onClearSearch} title="Очистить поиск" style={{
            position: 'absolute', right: 8, top: 8, border: 'none',
            background: 'transparent', color: '#aaa1bf', cursor: 'pointer'
          }}>
            <X size={15} />
          </button>
        )}
      </div>

      {showNewMessage ? (
        <>
          <div className="section-label">
            НОВЫЙ ДИАЛОГ
            <button title="Закрыть поиск" onClick={onCloseNewMessage}><X size={15} /></button>
          </div>

          {filteredUsers.map(user => (
            <button
              key={user.id}
              className={`channel dm-channel ${activeDmUserId === user.id ? 'selected' : ''}`}
              onClick={() => onOpenDm(user)}
              style={{ width: '100%' }}
            >
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                <AvatarImage serverUrl={serverUrl} url={user.avatarUrl} token={token}
                  fallback={user.name} className="avatar dm-list-avatar" />
                <i className="avatar-presence-dot" style={{ background: user.online ? '#55c6b0' : '#777185' }} />
              </span>
              <span style={{
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                flex: 1, textAlign: 'left'
              }}>{user.name}</span>
              <UserPlus size={14} />
            </button>
          ))}

          {usersLoading && users.length === 0 && (
            <div className="sidebar-state"><span className="state-spinner" />Загружаем участников…</div>
          )}
          {!usersLoading && usersError && (
            <div className="sidebar-state sidebar-state-error">
              <span>{usersError}</span>
              <button type="button" onClick={onRetryUsers}>Повторить</button>
            </div>
          )}
          {!usersLoading && !usersError && filteredUsers.length === 0 && (
            <div className="sidebar-state">
              {dmSearch.trim() ? 'Никого не найдено. Попробуй изменить запрос.' : 'Пока нет других участников.'}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="section-label">
            ПОСЛЕДНИЕ ДИАЛОГИ
            <button title="Обновить" onClick={onRefresh}><Plus size={15} /></button>
          </div>

          {conversations.map(conversation => {
            const user = conversation.user
            const lastMessage = conversation.lastMessage
            const isMine = lastMessage.fromId === myId
            return (
              <button
                key={user.id}
                className={`channel dm-channel ${activeDmUserId === user.id ? 'selected' : ''}`}
                onClick={() => onOpenDm(user)}
                style={{ width: '100%', alignItems: 'center' }}
              >
                <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                  <AvatarImage serverUrl={serverUrl} url={user.avatarUrl} token={token}
                    fallback={user.name} className="avatar"
                    style={{ width: 26, height: 26, minWidth: 26, fontSize: 11 }} />
                  <i
                    className={`avatar-presence-dot ${user.presenceStatus || (user.online ? 'online' : 'invisible')}`}
                    title={user.presenceStatus === 'dnd' ? 'Не беспокоить' : user.presenceStatus === 'away' ? 'Отошёл' : user.online ? 'В сети' : 'Не в сети'}
                  />
                </span>

                <span style={{
                  display: 'flex', flexDirection: 'column', overflow: 'hidden',
                  flex: 1, textAlign: 'left', minWidth: 0, gap: 3
                }}>
                  <span style={{
                    fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                  }}>{user.name}</span>
                  <span style={{
                    fontSize: 10, color: '#8e88a6', overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                  }}>
                    {isMine ? 'Вы: ' : ''}{lastMessage.text}
                  </span>
                </span>

                <span style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
                  gap: 4, flexShrink: 0
                }}>
                  <small style={{ fontSize: 9, color: '#8e88a6' }}>{lastMessage.time}</small>
                  {conversation.unreadCount > 0 && (
                    <span style={{
                      minWidth: 18, height: 18, padding: '0 4px', borderRadius: 10,
                      background: '#9c82ff', color: '#fff', fontSize: 10,
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                    }}>{conversation.unreadCount}</span>
                  )}
                </span>
              </button>
            )
          })}

          {conversationsLoading && conversations.length === 0 && (
            <div className="sidebar-state"><span className="state-spinner" />Загружаем переписки…</div>
          )}
          {!conversationsLoading && conversationsError && (
            <div className="sidebar-state sidebar-state-error">
              <span>{conversationsError}</span>
              <button type="button" onClick={onRetryConversations}>Повторить</button>
            </div>
          )}
          {!conversationsLoading && !conversationsError && conversations.length === 0 && (
            <div className="sidebar-state">Пока нет переписок. Нажми «Новое сообщение», чтобы начать.</div>
          )}
        </>
      )}

      <div className="voice-hint" style={{ marginTop: 20 }}>
        <MessageCircle size={15} />
        <span>{showNewMessage ? 'Выбери участника для новой переписки.' : 'Твои последние личные переписки.'}</span>
      </div>
    </>
  )
}
