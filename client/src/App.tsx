import { DragEvent, FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import {
  Hash, Volume2, Plus, Settings, Headphones, Send,
  Smile, Users, Search, ChevronDown, Radio,
  MessageCircle, Sparkles, CircleHelp, LogOut, Trash2,
  UserPlus, X, Paperclip, BookmarkPlus
} from 'lucide-react'

type NotificationSettings = {
  enabled: boolean
  directMessages: boolean
  channelMessages: boolean
  soundEnabled: boolean
  sound: 'soft' | 'chime' | 'pop'
}

type PrivacySettings = {
  showOnlineStatus: boolean
  showCustomStatus: boolean
  showBio: boolean
}

type AppearanceSettings = {
  density: 'comfortable' | 'compact'
  textSize: 'small' | 'medium' | 'large'
  showAvatars: boolean
  showTimestamps: boolean
  groupMessages: boolean
  sidebarWidth: 'narrow' | 'standard' | 'wide'
}

type KeybindAction = 'search' | 'newDm' | 'channels' | 'dms' | 'settings'
type KeybindSettings = Record<KeybindAction, string>

const defaultKeybindSettings: KeybindSettings = {
  search: 'KeyK', newDm: 'KeyM', channels: 'Digit1', dms: 'Digit2', settings: 'KeyS'
}

function formatKeybind(code: string) {
  const key = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code
  return 'Ctrl / ⌘ + Alt + ' + key
}

const defaultAppearanceSettings: AppearanceSettings = {
  density: 'comfortable', textSize: 'medium', showAvatars: true,
  showTimestamps: true, groupMessages: false, sidebarWidth: 'standard'
}

const defaultPrivacySettings: PrivacySettings = {
  showOnlineStatus: true,
  showCustomStatus: true,
  showBio: true
}

const defaultNotificationSettings: NotificationSettings = {
  enabled: true,
  directMessages: true,
  channelMessages: true,
  soundEnabled: true,
  sound: 'soft'
}

type ThemeMode = 'dark' | 'light'
type ThemePreset = 'violet' | 'ocean' | 'forest' | 'rose' | 'sunset' | 'custom'
const themePresets: { id: ThemePreset; name: string; accent: string }[] = [
  { id: 'violet', name: 'Аметист', accent: '#9670f5' },
  { id: 'ocean', name: 'Океан', accent: '#4b9de8' },
  { id: 'forest', name: 'Изумруд', accent: '#39ad83' },
  { id: 'rose', name: 'Роза', accent: '#e879a9' },
  { id: 'sunset', name: 'Закат', accent: '#e59b45' }
]

type UserRole = 'admin' | 'member'
type ViewMode = 'server' | 'dms' | 'whatsNew'

type MessageAttachment = { id: string; originalName: string; mimeType: string; size: number; url: string }
type SavedGif = MessageAttachment
type ChannelSticker = { id: string; channelId: string; name: string; createdBy: string; attachment: MessageAttachment }

type Reaction = {
  userId: string
  userName: string
  emoji: string
}

type MessageReply = {
  messageId: string
  user: string
  text: string
}

type ChatMessage = {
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

type PresenceUser = {
  id: string
  accountId?: string
  name: string
  serverName?: string
  color: string
  avatarUrl?: string
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
}

type Channel = {
  id: string
  name: string
  createdAt: string
}

type ChannelHistory = {
  channel: string
  messages: ChatMessage[]
  unreadMessageId?: string | null
}

type DmUser = {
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

type DirectMessage = {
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

type DmConversation = {
  user: DmUser
  lastMessage: DirectMessage
  unreadCount: number
}

type AttachmentHistoryItem = MessageAttachment & {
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

type SearchResult = {
  type: 'channel' | 'dm'
  message: ChatMessage & { createdAt?: string; fromId?: string; toId?: string }
  channel?: { id: string; name: string } | null
  user?: { id: string; name: string } | null
}

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  `${window.location.protocol}//${window.location.hostname}:3001`

const palette = ['#9c82ff', '#55c6b0', '#f0a36d', '#e879a9', '#70a5f5']
const reactionEmojis = ['❤️', '😂', '👍', '🔥', '🎉', '👀']
const composerEmojis = ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😉', '😊', '😍', '🥰', '😘', '😎', '🤔', '🥳', '😭', '😱', '😴', '🙄', '😤', '🤝', '🙏', '👏', '👍', '👎', '❤️', '💜', '💖', '🔥', '✨', '🎉', '🎂', '👀', '💯', '🚀', '🌟', '🐱', '🐸', '🍕', '☕']
const isEmojiOnly = (value: string) => {
  const text = value.trim()
  return text.length > 0 && /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F|\u200D|\u20E3|[\u{1F3FB}-\u{1F3FF}]|\s)+$/u.test(text)
}

const messageActionStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  border: 'none',
  background: 'transparent',
  color: '#b8accf',
  cursor: 'pointer',
  padding: '7px 9px',
  borderRadius: 5,
  fontSize: 11,
  lineHeight: 1.35,
  textAlign: 'left'
}

function AvatarImage({ url, token, fallback, className = 'avatar', style }: { url?: string; token: string; fallback: string; className?: string; style?: React.CSSProperties }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let objectUrl = ''
    let active = true
    if (!url) { setSrc(''); return }
    fetch(SERVER_URL + url, { headers: { Authorization: 'Bearer ' + token } })
      .then(response => { if (!response.ok) throw new Error(''); return response.blob() })
      .then(blob => { objectUrl = URL.createObjectURL(blob); if (active) setSrc(objectUrl) })
      .catch(() => { if (active) setSrc('') })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, token])
  return src ? <img className={className} src={src} alt="" style={style} /> : <div className={className} style={style}>{fallback.slice(0, 1).toUpperCase()}</div>
}

function AttachmentImage({ url, token, alt, large = false }: { url: string; token: string; alt: string; large?: boolean }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let objectUrl = ''
    let active = true
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(response => { if (!response.ok) throw new Error(''); return response.blob() })
      .then(blob => { objectUrl = URL.createObjectURL(blob); if (active) setSrc(objectUrl) })
      .catch(() => undefined)
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, token])
  return src ? <img src={src} alt={alt} style={large ? { display: 'block', maxWidth: '100%', maxHeight: '78vh', width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 8 } : { maxWidth: 200, maxHeight: 150, objectFit: 'contain', borderRadius: 5 }} /> : <span style={{ fontSize: 22 }}>🖼️</span>
}

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loadedChannel, setLoadedChannel] = useState<string | null>(null)
  const [pendingChannelSearchId, setPendingChannelSearchId] = useState<string | null>(null)
  const [unreadChannelMessageId, setUnreadChannelMessageId] = useState<string | null>(null)
  const [users, setUsers] = useState<PresenceUser[]>([])
  const [channels, setChannels] = useState<Channel[]>([])

  const [name, setName] = useState('')
  const [accountUsername, setAccountUsername] = useState('')
  const [bio, setBio] = useState('')
  const [customStatus, setCustomStatus] = useState('')
  const [presenceStatus, setPresenceStatus] = useState<'online' | 'dnd' | 'away' | 'invisible'>('online')
  const [presenceMenuOpen, setPresenceMenuOpen] = useState(false)
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(defaultNotificationSettings)
  const [notificationSaving, setNotificationSaving] = useState(false)
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(defaultPrivacySettings)
  const [privacySaving, setPrivacySaving] = useState(false)
  const notificationSettingsRef = useRef(notificationSettings)
  notificationSettingsRef.current = notificationSettings
  const presenceStatusRef = useRef(presenceStatus)
  presenceStatusRef.current = presenceStatus

  function playNotificationSound() {
    const settings = notificationSettingsRef.current
    if (!settings.enabled || !settings.soundEnabled) return
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return
    try {
      const context = new AudioContextClass()
      const now = context.currentTime
      const patterns: Record<NotificationSettings['sound'], number[]> = {
        soft: [520],
        chime: [660, 880],
        pop: [760, 420]
      }
      const frequencies = patterns[settings.sound]
      frequencies.forEach((frequency, index) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const start = now + index * 0.12
        oscillator.type = settings.sound === 'pop' ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.2)
      })
      window.setTimeout(() => { void context.close() }, frequencies.length * 140 + 500)
    } catch (error) {
      console.warn('Не удалось воспроизвести звук уведомления:', error)
    }
  }
  const [avatarUrl, setAvatarUrl] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const [showProfileSettings, setShowProfileSettings] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'profile' | 'notifications' | 'privacy' | 'themes' | 'appearance' | 'keybinds' | 'about'>('profile')
  const [appearanceSettings, setAppearanceSettings] = useState<AppearanceSettings>(defaultAppearanceSettings)
  const [appearanceSaving, setAppearanceSaving] = useState(false)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => localStorage.getItem('spirit-theme-mode') === 'light' ? 'light' : 'dark')
  const [themePreset, setThemePreset] = useState<ThemePreset>(() => {
    const saved = localStorage.getItem('spirit-theme-preset')
    return saved === 'custom' || themePresets.some(item => item.id === saved) ? saved as ThemePreset : 'violet'
  })
  const [themeCustomAccent, setThemeCustomAccent] = useState(() => localStorage.getItem('spirit-theme-custom-accent') || '#9670f5')
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const [profileBioDraft, setProfileBioDraft] = useState('')
  const [profileStatusDraft, setProfileStatusDraft] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  useEffect(() => {
    const preset = themePresets.find(item => item.id === themePreset) || themePresets[0]
    const accent = themePreset === 'custom' ? themeCustomAccent : preset.accent
    const root = document.documentElement
    root.dataset.theme = themeMode
    root.style.setProperty('--purple', accent)
    root.style.setProperty('--purple-light', `color-mix(in srgb, ${accent} 72%, white)`)
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${accent} 14%, transparent)`)
    localStorage.setItem('spirit-theme-mode', themeMode)
    localStorage.setItem('spirit-theme-preset', themePreset)
    localStorage.setItem('spirit-theme-custom-accent', themeCustomAccent)
  }, [themeMode, themePreset, themeCustomAccent])
  const [profileError, setProfileError] = useState('')
  const [myId, setMyId] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [draftName, setDraftName] = useState('')
  const [role, setRole] = useState<UserRole>('member')

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)

  const [draft, setDraft] = useState('')
  const [connected, setConnected] = useState(false)
  const [activeChannel, setActiveChannel] = useState('general')
  const [showMembers, setShowMembers] = useState(true)

  const [viewMode, setViewMode] = useState<ViewMode>('whatsNew')

  const [dmUsers, setDmUsers] = useState<DmUser[]>([])
  const [dmUsersLoading, setDmUsersLoading] = useState(true)
  const [dmUsersError, setDmUsersError] = useState('')
  const [activeDmUser, setActiveDmUser] = useState<DmUser | null>(null)
  const [selectedUserCard, setSelectedUserCard] = useState<DmUser | null>(null)
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([])
  const [dmDraft, setDmDraft] = useState('')
  const [unread, setUnread] = useState<Record<string, number>>({})
  const [dmNotification, setDmNotification] = useState<{
  fromName: string
  text: string
} | null>(null)

  const [dmConversations, setDmConversations] = useState<DmConversation[]>([])
  const [dmConversationsLoading, setDmConversationsLoading] = useState(true)
  const [dmConversationsError, setDmConversationsError] = useState('')
  const [channelsLoading, setChannelsLoading] = useState(true)
  const [channelsError, setChannelsError] = useState('')
  const [dmSearch, setDmSearch] = useState('')
  const [showGlobalSearch, setShowGlobalSearch] = useState(false)
  const [showPinnedMessages, setShowPinnedMessages] = useState(false)
  const [showAttachmentHistory, setShowAttachmentHistory] = useState(false)
  const [attachmentHistoryScope, setAttachmentHistoryScope] = useState<'channels' | 'dms'>('channels')
  const [attachmentHistory, setAttachmentHistory] = useState<AttachmentHistoryItem[]>([])
  const [attachmentHistoryLoading, setAttachmentHistoryLoading] = useState(false)
  const [attachmentHistoryError, setAttachmentHistoryError] = useState('')
  const [globalSearchQuery, setGlobalSearchQuery] = useState('')
  const [globalSearchChannel, setGlobalSearchChannel] = useState('')
  const [globalSearchAuthor, setGlobalSearchAuthor] = useState('')
  const [globalSearchDateFrom, setGlobalSearchDateFrom] = useState('')
  const [globalSearchDateTo, setGlobalSearchDateTo] = useState('')
  const [showDmSearch, setShowDmSearch] = useState(false)
  const [dmSearchQuery, setDmSearchQuery] = useState('')
  const [dmSearchAuthor, setDmSearchAuthor] = useState('')
  const [dmSearchDateFrom, setDmSearchDateFrom] = useState('')
  const [dmSearchDateTo, setDmSearchDateTo] = useState('')
  const [dmSearchResults, setDmSearchResults] = useState<SearchResult[]>([])
  const [dmSearchLoading, setDmSearchLoading] = useState(false)
  const [dmSearchError, setDmSearchError] = useState('')
  const [globalSearchResults, setGlobalSearchResults] = useState<SearchResult[]>([])
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false)
  const [globalSearchError, setGlobalSearchError] = useState('')
  const [showNewMessage, setShowNewMessage] = useState(false)
  const [keybinds, setKeybinds] = useState<KeybindSettings>(() => {
    try {
      const saved = localStorage.getItem('spirit-keybinds')
      return saved ? { ...defaultKeybindSettings, ...JSON.parse(saved) } : defaultKeybindSettings
    } catch { return defaultKeybindSettings }
  })
  const [recordingShortcut, setRecordingShortcut] = useState<KeybindAction | null>(null)

  useEffect(() => {
    localStorage.setItem('spirit-keybinds', JSON.stringify(keybinds))
  }, [keybinds])

  useEffect(() => {
    if (!showProfileSettings) setRecordingShortcut(null)
  }, [showProfileSettings])

  const [isOtherTyping, setIsOtherTyping] = useState(false)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typingTargetRef = useRef<string | null>(null)

  // Spirit 1.0 — редактирование сообщений
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null)
  const [editingDmId, setEditingDmId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [replyTo, setReplyTo] = useState<MessageReply | null>(null)
  const [pendingFiles, setPendingFiles] = useState<MessageAttachment[]>([])
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showGifPicker, setShowGifPicker] = useState(false)
  const [showStickerPicker, setShowStickerPicker] = useState(false)
  const [channelStickers, setChannelStickers] = useState<ChannelSticker[]>([])
  const [stickersLoading, setStickersLoading] = useState(false)
  const [stickerUploading, setStickerUploading] = useState(false)
  const stickerInputRef = useRef<HTMLInputElement | null>(null)
  const [gifQuery, setGifQuery] = useState('')
  const [gifResults, setGifResults] = useState<Array<{ id: string; title: string; previewUrl: string; originalUrl: string }>>([])
  const [gifLoading, setGifLoading] = useState(false)
  const [gifTab, setGifTab] = useState<'search' | 'saved'>('search')
  const [savedGifs, setSavedGifs] = useState<SavedGif[]>([])
  const [savedGifsLoading, setSavedGifsLoading] = useState(false)
  const [savingGifIds, setSavingGifIds] = useState<string[]>([])
  const [savingGiphyIds, setSavingGiphyIds] = useState<string[]>([])
  const composerInputRef = useRef<HTMLInputElement | null>(null)
  const [imageViewer, setImageViewer] = useState<{ images: MessageAttachment[]; index: number } | null>(null)
  const [uploadingFiles, setUploadingFiles] = useState(false)
  const [isDragActive, setIsDragActive] = useState(false)
  const dragDepthRef = useRef(0)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [openMessageMenu, setOpenMessageMenu] = useState<string | null>(null)

  const activeChannelRef = useRef(activeChannel)
  activeChannelRef.current = activeChannel

  const activeDmUserRef = useRef(activeDmUser)
  activeDmUserRef.current = activeDmUser

  const viewModeRef = useRef(viewMode)
  viewModeRef.current = viewMode

  const messagesContainerRef = useRef<HTMLElement | null>(null)
  const unreadDividerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = messagesContainerRef.current
    if (!container) return
    const divider = unreadDividerRef.current
    if (divider) {
      const containerRect = container.getBoundingClientRect()
      const dividerRect = divider.getBoundingClientRect()
      container.scrollTop += dividerRect.top - containerRect.top
    } else {
      container.scrollTop = container.scrollHeight
    }
  }, [messages, dmMessages, unreadChannelMessageId, viewMode, activeChannel, activeDmUser?.id])

  useEffect(() => {
    if (!pendingChannelSearchId || viewMode !== 'server' || loadedChannel !== activeChannel) return
    const element = document.querySelector<HTMLElement>('[data-message-id="' + pendingChannelSearchId + '"]')
    setPendingChannelSearchId(null)
    if (!element) {
      window.alert('Это сообщение больше недоступно: возможно, оно было удалено.')
      return
    }
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    element.classList.add('search-result-focused')
    window.setTimeout(() => element.classList.remove('search-result-focused'), 2400)
  }, [messages, pendingChannelSearchId, loadedChannel, activeChannel, viewMode])

  useEffect(() => {
    function handleAppShortcuts(event: KeyboardEvent) {
      if (event.isComposing) return
      if (recordingShortcut) {
        if (event.key === 'Escape') {
          event.preventDefault()
          setRecordingShortcut(null)
          return
        }
        if (!(event.ctrlKey || event.metaKey) || !event.altKey) return
        const code = event.code
        if (!/^(Key[A-Z]|Digit[0-9]|F[1-9][0-2]?)$/.test(code)) return
        const alreadyUsed = Object.entries(keybinds).some(([action, value]) => action !== recordingShortcut && value === code)
        if (alreadyUsed) {
          event.preventDefault()
          event.stopPropagation()
          window.alert('Это сочетание уже назначено другой команде Spirit. Выбери другое.')
          return
        }
        event.preventDefault()
        event.stopPropagation()
        setKeybinds(current => ({ ...current, [recordingShortcut]: code }))
        setRecordingShortcut(null)
        return
      }
      const modifier = event.ctrlKey || event.metaKey
      const key = event.code
      const target = event.target as HTMLElement | null
      const isTyping = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'))
      if (event.key === 'Escape') {
        if (showGlobalSearch || showDmSearch || showProfileSettings || showPinnedMessages || showAttachmentHistory || showNewMessage || showEmojiPicker) {
          event.preventDefault()
          setShowGlobalSearch(false); setShowDmSearch(false); setShowProfileSettings(false)
          setShowPinnedMessages(false); setShowAttachmentHistory(false); setShowNewMessage(false); setShowEmojiPicker(false)
        }
        return
      }
      if (!modifier || !event.altKey || isTyping) return
      const shortcuts: Record<string, () => void> = {
        [keybinds.search]: () => setShowGlobalSearch(true),
        [keybinds.newDm]: () => setShowNewMessage(true),
        [keybinds.channels]: openServer,
        [keybinds.dms]: openDmSection,
        [keybinds.settings]: openGeneralSettings
      }
      const action = shortcuts[key]
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      action()
    }
    window.addEventListener('keydown', handleAppShortcuts, true)
    return () => window.removeEventListener('keydown', handleAppShortcuts, true)
  }, [showGlobalSearch, showDmSearch, showProfileSettings, showPinnedMessages, showAttachmentHistory, showNewMessage, showEmojiPicker, name, bio, customStatus, keybinds, recordingShortcut])
  useEffect(() => {
    if (!imageViewer) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setImageViewer(null)
      if (event.key === 'ArrowLeft') setImageViewer(current => current ? { ...current, index: (current.index - 1 + current.images.length) % current.images.length } : null)
      if (event.key === 'ArrowRight') setImageViewer(current => current ? { ...current, index: (current.index + 1) % current.images.length } : null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [imageViewer])

  // =================================
  // ЗАГРУЗКА ДАННЫХ
  // =================================

  async function loadChannels() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setChannelsLoading(true)
    setChannelsError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/channels`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) throw new Error('Не удалось загрузить каналы')

      const data = await response.json()
      const loadedChannels: Channel[] = data.channels || []
      setChannels(loadedChannels)

      if (
        loadedChannels.length > 0 &&
        !loadedChannels.some(channel => channel.id === activeChannelRef.current)
      ) {
        setActiveChannel(loadedChannels[0].id)
      }
    } catch (error) {
      console.error('Ошибка загрузки каналов:', error)
      setChannelsError(error instanceof Error ? error.message : 'Не удалось загрузить каналы')
    } finally {
      setChannelsLoading(false)
    }
  }

  async function loadDmUsers() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setDmUsersLoading(true)
    setDmUsersError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/users`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) throw new Error('Не удалось загрузить пользователей')

      const data = await response.json()
      setDmUsers(data.users || [])
    } catch (error) {
      console.error('Ошибка загрузки пользователей:', error)
      setDmUsersError(error instanceof Error ? error.message : 'Не удалось загрузить участников')
    } finally {
      setDmUsersLoading(false)
    }
  }

  async function loadDmConversations() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setDmConversationsLoading(true)
    setDmConversationsError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/dms`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) throw new Error('Не удалось загрузить диалоги')

      const data = await response.json()
      setDmConversations(data.conversations || [])
    } catch (error) {
      console.error('Ошибка загрузки диалогов:', error)
      setDmConversationsError(error instanceof Error ? error.message : 'Не удалось загрузить диалоги')
    } finally {
      setDmConversationsLoading(false)
    }
  }

  async function loadUnread() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(`${SERVER_URL}/api/dms/unread`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) return

      const data = await response.json()
      setUnread(data.unread || {})
    } catch (error) {
      console.error('Ошибка загрузки непрочитанных сообщений:', error)
    }
  }

  async function refreshDmData() {
    await Promise.all([
      loadDmUsers(),
      loadUnread(),
      loadDmConversations()
    ])
  }

  async function loadAttachmentHistory(scope: 'channels' | 'dms') {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAttachmentHistoryScope(scope)
    setShowAttachmentHistory(true)
    setAttachmentHistoryLoading(true)
    setAttachmentHistoryError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/attachment-history?scope=${scope}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить историю вложений')
      setAttachmentHistory(data.items || [])
    } catch (error) {
      setAttachmentHistoryError(error instanceof Error ? error.message : 'Ошибка загрузки истории')
      setAttachmentHistory([])
    } finally {
      setAttachmentHistoryLoading(false)
    }
  }

  function openHistoryAttachment(item: AttachmentHistoryItem) {
    if (item.mimeType.startsWith('image/')) {
      setImageViewer({ images: [item], index: 0 })
      setShowAttachmentHistory(false)
      return
    }
    void downloadAttachment(item)
  }

  async function togglePinnedMessage(message: ChatMessage) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const response = await fetch(`${SERVER_URL}/api/messages/${encodeURIComponent(message.id)}/pin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pinned: !message.pinnedAt })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить закрепление')
      setMessages(prev => prev.map(item => item.id === data.message.id ? data.message : item))
      setOpenMessageMenu(null)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка закрепления')
    }
  }

  function openPinnedMessage(message: ChatMessage) {
    setShowPinnedMessages(false)
    if (message.channel !== activeChannel) {
      setPendingChannelSearchId(message.id)
      changeChannel(message.channel || activeChannel)
      return
    }
    const element = document.querySelector<HTMLElement>('[data-message-id="' + message.id + '"]')
    if (!element) {
      window.alert('Сообщение не найдено в загруженной истории.')
      return
    }
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    element.classList.add('search-result-focused')
    window.setTimeout(() => element.classList.remove('search-result-focused'), 2400)
  }

  async function runGlobalSearch() {
    const query = globalSearchQuery.trim()
    if (query.length < 2) {
      setGlobalSearchError('Введи минимум 2 символа для поиска')
      setGlobalSearchResults([])
      return
    }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setGlobalSearchLoading(true)
    setGlobalSearchError('')
    try {
      const params = new URLSearchParams({ q: query, scope: 'channels' })
      if (globalSearchChannel) params.set('channelId', globalSearchChannel)
      if (globalSearchAuthor) params.set('authorId', globalSearchAuthor)
      if (globalSearchDateFrom) params.set('dateFrom', globalSearchDateFrom)
      if (globalSearchDateTo) params.set('dateTo', globalSearchDateTo)
      const response = await fetch(`${SERVER_URL}/api/search?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить поиск')
      setGlobalSearchResults(data.results || [])
    } catch (error) {
      setGlobalSearchError(error instanceof Error ? error.message : 'Ошибка поиска')
      setGlobalSearchResults([])
    } finally {
      setGlobalSearchLoading(false)
    }
  }

  async function runDmSearch() {
    const query = dmSearchQuery.trim()
    if (query.length < 2) { setDmSearchError('Введи минимум 2 символа для поиска'); setDmSearchResults([]); return }
    if (!activeDmUser) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setDmSearchLoading(true)
    setDmSearchError('')
    try {
      const params = new URLSearchParams({ q: query, scope: 'dms', userId: activeDmUser.id })
      if (dmSearchAuthor) params.set('authorId', dmSearchAuthor === 'me' ? myId : activeDmUser.id)
      if (dmSearchDateFrom) params.set('dateFrom', dmSearchDateFrom)
      if (dmSearchDateTo) params.set('dateTo', dmSearchDateTo)
      const response = await fetch(`${SERVER_URL}/api/search?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить поиск')
      setDmSearchResults(data.results || [])
    } catch (error) {
      setDmSearchError(error instanceof Error ? error.message : 'Ошибка поиска')
      setDmSearchResults([])
    } finally { setDmSearchLoading(false) }
  }

  function openDmSearchResult(result: SearchResult) {
    setShowDmSearch(false)
    const element = document.querySelector('[data-message-id="' + result.message.id + '"]')
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (element) {
      element.classList.add('search-result-focused')
      window.setTimeout(() => element.classList.remove('search-result-focused'), 1800)
    } else {
      window.alert('Это сообщение больше недоступно: возможно, оно было удалено.')
    }
  }

  function openSearchResult(result: SearchResult) {
    setShowGlobalSearch(false)
    if (result.type === 'channel' && result.channel) {
      if (!channels.some(channel => channel.id === result.channel?.id)) {
        window.alert('Этот канал больше недоступен.')
        return
      }
      setPendingChannelSearchId(result.message.id)
      changeChannel(result.channel.id)
      return
    }
    if (result.type === 'dm' && result.user) {
      const user = dmUsers.find(item => item.id === result.user?.id)
      if (user) openDm(user)
      else {
        void openDm({
          id: result.user.id, name: result.user.name, color: '#9c82ff', online: false
        })
      }
    }
  }

  const filteredDmUsers = useMemo(() => {
    const query = dmSearch.trim().toLowerCase()
    if (!query) return dmUsers
    return dmUsers.filter(user => user.name.toLowerCase().includes(query))
  }, [dmUsers, dmSearch])

  function getProfile(accountId?: string) {
    if (!accountId) return undefined
    if (accountId === myId) return { id: myId, name: accountUsername, serverName: name, color: myColor, avatarUrl }
    return dmUsers.find(user => user.id === accountId)
      || users.find(user => user.accountId === accountId)
  }

  // =================================
  // ИНДИКАТОР НАБОРА ТЕКСТА
  // =================================

  function stopDmTyping(targetId = typingTargetRef.current) {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = null
    }

    if (targetId && socket?.connected) {
      socket.emit('dm:typing', { toId: targetId, isTyping: false })
    }

    typingTargetRef.current = null
  }

  function handleDmDraftChange(value: string) {
    setDmDraft(value)
    const recipient = activeDmUserRef.current

    if (!recipient || !socket?.connected || !connected) return

    if (!value.trim()) {
      stopDmTyping(recipient.id)
      return
    }

    if (typingTargetRef.current !== recipient.id) {
      stopDmTyping()
      typingTargetRef.current = recipient.id
      socket.emit('dm:typing', { toId: recipient.id, isTyping: true })
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)

    typingTimeoutRef.current = setTimeout(() => {
      stopDmTyping(recipient.id)
    }, 1500)
  }

  // =================================
  // ЛИЧНЫЕ ДИАЛОГИ
  // =================================

  async function openDm(user: DmUser) {
    setShowDmSearch(false)
    setReplyTo(null)
    setPendingFiles([])
    setOpenMessageMenu(null)
    stopDmTyping()
    setIsOtherTyping(false)
    setViewMode('dms')
    setShowNewMessage(false)
    setDmSearch('')
    setActiveDmUser(user)
    activeDmUserRef.current = user
    setDmMessages([])
    setDmDraft('')
    cancelEdit()

    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(user.id)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось открыть диалог')
      if (activeDmUserRef.current?.id !== user.id) return

      setDmMessages(data.messages || [])

      await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(user.id)}/read`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      setUnread(prev => {
        const next = { ...prev }
        delete next[user.id]
        return next
      })

      refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка загрузки диалога')
    }
  }

  function addDmMessage(message: DirectMessage) {
    setDmMessages(prev => {
      if (prev.some(item => item.id === message.id)) return prev
      return [...prev, message]
    })
  }

  // =================================
  // АВТОРИЗАЦИЯ
  // =================================

  useEffect(() => {
    const token = localStorage.getItem('spirit-token')

    if (!token) {
      setAuthChecked(true)
      return
    }

    fetch(`${SERVER_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async response => {
        if (!response.ok) throw new Error('Сессия истекла')
        return response.json()
      })
      .then(data => {
        setName(data.user.name)
        setAccountUsername(data.user.username || data.user.name)
        setBio(data.user.bio || '')
        setCustomStatus(data.user.customStatus || '')
        setPresenceStatus(data.user.presenceStatus || 'online')
      setNotificationSettings({ ...defaultNotificationSettings, ...(data.user.notificationSettings || {}) })
        setNotificationSettings({ ...defaultNotificationSettings, ...(data.user.notificationSettings || {}) })
        setPrivacySettings({ ...defaultPrivacySettings, ...(data.user.privacySettings || {}) })
        setAppearanceSettings({ ...defaultAppearanceSettings, ...(data.user.appearanceSettings || {}) })
        setAvatarUrl(data.user.avatarUrl || '')
        setMyId(data.user.id)
        setRole(data.user.role || 'member')
      })
      .catch(() => localStorage.removeItem('spirit-token'))
      .finally(() => setAuthChecked(true))
  }, [])

  useEffect(() => {
    if (!name || !authChecked) return
    loadChannels()
    refreshDmData()
  }, [name, authChecked])

  async function enter(e: FormEvent) {
    e.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    try {
      const endpoint = authMode === 'register' ? '/api/register' : '/api/login'
      const body = authMode === 'register'
        ? { name: draftName.trim(), email: email.trim(), password }
        : { email: email.trim(), password }

      const response = await fetch(`${SERVER_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить вход')

      localStorage.setItem('spirit-token', data.token)
      setName(data.user.name)
      setAccountUsername(data.user.username || data.user.name)
      setBio(data.user.bio || '')
      setCustomStatus(data.user.customStatus || '')
      setPresenceStatus(data.user.presenceStatus || 'online')
      setAppearanceSettings({ ...defaultAppearanceSettings, ...(data.user.appearanceSettings || {}) })
      setAvatarUrl(data.user.avatarUrl || '')
      setMyId(data.user.id)
      setRole(data.user.role || 'member')
      setPassword('')
      setDraftName('')
      setViewMode('server')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Ошибка соединения с сервером')
    } finally {
      setAuthLoading(false)
    }
  }

  async function saveNotificationSettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setNotificationSaving(true)
    setProfileError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/me/notifications`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(notificationSettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки уведомлений')
      setNotificationSettings({ ...defaultNotificationSettings, ...data.notificationSettings })
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка сохранения настроек уведомлений')
    } finally {
      setNotificationSaving(false)
    }
  }

  async function savePrivacySettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setPrivacySaving(true)
    setProfileError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/me/privacy`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(privacySettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки приватности')
      setPrivacySettings({ ...defaultPrivacySettings, ...data.privacySettings })
      await Promise.all([loadDmUsers(), loadDmConversations()])
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка сохранения настроек приватности')
    } finally {
      setPrivacySaving(false)
    }
  }

  async function saveAppearanceSettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAppearanceSaving(true)
    setProfileError('')
    try {
      const response = await fetch(`${SERVER_URL}/api/me/appearance`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(appearanceSettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки интерфейса')
      setAppearanceSettings({ ...defaultAppearanceSettings, ...data.appearanceSettings })
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка сохранения настроек интерфейса')
    } finally {
      setAppearanceSaving(false)
    }
  }
  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    setProfileError('')
    setProfileSaving(true)
    const token = localStorage.getItem('spirit-token')
    try {
      const response = await fetch(`${SERVER_URL}/api/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: profileNameDraft,
          bio: profileBioDraft,
          customStatus: profileStatusDraft
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить профиль')
      setName(data.user.name)
      setBio(data.user.bio || '')
      setCustomStatus(data.user.customStatus || '')
      setAvatarUrl(data.user.avatarUrl || '')
      setDmUsers(current => current.map(user => user.id === myId
        ? { ...user, serverName: data.user.name, bio: data.user.bio, customStatus: data.user.customStatus, avatarUrl: data.user.avatarUrl || '' }
        : user))
      setShowProfileSettings(false)
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка сохранения профиля')
    } finally {
      setProfileSaving(false)
    }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setProfileError('Выбери файл изображения'); return }
    if (file.size > 5 * 1024 * 1024) { setProfileError('Аватар не должен превышать 5 МБ'); return }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAvatarUploading(true)
    setProfileError('')
    try {
      const response = await fetch(SERVER_URL + '/api/me/avatar', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name)
        },
        body: file
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить аватар')
      setAvatarUrl(data.user.avatarUrl ? data.user.avatarUrl + '?v=' + Date.now() : '')
      await loadDmUsers()
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка загрузки аватара')
    } finally {
      setAvatarUploading(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ''
    }
  }

  async function removeAvatar() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAvatarUploading(true)
    setProfileError('')
    try {
      const response = await fetch(SERVER_URL + '/api/me/avatar', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить аватар')
      setAvatarUrl('')
      await loadDmUsers()
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка удаления аватара')
    } finally {
      setAvatarUploading(false)
    }
  }

  function openGeneralSettings() {
    setProfileNameDraft(name)
    setProfileBioDraft(bio)
    setProfileStatusDraft(customStatus)
    setSettingsTab('profile')
    setProfileError('')
    setShowProfileSettings(true)
  }

  // =================================
  // КАНАЛЫ
  // =================================

  async function createChannel() {
    if (role !== 'admin') return

    const channelName = window.prompt('Название нового канала:')
    if (!channelName || !channelName.trim()) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(`${SERVER_URL}/api/channels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: channelName.trim() })
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось создать канал')

      setChannels(data.channels || [])
      setViewMode('server')
      setActiveDmUser(null)
      activeDmUserRef.current = null
      setActiveChannel(data.channel.id)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка создания канала')
    }
  }

  async function deleteChannel(channel: Channel) {
    if (role !== 'admin') return

    if (!window.confirm(
      `Удалить канал #${channel.name}?\n\nВсе сообщения этого канала также будут удалены. Это действие нельзя отменить.`
    )) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/channels/${encodeURIComponent(channel.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить канал')

      const updatedChannels: Channel[] = data.channels || []
      setChannels(updatedChannels)

      if (activeChannelRef.current === channel.id) {
        setMessages([])
        if (updatedChannels.length > 0) setActiveChannel(updatedChannels[0].id)
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления канала')
    }
  }

  // =================================
  // SOCKET.IO
  // =================================

  useEffect(() => {
    if (!name || !authChecked || !myId) return

    const token = localStorage.getItem('spirit-token')
    if (!token) {
      setName('')
      return
    }

    const s = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      auth: { token }
    })

    setSocket(s)

    s.on('connect', () => {
      setConnected(true)
      refreshDmData()
    })

    s.on('presence:changed', (value: 'online' | 'dnd' | 'away' | 'invisible') => {
      setPresenceStatus(value)
    })

    s.on('disconnect', () => {
      setConnected(false)
      setIsOtherTyping(false)
      typingTargetRef.current = null

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        typingTimeoutRef.current = null
      }
    })

    s.on('connect_error', error => {
      setConnected(false)
      console.error('Spirit connection error:', error.message)
    })

    s.on('channel:history', (data: ChannelHistory) => {
      if (
        viewModeRef.current === 'server' &&
        data.channel === activeChannelRef.current
      ) {
        setMessages(data.messages)
        setLoadedChannel(data.channel)
        setUnreadChannelMessageId(data.unreadMessageId || null)
      }
    })

    s.on('message', (item: ChatMessage) => {
      if (viewModeRef.current === 'server' && item.channel === activeChannelRef.current) {
        setMessages(prev => [...prev, item].slice(-150))
        s.emit('channel:read', { channel: item.channel, messageId: item.id })
      } else if (item.authorId !== myId && presenceStatusRef.current !== 'dnd' && notificationSettingsRef.current.enabled && notificationSettingsRef.current.channelMessages) {
        setDmNotification({ fromName: `#${item.channel || 'канал'} · ${item.user}`, text: item.text })
        playNotificationSound()
      }
    })

    s.on('message:updated', (updated: ChatMessage) => {
      setMessages(prev =>
        prev.map(message => message.id === updated.id ? updated : message)
      )
    })

    s.on('message:deleted', (data: { messageId: string }) => {
      setMessages(prev => prev.filter(message => message.id !== data.messageId))
    })

    s.on('channels:updated', (updatedChannels: Channel[]) => {
      setChannels(updatedChannels)

      if (
        updatedChannels.length > 0 &&
        !updatedChannels.some(channel => channel.id === activeChannelRef.current)
      ) {
        setMessages([])
        setActiveChannel(updatedChannels[0].id)
      }
    })

    s.on('presence', (list: PresenceUser[]) => {
      setUsers(list)
      setDmUsers(prev => prev.map(user => {
        const onlineUser = list.find(item => item.accountId === user.id)
        return {
          ...user,
          online: Boolean(onlineUser),
          ...(onlineUser ? {
            serverName: onlineUser.name,
            avatarUrl: onlineUser.avatarUrl || user.avatarUrl,
            presenceStatus: onlineUser.presenceStatus || 'online'
          } : { presenceStatus: 'invisible' })
        }
      }))
      setDmConversations(prev => prev.map(conversation => {
        const onlineUser = list.find(item => item.accountId === conversation.user.id)
        return onlineUser
          ? { ...conversation, user: { ...conversation.user, serverName: onlineUser.name, avatarUrl: onlineUser.avatarUrl || conversation.user.avatarUrl, online: true, presenceStatus: onlineUser.presenceStatus || 'online' } }
          : { ...conversation, user: { ...conversation.user, online: false, presenceStatus: 'invisible' } }
      }))
      setActiveDmUser(current => {
        if (!current) return current
        const onlineUser = list.find(item => item.accountId === current.id)
        return onlineUser
          ? { ...current, serverName: onlineUser.name, avatarUrl: onlineUser.avatarUrl || current.avatarUrl, online: true, presenceStatus: onlineUser.presenceStatus || 'online' }
          : { ...current, online: false, presenceStatus: 'invisible' }
      })

      const onlineIds = new Set(list.map(user => user.accountId).filter(Boolean))

      setDmUsers(prev =>
        prev.map(user => {
          const presence = list.find(item => item.accountId === user.id)
          return {
            ...user,
            online: onlineIds.has(user.id),
            presenceStatus: presence?.presenceStatus || (onlineIds.has(user.id) ? 'online' : 'invisible')
          }
        })
      )

      setDmConversations(prev =>
        prev.map(conversation => {
          const presence = list.find(item => item.accountId === conversation.user.id)
          return {
            ...conversation,
            user: {
              ...conversation.user,
              online: onlineIds.has(conversation.user.id),
              presenceStatus: presence?.presenceStatus || 'invisible'
            }
          }
        })
      )
    })

    s.on('profile:updated', (profile: { id: string; name: string; username?: string; bio?: string; customStatus?: string; avatarUrl?: string; authoredMessageIds?: string[] }) => {
      if (profile.id === myId) {
        setName(profile.name)
        setBio(profile.bio || '')
        setCustomStatus(profile.customStatus || '')
        setAvatarUrl(profile.avatarUrl || '')
      }
      setUsers(prev => prev.map(user => user.accountId === profile.id
        ? { ...user, name: profile.name, avatarUrl: profile.avatarUrl || '' } : user))
      setDmUsers(prev => prev.map(user => user.id === profile.id
        ? { ...user, serverName: profile.name, bio: profile.bio || '', customStatus: profile.customStatus || '', avatarUrl: profile.avatarUrl || '' } : user))
      setDmConversations(prev => prev.map(item => item.user.id === profile.id
        ? { ...item, user: { ...item.user, serverName: profile.name, avatarUrl: profile.avatarUrl || '' } } : item))
      setActiveDmUser(prev => prev?.id === profile.id
        ? { ...prev, serverName: profile.name, avatarUrl: profile.avatarUrl || '' } : prev)
      const authoredIds = new Set(profile.authoredMessageIds || [])
      setMessages(prev => prev.map(message => ({
        ...message,
        ...(message.authorId === profile.id ? { user: profile.name } : {}),
        ...(message.replyTo && authoredIds.has(message.replyTo.messageId)
          ? { replyTo: { ...message.replyTo, user: profile.name } } : {})
      })))
      setDmMessages(prev => prev.map(message => ({
        ...message,
        ...(message.fromId === profile.id ? { fromName: profile.username || message.fromName } : {}),
        ...(message.replyTo && authoredIds.has(message.replyTo.messageId)
          ? { replyTo: { ...message.replyTo, user: profile.name } } : {})
      })))
    })

    s.on('dm:message', (message: DirectMessage) => {
      const currentDm = activeDmUserRef.current
      const belongsToCurrentUser =
        message.fromId === myId || message.toId === myId

      if (!belongsToCurrentUser) return

      const otherUserId = message.fromId === myId ? message.toId : message.fromId

      if (viewModeRef.current === 'dms' && currentDm?.id === otherUserId) {
        addDmMessage(message.toId === myId
          ? { ...message, readAt: new Date().toISOString() }
          : message)

        if (message.toId === myId) {
          fetch(`${SERVER_URL}/api/dms/${encodeURIComponent(otherUserId)}/read`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` }
          })

          setUnread(prev => {
            const next = { ...prev }
            delete next[otherUserId]
            return next
          })
        }
        } else if (message.toId === myId) {
          setUnread(prev => ({
            ...prev,
            [otherUserId]: (prev[otherUserId] || 0) + 1
          }))

          if (presenceStatusRef.current !== 'dnd' && notificationSettingsRef.current.enabled && notificationSettingsRef.current.directMessages) {
            setDmNotification({ fromName: message.fromName, text: message.text })
            playNotificationSound()
          }
        }
      refreshDmData()
    })

    s.on('dm:updated', (updated: DirectMessage) => {
      const currentUser = activeDmUserRef.current

      if (
        currentUser &&
        (
          (updated.fromId === myId && updated.toId === currentUser.id) ||
          (updated.toId === myId && updated.fromId === currentUser.id)
        )
      ) {
        setDmMessages(prev =>
          prev.map(message => message.id === updated.id ? updated : message)
        )
      }

      refreshDmData()
    })

    s.on('dm:deleted', (data: {
      messageId: string
      fromId: string
      toId: string
    }) => {
      const currentUser = activeDmUserRef.current

      if (
        currentUser &&
        (
          (data.fromId === myId && data.toId === currentUser.id) ||
          (data.toId === myId && data.fromId === currentUser.id)
        )
      ) {
        setDmMessages(prev =>
          prev.filter(message => message.id !== data.messageId)
        )
      }

      refreshDmData()
    })

    s.on('dm:read', (data: { userId: string; readAt: string }) => {
      setDmMessages(prev =>
        prev.map(message =>
          message.fromId === myId && message.toId === data.userId
            ? { ...message, readAt: data.readAt }
            : message
        )
      )
    })

    s.on('dm:typing', (data: { userId: string; isTyping: boolean }) => {
      if (activeDmUserRef.current?.id === data.userId) {
        setIsOtherTyping(data.isTyping)
      }
    })

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        typingTimeoutRef.current = null
      }

      typingTargetRef.current = null
      setIsOtherTyping(false)
      s.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [name, authChecked, myId])

  useEffect(() => {
    if (!socket || !connected || viewMode !== 'server') return
    setMessages([])
    socket.emit('channel:join', { channel: activeChannel })
  }, [socket, connected, activeChannel, viewMode])

  // =================================
  // ПЕРЕКЛЮЧЕНИЕ РАЗДЕЛОВ
  // =================================

  function openServer() {
    setPendingFiles([])
    setReplyTo(null)
    setOpenMessageMenu(null)
    stopDmTyping()
    setIsOtherTyping(false)
    setViewMode('server')
    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmDraft('')
    setShowNewMessage(false)
    setDmSearch('')
    cancelEdit()
  }

  function openDmSection() {
    setPendingFiles([])
    setReplyTo(null)
    setOpenMessageMenu(null)
    setViewMode('dms')
    setShowNewMessage(false)
    setDmSearch('')
    refreshDmData()
  }

  function changeChannel(channelId: string) {
    setShowDmSearch(false)
    setPendingFiles([])
    setReplyTo(null)
    setOpenMessageMenu(null)
    stopDmTyping()
    setIsOtherTyping(false)
    setViewMode('server')

    if (channelId === activeChannel && !activeDmUser) return

    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmDraft('')
    setMessages([])
    setLoadedChannel(null)
    setActiveChannel(channelId)
    cancelEdit()
  }

  const myColor = useMemo(
    () => palette[
      Math.abs(name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % palette.length
    ],
    [name]
  )

  const channelName =
    channels.find(channel => channel.id === activeChannel)?.name || 'общий'

  const isDmOpen = viewMode === 'dms' && Boolean(activeDmUser)


  function handleDragEnter(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    if (!event.dataTransfer.types.includes('Files')) return
    dragDepthRef.current += 1
    setIsDragActive(true)
  }

  function handleDragOver(event: React.DragEvent<HTMLElement>) {
    event.preventDefault()
    if (event.dataTransfer.types.includes('Files')) event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: React.DragEvent<HTMLElement>) {
    event.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDragActive(false)
  }

  function handleFileDrop(event: React.DragEvent<HTMLElement>) {
    event.preventDefault()
    dragDepthRef.current = 0
    setIsDragActive(false)
    if (event.dataTransfer.files.length) void uploadSelectedFiles(event.dataTransfer.files)
  }

  async function uploadSelectedFiles(files: FileList | File[]) {
    const targetType = isDmOpen ? 'dm' : 'channel'
    const targetId = isDmOpen ? activeDmUser?.id : activeChannel
    if (!targetId || uploadingFiles) return
    const selected = Array.from(files)
    if (!selected.length) return
    if (selected.length + pendingFiles.length > 10) {
      window.alert('К одному сообщению можно прикрепить не более 10 файлов'); return
    }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setUploadingFiles(true)
    try {
      const uploaded: MessageAttachment[] = []
      for (const file of selected) {
        const response = await fetch(`${SERVER_URL}/api/uploads`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': file.type || 'application/octet-stream',
            'X-Spirit-Target-Type': targetType,
            'X-Spirit-Target-Id': targetId,
            'X-File-Name': encodeURIComponent(file.name)
          },
          body: file
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || `Не удалось загрузить ${file.name}`)
        uploaded.push(data.attachment)
      }
      setPendingFiles(prev => [...prev, ...uploaded])
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка загрузки файла')
    } finally {
      setUploadingFiles(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function downloadAttachment(file: MessageAttachment) {
    const token = localStorage.getItem('spirit-token') || ''
    try {
      const response = await fetch(`${SERVER_URL}${file.url}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!response.ok) throw new Error('Не удалось скачать файл')
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = file.originalName
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка скачивания файла')
    }
  }

  function renderAttachments(attachments: MessageAttachment[] | undefined) {
    if (!attachments?.length) return null
    const images = attachments.filter(file => file.mimeType.startsWith('image/'))
    return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      {attachments.map(file => {
        const url = `${SERVER_URL}${file.url}`
        const token = localStorage.getItem('spirit-token') || ''
        const isImage = file.mimeType.startsWith('image/')
        return isImage ? (
          file.mimeType === 'image/gif' ? (
            <div key={file.id} className="message-gif-wrap">
              <button type="button" onClick={() => setImageViewer({ images, index: images.findIndex(image => image.id === file.id) })}
                aria-label="Открыть GIF" className="message-gif-attachment"
                style={{ display: 'block', width: 'min(420px, 100%)', maxWidth: '100%', padding: 0, border: 0, borderRadius: 0, background: 'transparent', cursor: 'zoom-in', textAlign: 'left' }}>
                <AttachmentImage url={url} token={token} alt="GIF" large />
              </button>
              <button type="button" className={`message-gif-save ${savedGifs.some(gif => gif.id === file.id) ? 'is-saved' : ''}`} onClick={() => void toggleMessageGifFavorite(file.id)}
                disabled={savingGifIds.includes(file.id)} title={savedGifs.some(gif => gif.id === file.id) ? "Убрать из избранного" : "Сохранить в мои GIF"} aria-label={savedGifs.some(gif => gif.id === file.id) ? "Убрать GIF из избранного" : "Сохранить GIF"}>
                {savingGifIds.includes(file.id) ? '…' : savedGifs.some(gif => gif.id === file.id) ? '★' : <BookmarkPlus size={15} />}
              </button>
            </div>
          ) : (
            <div key={file.id} className="message-gif-wrap">
              <button type="button" onClick={() => setImageViewer({ images, index: images.findIndex(image => image.id === file.id) })}
                aria-label={`Открыть изображение ${file.originalName}`} className="message-gif-attachment"
                style={{ display: 'block', width: 'fit-content', maxWidth: '100%', padding: 0, border: 0, borderRadius: 0, background: 'transparent', cursor: 'zoom-in', textAlign: 'left' }}>
                <AttachmentImage url={url} token={token} alt={file.originalName} large />
              </button>
            </div>
          )
        ) : (
          <button key={file.id} type="button" onClick={() => void downloadAttachment(file)}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5, maxWidth: 220,
              padding: 8, border: '1px solid rgba(156,130,255,0.28)', borderRadius: 8,
              background: 'rgba(156,130,255,0.07)', color: '#c9bcff', cursor: 'pointer', textAlign: 'left', fontSize: 12 }}>
            <span style={{ fontSize: 22 }}>📎</span>
            <span style={{ overflowWrap: 'anywhere' }}>{file.originalName}</span>
            <small style={{ color: '#9187aa' }}>{(file.size / 1024 / 1024).toFixed(2)} МБ · скачать</small>
          </button>
        )
      })}
    </div>
  }

  // =================================
  // ОТПРАВКА СООБЩЕНИЙ
  // =================================

async function searchGifs() {
  const query = gifQuery.trim()
  if (query.length < 2) return
  setGifLoading(true)
  try {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    const response = await fetch(`${SERVER_URL}/api/gifs/search?q=${encodeURIComponent(query)}`, { headers: { Authorization: 'Bearer ' + token } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось найти GIF')
    setGifResults(Array.isArray(data.gifs) ? data.gifs : [])
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка поиска GIF')
  } finally {
    setGifLoading(false)
  }
}


async function loadSavedGifs() {
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  setSavedGifsLoading(true)
  try {
    const response = await fetch(SERVER_URL + '/api/me/saved-gifs', { headers: { Authorization: 'Bearer ' + token } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось загрузить коллекцию GIF')
    setSavedGifs(Array.isArray(data.gifs) ? data.gifs : [])
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка загрузки коллекции GIF')
  } finally {
    setSavedGifsLoading(false)
  }
}

async function saveGifAttachment(attachmentId: string) {
  const token = localStorage.getItem('spirit-token')
  if (!token || savingGifIds.includes(attachmentId)) return
  setSavingGifIds(current => [...current, attachmentId])
  try {
    const response = await fetch(`${SERVER_URL}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token }
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось сохранить GIF')
    await loadSavedGifs()
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка сохранения GIF')
  } finally {
    setSavingGifIds(current => current.filter(id => id !== attachmentId))
  }
}

async function toggleMessageGifFavorite(attachmentId: string) {
  if (savingGifIds.includes(attachmentId)) return
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  setSavingGifIds(current => [...current, attachmentId])
  try {
    const response = await fetch(SERVER_URL + '/api/me/saved-gifs', { headers: { Authorization: 'Bearer ' + token } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось проверить избранное')
    const isSaved = Array.isArray(data.gifs) && data.gifs.some((gif: SavedGif) => gif.id === attachmentId)
    setSavedGifs(Array.isArray(data.gifs) ? data.gifs : [])
    if (isSaved) {
      const removeResponse = await fetch(`${SERVER_URL}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
      })
      const removeData = await removeResponse.json()
      if (!removeResponse.ok) throw new Error(removeData.error || 'Не удалось убрать GIF из избранного')
      setSavedGifs(current => current.filter(gif => gif.id !== attachmentId))
    } else {
      const saveResponse = await fetch(`${SERVER_URL}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }
      })
      const saveData = await saveResponse.json()
      if (!saveResponse.ok) throw new Error(saveData.error || 'Не удалось сохранить GIF')
      await loadSavedGifs()
    }
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка изменения избранного')
  } finally {
    setSavingGifIds(current => current.filter(id => id !== attachmentId))
  }
}

async function removeSavedGif(attachmentId: string) {
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  try {
    const response = await fetch(`${SERVER_URL}/api/me/saved-gifs/${encodeURIComponent(attachmentId)}`, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось удалить GIF')
    setSavedGifs(current => current.filter(gif => gif.id !== attachmentId))
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка удаления GIF')
  }
}

async function loadChannelStickers(channelId: string = activeChannel) {
  const token = localStorage.getItem('spirit-token')
  if (!token || !channelId) return
  setStickersLoading(true)
  try {
    const response = await fetch(SERVER_URL + '/api/channels/' + encodeURIComponent(channelId) + '/stickers', { headers: { Authorization: 'Bearer ' + token } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось загрузить стикеры')
    setChannelStickers(Array.isArray(data.stickers) ? data.stickers : [])
  } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка загрузки стикеров') }
  finally { setStickersLoading(false) }
}

async function addChannelSticker(file: File) {
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  if (!activeChannel) { window.alert('Сначала выбери канал.'); return }
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) { window.alert('Поддерживаются PNG, JPG, WebP и GIF.'); return }
  if (file.size > 5 * 1024 * 1024) { window.alert('Размер стикера не должен превышать 5 МБ.'); return }
  setStickerUploading(true)
  try {
    const uploadResponse = await fetch(SERVER_URL + '/api/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name), 'X-Spirit-Target-Type': 'channel', 'X-Spirit-Target-Id': activeChannel }, body: file })
    const uploadData = await uploadResponse.json()
    if (!uploadResponse.ok) throw new Error(uploadData.error || 'Не удалось загрузить изображение')
    const response = await fetch(SERVER_URL + '/api/channels/' + encodeURIComponent(activeChannel) + '/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ attachmentId: uploadData.attachment.id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) }) })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось добавить стикер')
    await loadChannelStickers(activeChannel)
  } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка добавления стикера') }
  finally { setStickerUploading(false); if (stickerInputRef.current) stickerInputRef.current.value = '' }
}

async function deleteChannelSticker(sticker: ChannelSticker) {
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  if (!window.confirm('Удалить стикер «' + sticker.name + '» из канала?')) return
  try {
    const response = await fetch(SERVER_URL + '/api/channels/' + encodeURIComponent(sticker.channelId) + '/stickers/' + encodeURIComponent(sticker.id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось удалить стикер')
    setChannelStickers(current => current.filter(item => item.id !== sticker.id))
  } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка удаления стикера') }
}

async function sendChannelSticker(sticker: ChannelSticker) {
  const token = localStorage.getItem('spirit-token')
  if (!token) return
  setUploadingFiles(true)
  try {
    if (!isDmOpen) {
      if (!socket || !connected) throw new Error('Нет соединения с сервером')
      if (sticker.channelId !== activeChannel) throw new Error('Стикер относится к другому каналу')
      socket.emit('chat:send', { text: '', channel: activeChannel, replyToMessageId: null, attachmentIds: [sticker.attachment.id] })
    } else {
      if (!activeDmUser) throw new Error('Личный чат не выбран')
      const imageResponse = await fetch(SERVER_URL + sticker.attachment.url, { headers: { Authorization: 'Bearer ' + token } })
      if (!imageResponse.ok) throw new Error('Не удалось получить стикер')
      const blob = await imageResponse.blob()
      const uploadResponse = await fetch(SERVER_URL + '/api/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': sticker.attachment.mimeType, 'X-File-Name': encodeURIComponent(sticker.attachment.originalName), 'X-Spirit-Target-Type': 'dm', 'X-Spirit-Target-Id': activeDmUser.id }, body: blob })
      const uploadData = await uploadResponse.json()
      if (!uploadResponse.ok) throw new Error(uploadData.error || 'Не удалось подготовить стикер для личного сообщения')
      await sendUploadedGif(uploadData.attachment as MessageAttachment, 'dm', activeDmUser.id)
    }
    setShowStickerPicker(false)
  } catch (error) { window.alert(error instanceof Error ? error.message : 'Ошибка отправки стикера') }
  finally { setUploadingFiles(false) }
}
async function sendUploadedGif(attachment: MessageAttachment, targetType: 'channel' | 'dm', targetId: string) {
  const token = localStorage.getItem('spirit-token')
  if (!token) throw new Error('Необходима авторизация')
  if (targetType === 'dm') {
    const recipient = activeDmUser
    if (!recipient || recipient.id !== targetId) throw new Error('Личный чат уже изменился. Выбери GIF ещё раз.')
    const response = await fetch(`${SERVER_URL}/api/dms/${encodeURIComponent(targetId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ text: '', replyToMessageId: null, attachmentIds: [attachment.id] })
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось отправить GIF')
    addDmMessage(data.message)
    refreshDmData()
  } else {
    if (!socket || !connected) throw new Error('Нет соединения с сервером')
    socket.emit('chat:send', { text: '', channel: targetId, replyToMessageId: null, attachmentIds: [attachment.id] })
  }
  setShowGifPicker(false)
  setGifResults([])
  setGifQuery('')
}

async function uploadGifBlob(blob: Blob, token: string, targetType: 'channel' | 'dm', targetId: string, filename: string) {
  if (blob.size > 25 * 1024 * 1024) throw new Error('GIF превышает лимит 25 МБ')
  const uploadResponse = await fetch(SERVER_URL + '/api/uploads', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'image/gif',
      'X-File-Name': encodeURIComponent(filename),
      'X-Spirit-Target-Type': targetType,
      'X-Spirit-Target-Id': targetId
    },
    body: blob
  })
  const uploadData = await uploadResponse.json()
  if (!uploadResponse.ok) throw new Error(uploadData.error || 'Не удалось сохранить GIF')
  return uploadData.attachment as MessageAttachment
}

async function toggleSearchGifFavorite(gif: { id: string; title: string; originalUrl: string }) {
  if (savingGiphyIds.includes(gif.id)) return
  setSavingGiphyIds(current => [...current, gif.id])
  try {
    const existing = savedGifs.find(item => item.originalName === 'giphy-' + gif.id + '.gif')
    if (existing) {
      await removeSavedGif(existing.id)
    } else {
      await selectGif(gif, true)
    }
  } finally {
    setSavingGiphyIds(current => current.filter(id => id !== gif.id))
  }
}

async function selectSavedGif(gif: SavedGif) {
  const token = localStorage.getItem('spirit-token')
  const targetType = isDmOpen ? 'dm' : 'channel'
  const targetId = isDmOpen ? activeDmUser?.id : activeChannel
  if (!token || !targetId) return
  setUploadingFiles(true)
  try {
    const gifResponse = await fetch(SERVER_URL + gif.url, { headers: { Authorization: 'Bearer ' + token } })
    if (!gifResponse.ok) throw new Error('Не удалось получить сохранённый GIF')
    const blob = await gifResponse.blob()
    const attachment = await uploadGifBlob(blob, token, targetType, targetId, 'saved-gif-' + Date.now() + '.gif')
    await sendUploadedGif(attachment, targetType, targetId)
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка отправки GIF')
  } finally {
    setUploadingFiles(false)
  }
}

async function selectGif(gif: { id: string; title: string; originalUrl: string }, saveOnly = false) {
  const token = localStorage.getItem('spirit-token')
  const targetType = isDmOpen ? 'dm' : 'channel'
  const targetId = isDmOpen ? activeDmUser?.id : activeChannel
  if (!token || !targetId) return
  setUploadingFiles(true)
  try {
    const gifResponse = await fetch(gif.originalUrl)
    if (!gifResponse.ok) throw new Error('Не удалось загрузить GIF из GIPHY')
    const blob = await gifResponse.blob()
    const attachment = await uploadGifBlob(blob, token, targetType, targetId, 'giphy-' + gif.id + '.gif')
    if (saveOnly) {
      await saveGifAttachment(attachment.id)
    } else {
      await sendUploadedGif(attachment, targetType, targetId)
    }
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Ошибка добавления GIF')
  } finally {
    setUploadingFiles(false)
  }
}

function send(e: FormEvent) {
  e.preventDefault()
  const text = draft.trim()
  if ((!text && pendingFiles.length === 0) || !socket || !connected) return

  socket.emit('chat:send', {
    text,
    channel: activeChannel,
    replyToMessageId: replyTo?.messageId || null,
    attachmentIds: pendingFiles.map(file => file.id)
  })
  setPendingFiles([])

  setDraft('')
  setReplyTo(null)
}

  async function sendDm(e: FormEvent) {
    e.preventDefault()
    const text = dmDraft.trim()
    const recipient = activeDmUser

    if ((!text && pendingFiles.length === 0) || !recipient || !connected) return

    stopDmTyping(recipient.id)
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setDmDraft('')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(recipient.id)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            text,
            replyToMessageId: replyTo?.messageId || null,
            attachmentIds: pendingFiles.map(file => file.id)
          })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось отправить сообщение')

      addDmMessage(data.message)
      setPendingFiles([])
      setReplyTo(null)
      refreshDmData()
    } catch (error) {
      setDmDraft(text)
      window.alert(error instanceof Error ? error.message : 'Ошибка отправки сообщения')
    }
  }

  // =================================
  // SPIRIT 1.0 — РЕДАКТИРОВАНИЕ
  // =================================

  function startEditChannel(message: ChatMessage) {
    if (message.authorId !== myId) return
    setEditingChannelId(message.id)
    setEditingDmId(null)
    setEditDraft(message.text)
  }

  function startEditDm(message: DirectMessage) {
    if (message.fromId !== myId) return
    setEditingDmId(message.id)
    setEditingChannelId(null)
    setEditDraft(message.text)
  }

  function cancelEdit() {
    setEditingChannelId(null)
    setEditingDmId(null)
    setEditDraft('')
  }

  async function saveChannelEdit(messageId: string) {
    const text = editDraft.trim()
    if (!text) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/messages/${encodeURIComponent(messageId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ text })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить сообщение')

      setMessages(prev =>
        prev.map(message => message.id === messageId ? data.message : message)
      )
      cancelEdit()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка редактирования')
    }
  }

  async function saveDmEdit(message: DirectMessage) {
    const text = editDraft.trim()
    if (!text || !activeDmUser) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(activeDmUser.id)}/${encodeURIComponent(message.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ text })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось изменить сообщение')

      setDmMessages(prev =>
        prev.map(item => item.id === message.id ? data.message : item)
      )

      cancelEdit()
      refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка редактирования')
    }
  }

  // =================================
  // SPIRIT 1.0 — УДАЛЕНИЕ
  // =================================

  async function deleteChannelMessage(message: ChatMessage) {
    if (message.authorId !== myId) return
    if (!window.confirm('Удалить это сообщение?')) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/messages/${encodeURIComponent(message.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить сообщение')

      setMessages(prev => prev.filter(item => item.id !== message.id))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления')
    }
  }

  async function deleteDmMessage(message: DirectMessage) {
    if (message.fromId !== myId || !activeDmUser) return
    if (!window.confirm('Удалить это личное сообщение?')) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(activeDmUser.id)}/${encodeURIComponent(message.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить сообщение')

      setDmMessages(prev => prev.filter(item => item.id !== message.id))
      refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления')
    }
  }

  // =================================
  // SPIRIT 1.0 — РЕАКЦИИ
  // =================================

  async function toggleChannelReaction(message: ChatMessage, emoji: string) {
    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/messages/${encodeURIComponent(message.id)}/reactions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ emoji })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось поставить реакцию')

      setMessages(prev =>
        prev.map(item => item.id === message.id ? data.message : item)
      )
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка реакции')
    }
  }

  async function toggleDmReaction(message: DirectMessage, emoji: string) {
    if (!activeDmUser) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(activeDmUser.id)}/${encodeURIComponent(message.id)}/reactions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ emoji })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось поставить реакцию')

      setDmMessages(prev =>
        prev.map(item => item.id === message.id ? data.message : item)
      )
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка реакции')
    }
  }

