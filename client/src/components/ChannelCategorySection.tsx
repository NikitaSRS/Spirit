import { Hash, Pencil, Trash2 } from 'lucide-react'
import type { Channel, ChannelCategory, UserRole } from '../types.js'

type ChannelCategorySectionProps = {
  category: ChannelCategory | null
  channels: Channel[]
  activeChannel: string
  role: UserRole
  onSelect: (channelId: string) => void
  onDeleteChannel: (channel: Channel) => void
  onEditChannel: (channel: Channel) => void
  onRenameCategory: (category: ChannelCategory) => void
  onDeleteCategory: (category: ChannelCategory) => void
}

export default function ChannelCategorySection({
  category,
  channels,
  activeChannel,
  role,
  onSelect,
  onDeleteChannel,
  onEditChannel,
  onRenameCategory,
  onDeleteCategory
}: ChannelCategorySectionProps) {
  const title = category?.name || 'Без категории'

  return (
    <section className="channel-category">
      <div className="channel-category-header">
        <span className="channel-category-title">{title}</span>
        {role === 'admin' && category && (
          <span className="channel-category-actions">
            <button type="button" title={`Переименовать категорию ${title}`} onClick={() => onRenameCategory(category)}>
              <Pencil size={12} />
            </button>
            <button type="button" title={`Удалить категорию ${title}`} onClick={() => onDeleteCategory(category)}>
              <Trash2 size={12} />
            </button>
          </span>
        )}
      </div>

      <div className="channel-group">
        {channels.map(channel => (
          <div className="channel-category-channel" key={channel.id}>
            <button
              className={`channel ${activeChannel === channel.id ? 'selected' : ''}`}
              onClick={() => onSelect(channel.id)}
            >
              <Hash size={17} />
              <span title={channel.description || undefined}>{channel.name}</span>
            </button>
            {role === 'admin' && (
              <span className="channel-category-channel-actions">
                <button
                  type="button"
                  className="channel-category-edit"
                  title={`Настроить канал ${channel.name}`}
                  onClick={() => onEditChannel(channel)}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="channel-category-delete"
                  title={`Удалить канал ${channel.name}`}
                  onClick={() => onDeleteChannel(channel)}
                >
                  <Trash2 size={14} />
                </button>
              </span>
            )}
          </div>
        ))}
        {channels.length === 0 && (
          <div className="channel-category-empty">Пока нет каналов</div>
        )}
      </div>
    </section>
  )
}
