import { Hash, Plus, Trash2 } from 'lucide-react'
import type { Channel, UserRole } from '../types.js'

type ChannelListProps = {
  channels: Channel[]
  activeChannel: string
  role: UserRole
  loading: boolean
  error: string
  onCreate: () => void
  onSelect: (channelId: string) => void
  onDelete: (channel: Channel) => void
  onReload: () => void | Promise<void>
}

export default function ChannelList({
  channels, activeChannel, role, loading, error,
  onCreate, onSelect, onDelete, onReload
}: ChannelListProps) {
  return (
    <>
      <div className="section-label">
        ТВОИ КАНАЛЫ
        {role === 'admin' && (
          <button title="Создать канал" onClick={onCreate}>
            <Plus size={15} />
          </button>
        )}
      </div>

      <div className="channel-group">
        {channels.map(channel => (
          <div
            key={channel.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              width: '100%'
            }}
          >
            <button
              className={`channel ${activeChannel === channel.id ? 'selected' : ''}`}
              onClick={() => onSelect(channel.id)}
              style={{ flex: 1, minWidth: 0 }}
            >
              <Hash size={17} />
              {channel.name}
            </button>

            {role === 'admin' && (
              <button
                type="button"
                title={`Удалить канал ${channel.name}`}
                onClick={() => onDelete(channel)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  width: 27,
                  height: 27,
                  border: 'none',
                  borderRadius: 6,
                  background: 'transparent',
                  color: '#8e88a6',
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}

        {loading && channels.length === 0 && (
          <div className="sidebar-state"><span className="state-spinner" />Загружаем каналы…</div>
        )}
        {!loading && error && (
          <div className="sidebar-state sidebar-state-error">
            <span>{error}</span>
            <button type="button" onClick={() => void onReload()}>Повторить</button>
          </div>
        )}
        {!loading && !error && channels.length === 0 && (
          <div className="sidebar-state">Пока нет каналов.</div>
        )}
      </div>
    </>
  )
}
