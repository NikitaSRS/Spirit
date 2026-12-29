import { useEffect, useMemo, type Dispatch, type SetStateAction } from 'react'
import type { Socket } from 'socket.io-client'
import type { ChatMessage, DmUser, PresenceUser, ViewMode, MessageAttachment, KeybindSettings, KeybindAction } from '../../types.js'

type Options = {
  palette: string[]
  viewMode: ViewMode
  setViewMode: Dispatch<SetStateAction<ViewMode>>
  activeChannel: string
  setActiveChannel: Dispatch<SetStateAction<string>>
  activeDmUser: DmUser | null
  setActiveDmUser: Dispatch<SetStateAction<DmUser | null>>
  activeDmUserRef: { current: DmUser | null }
  messages: ChatMessage[]
  dmMessages: import('../../types.js').DirectMessage[]
  loadedChannel: string | null
  loadedDmUserId: string | null
  unreadChannelMessageId: string | null
  messagesContainerRef: { current: HTMLElement | null }
  unreadDividerRef: { current: HTMLDivElement | null }
  lastScrollContextRef: { current: string }
  lastVisibleMessageIdsRef: { current: string[] }
  pendingChannelSearchId: string | null
  setPendingChannelSearchId: Dispatch<SetStateAction<string | null>>
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  setLoadedChannel: Dispatch<SetStateAction<string | null>>
  setPendingFiles: Dispatch<SetStateAction<MessageAttachment[]>>
  setReplyTo: Dispatch<SetStateAction<import('../../types.js').MessageReply | null>>
  setOpenMessageMenu: Dispatch<SetStateAction<string | null>>
  stopDmTyping: (targetId?: string | null) => void
  setIsOtherTyping: Dispatch<SetStateAction<boolean>>
  setDmDraft: Dispatch<SetStateAction<string>>
  cancelEdit: () => void
  setShowNewMessage: Dispatch<SetStateAction<boolean>>
  dmSearch: string
  setDmSearch: Dispatch<SetStateAction<string>>
  setShowDmSearch: Dispatch<SetStateAction<boolean>>
  setShowGlobalSearch: Dispatch<SetStateAction<boolean>>
  refreshDmData: () => void | Promise<void>
  myId: string
  accountUsername: string
  name: string
  avatarUrl: string
  dmUsers: DmUser[]
  users: PresenceUser[]
  showProfileSettings: boolean
  showGlobalSearch: boolean
  showDmSearch: boolean
  showPinnedMessages: boolean
  showAttachmentHistory: boolean
  showNewMessage: boolean
  showEmojiPicker: boolean
  setShowEmojiPicker: Dispatch<SetStateAction<boolean>>
  keybinds: KeybindSettings
  recordingShortcut: KeybindAction | null
  setRecordingShortcut: Dispatch<SetStateAction<KeybindAction | null>>
  setKeybinds: Dispatch<SetStateAction<KeybindSettings>>
  openGeneralSettings: () => void
  setShowPinnedMessages: Dispatch<SetStateAction<boolean>>
  setShowProfileSettings: Dispatch<SetStateAction<boolean>>
  setShowAttachmentHistory: Dispatch<SetStateAction<boolean>>
  socket: Socket | null
  connected: boolean
}

