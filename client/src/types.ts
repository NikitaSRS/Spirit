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

export type KeybindAction = 'search' | 'newDm' | 'channels' | 'dms' | 'settings'
export type KeybindSettings = Record<KeybindAction, string>

export const defaultKeybindSettings: KeybindSettings = {
  search: 'KeyK', newDm: 'KeyM', channels: 'Digit1', dms: 'Digit2', settings: 'KeyS'
}

export function formatKeybind(code: string) {
  const key = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code
  return 'Ctrl / ⌘ + Alt + ' + key
}

export const defaultAppearanceSettings: AppearanceSettings = {
  density: 'comfortable', textSize: 'medium', showAvatars: true,
  showTimestamps: true, groupMessages: false, sidebarWidth: 'standard'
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

export type ThemeMode = 'dark' | 'light'
export type ThemePreset = 'violet' | 'ocean' | 'forest' | 'rose' | 'sunset' | 'custom'
export const themePresets: { id: ThemePreset; name: string; accent: string }[] = [
  { id: 'violet', name: 'Аметист', accent: '#9670f5' },
  { id: 'ocean', name: 'Океан', accent: '#4b9de8' },
  { id: 'forest', name: 'Изумруд', accent: '#39ad83' },
  { id: 'rose', name: 'Роза', accent: '#e879a9' },
  { id: 'sunset', name: 'Закат', accent: '#e59b45' }
]

export type UserRole = 'admin' | 'member'
export type ViewMode = 'server' | 'dms' | 'whatsNew'

export type MessageAttachment = { id: string; originalName: string; mimeType: string; size: number; url: string }
export type SavedGif = MessageAttachment
export type ChannelSticker = { id: string; channelId: string; name: string; createdBy: string; attachment: MessageAttachment }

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
  text: string
  time: string
  channel?: string
  system?: boolean
  authorId?: string
  editedAt?: string | null
  pinnedAt?: string | null
  pinnedBy?: string
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

export type PresenceUser = {
  id: string
  accountId?: string
  name: string
  serverName?: string
  color: string
  avatarUrl?: string
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
}

export type ChannelCategory = {
  id: string
  name: string
  order: number
}

export type Channel = {
  id: string
  name: string
  description?: string
  createdAt: string
  categoryId: string | null
  order: number
}

export type ChannelHistory = {
  channel: string
  messages: ChatMessage[]
  unreadMessageId?: string | null
}

export type DmUser = {
  id: string
  name: string
  serverName?: string
  color: string
  avatarUrl?: string
  role?: UserRole
  bio?: string
  customStatus?: string
  online: boolean
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
}

export type DirectMessage = {
  id: string
  fromId: string
  toId: string
  fromName: string
  text: string
  time: string
  readAt: string | null
  editedAt?: string | null
  reactions?: Reaction[]
  replyTo?: MessageReply | null
  attachments?: MessageAttachment[]
}

export type DmConversation = {
  user: DmUser
  lastMessage: DirectMessage
  unreadCount: number
}

export type AttachmentHistoryItem = MessageAttachment & {
  messageId: string
  messageText: string
  authorId: string
  authorName: string
  createdAt: string
  channelId?: string
  channelName?: string
  otherUserId?: string
  otherUserName?: string
}

export type SearchResult = {
  type: 'channel' | 'dm'
  message: ChatMessage & { createdAt?: string; fromId?: string; toId?: string }
  channel?: { id: string; name: string } | null
  user?: { id: string; name: string } | null
}
