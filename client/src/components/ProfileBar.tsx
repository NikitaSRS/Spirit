import AvatarImage from './AvatarImage.js'
import { LogOut } from 'lucide-react'

type PresenceStatus = 'online' | 'dnd' | 'away' | 'invisible'

type ProfileBarProps = {
  serverUrl: string
  avatarUrl?: string
  token: string
  name: string
  presenceStatus: PresenceStatus
  connected: boolean
  menuOpen: boolean
  onToggleMenu: () => void
  onPresenceChange: (status: PresenceStatus) => void
  onLogout: () => void
}

export default function ProfileBar({
  serverUrl, avatarUrl, token, name, presenceStatus, connected,
  menuOpen, onToggleMenu, onPresenceChange, onLogout
}: ProfileBarProps) {
  return (
    <div className="profile-bar">
      <AvatarImage serverUrl={serverUrl} url={avatarUrl} token={token} fallback={name} />
      <div className="profile-copy">
        <div className="profile-name-line">
          <b>{name}</b>
          <div className="presence-picker">
            <button
              type="button"
              className={`presence-current presence-${presenceStatus}`}
              aria-label="Изменить статус присутствия"
              title="Изменить статус присутствия"
              disabled={!connected}
              onClick={onToggleMenu}
            >
              <i className={`avatar-presence-dot ${presenceStatus}`} />
              {presenceStatus === 'dnd' ? 'Не беспокоить' : presenceStatus === 'away' ? 'Отошёл' : presenceStatus === 'invisible' ? 'Невидимый' : 'В сети'}
            </button>
            {menuOpen && (
              <div className="presence-menu">
                {([
                  ['online', 'В сети'],
                  ['dnd', 'Не беспокоить'],
                  ['away', 'Отошёл'],
                  ['invisible', 'Невидимый']
                ] as const).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={presenceStatus === value ? 'active' : ''}
                    onClick={() => onPresenceChange(value)}
                  >
                    <i className={`avatar-presence-dot ${value}`} />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <button className="icon-button" title="Выйти" onClick={onLogout}>
        <LogOut size={17} />
      </button>
    </div>
  )
}
