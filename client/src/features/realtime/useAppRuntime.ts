import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { Socket } from 'socket.io-client'
import type { DmUser } from '../../types.js'
import { useSpiritSocket } from './useSpiritSocket.js'

type SocketOptions = Parameters<typeof useSpiritSocket>[0]

type Options = {
  serverUrl: string
  name: string
  authChecked: boolean
  myId: string
  socket: Socket | null
  setSocket: SocketOptions['setSocket']
  connected: boolean
  setConnected: SocketOptions['setConnected']
  setIsOtherTyping: Dispatch<SetStateAction<boolean>>
  setName: (name: string) => void
  loadChannels: () => void
  refreshDmData: () => void
  activeDmUserRef: { current: DmUser | null }
  setDmDraft: (value: string) => void
  stopTypingRef: { current: (targetId?: string | null) => void }
  channelContext: Omit<SocketOptions['channelContext'], 'setDmNotification'>
  userContext: SocketOptions['userContext']
  directMessageContext: Omit<SocketOptions['directMessageContext'], 'setDmNotification' | 'setIsOtherTyping'>
}

// Общий runtime авторизованного приложения: realtime, набор текста,
// уведомления и первичная загрузка рабочих данных.
export function useAppRuntime(options: Options) {
  const {
    serverUrl, name, authChecked, myId, socket, setSocket, connected, setConnected, setIsOtherTyping,
    setName, loadChannels, refreshDmData, activeDmUserRef, setDmDraft, stopTypingRef,
    channelContext, userContext, directMessageContext
  } = options

  const [dmNotification, setDmNotification] = useState<{
    fromName: string
    text: string
  } | null>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typingTargetRef = useRef<string | null>(null)

  function stopDmTyping(targetId: string | null = typingTargetRef.current) {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = null
    }

    if (targetId && socket?.connected) {
      socket.emit('dm:typing', { toId: targetId, isTyping: false })
    }

    typingTargetRef.current = null
  }

  stopTypingRef.current = stopDmTyping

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

  useSpiritSocket({
    serverUrl,
    name,
    authChecked,
    myId,
    setSocket,
    setConnected,
    onMissingToken: () => setName(''),
    onConnected: () => {
      setConnected(true)
      refreshDmData()
    },
    onDisconnected: () => {
      setConnected(false)
      setIsOtherTyping(false)
      stopDmTyping(null)
    },
    onConnectError: message => {
      setConnected(false)
      console.error('Spirit connection error:', message)
    },
    channelContext: { ...channelContext, setDmNotification },
    userContext,
    directMessageContext: {
      ...directMessageContext,
      setDmNotification,
      setIsOtherTyping
    }
  })

  useEffect(() => {
    if (!name || !authChecked) return
    loadChannels()
    refreshDmData()
  }, [name, authChecked])

  function resetRuntime() {
    stopDmTyping()
    setIsOtherTyping(false)
    socket?.disconnect()
    setSocket(null)
    setConnected(false)
  }

  return {
    dmNotification,
    setDmNotification,
    handleDmDraftChange,
    stopDmTyping,
    resetRuntime
  }
}
