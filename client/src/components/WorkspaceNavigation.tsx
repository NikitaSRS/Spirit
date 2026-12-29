import { ChevronDown, MessageCircle, Plus, Radio, Settings, Sparkles, Volume2 } from 'lucide-react'
import ChannelList from './ChannelList.js'
import DirectMessagesSidebar from './DirectMessagesSidebar.js'
import ProfileBar from './ProfileBar.js'
import type { Channel, ChannelCategory, DmConversation, DmUser, UserRole, ViewMode } from '../types.js'

type PresenceStatus = NonNullable<DmUser['presenceStatus']>

type WorkspaceNavigationProps = {
  viewMode: ViewMode
  unreadCount: boolean
  onOpenHome: () => void
  onOpenServer: () => void
  onOpenDmSection: () => void
  onOpenSettings: () => void
  channels: Channel[]
  categories: ChannelCategory[]
  activeChannel: string
  role: UserRole
  channelsLoading: boolean
  channelsError: string
  onCreateChannel: () => void
  onCreateCategory: () => void
  onRenameCategory: (category: ChannelCategory) => void
  onDeleteCategory: (category: ChannelCategory) => void
  onSelectChannel: (channelId: string) => void
  onDeleteChannel: (channel: Channel) => void
  onEditChannel: (channel: Channel) => void
  onReloadChannels: () => void
  serverUrl: string
  token: string
  myId: string
  dmSearch: string
  onDmSearchChange: (value: string) => void
  showNewMessage: boolean
  onStartNewMessage: () => void
  onCloseNewMessage: () => void
  onClearDmSearch: () => void
  dmUsers: DmUser[]
  filteredDmUsers: DmUser[]
  dmUsersLoading: boolean
  dmUsersError: string
  dmConversations: DmConversation[]
  dmConversationsLoading: boolean
  dmConversationsError: string
  activeDmUserId?: string
  onOpenDm: (user: DmUser) => void
  onRefreshDms: () => void
  onRetryDmUsers: () => void
  onRetryDmConversations: () => void
  avatarUrl?: string
  name: string
  presenceStatus: PresenceStatus
  connected: boolean
  presenceMenuOpen: boolean
  onTogglePresenceMenu: () => void
  onPresenceChange: (status: 'online' | 'dnd' | 'away' | 'invisible') => void
  onLogout: () => void
}

export default function WorkspaceNavigation({
  viewMode, unreadCount, onOpenHome, onOpenServer, onOpenDmSection, onOpenSettings,
  channels, categories, activeChannel, role, channelsLoading, channelsError, onCreateChannel,
  onCreateCategory, onRenameCategory, onDeleteCategory,
  onSelectChannel, onDeleteChannel, onEditChannel, onReloadChannels, serverUrl, token, myId,
  dmSearch, onDmSearchChange, showNewMessage, onStartNewMessage, onCloseNewMessage,
  onClearDmSearch, dmUsers, filteredDmUsers, dmUsersLoading, dmUsersError,
  dmConversations, dmConversationsLoading, dmConversationsError, activeDmUserId,
  onOpenDm, onRefreshDms, onRetryDmUsers, onRetryDmConversations,
  avatarUrl, name, presenceStatus, connected, presenceMenuOpen,
  onTogglePresenceMenu, onPresenceChange, onLogout
}: WorkspaceNavigationProps) {
  return (
    <>
      <aside className="rail">
        <button type="button" className="rail-logo-button" title="Главная — что нового" onClick={onOpenHome}>
          <img className="rail-logo brand-image" src="/spirit-mascot.svg" alt="Spirit" />
        </button>
        <div className="rail-divider" />
        <button className={`rail-button ${viewMode === 'server' ? 'active' : ''}`} title="Сервер Spirit" onClick={onOpenServer}>
          <Sparkles size={20} />
        </button>
        <button className={`rail-button ${viewMode === 'dms' ? 'active' : ''}`} title="Личные сообщения" onClick={onOpenDmSection} style={{ position: 'relative' }}>
          <MessageCircle size={19} />
          {unreadCount && <i style={{ position: 'absolute', right: 5, top: 5, width: 8, height: 8, borderRadius: '50%', background: '#e879a9' }} />}
        </button>
        <button className="rail-button" title="Добавить пространство"><Plus size={21} /></button>
        <div className="rail-bottom">
          <button className="rail-button" title="Настройки" onClick={onOpenSettings}><Settings size={19} /></button>
        </div>
      </aside>

      <aside className="sidebar">
        <button className="workspace-switch">
          <img className="mini-mark brand-image" src="/spirit-mascot.svg" alt="" />
          <span>
            <b>{viewMode === 'server' ? 'Spirit Space' : 'Личные сообщения'}</b>
            <small>{viewMode === 'server' ? 'Приватное сообщество' : 'Твои личные переписки'}</small>
          </span>
          <ChevronDown size={16} />
        </button>

        <div className="sidebar-scroll">
          {viewMode === 'server' ? (
            <>
              <ChannelList
                channels={channels}
                categories={categories}
                activeChannel={activeChannel}
                role={role}
                loading={channelsLoading}
                error={channelsError}
                onCreate={onCreateChannel}
                onCreateCategory={onCreateCategory}
                onRenameCategory={onRenameCategory}
                onDeleteCategory={onDeleteCategory}
                onSelect={onSelectChannel}
                onDelete={onDeleteChannel}
                onEdit={onEditChannel}
                onReload={onReloadChannels}
              />
              <div className="section-label voice-label" style={{ marginTop: 25 }}>
                ГОЛОСОВЫЕ КОМНАТЫ
                <button title="Добавить комнату"><Plus size={15} /></button>
              </div>
              <button className="channel"><Volume2 size={17} /> лаунж</button>
              <button className="channel"><Volume2 size={17} /> игровой вечер</button>
              <div className="voice-hint">
                <Radio size={15} />
                <span>Голосовые комнаты подключим следующим этапом.</span>
              </div>
              <div className="sidebar-promo">
                <img className="promo-mascot" src="/spirit-mascot.svg" alt="" />
                <div className="promo-icon"><Sparkles size={17} /></div>
                <b>Твоё место.</b>
                <p>Только свои люди. Только ваши правила.</p>
              </div>
            </>
          ) : (
            <DirectMessagesSidebar
              serverUrl={serverUrl}
              token={token}
              myId={myId}
              dmSearch={dmSearch}
              onSearchChange={onDmSearchChange}
              showNewMessage={showNewMessage}
              onStartNewMessage={onStartNewMessage}
              onCloseNewMessage={onCloseNewMessage}
              onClearSearch={onClearDmSearch}
              users={dmUsers}
              filteredUsers={filteredDmUsers}
              usersLoading={dmUsersLoading}
              usersError={dmUsersError}
              conversations={dmConversations}
              conversationsLoading={dmConversationsLoading}
              conversationsError={dmConversationsError}
              activeDmUserId={activeDmUserId}
              onOpenDm={onOpenDm}
              onRefresh={onRefreshDms}
              onRetryUsers={onRetryDmUsers}
              onRetryConversations={onRetryDmConversations}
            />
          )}
        </div>

        <ProfileBar
          serverUrl={serverUrl}
          avatarUrl={avatarUrl}
          token={token}
          name={name}
          presenceStatus={presenceStatus}
          connected={connected}
          menuOpen={presenceMenuOpen}
          onToggleMenu={onTogglePresenceMenu}
          onPresenceChange={onPresenceChange}
          onLogout={onLogout}
        />
      </aside>
    </>
  )
}
