import type { Socket } from 'socket.io-client'
import type { DirectMessage, DmUser, NotificationSettings, ViewMode } from '../../types.js'
import { playNotificationSound } from '../../utils/notifications.js'

type RefLike<T> = { current: T }

type DirectMessageSocketContext = {
  serverUrl: string
  token: string
  myId: string
  activeDmUserRef: RefLike<DmUser | null>
  viewModeRef: RefLike<ViewMode>
  presenceStatusRef: RefLike<'online' | 'dnd' | 'away' | 'invisible'>
  notificationSettingsRef: RefLike<NotificationSettings>
  addDmMessage: (message: DirectMessage) => void
  refreshDmData: () => void | Promise<void>
  setDmMessages: (updater: (messages: DirectMessage[]) => DirectMessage[]) => void
  setUnread: (updater: (unread: Record<string, number>) => Record<string, number>) => void
  setDmNotification: (value: { fromName: string; text: string }) => void
  setIsOtherTyping: (value: boolean) => void
}

export function registerDirectMessageSocketHandlers(
  socket: Socket,
  context: DirectMessageSocketContext
) {
  const {
    serverUrl, token, myId, activeDmUserRef, viewModeRef,
    presenceStatusRef, notificationSettingsRef, addDmMessage,
    refreshDmData, setDmMessages, setUnread, setDmNotification, setIsOtherTyping
  } = context

  socket.on('dm:message', (message: DirectMessage) => {
    const currentDm = activeDmUserRef.current
    if (message.fromId !== myId && message.toId !== myId) return

    const otherUserId = message.fromId === myId ? message.toId : message.fromId
    if (viewModeRef.current === 'dms' && currentDm?.id === otherUserId) {
      addDmMessage(message.toId === myId
        ? { ...message, readAt: new Date().toISOString() }
        : message)

      if (message.toId === myId) {
        fetch(`${serverUrl}/api/dms/${encodeURIComponent(otherUserId)}/read`, {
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
      setUnread(prev => ({ ...prev, [otherUserId]: (prev[otherUserId] || 0) + 1 }))
      const settings = notificationSettingsRef.current
      if (presenceStatusRef.current !== 'dnd' && settings.enabled && settings.directMessages) {
        setDmNotification({ fromName: message.fromName, text: message.text })
        playNotificationSound(settings)
      }
    }
    refreshDmData()
  })

  socket.on('dm:updated', (updated: DirectMessage) => {
    const currentUser = activeDmUserRef.current
    if (currentUser && (
      (updated.fromId === myId && updated.toId === currentUser.id) ||
      (updated.toId === myId && updated.fromId === currentUser.id)
    )) {
      setDmMessages(prev => prev.map(message => message.id === updated.id ? updated : message))
    }
    refreshDmData()
  })

  socket.on('dm:deleted', (data: { messageId: string; fromId: string; toId: string }) => {
    const currentUser = activeDmUserRef.current
    if (currentUser && (
      (data.fromId === myId && data.toId === currentUser.id) ||
      (data.toId === myId && data.fromId === currentUser.id)
    )) {
      setDmMessages(prev => prev.filter(message => message.id !== data.messageId))
    }
    refreshDmData()
  })

  socket.on('dm:read', (data: { userId: string; readAt: string }) => {
    setDmMessages(prev => prev.map(message =>
      message.fromId === myId && message.toId === data.userId
        ? { ...message, readAt: data.readAt }
        : message
    ))
  })

  socket.on('dm:typing', (data: { userId: string; isTyping: boolean }) => {
    if (activeDmUserRef.current?.id === data.userId) setIsOtherTyping(data.isTyping)
  })
}