function renderReactions(
  reactions: Reaction[] | undefined,
  onReact: (emoji: string) => void
) {
  const grouped = (reactions || []).reduce<
    { emoji: string; count: number; mine: boolean }[]
  >((result, reaction) => {
    const existing = result.find(item => item.emoji === reaction.emoji)

    if (existing) {
      existing.count += 1
      if (reaction.userId === myId) existing.mine = true
    } else {
      result.push({
        emoji: reaction.emoji,
        count: 1,
        mine: reaction.userId === myId
      })
    }

    return result
  }, [])

  if (grouped.length === 0) return null

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 5,
      marginTop: 7
    }}>
      {grouped.map(item => (
        <button
          key={item.emoji}
          type="button"
          onClick={() => onReact(item.emoji)}
          title="Убрать или поставить реакцию"
          style={{
            border: item.mine
              ? '1px solid #9c82ff'
              : '1px solid rgba(255,255,255,0.1)',
            background: item.mine
              ? 'rgba(156,130,255,0.22)'
              : 'rgba(255,255,255,0.05)',
            color: '#eee9ff',
            borderRadius: 12,
            padding: '4px 9px',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          {item.emoji} {item.count}
        </button>
      ))}
    </div>
  )
}

  // =================================
  // ВЫХОД
  // =================================

  function logout() {
    setPendingFiles([])
    setReplyTo(null)
    setOpenMessageMenu(null)
    stopDmTyping()
    setIsOtherTyping(false)

    localStorage.removeItem('spirit-token')
    localStorage.removeItem('spirit-name')

    socket?.disconnect()
    setSocket(null)
    setName('')
    setAccountUsername('')
    setSelectedUserCard(null)
    setMyId('')
    setEmail('')
    setPassword('')
    setMessages([])
    setUsers([])
    setChannels([])
    setDmUsers([])
    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmMessages([])
    setUnread({})
    setDmConversations([])
    setDmSearch('')
    setShowNewMessage(false)
    setRole('member')
    setConnected(false)
    setActiveChannel('general')
    setViewMode('server')
    cancelEdit()
  }

  // =================================
  // ЭКРАН ЗАГРУЗКИ
  // =================================

  if (!authChecked) {
    return (
      <main className="welcome">
        <div className="welcome-card">
          <img className="brand-mascot brand-mascot-large" src="/spirit-mascot.svg" alt="Маскот Spirit" />
          <h2>Загружаем Spirit...</h2>
        </div>
        <div className="welcome-glow" />
      </main>
    )
  }

  // =================================
  // ЭКРАН ВХОДА
  // =================================

  if (!name) {
    return (
      <main className="welcome">
        <div className="welcome-card">
          <img className="brand-mascot brand-mascot-large" src="/spirit-mascot.svg" alt="Маскот Spirit" />
          <div className="eyebrow">PRIVATE COMMUNITY</div>

          <h1>
            Найди своё <span>пространство.</span>
          </h1>

          <p>
            Spirit — маленькое закрытое место для большой компании.
          </p>

          <div className="auth-switch">
            <button
              type="button"
              className={authMode === 'login' ? 'auth-tab active' : 'auth-tab'}
              onClick={() => {
                setAuthMode('login')
                setAuthError('')
              }}
            >
              Вход
            </button>

            <button
              type="button"
              className={authMode === 'register' ? 'auth-tab active' : 'auth-tab'}
              onClick={() => {
                setAuthMode('register')
                setAuthError('')
              }}
            >
              Регистрация
            </button>
          </div>

          <form onSubmit={enter} className="join-form">
            {authMode === 'register' && (
              <>
                <label htmlFor="nickname">Имя аккаунта</label>
                <input
                  id="nickname"
                  value={draftName}
                  onChange={e => setDraftName(e.target.value)}
                  placeholder="Твоё постоянное имя"
                  maxLength={24}
                  minLength={2}
                  required
                />
              </>
            )}

            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@mail.com"
              required
            />

            <label htmlFor="password">Пароль</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Минимум 8 символов"
              minLength={8}
              maxLength={128}
              required
            />

            {authError && <div className="auth-error">{authError}</div>}

            <button className="primary wide" type="submit" disabled={authLoading}>
              {authLoading
                ? 'Подождите...'
                : authMode === 'login'
                  ? 'Войти в Spirit →'
                  : 'Создать аккаунт →'}
            </button>
          </form>

          <small>Твоё пространство. Твои люди. Твой Spirit.</small>
        </div>

        <div className="welcome-glow" />
      </main>
    )
  }

  // =================================
  // ОСНОВНОЙ ИНТЕРФЕЙС
  // =================================

  const currentTitle = viewMode === 'whatsNew' ? 'Что нового' : isDmOpen
    ? activeDmUser?.name || 'Личные сообщения'
    : viewMode === 'dms' ? 'Личные сообщения' : `#${channelName}`

  return (
    <div className="app-shell" data-density={appearanceSettings.density} data-text-size={appearanceSettings.textSize} data-show-avatars={appearanceSettings.showAvatars ? "true" : "false"} data-show-timestamps={appearanceSettings.showTimestamps ? "true" : "false"} style={{ "--sidebar-width": appearanceSettings.sidebarWidth === "narrow" ? "220px" : appearanceSettings.sidebarWidth === "wide" ? "320px" : "260px" } as React.CSSProperties}>
    {dmNotification && (
  <div style={{
    position: 'fixed',
    top: 20,
    right: 20,
    zIndex: 9999,
    width: 300,
    padding: 14,
    borderRadius: 12,
    background: '#29243b',
    border: '1px solid #554777',
    boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
    color: '#fff'
  }}>
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8
    }}>
      <strong style={{ fontSize: 13 }}>
        Новое сообщение
      </strong>

      <button
        onClick={() => setDmNotification(null)}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#aaa0c4',
          cursor: 'pointer'
        }}
      >
        <X size={16} />
      </button>
    </div>

    <div style={{ fontSize: 12, color: '#bba9ff', marginBottom: 5 }}>
      {dmNotification.fromName}
    </div>

    <div style={{
      fontSize: 13,
      color: '#e5e0f0',
      overflowWrap: 'anywhere'
    }}>
      {dmNotification.text}
    </div>
  </div>
)}
      <aside className="rail">

        <button type="button" className="rail-logo-button" title="Главная — что нового" onClick={() => { setViewMode('whatsNew'); setActiveDmUser(null); activeDmUserRef.current = null; setShowNewMessage(false); setPendingFiles([]); setReplyTo(null); cancelEdit() }}>
          <img className="rail-logo brand-image" src="/spirit-mascot.svg" alt="Spirit" />
        </button>
        <div className="rail-divider" />

        <button
          className={`rail-button ${viewMode === 'server' ? 'active' : ''}`}
          title="Сервер Spirit"
          onClick={openServer}
        >
          <Sparkles size={20} />
        </button>

        <button
          className={`rail-button ${viewMode === 'dms' ? 'active' : ''}`}
          title="Личные сообщения"
          onClick={openDmSection}
          style={{ position: 'relative' }}
        >
          <MessageCircle size={19} />
          {Object.values(unread).some(count => count > 0) && (
            <i style={{
              position: 'absolute',
              right: 5,
              top: 5,
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#e879a9'
            }} />
          )}
        </button>

        <button className="rail-button" title="Добавить пространство">
          <Plus size={21} />
        </button>

        <div className="rail-bottom">
          <button className="rail-button" title="Настройки" onClick={openGeneralSettings}>
            <Settings size={19} />
          </button>
        </div>
      </aside>

      <aside className="sidebar">
        <button className="workspace-switch">
          <img className="mini-mark brand-image" src="/spirit-mascot.svg" alt="" />
          <span>
            <b>{viewMode === 'server' ? 'Spirit Space' : 'Личные сообщения'}</b>
            <small>
              {viewMode === 'server' ? 'Приватное сообщество' : 'Твои личные переписки'}
            </small>
          </span>
          <ChevronDown size={16} />
        </button>

        <div className="sidebar-scroll">
          {viewMode === 'server' ? (
            <>
              <div className="section-label">
                ТВОИ КАНАЛЫ
                {role === 'admin' && (
                  <button title="Создать канал" onClick={createChannel}>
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
                      className={`channel ${activeChannel === channel.id && viewMode === 'server' ? 'selected' : ''}`}
                      onClick={() => changeChannel(channel.id)}
                      style={{ flex: 1, minWidth: 0 }}
                    >
                      <Hash size={17} />
                      {channel.name}
                    </button>

                    {role === 'admin' && (
                      <button
                        type="button"
                        title={`Удалить канал ${channel.name}`}
                        onClick={() => deleteChannel(channel)}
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

                {channelsLoading && channels.length === 0 && (
                  <div className="sidebar-state"><span className="state-spinner" />Загружаем каналы…</div>
                )}
                {!channelsLoading && channelsError && (
                  <div className="sidebar-state sidebar-state-error">
                    <span>{channelsError}</span>
                    <button type="button" onClick={() => void loadChannels()}>Повторить</button>
                  </div>
                )}
                {!channelsLoading && !channelsError && channels.length === 0 && (
                  <div className="sidebar-state">Пока нет каналов.</div>
                )}
              </div>

              <div className="section-label voice-label" style={{ marginTop: 25 }}>
                ГОЛОСОВЫЕ КОМНАТЫ
                <button title="Добавить комнату">
                  <Plus size={15} />
                </button>
              </div>

              <button className="channel">
                <Volume2 size={17} /> лаунж
              </button>

              <button className="channel">
                <Volume2 size={17} /> игровой вечер
              </button>

              <div className="voice-hint">
                <Radio size={15} />
                <span>Голосовые комнаты подключим следующим этапом.</span>
              </div>

              <div className="sidebar-promo">
                <img className="promo-mascot" src="/spirit-mascot.svg" alt="" /><div className="promo-icon"><Sparkles size={17} /></div>
                <b>Твоё место.</b>
                <p>Только свои люди. Только ваши правила.</p>
              </div>
            </>
          ) : (
            <>
              <div className="section-label">
                ЛИЧНЫЕ СООБЩЕНИЯ
                <button
                  title="Новое сообщение"
                  onClick={() => {
                    setShowNewMessage(true)
                    setDmSearch('')
                  }}
                >
                  <UserPlus size={15} />
                </button>
              </div>

              <button
                className="channel"
                onClick={() => {
                  setShowNewMessage(true)
                  setDmSearch('')
                }}
                style={{ width: '100%', color: '#b9a7ff', marginBottom: 10 }}
              >
                <Plus size={17} />
                Новое сообщение
              </button>

              <div style={{ position: 'relative', margin: '0 0 16px' }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 11, top: 11, color: '#8e88a6' }}
                />

                <input
                  value={dmSearch}
                  onChange={e => {
                    setDmSearch(e.target.value)
                    if (e.target.value.trim()) setShowNewMessage(true)
                  }}
                  placeholder="Поиск участников..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 30px 9px 34px',
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.08)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#eee9ff',
                    outline: 'none',
                    fontSize: 12
                  }}
                />

                {dmSearch && (
                  <button
                    onClick={() => setDmSearch('')}
                    title="Очистить поиск"
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: 8,
                      border: 'none',
                      background: 'transparent',
                      color: '#aaa1bf',
                      cursor: 'pointer'
                    }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {showNewMessage ? (
                <>
                  <div className="section-label">
                    НОВЫЙ ДИАЛОГ
                    <button
                      title="Закрыть поиск"
                      onClick={() => {
                        setShowNewMessage(false)
                        setDmSearch('')
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {filteredDmUsers.map(user => (
                    <button
                      key={user.id}
                      className={`channel dm-channel ${activeDmUser?.id === user.id ? 'selected' : ''}`}
                      onClick={() => openDm(user)}
                      style={{ width: '100%' }}
                    >
                      <span style={{ position: 'relative', display: 'inline-flex' }}>
                        <AvatarImage url={user.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={user.name} className="avatar dm-list-avatar" />
                        <i className="avatar-presence-dot" style={{ background: user.online ? '#55c6b0' : '#777185' }} />
                      </span>

                      <span style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                        textAlign: 'left'
                      }}>
                        {user.name}
                      </span>
                      <UserPlus size={14} />
                    </button>
                  ))}

                  {dmUsersLoading && dmUsers.length === 0 && (
                    <div className="sidebar-state"><span className="state-spinner" />Загружаем участников…</div>
                  )}
                  {!dmUsersLoading && dmUsersError && (
                    <div className="sidebar-state sidebar-state-error">
                      <span>{dmUsersError}</span>
                      <button type="button" onClick={() => void loadDmUsers()}>Повторить</button>
                    </div>
                  )}
                  {!dmUsersLoading && !dmUsersError && filteredDmUsers.length === 0 && (
                    <div className="sidebar-state">
                      {dmSearch.trim() ? 'Никого не найдено. Попробуй изменить запрос.' : 'Пока нет других участников.'}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="section-label">
                    ПОСЛЕДНИЕ ДИАЛОГИ
                    <button title="Обновить" onClick={refreshDmData}>
                      <Plus size={15} />
                    </button>
                  </div>

                  {dmConversations.map(conversation => {
                    const user = conversation.user
                    const lastMessage = conversation.lastMessage
                    const isMine = lastMessage.fromId === myId

                    return (
                      <button
                        key={user.id}
                        className={`channel dm-channel ${activeDmUser?.id === user.id ? 'selected' : ''}`}
                        onClick={() => openDm(user)}
                        style={{ width: '100%', alignItems: 'center' }}
                      >
                        <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                          <AvatarImage
                            url={user.avatarUrl}
                            token={localStorage.getItem('spirit-token') || ''}
                            fallback={user.name}
                            className="avatar"
                            style={{ width: 26, height: 26, minWidth: 26, fontSize: 11 }}
                          />
                          <i
                            className={`avatar-presence-dot ${user.presenceStatus || (user.online ? 'online' : 'invisible')}`}
                            title={user.presenceStatus === 'dnd' ? 'Не беспокоить' : user.presenceStatus === 'away' ? 'Отошёл' : user.online ? 'В сети' : 'Не в сети'}
                          />
                        </span>

                        <span style={{
                          display: 'flex',
                          flexDirection: 'column',
                          overflow: 'hidden',
                          flex: 1,
                          textAlign: 'left',
                          minWidth: 0,
                          gap: 3
                        }}>
                          <span style={{
                            fontSize: 12,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {user.name}
                          </span>

                          <span style={{
                            fontSize: 10,
                            color: '#8e88a6',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {isMine ? 'Вы: ' : ''}
                            {lastMessage.text}
                          </span>
                        </span>

                        <span style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 4,
                          flexShrink: 0
                        }}>
                          <small style={{ fontSize: 9, color: '#8e88a6' }}>
                            {lastMessage.time}
                          </small>

                          {conversation.unreadCount > 0 && (
                            <span style={{
                              minWidth: 18,
                              height: 18,
                              padding: '0 4px',
                              borderRadius: 10,
                              background: '#9c82ff',
                              color: '#fff',
                              fontSize: 10,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              {conversation.unreadCount}
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}

                  {dmConversationsLoading && dmConversations.length === 0 && (
                    <div className="sidebar-state"><span className="state-spinner" />Загружаем переписки…</div>
                  )}
                  {!dmConversationsLoading && dmConversationsError && (
                    <div className="sidebar-state sidebar-state-error">
                      <span>{dmConversationsError}</span>
                      <button type="button" onClick={() => void loadDmConversations()}>Повторить</button>
                    </div>
                  )}
                  {!dmConversationsLoading && !dmConversationsError && dmConversations.length === 0 && (
                    <div className="sidebar-state">Пока нет переписок. Нажми «Новое сообщение», чтобы начать.</div>
                  )}
                </>
              )}

              <div className="voice-hint" style={{ marginTop: 20 }}>
                <MessageCircle size={15} />
                <span>
                  {showNewMessage
                    ? 'Выбери участника для новой переписки.'
                    : 'Твои последние личные переписки.'}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="profile-bar">
          <AvatarImage url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} />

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
                  onClick={() => setPresenceMenuOpen(open => !open)}
                >
                  <i className={`avatar-presence-dot ${presenceStatus}`} />
                  {presenceStatus === 'dnd' ? 'Не беспокоить' : presenceStatus === 'away' ? 'Отошёл' : presenceStatus === 'invisible' ? 'Невидимый' : 'В сети'}
                </button>
                {presenceMenuOpen && (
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
                        onClick={() => {
                          setPresenceStatus(value)
                          socket?.emit('presence:set', value)
                          setPresenceMenuOpen(false)
                        }}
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

          <button className="icon-button" title="Выйти" onClick={logout}>
            <LogOut size={17} />
          </button>

        </div>
      </aside>

      {selectedUserCard && (
        <div className="user-card-backdrop" role="dialog" aria-modal="true" aria-label="Карточка пользователя" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedUserCard(null) }}>
          <section className="user-card-modal">
            <button type="button" className="icon-button user-card-close" onClick={() => setSelectedUserCard(null)} aria-label="Закрыть">×</button>
            <AvatarImage url={selectedUserCard.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={selectedUserCard.name} className="avatar user-card-avatar" />
            <h2>{selectedUserCard.serverName || selectedUserCard.name}</h2>
            <p className="user-card-username">Имя аккаунта: {selectedUserCard.name}</p>
            <div className="user-card-presence"><i className={`avatar-presence-dot ${selectedUserCard.presenceStatus || (selectedUserCard.online ? 'online' : 'invisible')}`} />{selectedUserCard.presenceStatus === 'dnd' ? 'Не беспокоить' : selectedUserCard.presenceStatus === 'away' ? 'Отошёл' : selectedUserCard.online ? 'В сети' : 'Не в сети'}</div>
            {selectedUserCard.customStatus && <div className="user-card-section"><small>СТАТУС</small><p>{selectedUserCard.customStatus}</p></div>}
            {selectedUserCard.bio && <div className="user-card-section"><small>О СЕБЕ</small><p>{selectedUserCard.bio}</p></div>}
            <div className="user-card-role">{selectedUserCard.role === 'admin' ? '★ Администратор' : 'Участник'}</div>
            <button type="button" className="primary user-card-message" onClick={() => { const user = selectedUserCard; setSelectedUserCard(null); void openDm(user) }}>Написать в ЛС</button>
          </section>
        </div>
      )}

      {showProfileSettings && (
        <div className="profile-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowProfileSettings(false) }}>
          <form className="profile-modal settings-modal" onSubmit={saveProfile}>
            <div className="profile-modal-heading">
              <div><h2>Настройки Spirit</h2><p>Персональные параметры и уведомления</p></div>
              <button type="button" className="icon-button" onClick={() => setShowProfileSettings(false)} aria-label="Закрыть">×</button>
            </div>
            <div className="settings-tabs" role="tablist" aria-label="Разделы настроек">
              <button type="button" role="tab" aria-selected={settingsTab === 'profile'} className={settingsTab === 'profile' ? 'active' : ''} onClick={() => setSettingsTab('profile')}>Профиль</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'notifications'} className={settingsTab === 'notifications' ? 'active' : ''} onClick={() => setSettingsTab('notifications')}>Уведомления</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'privacy'} className={settingsTab === 'privacy' ? 'active' : ''} onClick={() => setSettingsTab('privacy')}>Приватность</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'themes'} className={settingsTab === 'themes' ? 'active' : ''} onClick={() => setSettingsTab('themes')}>Темы</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'appearance'} className={settingsTab === 'appearance' ? 'active' : ''} onClick={() => setSettingsTab('appearance')}>Интерфейс</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'keybinds'} className={settingsTab === 'keybinds' ? 'active' : ''} onClick={() => setSettingsTab('keybinds')}>Клавиши</button>
              <button type="button" role="tab" aria-selected={settingsTab === 'about'} className={settingsTab === 'about' ? 'active' : ''} onClick={() => setSettingsTab('about')}>О приложении</button>
            </div>
            {settingsTab === 'profile' ? (
              <>
                <div className="profile-avatar-editor">
                  <AvatarImage url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar profile-avatar-preview" />
                  <div className="profile-avatar-actions">
                    <b>Аватар профиля</b><small>PNG, JPG, GIF или WebP · до 5 МБ</small>
                    <div>
                      <button type="button" className="profile-cancel-button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading}>{avatarUploading ? 'Загрузка…' : 'Выбрать изображение'}</button>
                      {avatarUrl && <button type="button" className="profile-cancel-button" onClick={removeAvatar} disabled={avatarUploading}>Удалить</button>}
                    </div>
                    <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={event => void uploadAvatar(event.target.files?.[0])} />
                  </div>
                </div>
                <div className="profile-account-name"><span>Имя аккаунта</span><b>{accountUsername || name}</b><small>Постоянное имя, указанное при регистрации. В личных сообщениях отображается именно оно.</small></div>
                <label className="profile-field"><span>Ник на сервере</span><input value={profileNameDraft} onChange={event => setProfileNameDraft(event.target.value)} minLength={2} maxLength={24} required /><small>От 2 до 24 символов. Это имя будут видеть в каналах.</small></label>
                <label className="profile-field"><span>О себе</span><textarea value={profileBioDraft} onChange={event => setProfileBioDraft(event.target.value)} maxLength={160} rows={3} placeholder="Расскажи немного о себе..." /><small>{profileBioDraft.length}/160</small></label>
                <label className="profile-field"><span>Пользовательский статус</span><input value={profileStatusDraft} onChange={event => setProfileStatusDraft(event.target.value)} maxLength={60} placeholder="Например: играю, не беспокоить..." /><small>{profileStatusDraft.length}/60</small></label>
                {profileError && <p className="profile-form-error">{profileError}</p>}
                <div className="profile-modal-actions">
                  <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Отмена</button>
                  <button type="submit" className="profile-save-button" disabled={profileSaving}>{profileSaving ? 'Сохранение...' : 'Сохранить профиль'}</button>
                </div>
              </>
            ) : settingsTab === 'notifications' ? (
              <>
                <div className="settings-panel-intro"><b>Управление уведомлениями</b><span>Выбери, о каких событиях Spirit будет сообщать.</span></div>
                <div className="notification-settings-section">
                  <label className="notification-setting"><input type="checkbox" checked={notificationSettings.enabled} onChange={event => setNotificationSettings(current => ({ ...current, enabled: event.target.checked }))} /><span><b>Все уведомления</b><small>Главный переключатель уведомлений Spirit</small></span></label>
                  <label className="notification-setting"><input type="checkbox" checked={notificationSettings.directMessages} onChange={event => setNotificationSettings(current => ({ ...current, directMessages: event.target.checked }))} /><span><b>Личные сообщения</b><small>Показывать уведомления о новых личных сообщениях</small></span></label>
                  <label className="notification-setting"><input type="checkbox" checked={notificationSettings.channelMessages} onChange={event => setNotificationSettings(current => ({ ...current, channelMessages: event.target.checked }))} /><span><b>Сообщения в каналах</b><small>Уведомления о новых сообщениях в каналах</small></span></label>
                  <div className="settings-section-divider" />
                  <label className="notification-setting"><input type="checkbox" checked={notificationSettings.soundEnabled} onChange={event => setNotificationSettings(current => ({ ...current, soundEnabled: event.target.checked }))} /><span><b>Звуковые уведомления</b><small>Воспроизводить звук при входящем уведомлении</small></span></label>
                  <label className="profile-field"><span>Звук уведомления</span><select value={notificationSettings.sound} onChange={event => setNotificationSettings(current => ({ ...current, sound: event.target.value as NotificationSettings['sound'] }))}><option value="soft">Мягкий</option><option value="chime">Колокольчик</option><option value="pop">Короткий сигнал</option></select></label>
                </div>
                {profileError && <p className="profile-form-error">{profileError}</p>}
                <div className="profile-modal-actions">
                  <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Закрыть</button>
                  <button type="button" className="profile-save-button" onClick={() => void saveNotificationSettings()} disabled={notificationSaving}>{notificationSaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                </div>
              </>
            ) : settingsTab === 'privacy' ? (
              <>
                <div className="settings-panel-intro"><b>Приватность и видимость</b><span>Управляй тем, какую информацию о тебе видят другие участники.</span></div>
                <div className="notification-settings-section">
                  <label className="notification-setting"><input type="checkbox" checked={privacySettings.showOnlineStatus} onChange={event => setPrivacySettings(current => ({ ...current, showOnlineStatus: event.target.checked }))} /><span><b>Показывать онлайн-статус</b><small>Если выключить, другие участники будут видеть тебя не в сети.</small></span></label>
                  <label className="notification-setting"><input type="checkbox" checked={privacySettings.showCustomStatus} onChange={event => setPrivacySettings(current => ({ ...current, showCustomStatus: event.target.checked }))} /><span><b>Показывать пользовательский статус</b><small>Скрывает текстовый статус в списке участников и карточке.</small></span></label>
                  <label className="notification-setting"><input type="checkbox" checked={privacySettings.showBio} onChange={event => setPrivacySettings(current => ({ ...current, showBio: event.target.checked }))} /><span><b>Показывать информацию «О себе»</b><small>Скрывает описание профиля от других участников.</small></span></label>
                </div>
                {profileError && <p className="profile-form-error">{profileError}</p>}
                <div className="profile-modal-actions">
                  <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Закрыть</button>
                  <button type="button" className="profile-save-button" onClick={() => void savePrivacySettings()} disabled={privacySaving}>{privacySaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                </div>
              </>
            ) : settingsTab === 'themes' ? (
              <>
                <div className="settings-panel-intro"><b>Оформление Spirit</b><span>Настрой внешний вид приложения. Выбор сохраняется на этом устройстве.</span></div>
                <div className="theme-settings-section">
                  <div className="theme-setting-group">
                    <b>Режим</b>
                    <div className="theme-choice-row">
                      <button type="button" className={themeMode === 'dark' ? 'active' : ''} onClick={() => setThemeMode('dark')}>Тёмная</button>
                      <button type="button" className={themeMode === 'light' ? 'active' : ''} onClick={() => setThemeMode('light')}>Светлая</button>
                    </div>
                  </div>
                  <div className="theme-setting-group">
                    <b>Цветовая тема</b>
                    <div className="theme-preset-grid">
                      {themePresets.map(item => (
                        <button type="button" key={item.id} className={themePreset === item.id ? 'active' : ''} onClick={() => setThemePreset(item.id)}>
                          <i style={{ background: item.accent }} />
                          {item.name}
                        </button>
                      ))}
                      <label className={`theme-custom-button ${themePreset === 'custom' ? 'active' : ''}`}>
                        <i style={{ background: themeCustomAccent }} />
                        <span>Свой цвет</span>
                        <input
                          type="color"
                          aria-label="Выбрать собственный акцентный цвет"
                          value={themeCustomAccent}
                          onClick={() => setThemePreset('custom')}
                          onChange={event => { setThemeCustomAccent(event.target.value); setThemePreset('custom') }}
                        />
                      </label>
                    </div>
                  </div>
                  <button type="button" className="theme-reset-button" onClick={() => { setThemeMode('dark'); setThemePreset('violet') }}>Сбросить оформление</button>
                </div>
                <div className="profile-modal-actions">
                  <button type="button" className="profile-save-button" onClick={() => setShowProfileSettings(false)}>Готово</button>
                </div>
              </>
            ) : settingsTab === 'appearance' ? (
              <>
                <div className="settings-panel-intro"><b>Персонализация интерфейса</b><span>Эти параметры сохраняются в аккаунте и применяются только к твоему интерфейсу.</span></div>
                <div className="appearance-settings-section">
                  <div className="appearance-setting-group">
                    <b>Плотность интерфейса</b>
                    <div className="theme-choice-row">
                      <button type="button" className={appearanceSettings.density === 'comfortable' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, density: 'comfortable' }))}>Обычная</button>
                      <button type="button" className={appearanceSettings.density === 'compact' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, density: 'compact' }))}>Компактная</button>
                    </div>
                    <small>Компактный режим уменьшает расстояния между сообщениями и элементами списков.</small>
                  </div>
                  <div className="appearance-setting-group">
                    <b>Размер текста</b>
                    <div className="theme-choice-row">
                      <button type="button" className={appearanceSettings.textSize === 'small' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'small' }))}>Маленький</button>
                      <button type="button" className={appearanceSettings.textSize === 'medium' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'medium' }))}>Обычный</button>
                      <button type="button" className={appearanceSettings.textSize === 'large' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'large' }))}>Крупный</button>
                    </div>
                  </div>
                  <div className="appearance-setting-group">
                    <b>Отображение сообщений</b>
                    <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.showAvatars} onChange={event => setAppearanceSettings(current => ({ ...current, showAvatars: event.target.checked }))} /><span><b>Показывать аватары</b><small>Скрыть аватары рядом с сообщениями, если хочется больше места.</small></span></label>
                    <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.showTimestamps} onChange={event => setAppearanceSettings(current => ({ ...current, showTimestamps: event.target.checked }))} /><span><b>Показывать время сообщений</b><small>Включить или скрыть время рядом с именем автора.</small></span></label>
                    <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.groupMessages} onChange={event => setAppearanceSettings(current => ({ ...current, groupMessages: event.target.checked }))} /><span><b>Группировать сообщения</b><small>Убирать повторный аватар и имя у следующих подряд сообщений одного автора.</small></span></label>
                  </div>
                  <div className="appearance-setting-group">
                    <b>Ширина боковой панели</b>
                    <div className="theme-choice-row">
                      <button type="button" className={appearanceSettings.sidebarWidth === 'narrow' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'narrow' }))}>Узкая</button>
                      <button type="button" className={appearanceSettings.sidebarWidth === 'standard' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'standard' }))}>Обычная</button>
                      <button type="button" className={appearanceSettings.sidebarWidth === 'wide' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'wide' }))}>Широкая</button>
                    </div>
                  </div>
                </div>
                {profileError && <p className="profile-form-error">{profileError}</p>}
                <div className="profile-modal-actions">
                  <button type="button" className="profile-cancel-button" onClick={() => setAppearanceSettings(defaultAppearanceSettings)}>Сбросить</button>
                  <button type="button" className="profile-save-button" onClick={() => void saveAppearanceSettings()} disabled={appearanceSaving}>{appearanceSaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                </div>
              </>
            ) : settingsTab === 'about' ? (
              <>
                <div className="about-app">
                  <div className="about-app-brand">
                    <img className="about-app-logo brand-image" src="/spirit-mascot.svg" alt="Маскот Spirit" />
                    <div><h3>Spirit</h3><span>Твоё место. Твой круг.</span></div>
                  </div>
                  <div className="about-app-version">
                    <span>Версия приложения</span>
                    <b>1.7.13 Vega</b>
                    <small>What's New</small>
                  </div>
                  <div className="about-app-description">
                    <b>О Spirit</b>
                    <p>Spirit — приватное пространство для общения своего сообщества. Здесь можно переписываться в каналах и личных сообщениях, делиться файлами и настраивать своё пространство.</p>
                  </div>
                  <div className="about-app-details">
                    <div><span>Проект</span><b>Spirit</b></div>
                    <div><span>Назначение</span><b>Приватное сообщество</b></div>
                    <div><span>Текущий этап</span><b>Vega — интерфейс и визуальная идентичность</b></div>
                  </div>
                  <p className="about-app-footer">Создано с ❤️ для своего круга.</p>
                </div>
                <div className="profile-modal-actions">
                  <button type="button" className="profile-save-button" onClick={() => setShowProfileSettings(false)}>Готово</button>
                </div>
              </>
            ) : settingsTab === 'keybinds' ? (
              <div className="keybind-settings">
                <div className="settings-panel-intro"><b>Горячие клавиши</b><span>На Mac используй Command, на Windows и Linux — Ctrl.</span></div>
                <div className="keybind-list">
                  {([['search', 'Открыть поиск'], ['newDm', 'Новое личное сообщение'], ['channels', 'Открыть каналы'], ['dms', 'Открыть личные сообщения'], ['settings', 'Открыть настройки']] as [KeybindAction, string][]).map(([action, label]) => (
                    <div className="keybind-row" key={action}>
                      <span>{label}</span>
                      <button type="button" className={recordingShortcut === action ? 'keybind-recording' : 'keybind-edit'} onClick={() => setRecordingShortcut(action)}>{recordingShortcut === action ? 'Нажми Ctrl / ⌘ + Alt + клавишу…' : formatKeybind(keybinds[action])}</button>
                    </div>
                  ))}
                  <div className="keybind-row"><span>Закрыть активное окно</span><kbd>Esc</kbd></div>
                </div>
                <p className="keybind-note">Нажми на сочетание, чтобы изменить его. Для команд Spirit используется Ctrl / ⌘ + Alt. Настройки сохраняются в этом браузере. Сочетания не срабатывают во время ввода текста.</p>
                <div className="profile-modal-actions keybind-actions">
                  <button type="button" className="profile-cancel-button" onClick={() => { setKeybinds(defaultKeybindSettings); setRecordingShortcut(null) }}>Сбросить по умолчанию</button>
                </div>
              </div>
) : null}
          </form>
        </div>
      )}

      {/* ЦЕНТРАЛЬНАЯ ОБЛАСТЬ */}
      <main className="chat-area" onDragEnter={handleDragEnter} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleFileDrop}>
        {isDragActive && <div className="file-drop-overlay" aria-live="polite"><div className="file-drop-message"><Paperclip size={25} /><b>Отпустите файлы, чтобы прикрепить</b><span>До 10 файлов на сообщение</span></div></div>}
        <header className="topbar">
          <div className="channel-heading">
            <div className="hash-icon">
              {viewMode === 'whatsNew' ? <Sparkles size={20} /> : isDmOpen ? <MessageCircle size={20} /> : <Hash size={20} />}
            </div>

            <div>
              <b>{currentTitle}</b>
              <small>
                {isDmOpen
                  ? isOtherTyping
                    ? 'Печатает…'
                    : activeDmUser?.presenceStatus === 'dnd'
                      ? 'Не беспокоить'
                      : activeDmUser?.presenceStatus === 'away'
                        ? 'Отошёл'
                        : activeDmUser?.online
                          ? 'В сети'
                          : 'Не в сети'
                  : viewMode === 'dms'
                    ? 'Твои личные переписки'
                    : 'Место, где собираются свои'}
              </small>
            </div>
          </div>

          <div className="top-actions">
            <span className={`connection ${connected ? 'online' : ''}`}>
              <i />
              {connected ? 'Сервер онлайн' : 'Нет соединения'}
            </span>

            {viewMode === 'server' && (
              <>
                <button className="icon-button" title="Закреплённые сообщения" onClick={() => setShowPinnedMessages(true)}>
                  📌
                </button>
                <button className="icon-button" title="История вложений" onClick={() => void loadAttachmentHistory('channels')}>
                  <Paperclip size={18} />
                </button>
                <button className="icon-button" title="Поиск по каналам" onClick={() => setShowGlobalSearch(true)}>
                  <Search size={19} />
                </button>
              </>
            )}
            {isDmOpen && (
              <button className="icon-button" title="История вложений диалога" onClick={() => void loadAttachmentHistory('dms')}>
                <Paperclip size={18} />
              </button>
            )}
            {isDmOpen && (
              <button className="icon-button" title="Поиск в этом диалоге" onClick={() => { setDmSearchQuery(''); setDmSearchAuthor(''); setDmSearchDateFrom(''); setDmSearchDateTo(''); setDmSearchResults([]); setDmSearchError(''); setShowDmSearch(true) }}>
                <Search size={19} />
              </button>
            )}

            <button
              className="icon-button"
              onClick={() => setShowMembers(!showMembers)}
              title="Участники"
            >
              <Users size={19} />
            </button>

            <button className="icon-button" title="Помощь">
              <CircleHelp size={19} />
            </button>
          </div>
        </header>

        <section className="messages" ref={messagesContainerRef}>
          {viewMode === 'whatsNew' ? (
            <div className="whats-new-home">
              <div className="whats-new-home-hero">
                <img src="/spirit-mascot.svg" alt="Маскот Spirit" />
                <div><span className="whats-new-eyebrow">WELCOME TO SPIRIT</span><h1>Что нового?</h1><p>Добро пожаловать в своё пространство. Здесь собраны последние обновления и важные изменения.</p></div>
                <span className="whats-new-current">1.7.13 Vega</span>
              </div>
              <article className="whats-new-release whats-new-release-current"><div className="whats-new-release-heading"><span>1.7.13 Vega</span><b>Новое</b></div><h2>Эмодзи стали частью общения</h2><p>Добавили быстрый выбор эмодзи прямо рядом с полем ввода — в каналах и личных сообщениях.</p><ul><li>Панель стандартных эмодзи с добавлением в текст сообщения.</li><li>Отдельные сообщения, состоящие только из эмодзи, отображаются крупнее.</li><li>После выбора эмодзи фокус возвращается в поле ввода: можно сразу продолжить печатать или отправить сообщение клавишей Enter.</li><li>Упростили композер вложений: одна кнопка «плюс» вместо двух одинаковых кнопок прикрепления.</li></ul></article>
              <div className="whats-new-home-grid">
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.12 Vega</span><small>Keyboard Shortcuts</small></div><h3>Горячие клавиши</h3><p>Быстрый переход к поиску, личным сообщениям, каналам и настройкам. Комбинации можно переназначить в настройках Spirit.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.11 Vega</span><small>Interface Customization</small></div><h3>Настройка интерфейса</h3><p>Плотность отображения, размер текста, аватары, время сообщений, группировка и ширина боковой панели — под свой стиль.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.10 Vega</span><small>What's New</small></div><h3>История обновлений на главной</h3><p>Отдельная стартовая страница с важными изменениями Spirit и быстрым доступом по нажатию на логотип.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.9 Vega</span><small>Privacy & Visibility</small></div><h3>Настройки приватности</h3><p>Переключатели видимости онлайн-статуса, пользовательского статуса и информации «О себе».</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.8 Vega</span><small>Interface Polish</small></div><h3>Полировка интерфейса</h3><p>Улучшены состояния фокуса и отключённых элементов, полосы прокрутки и поддержка уменьшения анимации.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.7 Vega</span><small>Spirit Identity</small></div><h3>Собственный образ Spirit</h3><p>Фирменный космический маскот и обновлённый логотип в основных частях приложения.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.6 Vega</span><small>About the App</small></div><h3>О приложении</h3><p>Отдельная страница с описанием Spirit, назначением и номером версии.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.5 Vega</span><small>User Cards</small></div><h3>Карточки пользователей</h3><p>Карточки участников, постоянное имя аккаунта и отдельный серверный ник.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.4 Vega</span><small>Themes</small></div><h3>Темы оформления</h3><p>Светлая и тёмная темы, готовые цветовые акценты и выбор собственного цвета.</p></article>
              </div>
              <div className="whats-new-home-footer"><span>Последние изменения и новые возможности Spirit — в одном месте.</span></div>
            </div>
          ) : isDmOpen ? (
            <>
              <div className="channel-intro">
                <AvatarImage
                url={activeDmUser?.avatarUrl}
                token={localStorage.getItem('spirit-token') || ''}
                fallback={activeDmUser?.name || '?'}
                className="avatar"
                style={{ width: 58, height: 58, fontSize: 25 }}
              />

                <h2>{activeDmUser?.name}</h2>
                {activeDmUser?.serverName && activeDmUser.serverName !== activeDmUser.name && <p>Ник на сервере: {activeDmUser.serverName}</p>}
                <p>Это начало вашей личной переписки.</p>

                <div className="intro-line">
                  <span /> ЛИЧНЫЙ ДИАЛОГ <span />
                </div>
              </div>

              {dmMessages.map((message, index) => {
                const isGroupedMessage = appearanceSettings.groupMessages && index > 0 && dmMessages[index - 1].fromId === message.fromId;
                const isMine = message.fromId === myId
                const showUnreadDivider = !isMine && !message.readAt && !dmMessages.some(previous =>
                  previous.fromId !== myId && !previous.readAt &&
                  dmMessages.indexOf(previous) < dmMessages.indexOf(message)
                )
                const sender = getProfile(message.fromId)

                return (
                  <Fragment key={message.id}>
                    {showUnreadDivider && (
                      <div className="unread-divider" ref={unreadDividerRef}><span>Новые сообщения</span></div>
                    )}
                  <article className={`message ${isGroupedMessage ? "message-grouped" : ""}`} data-message-id={message.id}>
                    <AvatarImage
                      url={sender?.avatarUrl}
                      token={localStorage.getItem('spirit-token') || ''}
                      fallback={sender?.name || message.fromName}
                      className="avatar message-avatar"
                    />

                    <div className="message-body">
                      <div className="message-meta">
                        <b>{getProfile(message.fromId)?.name || message.fromName}</b>
                        <time>{message.time}</time>
                      </div>
                      {message.replyTo && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'stretch',
                          gap: 9,
                          marginTop: 7,
                          marginBottom: 8,
                          padding: '8px 11px',
                          background: 'linear-gradient(90deg, rgba(156,130,255,0.13), rgba(156,130,255,0.045))',
                          border: '1px solid rgba(156,130,255,0.13)',
                          borderLeft: '3px solid #9c82ff',
                          borderRadius: '4px 9px 9px 4px'
                        }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ color: '#b9a7ff', fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                              ↩ {message.replyTo.user}
                            </div>
                            <div style={{
                              color: '#aaa0bd', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis',
                              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere'
                            }}>
                              {message.replyTo.text}
                            </div>
                          </div>
                        </div>
                      )}

                      {editingDmId === message.id ? (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <input
                            value={editDraft}
                            onChange={e => setEditDraft(e.target.value)}
                            maxLength={2000}
                            autoFocus
                            style={{
                              flex: 1,
                              minWidth: 0,
                              background: '#211d30',
                              color: '#eee9ff',
                              border: '1px solid #9c82ff',
                              borderRadius: 6,
                              padding: 7
                            }}
                          />
                          <button
                            onClick={() => saveDmEdit(message)}
                            style={{
                              background: '#8b6cf0',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: 7,
                              padding: '7px 12px',
                              cursor: 'pointer',
                              fontSize: 12,
                              fontWeight: 600,
                              whiteSpace: 'nowrap'
                            }}
                          >
                            Сохранить
                          </button>
                          <button
                            onClick={() => setEditingDmId(null)}
                            style={{
                              background: '#302a43',
                              color: '#eee9ff',
                              border: '1px solid rgba(255,255,255,0.12)',
                              borderRadius: 7,
                              padding: '7px 12px',
                              cursor: 'pointer',
                              fontSize: 12,
                              whiteSpace: 'nowrap'
                            }}
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <>
                          {message.text && <p className={isEmojiOnly(message.text) ? 'message-emoji-only' : undefined}>{message.text}</p>}
                          {renderAttachments(message.attachments)}
                          {message.editedAt && (
                            <small style={{ color: '#8e88a6', fontSize: 10 }}>
                              изменено
                            </small>
                          )}
                        </>
                      )}

                      {renderReactions(
                        message.reactions,
                        emoji => toggleDmReaction(message, emoji)
                      )}
                      
                      {editingDmId !== message.id && (
                        <div className="message-inline-actions">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo({ messageId: message.id, user: isMine ? (accountUsername || name) : message.fromName, text: message.text })
                              setOpenMessageMenu(null)
                            }}
                            title="Ответить"
                            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 6px', border: '1px solid transparent', borderRadius: 6, background: 'transparent', color: '#9188a8', cursor: 'pointer', fontSize: 10, fontWeight: 500, opacity: 0.78 }}
                          >
                            <span style={{ fontSize: 15 }}>↩</span>
                            Ответить
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMessageMenu(prev =>
                                prev === `dm:${message.id}` ? null : `dm:${message.id}`
                              )
                            }
                            title="Действия с сообщением"
                            style={{
                              background: 'transparent',
                              color: '#9188a8',
                              border: '1px solid transparent',
                              borderRadius: 6,
                              padding: '1px 5px',
                              cursor: 'pointer',
                              fontSize: 16,
                              lineHeight: 1.2,
                              opacity: 0.72
                            }}
                          >
                            ⋯
                          </button>

                          {openMessageMenu === `dm:${message.id}` && (
                            <div className="message-context-menu">
                              <div className="message-reaction-row">
                                {reactionEmojis.map(emoji => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    title={`Поставить ${emoji}`}
                                    onClick={() => {
                                      toggleDmReaction(message, emoji)
                                      setOpenMessageMenu(null)
                                    }}
                                    className="message-reaction-button"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>

                              {isMine && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      startEditDm(message)
                                      setOpenMessageMenu(null)
                                    }}
                                    style={messageActionStyle}
                                  >
                                    Изменить
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteDmMessage(message)
                                      setOpenMessageMenu(null)
                                    }}
                                    style={messageActionStyle}
                                  >
                                    Удалить
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {isMine && (
                        <small style={{ color: '#9b91b8', fontSize: 10 }}>
                          {message.readAt ? 'Прочитано' : 'Отправлено'}
                        </small>
                      )}
                    </div>
                  </article>
                  </Fragment>
                )
              })}
            </>
          ) : viewMode === 'dms' ? (
            <div className="channel-intro">
              <div className="intro-symbol">
                <MessageCircle size={27} />
              </div>
              <h2>Личные сообщения</h2>
              <p>Выбери участника слева, чтобы начать переписку.</p>
              <div className="intro-line">
                <span /> ТВОИ ЛИЧНЫЕ ДИАЛОГИ <span />
              </div>
            </div>
          ) : (
            <>
              <div className="channel-intro">
                <div className="intro-symbol">
                  <Hash size={27} />
                </div>
                <h2>Добро пожаловать в #{channelName}!</h2>
                <p>Это начало вашей истории. Напиши первое сообщение.</p>
                <div className="intro-line">
                  <span /> SPIRIT COMMUNITY <span />
                </div>
              </div>

              {messages.map((m, i) => {
                const isGroupedMessage = appearanceSettings.groupMessages && i > 0 && Boolean(m.authorId) && messages[i - 1].authorId === m.authorId;
                return (
                <Fragment key={m.id || i}>
                {m.id === unreadChannelMessageId && (
                  <div className="unread-divider" ref={unreadDividerRef}><span>Новые сообщения</span></div>
                )}
                <article
                  className={`message ${m.system ? 'system-message' : ''} ${isGroupedMessage ? 'message-grouped' : ''}`}
                  data-message-id={m.id}
                  key={m.id || i}
                >
                  <AvatarImage
                    url={getProfile(m.authorId)?.avatarUrl}
                    token={localStorage.getItem('spirit-token') || ''}
                    fallback={getProfile(m.authorId)?.serverName || getProfile(m.authorId)?.name || m.user}
                    className="avatar message-avatar"
                  />

                  <div className="message-body">
                    {m.replyTo && (
                    <div style={{
                      marginBottom: 7,
                      padding: '7px 10px',
                      borderLeft: '3px solid #9c82ff',
                      background: 'rgba(156,130,255,0.08)',
                      borderRadius: 5,
                      fontSize: 12
                    }}>
                      <b style={{ color: '#b9a7ff' }}>
                        {m.replyTo.user}
                      </b>
                      <div style={{ color: '#aaa0bd', marginTop: 3 }}>
                        {m.replyTo.text}
                      </div>
                    </div>
                  )}
                    <div className="message-meta">
                      <b>{getProfile(m.authorId)?.serverName || getProfile(m.authorId)?.name || m.user}</b>
                      {m.pinnedAt && <small className="message-pinned-label">📌 Закреплено</small>}
                      <time>{m.time}</time>
                    </div>

                    {editingChannelId === m.id ? (
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <input
                          value={editDraft}
                          onChange={e => setEditDraft(e.target.value)}
                          maxLength={2000}
                          autoFocus
                          style={{
                            flex: 1,
                            minWidth: 0,
                            background: '#211d30',
                            color: '#eee9ff',
                            border: '1px solid #9c82ff',
                            borderRadius: 6,
                            padding: 7
                          }}
                        />
                        <button type="button" onClick={() => saveChannelEdit(m.id)}>
                          Сохранить
                        </button>
                        <button type="button" onClick={cancelEdit}>
                          Отмена
                        </button>
                      </div>
                    ) : (
                      <>
                        {m.text && <p className={isEmojiOnly(m.text) ? 'message-emoji-only' : undefined}>{m.text}</p>}
                        {renderAttachments(m.attachments)}
                        {m.editedAt && (
                          <small style={{ color: '#8e88a6', fontSize: 10 }}>
                            изменено
                          </small>
                        )}
                      </>
                    )}

                    {!m.system && renderReactions(
                      m.reactions,
                      emoji => toggleChannelReaction(m, emoji)
                    )}

                    {!m.system && editingChannelId !== m.id && (
                      <div className="message-inline-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo({ messageId: m.id, user: m.user, text: m.text })
                            setOpenMessageMenu(null)
                          }}
                          title="Ответить"
                          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 6px', border: '1px solid transparent', borderRadius: 6, background: 'transparent', color: '#9188a8', cursor: 'pointer', fontSize: 10, fontWeight: 500, opacity: 0.78 }}
                        >
                          <span style={{ fontSize: 15 }}>↩</span>
                          Ответить
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMessageMenu(prev =>
                              prev === `channel:${m.id}` ? null : `channel:${m.id}`
                            )
                          }
                          title="Действия с сообщением"
                          style={{
                            background: 'transparent',
                            color: '#9188a8',
                            border: '1px solid transparent',
                            borderRadius: 6,
                            padding: '1px 5px',
                            cursor: 'pointer',
                            fontSize: 16,
                            lineHeight: 1.2,
                            opacity: 0.72
                          }}
                        >
                          ⋯
                        </button>

                        {openMessageMenu === `channel:${m.id}` && (
                          <div className="message-context-menu">
                            <div className="message-reaction-row">
                              {reactionEmojis.map(emoji => (
                                <button
                                  key={emoji}
                                  type="button"
                                  title={`Поставить ${emoji}`}
                                  onClick={() => {
                                    toggleChannelReaction(m, emoji)
                                    setOpenMessageMenu(null)
                                  }}
                                  className="message-reaction-button"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => void togglePinnedMessage(m)}
                              style={messageActionStyle}
                            >
                              {m.pinnedAt ? 'Открепить сообщение' : 'Закрепить сообщение'}
                            </button>

                            {m.authorId === myId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    startEditChannel(m)
                                    setOpenMessageMenu(null)
                                  }}
                                  style={messageActionStyle}
                                >
                                  Изменить
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteChannelMessage(m)
                                    setOpenMessageMenu(null)
                                  }}
                                  style={messageActionStyle}
                                >
                                  Удалить
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
                </Fragment>
                )
              })}
            </>
          )}
        </section>

        {/* ПОЛЕ ВВОДА */}
        {viewMode !== 'whatsNew' && <div className="composer-wrap">
          {pendingFiles.length > 0 && <div className="pending-attachments">
            {pendingFiles.map(file => <div className="pending-attachment" key={file.id}>
              {file.mimeType.startsWith('image/') ? (
                <AttachmentImage url={`${SERVER_URL}${file.url}`} token={localStorage.getItem('spirit-token') || ''} alt={file.originalName} />
              ) : <span className="pending-file-icon">📎</span>}
              <span className="pending-file-name" title={file.originalName}>{file.originalName}</span>
              <button type="button" aria-label={`Убрать ${file.originalName}`} title="Убрать файл" onClick={() => setPendingFiles(prev => prev.filter(item => item.id !== file.id))}>×</button>
            </div>)}
          </div>}
          {uploadingFiles && <div className="upload-status">Загружаем файлы…</div>}
          <input ref={stickerInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" style={{ display: 'none' }} onChange={event => { const file = event.target.files?.[0]; if (file) void addChannelSticker(file) }} />
          <input ref={fileInputRef} type="file" multiple accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.zip,.docx,.xlsx,.pptx" style={{ display: 'none' }}
            onChange={event => { if (event.target.files) void uploadSelectedFiles(event.target.files) }} />
          {isDmOpen ? (
            <>
              {replyTo && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  marginBottom: 8,
                  background: 'rgba(156,130,255,0.09)',
                  borderLeft: '3px solid #9c82ff',
                  borderRadius: 7
                }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: '#b9a7ff', fontSize: 12, fontWeight: 600 }}>
                      Ответ для: {replyTo.user}
                    </div>
                    <div style={{
                      color: '#aaa0bd',
                      fontSize: 12,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {replyTo.text}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    title="Отменить ответ"
                    style={messageActionStyle}
                  >
                    ✕
                  </button>
                </div>
              )}

              {showEmojiPicker && <div className="emoji-picker" role="dialog" aria-label="Выбор эмодзи">
                <div className="emoji-picker-heading"><b>Эмодзи</b><button type="button" onClick={() => setShowEmojiPicker(false)} aria-label="Закрыть выбор эмодзи">×</button></div>
                <div className="emoji-picker-grid">
                  {composerEmojis.map((emoji, index) => <button type="button" key={emoji + index} onMouseDown={event => event.preventDefault()} onClick={() => { if (isDmOpen) setDmDraft(value => value + emoji); else setDraft(value => value + emoji); setShowEmojiPicker(false); composerInputRef.current?.focus() }} aria-label={`Добавить эмодзи ${emoji}`}>{emoji}</button>)}
                </div>
              </div>}
{showStickerPicker && <div className="sticker-picker" role="dialog" aria-label="Стикеры канала">
                <div className="gif-picker-heading"><b>Стикеры · #{channelName}</b><button type="button" onClick={() => setShowStickerPicker(false)} aria-label="Закрыть стикеры">×</button></div>
                <div className="sticker-picker-actions"><span>Общая коллекция канала. Добавлять и удалять могут все участники.</span><button type="button" onClick={() => stickerInputRef.current?.click()} disabled={stickerUploading}>{stickerUploading ? 'Загрузка…' : '+ Добавить'}</button></div>
                {stickersLoading ? <div className="gif-empty">Загружаю стикеры…</div> : channelStickers.length ? <div className="sticker-picker-grid">{channelStickers.map(sticker => <div className="sticker-picker-item" key={sticker.id}>
                  <button type="button" className="sticker-send" title={'Отправить ' + sticker.name} onClick={() => void sendChannelSticker(sticker)}><AttachmentImage url={SERVER_URL + sticker.attachment.url} token={localStorage.getItem('spirit-token') || ''} alt={sticker.name} /></button>
                  <span>{sticker.name}</span><button type="button" className="sticker-delete" title="Удалить стикер" aria-label={'Удалить ' + sticker.name} onClick={() => void deleteChannelSticker(sticker)}>×</button>
                </div>)}</div> : <div className="gif-empty">В этом канале пока нет стикеров. Добавь первый!</div>}
              </div>}
              {showGifPicker && <div className="gif-picker" role="dialog" aria-label="GIF и личная коллекция">
                <div className="gif-picker-heading"><b>GIF</b><button type="button" onClick={() => setShowGifPicker(false)} aria-label="Закрыть GIF">×</button></div>
                <div className="gif-library-tabs">
                  <button type="button" className={gifTab === 'search' ? 'active' : ''} onClick={() => setGifTab('search')}>Поиск</button>
                  <button type="button" className={gifTab === 'saved' ? 'active' : ''} onClick={() => { setGifTab('saved'); void loadSavedGifs() }}>Мои GIF ({savedGifs.length})</button>
                </div>
                {gifTab === 'search' ? <>
                  <form className="gif-search" onSubmit={event => { event.preventDefault(); void searchGifs() }}>
                    <input value={gifQuery} onChange={event => setGifQuery(event.target.value)} placeholder="Найти GIF..." maxLength={100} />
                    <button type="submit" disabled={gifLoading || gifQuery.trim().length < 2}>{gifLoading ? '...' : 'Найти'}</button>
                  </form>
                  <div className="gif-picker-grid">{gifResults.map(gif => <div className="gif-search-item" key={gif.id}>
                    <button type="button" className="gif-search-send" title="Отправить GIF" onClick={() => void selectGif(gif)} disabled={uploadingFiles}><img src={gif.previewUrl} alt={gif.title} loading="lazy" /></button>
                    <button type="button" className={`gif-search-save ${savedGifs.some(item => item.originalName === 'giphy-' + gif.id + '.gif') ? 'is-saved' : ''}`} title={savedGifs.some(item => item.originalName === 'giphy-' + gif.id + '.gif') ? "Убрать из избранного" : "Сохранить в избранное"} aria-label={savedGifs.some(item => item.originalName === 'giphy-' + gif.id + '.gif') ? "Убрать GIF из избранного" : "Сохранить GIF в избранное"} onClick={() => void toggleSearchGifFavorite(gif)} disabled={uploadingFiles || savingGiphyIds.includes(gif.id)}>{savedGifs.some(item => item.originalName === 'giphy-' + gif.id + '.gif') ? '★' : <BookmarkPlus size={15} />}</button>
                  </div>)}</div>
                  {!gifLoading && gifQuery.trim().length >= 2 && gifResults.length === 0 && <div className="gif-empty">Ничего не найдено. Попробуй другой запрос.</div>}
                  <div className="gif-attribution">Powered by GIPHY</div>
                </> : <>
                  {savedGifsLoading ? <div className="gif-empty">Загружаю коллекцию…</div> : savedGifs.length ? (
                    <div className="gif-picker-grid">{savedGifs.map(gif => <div className="saved-gif-item" key={gif.id}>
                      <button type="button" title="Отправить GIF" onClick={() => void selectSavedGif(gif)}>
                        <AttachmentImage url={SERVER_URL + gif.url} token={localStorage.getItem('spirit-token') || ''} alt="Сохранённый GIF" />
                      </button>
                      <button type="button" className="saved-gif-remove" title="Убрать из коллекции" aria-label="Убрать из коллекции" onClick={() => void removeSavedGif(gif.id)}>×</button>
                    </div>)}</div>
                  ) : <div className="gif-empty">Здесь пока пусто. Сохраняй GIF из сообщений кнопкой закладки.</div>}
                </>}
              </div>}
              <form className="composer" onSubmit={sendDm}>
                <button type="button" className="composer-plus" title="Прикрепить файл" disabled={uploadingFiles} onClick={() => fileInputRef.current?.click()}>
                  <Plus size={20} />
                </button>

                <input
                  ref={composerInputRef}
                  value={dmDraft}
                  onChange={e => handleDmDraftChange(e.target.value)}
                  placeholder={`Написать ${activeDmUser?.name}...`}
                  maxLength={2000}
                />

                <button type="button" className={`icon-button composer-tool ${showEmojiPicker ? 'active' : ''}`} title="Выбрать эмодзи" aria-label="Выбрать эмодзи" aria-expanded={showEmojiPicker} onClick={() => setShowEmojiPicker(value => !value)}>
                  <Smile size={19} />
                </button>
                <button type="button" className={`icon-button composer-tool ${showGifPicker ? 'active' : ''}`} title="Найти GIF" aria-label="Найти GIF" aria-expanded={showGifPicker} onClick={() => { setShowGifPicker(value => !value); setShowEmojiPicker(false); setGifTab('search') }}>GIF</button>
                <button type="button" className={`icon-button composer-tool ${showStickerPicker ? 'active' : ''}`} title="Стикеры канала" aria-label="Стикеры канала" aria-expanded={showStickerPicker} onClick={() => { setShowStickerPicker(value => !value); setShowGifPicker(false); setShowEmojiPicker(false); void loadChannelStickers(activeChannel) }}>✦</button>

                <button
                  className="send-button"
                  type="submit"
                  disabled={(!dmDraft.trim() && pendingFiles.length === 0) || !connected || uploadingFiles}
                  title="Отправить"
                >
                  <Send size={18} />
                </button>
              </form>
            </>
          ) : viewMode === 'server' ? (
            <>
              {replyTo && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  marginBottom: 8,
                  background: 'rgba(156,130,255,0.09)',
                  borderLeft: '3px solid #9c82ff',
                  borderRadius: 7
                }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: '#b9a7ff', fontSize: 12, fontWeight: 600 }}>
                      Ответ для: {replyTo.user}
                    </div>
                    <div style={{
                      color: '#aaa0bd',
                      fontSize: 12,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {replyTo.text}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    title="Отменить ответ"
                    style={messageActionStyle}
                  >
                    ✕
                  </button>
                </div>
              )}

              {showEmojiPicker && <div className="emoji-picker" role="dialog" aria-label="Выбор эмодзи">
                <div className="emoji-picker-heading"><b>Эмодзи</b><button type="button" onClick={() => setShowEmojiPicker(false)} aria-label="Закрыть выбор эмодзи">×</button></div>
                <div className="emoji-picker-grid">
                  {composerEmojis.map((emoji, index) => <button type="button" key={emoji + index} onMouseDown={event => event.preventDefault()} onClick={() => { if (isDmOpen) setDmDraft(value => value + emoji); else setDraft(value => value + emoji); setShowEmojiPicker(false); composerInputRef.current?.focus() }} aria-label={`Добавить эмодзи ${emoji}`}>{emoji}</button>)}
                </div>
              </div>}
{showStickerPicker && <div className="sticker-picker" role="dialog" aria-label="Стикеры канала">
                <div className="gif-picker-heading"><b>Стикеры · #{channelName}</b><button type="button" onClick={() => setShowStickerPicker(false)} aria-label="Закрыть стикеры">×</button></div>
                <div className="sticker-picker-actions"><span>Общая коллекция канала. Добавлять и удалять могут все участники.</span><button type="button" onClick={() => stickerInputRef.current?.click()} disabled={stickerUploading}>{stickerUploading ? 'Загрузка…' : '+ Добавить'}</button></div>
                {stickersLoading ? <div className="gif-empty">Загружаю стикеры…</div> : channelStickers.length ? <div className="sticker-picker-grid">{channelStickers.map(sticker => <div className="sticker-picker-item" key={sticker.id}>
                  <button type="button" className="sticker-send" title={'Отправить ' + sticker.name} onClick={() => void sendChannelSticker(sticker)}><AttachmentImage url={SERVER_URL + sticker.attachment.url} token={localStorage.getItem('spirit-token') || ''} alt={sticker.name} /></button>
                  <span>{sticker.name}</span><button type="button" className="sticker-delete" title="Удалить стикер" aria-label={'Удалить ' + sticker.name} onClick={() => void deleteChannelSticker(sticker)}>×</button>
                </div>)}</div> : <div className="gif-empty">В этом канале пока нет стикеров. Добавь первый!</div>}
              </div>}
              {showGifPicker && <div className="gif-picker" role="dialog" aria-label="GIF и личная коллекция">
                <div className="gif-picker-heading"><b>GIF</b><button type="button" onClick={() => setShowGifPicker(false)} aria-label="Закрыть GIF">×</button></div>
                <div className="gif-library-tabs">
                  <button type="button" className={gifTab === 'search' ? 'active' : ''} onClick={() => setGifTab('search')}>Поиск</button>
                  <button type="button" className={gifTab === 'saved' ? 'active' : ''} onClick={() => { setGifTab('saved'); void loadSavedGifs() }}>Мои GIF ({savedGifs.length})</button>
                </div>
                {gifTab === 'search' ? <>
                  <form className="gif-search" onSubmit={event => { event.preventDefault(); void searchGifs() }}>
                    <input value={gifQuery} onChange={event => setGifQuery(event.target.value)} placeholder="Найти GIF..." maxLength={100} />
                    <button type="submit" disabled={gifLoading || gifQuery.trim().length < 2}>{gifLoading ? '...' : 'Найти'}</button>
                  </form>
                  <div className="gif-picker-grid">{gifResults.map(gif => <div className="gif-search-item" key={gif.id}>
                    <button type="button" className="gif-search-send" title="Отправить GIF" onClick={() => void selectGif(gif)} disabled={uploadingFiles}><img src={gif.previewUrl} alt={gif.title} loading="lazy" /></button>
                    <button type="button" className="gif-search-save" title="Сохранить в избранное" aria-label="Сохранить GIF в избранное" onClick={() => void selectGif(gif, true)} disabled={uploadingFiles}><BookmarkPlus size={15} /></button>
                  </div>)}</div>
                  {!gifLoading && gifQuery.trim().length >= 2 && gifResults.length === 0 && <div className="gif-empty">Ничего не найдено. Попробуй другой запрос.</div>}
                  <div className="gif-attribution">Powered by GIPHY</div>
                </> : <>
                  {savedGifsLoading ? <div className="gif-empty">Загружаю коллекцию…</div> : savedGifs.length ? (
                    <div className="gif-picker-grid">{savedGifs.map(gif => <div className="saved-gif-item" key={gif.id}>
                      <button type="button" title="Отправить GIF" onClick={() => void selectSavedGif(gif)}>
                        <AttachmentImage url={SERVER_URL + gif.url} token={localStorage.getItem('spirit-token') || ''} alt="Сохранённый GIF" />
                      </button>
                      <button type="button" className="saved-gif-remove" title="Убрать из коллекции" aria-label="Убрать из коллекции" onClick={() => void removeSavedGif(gif.id)}>×</button>
                    </div>)}</div>
                  ) : <div className="gif-empty">Здесь пока пусто. Сохраняй GIF из сообщений кнопкой закладки.</div>}
                </>}
              </div>}
              <form className="composer" onSubmit={send}>
                <button type="button" className="composer-plus" title="Прикрепить файл" disabled={uploadingFiles} onClick={() => fileInputRef.current?.click()}>
                  <Plus size={20} />
                </button>

                <input
                  ref={composerInputRef}
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  placeholder={`Написать в #${channelName}...`}
                />

                <button type="button" className={`icon-button composer-tool ${showEmojiPicker ? 'active' : ''}`} title="Выбрать эмодзи" aria-label="Выбрать эмодзи" aria-expanded={showEmojiPicker} onClick={() => setShowEmojiPicker(value => !value)}>
                  <Smile size={19} />
                </button>
                <button type="button" className={`icon-button composer-tool ${showGifPicker ? 'active' : ''}`} title="Найти GIF" aria-label="Найти GIF" aria-expanded={showGifPicker} onClick={() => { setShowGifPicker(value => !value); setShowEmojiPicker(false); setGifTab('search') }}>GIF</button>
                <button type="button" className={`icon-button composer-tool ${showStickerPicker ? 'active' : ''}`} title="Стикеры канала" aria-label="Стикеры канала" aria-expanded={showStickerPicker} onClick={() => { setShowStickerPicker(value => !value); setShowGifPicker(false); setShowEmojiPicker(false); void loadChannelStickers(activeChannel) }}>✦</button>

                <button
                  className="send-button"
                  type="submit"
                  disabled={(!draft.trim() && pendingFiles.length === 0) || !connected || uploadingFiles}
                  title="Отправить"
                >
                  <Send size={18} />
                </button>
              </form>
            </>
          ) : null}

          {(isDmOpen || viewMode === 'server') && (
            <div className="composer-foot">
              <span><kbd>Enter</kbd> чтобы отправить</span>
              <span>Будь добр к своим ✦</span>
            </div>
          )}
        </div>}
        {showAttachmentHistory && (
          <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="История вложений" onMouseDown={event => { if (event.target === event.currentTarget) setShowAttachmentHistory(false) }}>
            <section className="search-modal">
              <div className="search-modal-header">
                <div><b>📎 История вложений</b><small>{attachmentHistoryScope === 'channels' ? 'Файлы из каналов сервера' : 'Файлы из твоих личных диалогов'}</small></div>
                <button type="button" className="icon-button" onClick={() => setShowAttachmentHistory(false)} title="Закрыть"><X size={18} /></button>
              </div>
              <div className="search-filters">
                <button type="button" className="search-filter-reset" onClick={() => void loadAttachmentHistory('channels')}>Каналы</button>
                <button type="button" className="search-filter-reset" onClick={() => void loadAttachmentHistory('dms')}>Личные сообщения</button>
              </div>
              {attachmentHistoryLoading && <p className="search-feedback">Загружаем вложения…</p>}
              {attachmentHistoryError && <p className="search-feedback error">{attachmentHistoryError}</p>}
              {!attachmentHistoryLoading && !attachmentHistoryError && attachmentHistory.length === 0 && <p className="search-feedback">Вложений пока нет.</p>}
              <div className="search-results">
                {attachmentHistory.map(item => (
                  <button type="button" className="search-result" key={item.id + '-' + item.messageId} onClick={() => openHistoryAttachment(item)}>
                    <span className="search-result-meta">{attachmentHistoryScope === 'channels' ? '#' + item.channelName : item.otherUserName} · {item.authorName} · {item.createdAt ? new Date(item.createdAt).toLocaleString('ru-RU') : ''}</span>
                    <span className="search-result-text">{item.mimeType.startsWith('image/') ? '🖼️ ' : '📎 '}{item.originalName} · {(item.size / 1024 / 1024).toFixed(2)} МБ</span>
                    {item.messageText && <span className="search-result-time">{item.messageText}</span>}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
        {showPinnedMessages && viewMode === 'server' && (
          <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Закреплённые сообщения" onMouseDown={event => { if (event.target === event.currentTarget) setShowPinnedMessages(false) }}>
            <section className="search-modal">
              <div className="search-modal-header">
                <div><b>📌 Закреплённые сообщения</b><small>Канал #{channelName}</small></div>
                <button type="button" className="icon-button" onClick={() => setShowPinnedMessages(false)} title="Закрыть"><X size={18} /></button>
              </div>
              <div className="search-results">
                {messages.filter(message => message.pinnedAt).sort((a, b) => Date.parse(b.pinnedAt || '') - Date.parse(a.pinnedAt || '')).map(message => (
                  <button type="button" className="search-result" key={message.id} onClick={() => openPinnedMessage(message)}>
                    <span className="search-result-meta">{message.user} · {message.time}</span>
                    <span className="search-result-text">{message.text || 'Вложение'}</span>
                  </button>
                ))}
                {messages.every(message => !message.pinnedAt) && <p className="search-feedback">В этом канале пока нет закреплённых сообщений.</p>}
              </div>
            </section>
          </div>
        )}
        {showGlobalSearch && (
          <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Поиск по сообщениям" onMouseDown={event => { if (event.target === event.currentTarget) setShowGlobalSearch(false) }}>
            <section className="search-modal">
              <div className="search-modal-header">
                <div><b>Поиск по каналам</b><small>Общая история сообщений сервера</small></div>
                <button type="button" className="icon-button" onClick={() => setShowGlobalSearch(false)} title="Закрыть"><X size={18} /></button>
              </div>
              <form className="global-search-form" onSubmit={event => { event.preventDefault(); void runGlobalSearch() }}>
                <Search size={18} />
                <input autoFocus value={globalSearchQuery} onChange={event => setGlobalSearchQuery(event.target.value)} placeholder="Что будем искать?" maxLength={100} />
                <button type="submit" disabled={globalSearchLoading || globalSearchQuery.trim().length < 2}>{globalSearchLoading ? 'Ищем…' : 'Найти'}</button>
              </form>
              <div className="search-filters">
                <label>Канал
                  <select value={globalSearchChannel} onChange={event => setGlobalSearchChannel(event.target.value)}>
                    <option value="">Все каналы</option>
                    {channels.map(channel => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
                  </select>
                </label>
                <label>Автор
                  <select value={globalSearchAuthor} onChange={event => setGlobalSearchAuthor(event.target.value)}>
                    <option value="">Все авторы</option>
                    <option value={myId}>Мои сообщения</option>
                    {users.filter(user => user.id !== myId).map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
                  </select>
                </label>
                <label>С даты<input type="date" value={globalSearchDateFrom} onChange={event => setGlobalSearchDateFrom(event.target.value)} /></label>
                <label>По дату<input type="date" value={globalSearchDateTo} onChange={event => setGlobalSearchDateTo(event.target.value)} /></label>
                <button type="button" className="search-filter-reset" onClick={() => { setGlobalSearchChannel(''); setGlobalSearchAuthor(''); setGlobalSearchDateFrom(''); setGlobalSearchDateTo(''); }}>Сбросить</button>
              </div>
              {globalSearchError && <p className="search-feedback error">{globalSearchError}</p>}
              {!globalSearchError && globalSearchResults.length === 0 && !globalSearchLoading && <p className="search-feedback">Введи запрос и нажми «Найти».</p>}
              <div className="search-results">
                {globalSearchResults.map(result => (
                  <button type="button" className="search-result" key={result.type + '-' + result.message.id} onClick={() => openSearchResult(result)}>
                    <span className="search-result-meta">{result.type === 'channel' ? '#' + (result.channel?.name || result.message.channel || 'канал') : 'Личное сообщение · ' + (result.user?.name || 'пользователь')}</span>
                    <span className="search-result-text">{result.message.text || 'Вложение'}</span>
                    <span className="search-result-time">{result.message.time}</span>
                  </button>
                ))}
              </div>
              {globalSearchResults.length > 0 && <div className="search-result-count">Найдено: {globalSearchResults.length}{globalSearchResults.length === 100 ? ' · показаны первые 100' : ''}</div>}
            </section>
          </div>
        )}
        {showDmSearch && isDmOpen && activeDmUser && (
          <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Поиск в личном диалоге" onMouseDown={event => { if (event.target === event.currentTarget) setShowDmSearch(false) }}>
            <section className="search-modal">
              <div className="search-modal-header">
                <div><b>Поиск в диалоге</b><small>Только переписка с {activeDmUser.name}</small></div>
                <button type="button" className="icon-button" onClick={() => setShowDmSearch(false)} title="Закрыть"><X size={18} /></button>
              </div>
              <form className="global-search-form" onSubmit={event => { event.preventDefault(); void runDmSearch() }}>
                <Search size={18} />
                <input autoFocus value={dmSearchQuery} onChange={event => setDmSearchQuery(event.target.value)} placeholder="Найти сообщение в этом диалоге" maxLength={100} />
                <button type="submit" disabled={dmSearchLoading || dmSearchQuery.trim().length < 2}>{dmSearchLoading ? 'Ищем…' : 'Найти'}</button>
              </form>
              <div className="search-filters">
                <label>Автор
                  <select value={dmSearchAuthor} onChange={event => setDmSearchAuthor(event.target.value)}>
                    <option value="">Все участники</option>
                    <option value="me">Мои сообщения</option>
                    <option value="other">{activeDmUser.name}</option>
                  </select>
                </label>
                <label>С даты<input type="date" value={dmSearchDateFrom} onChange={event => setDmSearchDateFrom(event.target.value)} /></label>
                <label>По дату<input type="date" value={dmSearchDateTo} onChange={event => setDmSearchDateTo(event.target.value)} /></label>
                <button type="button" className="search-filter-reset" onClick={() => { setDmSearchAuthor(''); setDmSearchDateFrom(''); setDmSearchDateTo(''); }}>Сбросить</button>
              </div>
              {dmSearchError && <p className="search-feedback error">{dmSearchError}</p>}
              {!dmSearchError && dmSearchResults.length === 0 && !dmSearchLoading && <p className="search-feedback">Введи запрос и нажми «Найти».</p>}
              <div className="search-results">
                {dmSearchResults.map(result => (
                  <button type="button" className="search-result" key={result.message.id} onClick={() => openDmSearchResult(result)}>
                    <span className="search-result-meta">{result.message.fromId === myId ? 'Ты' : activeDmUser.name}</span>
                    <span className="search-result-text">{result.message.text || 'Вложение'}</span>
                    <span className="search-result-time">{result.message.time}</span>
                  </button>
                ))}
              </div>
              {dmSearchResults.length > 0 && <div className="search-result-count">Найдено: {dmSearchResults.length}{dmSearchResults.length === 100 ? ' · показаны первые 100' : ''}</div>}
            </section>
          </div>
        )}
        {imageViewer && (() => {
          const currentImage = imageViewer.images[imageViewer.index]
          if (!currentImage) return null
          const moveImage = (direction: number) => setImageViewer(current => current
            ? { ...current, index: (current.index + direction + current.images.length) % current.images.length }
            : null)
          return (
            <div className="image-viewer" role="dialog" aria-modal="true" aria-label={`Просмотр изображения: ${currentImage.originalName}`}
              onMouseDown={event => { if (event.target === event.currentTarget) setImageViewer(null) }}>
              <div className="image-viewer-toolbar">
                <span title={currentImage.originalName}>{currentImage.originalName} · {imageViewer.index + 1} / {imageViewer.images.length}</span>
                <div>
                  <button type="button" onClick={() => void downloadAttachment(currentImage)} title="Скачать оригинал" aria-label="Скачать оригинал">↓</button>
                  <button type="button" onClick={() => setImageViewer(null)} title="Закрыть" aria-label="Закрыть просмотр">×</button>
                </div>
              </div>
              {imageViewer.images.length > 1 && <>
                <button type="button" className="image-viewer-nav image-viewer-prev" onClick={() => moveImage(-1)} aria-label="Предыдущее изображение" title="Предыдущее изображение">‹</button>
                <button type="button" className="image-viewer-nav image-viewer-next" onClick={() => moveImage(1)} aria-label="Следующее изображение" title="Следующее изображение">›</button>
              </>}
              <AttachmentImage url={`${SERVER_URL}${currentImage.url}`} token={localStorage.getItem('spirit-token') || ''} alt={currentImage.originalName} large />
            </div>
          )
        })()}
      </main>

      {/* СПИСОК УЧАСТНИКОВ */}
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
                <AvatarImage url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar small-avatar" />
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
                <AvatarImage url={user.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={user.name} className="avatar small-avatar" />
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
                <AvatarImage url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar small-avatar" />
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
                <AvatarImage url={user.avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={user.name} className="avatar small-avatar" />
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
    </div>
  )
}
