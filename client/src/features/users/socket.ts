import type { Dispatch, SetStateAction } from 'react'
import type { Socket } from 'socket.io-client'
import type { ChatMessage, DirectMessage, DmConversation, DmUser, PresenceUser } from '../../types.js'

type UserProfileUpdate = {
  id: string
  name: string
  username?: string
  bio?: string
  customStatus?: string
  avatarUrl?: string
  authoredMessageIds?: string[]
}

type UserSocketContext = {
  myId: string
  setPresenceStatus: (value: 'online' | 'dnd' | 'away' | 'invisible') => void
  setUsers: Dispatch<SetStateAction<PresenceUser[]>>
  setDmUsers: (updater: (users: DmUser[]) => DmUser[]) => void
  setDmConversations: (updater: (items: DmConversation[]) => DmConversation[]) => void
  setActiveDmUser: (updater: (user: DmUser | null) => DmUser | null) => void
  setName: (value: string) => void
  setBio: (value: string) => void
  setCustomStatus: (value: string) => void
  setAvatarUrl: (value: string) => void
  setMessages: (updater: (messages: ChatMessage[]) => ChatMessage[]) => void
  setDmMessages: (updater: (messages: DirectMessage[]) => DirectMessage[]) => void
}

export function registerUserSocketHandlers(socket: Socket, context: UserSocketContext) {
  const {
    myId, setPresenceStatus, setUsers, setDmUsers, setDmConversations,
    setActiveDmUser, setName, setBio, setCustomStatus, setAvatarUrl,
    setMessages, setDmMessages
  } = context

  socket.on('presence:changed', (value: 'online' | 'dnd' | 'away' | 'invisible') => {
    setPresenceStatus(value)
  })

  socket.on('presence', (list: PresenceUser[]) => {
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

  socket.on('profile:updated', (profile: UserProfileUpdate) => {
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
}
