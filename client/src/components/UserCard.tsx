import AvatarImage from './AvatarImage.js'
import type { DmUser } from '../types.js'

type UserCardProps = {
  user: DmUser
  serverUrl: string
  token: string
  onClose: () => void
  onMessage: (user: DmUser) => void
}

export default function UserCard({ user, serverUrl, token, onClose, onMessage }: UserCardProps) {
  const presence = user.presenceStatus || (user.online ? 'online' : 'invisible')
  const presenceLabel = user.presenceStatus === 'dnd'
    ? 'Не беспокоить'
    : user.presenceStatus === 'away'
      ? 'Отошёл'
      : user.online
        ? 'В сети'
        : 'Не в сети'

  return (
    <div className="user-card-backdrop" role="dialog" aria-modal="true" aria-label="Карточка пользователя" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <section className="user-card-modal">
        <button type="button" className="icon-button user-card-close" onClick={onClose} aria-label="Закрыть">×</button>
        <AvatarImage serverUrl={serverUrl} url={user.avatarUrl} token={token} fallback={user.name} className="avatar user-card-avatar" />
        <h2>{user.serverName || user.name}</h2>
        <p className="user-card-username">Имя аккаунта: {user.name}</p>
        <div className="user-card-presence"><i className={`avatar-presence-dot ${presence}`} />{presenceLabel}</div>
        {user.customStatus && <div className="user-card-section"><small>СТАТУС</small><p>{user.customStatus}</p></div>}
        {user.bio && <div className="user-card-section"><small>О СЕБЕ</small><p>{user.bio}</p></div>}
        <div className="user-card-role">{user.role === 'admin' ? '★ Администратор' : 'Участник'}</div>
        <button type="button" className="primary user-card-message" onClick={() => onMessage(user)}>Написать в ЛС</button>
      </section>
    </div>
  )
}
