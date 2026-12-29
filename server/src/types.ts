export type Workspace = {
  id: string
  name: string
  description?: string
  icon: string | null
  ownerId: string | null
  createdAt: string
}

export type WorkspaceMember = {
  id: string
  workspaceId: string
  accountId: string
  joinedAt: string
}

export type WorkspaceInviteStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'revoked'
  | 'expired'

export type WorkspaceInvite = {
  id: string
  workspaceId: string
  invitedUserId: string
  invitedBy: string
  status: WorkspaceInviteStatus
  createdAt: string
  expiresAt: string
  respondedAt: string | null
}

export type ChannelCategory = {
  id: string
  workspaceId: string
  name: string
  order: number
}

export type Channel = {
  id: string
  workspaceId: string
  name: string
  description?: string
  createdAt: string
  categoryId: string | null
  order: number
}

export type NotificationSettings = {
  enabled: boolean
  directMessages: boolean
  channelMessages: boolean
  soundEnabled: boolean
  sound: 'soft' | 'chime' | 'pop'
}

export type PrivacySettings = {
  showOnlineStatus: boolean
  showCustomStatus: boolean
  showBio: boolean
}

export type AppearanceSettings = {
  density: 'comfortable' | 'compact'
  textSize: 'small' | 'medium' | 'large'
  showAvatars: boolean
  showTimestamps: boolean
  groupMessages: boolean
  sidebarWidth: 'narrow' | 'standard' | 'wide'
}

export const defaultAppearanceSettings: AppearanceSettings = {
  density: 'comfortable',
  textSize: 'medium',
  showAvatars: true,
  showTimestamps: true,
  groupMessages: false,
  sidebarWidth: 'standard'
}

export const defaultPrivacySettings: PrivacySettings = {
  showOnlineStatus: true,
  showCustomStatus: true,
  showBio: true
}

export const defaultNotificationSettings: NotificationSettings = {
  enabled: true,
  directMessages: true,
  channelMessages: true,
  soundEnabled: true,
  sound: 'soft'
}

export const defaultChannelCategories: Omit<ChannelCategory, 'workspaceId'>[] = [
  { id: 'community', name: 'Общение', order: 0 },
  { id: 'games', name: 'Игры', order: 1 },
  { id: 'news', name: 'Новости', order: 2 },
  { id: 'moderation', name: 'Модерация', order: 3 },
  { id: 'misc', name: 'Разное', order: 4 }
]

export type Account = {
  id: string
  name: string
  username?: string
  email: string
  passwordHash: string
  salt: string
  color: string
  bio?: string
  customStatus?: string
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
  notificationSettings?: NotificationSettings
  privacySettings?: PrivacySettings
  appearanceSettings?: AppearanceSettings
  savedGifIds?: string[]
  channelReadMessageIds?: Record<string, string>
  avatarStoredName?: string
  avatarMimeType?: string
  role: 'admin' | 'member'
}

export type Reaction = {
  userId: string
  userName: string
  emoji: string
}

export type MessageReply = {
  messageId: string
  user: string
  text: string
}

export type ChatMessage = {
  id: string
  user: string
  authorId?: string
  text: string
  time: string
  createdAt?: string
  channel: string
  editedAt?: string | null
  pinnedAt?: string | null
  pinnedBy?: string | null
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

export type DirectMessage = {
  id: string
  fromId: string
  toId: string
  fromName: string
  text: string
  time: string
  createdAt?: string
  readAt: string | null
  editedAt?: string | null
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

export type Attachment = {
  id: string
  ownerId: string
  targetType: 'channel' | 'dm'
  targetId: string
  originalName: string
  storedName: string
  mimeType: string
  size: number
  createdAt: string
}

export type MessageAttachment = {
  id: string
  originalName: string
  mimeType: string
  size: number
  url: string
}

export type ChannelSticker = { id: string; channelId: string; attachmentId: string; name: string; createdBy: string; createdAt: string }

export type Database = {
  schemaVersion: number
  accounts: Account[]
  workspaces: Workspace[]
  workspaceMembers: WorkspaceMember[]
  workspaceInvites: WorkspaceInvite[]
  messages: ChatMessage[]
  channels: Channel[]
  categories: ChannelCategory[]
  directMessages: DirectMessage[]
  attachments: Attachment[]
  stickers: ChannelSticker[]
}
