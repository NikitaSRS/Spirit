import AvatarImage from './AvatarImage.js'
import { Headphones } from 'lucide-react'
import type { DmUser, PresenceUser, UserRole, ViewMode } from '../types.js'

type MembersPanelProps = {
  showMembers: boolean
  viewMode: ViewMode
  dmUsers: DmUser[]
  dmUsersLoading: boolean
  dmUsersError: string
  users: PresenceUser[]
  presenceStatus: 'online' | 'dnd' | 'away' | 'invisible'
  name: string
  role: UserRole
  avatarUrl: string
  customStatus: string
  serverUrl: string
  token: string
  onSelectUser: (user: DmUser) => void
  onReloadUsers: () => void | Promise<void>
}

export default function MembersPanel({
  showMembers, viewMode, dmUsers, dmUsersLoading, dmUsersError, users,
  presenceStatus, name, role, avatarUrl, customStatus, serverUrl, token,
  onSelectUser, onReloadUsers
}: MembersPanelProps) {
  return (
    <>
            {showMembers && viewMode === 'server' && (
              <aside className="members">
                <div className="members-title">
                  УЧАСТНИКИ — {dmUsers.length + 1}
                </div>
      
                <div className="member-section">
                  <i className="member-section-dot online" />
                  В СЕТИ — {users.length}
                </div>
      
                {presenceStatus !== 'invisible' && (
                  <div className="member" style={{ cursor: 'default' }}>
                    <div style={{ position: 'relative' }}>
                      <AvatarImage serverUrl={SERVER_URL} url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar small-avatar" />
                      <i className={`avatar-presence-dot ${presenceStatus}`} />
                    </div>
                    <span className="member-copy">
                      <span className="member-name-line">
                        {name}
                        {role === 'admin' && <b className="member-admin-star" title="Администратор">★</b>}
                      </span>
                      {customStatus && <small>{customStatus}</small>}
                    </span>
                  </div>
                )}
      
                {dmUsers.filter(user => user.online).map(user => (
                  <button className="member" key={user.id} onClick={() => setSelectedUserCard(user)}
                    style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
                    title={`Открыть карточку ${user.serverName || user.name}`}>
                    <div style={{ position: 'relative' }}>
                      <AvatarImage serverUrl={SERVER_URL} url={user.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={user.name} className="avatar small-avatar" />
                      <i className={`avatar-presence-dot ${user.presenceStatus || 'online'}`} />
                    </div>
                    <span className="member-copy">
                      <span className="member-name-line">
                        {user.serverName || user.name}
                        {user.role === 'admin' && <b className="member-admin-star" title="Администратор">★</b>}
                      </span>
                      {user.customStatus && <small>{user.customStatus}</small>}
                    </span>
                  </button>
                ))}
                {!dmUsersLoading && dmUsersError && (
                  <div className="member-state member-state-error">
                    <span>{dmUsersError}</span>
                    <button type="button" onClick={() => void loadDmUsers()}>Повторить</button>
                  </div>
                )}
                {!dmUsersLoading && !dmUsersError && dmUsers.filter(user => user.online).length === 0 && presenceStatus === 'invisible' && (
                  <div className="member-state">Сейчас нет других участников в сети.</div>
                )}
      
                <div className="member-section offline-section">
                  <i className="member-section-dot offline" />
                  НЕ В СЕТИ — {dmUsers.filter(user => !user.online).length + (presenceStatus === 'invisible' ? 1 : 0)}
                </div>
      
                {presenceStatus === 'invisible' && (
                  <div className="member offline-member" style={{ cursor: 'default' }}>
                    <div style={{ position: 'relative' }}>
                      <AvatarImage serverUrl={SERVER_URL} url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar small-avatar" />
                      <i className="avatar-presence-dot offline" />
                    </div>
                    <span className="member-copy">
                      <span className="member-name-line">
                        {name}
                        {role === 'admin' && <b className="member-admin-star" title="Администратор">★</b>}
                      </span>
                      {customStatus && <small>{customStatus}</small>}
                    </span>
                  </div>
                )}
      
                {dmUsers.filter(user => !user.online).map(user => (
                  <button className="member offline-member" key={user.id} onClick={() => setSelectedUserCard(user)}
                    style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
                    title={`Открыть карточку ${user.serverName || user.name}`}>
                    <div style={{ position: 'relative' }}>
                      <AvatarImage serverUrl={SERVER_URL} url={user.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={user.name} className="avatar small-avatar" />
                      <i className="avatar-presence-dot offline" />
                    </div>
                    <span className="member-copy">
                      <span className="member-name-line">
                        {user.serverName || user.name}
                        {user.role === 'admin' && <b className="member-admin-star" title="Администратор">★</b>}
                      </span>
                      {user.customStatus && <small>{user.customStatus}</small>}
                    </span>
                  </button>
                ))}
                {!dmUsersLoading && !dmUsersError && dmUsers.filter(user => !user.online).length === 0 && presenceStatus !== 'invisible' && (
                  <div className="member-state">Все участники сейчас в сети.</div>
                )}
      
                <div className="member-note">
                  <Headphones size={16} />
                  Голосовой статус появится позже
                </div>
              </aside>
            )}
    </>
  )
}