// Координация рабочего пространства: навигация, прокрутка истории,
// переходы к найденным/закреплённым сообщениям и горячие клавиши.
export function useWorkspaceController(options: Options) {
  const {
    viewMode, setViewMode,
    activeChannel, setActiveChannel, activeDmUser, setActiveDmUser, activeDmUserRef,
    messages, dmMessages, loadedChannel, loadedDmUserId, unreadChannelMessageId,
    messagesContainerRef, unreadDividerRef, pendingChannelSearchId, setPendingChannelSearchId,
    setMessages, setLoadedChannel, setPendingFiles, setReplyTo, setOpenMessageMenu,
    stopDmTyping, setIsOtherTyping, setDmDraft, cancelEdit, setShowNewMessage,
    setDmSearch, setShowDmSearch, setShowGlobalSearch, refreshDmData,
    myId, accountUsername, name, avatarUrl, dmUsers, users,
    showProfileSettings, showGlobalSearch, showDmSearch, showPinnedMessages, showAttachmentHistory, showNewMessage,
    showEmojiPicker, setShowEmojiPicker, keybinds, recordingShortcut, setRecordingShortcut, setKeybinds,
    openGeneralSettings, setShowPinnedMessages
  } = options

  const lastScrollContextRef = options.lastScrollContextRef
  const lastVisibleMessageIdsRef = options.lastVisibleMessageIdsRef

  const myColor = useMemo(
    () => options.palette[
      Math.abs(name.split('').reduce((a: number, c: string) => a + c.charCodeAt(0), 0)) % options.palette.length
    ],
    [name]
  )

  const filteredDmUsers = useMemo(() => {
    const query = options.dmSearch.trim().toLowerCase()
    if (!query) return dmUsers
    return dmUsers.filter((user: DmUser) => user.name.toLowerCase().includes(query))
  }, [dmUsers, options.dmSearch])

  function getProfile(accountId?: string) {
    if (!accountId) return undefined
    if (accountId === myId) return { id: myId, name: accountUsername, serverName: name, color: myColor, avatarUrl }
    return dmUsers.find((user: DmUser) => user.id === accountId)
      || users.find((user: PresenceUser) => user.accountId === accountId)
  }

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

  useEffect(() => {
    if (viewMode === 'server' && loadedChannel !== activeChannel) return
    if (viewMode === 'dms' && activeDmUser && loadedDmUserId !== activeDmUser.id) return

    const visibleMessages = viewMode === 'dms' ? dmMessages : messages
    const visibleMessageIds = visibleMessages.map((message: { id: string }) => message.id)
    const scrollContext = [viewMode, activeChannel, activeDmUser?.id || '', unreadChannelMessageId || ''].join(':')
    const contextChanged = lastScrollContextRef.current !== scrollContext
    const previousIds: string[] = lastVisibleMessageIdsRef.current
    const hasNewMessage = previousIds.length > 0 &&
      visibleMessages.length > previousIds.length &&
      visibleMessageIds[visibleMessageIds.length - 1] !== previousIds[previousIds.length - 1] &&
      visibleMessageIds.includes(previousIds[previousIds.length - 1])

    lastScrollContextRef.current = scrollContext
    lastVisibleMessageIdsRef.current = visibleMessageIds
    const container = messagesContainerRef.current
    if (!container) return

    if (contextChanged) {
      const divider = unreadDividerRef.current
      if (divider) divider.scrollIntoView({ block: 'start', behavior: 'auto' })
      else container.scrollTop = container.scrollHeight
    } else if (hasNewMessage) {
      container.scrollTop = container.scrollHeight
    }
  }, [messages, dmMessages, unreadChannelMessageId, viewMode, activeChannel, activeDmUser?.id, loadedChannel, loadedDmUserId])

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
          setShowGlobalSearch(false)
          setShowDmSearch(false)
          options.setShowProfileSettings(false)
          setShowPinnedMessages(false)
          options.setShowAttachmentHistory(false)
          setShowNewMessage(false)
          setShowEmojiPicker(false)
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
  }, [showGlobalSearch, showDmSearch, showProfileSettings, showPinnedMessages, showAttachmentHistory, showNewMessage, showEmojiPicker, name, keybinds, recordingShortcut])

  useEffect(() => {
    if (!options.socket || !options.connected || viewMode !== 'server') return
    setMessages([])
    options.socket.emit('channel:join', { channel: activeChannel })
  }, [options.socket, options.connected, activeChannel, viewMode])

  return { openServer, openDmSection, changeChannel, openPinnedMessage, filteredDmUsers, getProfile, myColor }
}
