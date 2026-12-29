import type { Socket } from 'socket.io-client'
import type { Channel, ChannelCategory, ChannelHistory, ChatMessage, NotificationSettings, ViewMode } from '../../types.js'
import { playNotificationSound } from '../../utils/notifications.js'

type RefLike<T> = { current: T }

type ChannelSocketContext = {
  myId: string
  activeChannelRef: RefLike<string>
  viewModeRef: RefLike<ViewMode>
  presenceStatusRef: RefLike<'online' | 'dnd' | 'away' | 'invisible'>
  notificationSettingsRef: RefLike<NotificationSettings>
  setMessages: (updater: ChatMessage[] | ((messages: ChatMessage[]) => ChatMessage[])) => void
  setChannels: (channels: Channel[]) => void
  setCategories: (categories: ChannelCategory[]) => void
  setActiveChannel: (channelId: string) => void
  setLoadedChannel: (channelId: string) => void
  setUnreadChannelMessageId: (messageId: string | null) => void
  setDmNotification: (value: { fromName: string; text: string }) => void
}

export function registerChannelSocketHandlers(socket: Socket, context: ChannelSocketContext) {
  const {
    myId, activeChannelRef, viewModeRef, presenceStatusRef, notificationSettingsRef,
    setMessages, setChannels, setCategories, setActiveChannel, setLoadedChannel,
    setUnreadChannelMessageId, setDmNotification
  } = context

  socket.on('channel:history', (data: ChannelHistory) => {
    if (viewModeRef.current === 'server' && data.channel === activeChannelRef.current) {
      setMessages(data.messages)
      setLoadedChannel(data.channel)
      setUnreadChannelMessageId(data.unreadMessageId || null)
    }
  })

  socket.on('message', (item: ChatMessage) => {
    if (viewModeRef.current === 'server' && item.channel === activeChannelRef.current) {
      setMessages(prev => [...prev, item].slice(-150))
      socket.emit('channel:read', { channel: item.channel, messageId: item.id })
    } else if (
      item.authorId !== myId &&
      presenceStatusRef.current !== 'dnd' &&
      notificationSettingsRef.current.enabled &&
      notificationSettingsRef.current.channelMessages
    ) {
      setDmNotification({ fromName: `#${item.channel || 'канал'} · ${item.user}`, text: item.text })
      playNotificationSound(notificationSettingsRef.current)
    }
  })

  socket.on('message:updated', (updated: ChatMessage) => {
    setMessages(prev => prev.map(message => message.id === updated.id ? updated : message))
  })

  socket.on('message:deleted', (data: { messageId: string }) => {
    setMessages(prev => prev.filter(message => message.id !== data.messageId))
  })

  socket.on('channels:updated', (updatedChannels: Channel[]) => {
    setChannels(updatedChannels)
    if (
      updatedChannels.length > 0 &&
      !updatedChannels.some(channel => channel.id === activeChannelRef.current)
    ) {
      setMessages([])
      setActiveChannel(updatedChannels[0].id)
    }
  })

  socket.on('channel-categories:updated', (updatedCategories: ChannelCategory[]) => {
    setCategories(updatedCategories)
  })
}
