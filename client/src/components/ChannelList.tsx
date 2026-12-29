import { FolderPlus, Plus } from 'lucide-react'
import ChannelCategorySection from './ChannelCategorySection.js'
import type { Channel, ChannelCategory, UserRole } from '../types.js'
import './channelCategories.css'

type ChannelListProps = {
  channels: Channel[]
  categories: ChannelCategory[]
  activeChannel: string
  role: UserRole
  loading: boolean
  error: string
  onCreate: () => void
  onCreateCategory: () => void
  onRenameCategory: (category: ChannelCategory) => void
  onDeleteCategory: (category: ChannelCategory) => void
  onSelect: (channelId: string) => void
  onDelete: (channel: Channel) => void
  onEdit: (channel: Channel) => void
  onReload: () => void | Promise<void>
}

export default function ChannelList({
  channels,
  categories,
  activeChannel,
  role,
  loading,
  error,
  onCreate,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  onSelect,
  onDelete,
  onEdit,
  onReload
}: ChannelListProps) {
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order)
  const sortedChannels = [...channels].sort((a, b) => a.order - b.order)
  const uncategorizedChannels = sortedChannels.filter(channel =>
    !channel.categoryId || !sortedCategories.some(category => category.id === channel.categoryId)
  )

  return (
    <>
      <div className="section-label">
        КАНАЛЫ
        {role === 'admin' && (
          <span className="channel-list-heading-actions">
            <button type="button" title="Создать категорию" onClick={onCreateCategory}>
              <FolderPlus size={15} />
            </button>
            <button type="button" title="Создать канал" onClick={onCreate}>
              <Plus size={15} />
            </button>
          </span>
        )}
      </div>

      {sortedCategories.map(category => (
        <ChannelCategorySection
          key={category.id}
          category={category}
          channels={sortedChannels.filter(channel => channel.categoryId === category.id)}
          activeChannel={activeChannel}
          role={role}
          onSelect={onSelect}
          onDeleteChannel={onDelete}
          onEditChannel={onEdit}
          onRenameCategory={onRenameCategory}
          onDeleteCategory={onDeleteCategory}
        />
      ))}

      {uncategorizedChannels.length > 0 && (
        <ChannelCategorySection
          category={null}
          channels={uncategorizedChannels}
          activeChannel={activeChannel}
          role={role}
          onSelect={onSelect}
          onDeleteChannel={onDelete}
          onEditChannel={onEdit}
          onRenameCategory={onRenameCategory}
          onDeleteCategory={onDeleteCategory}
        />
      )}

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
    </>
  )
}
