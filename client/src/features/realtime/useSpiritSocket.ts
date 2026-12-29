import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { io, type Socket } from 'socket.io-client'
import { registerDirectMessageSocketHandlers } from '../dms/socket.js'
import { registerChannelSocketHandlers } from '../channels/socket.js'
import { registerUserSocketHandlers } from '../users/socket.js'

type ChannelSocketContext = Omit<Parameters<typeof registerChannelSocketHandlers>[1], 'myId'>
type UserSocketContext = Omit<Parameters<typeof registerUserSocketHandlers>[1], 'myId'>
type DirectMessageSocketContext = Omit<Parameters<typeof registerDirectMessageSocketHandlers>[1], 'serverUrl' | 'token' | 'myId'>

type UseSpiritSocketOptions = {
  serverUrl: string
  name: string
  authChecked: boolean
  myId: string
  setSocket: Dispatch<SetStateAction<Socket | null>>
  setConnected: Dispatch<SetStateAction<boolean>>
  onMissingToken: () => void
  onConnected: () => void
  onDisconnected: () => void
  onConnectError: (message: string) => void
  channelContext: ChannelSocketContext
  userContext: UserSocketContext
  directMessageContext: DirectMessageSocketContext
}

export function useSpiritSocket({
  serverUrl, name, authChecked, myId, setSocket, setConnected,
  onMissingToken, onConnected, onDisconnected, onConnectError,
  channelContext, userContext, directMessageContext
}: UseSpiritSocketOptions) {
  useEffect(() => {
    if (!name || !authChecked || !myId) return

    const token = localStorage.getItem('spirit-token')
    if (!token) {
      onMissingToken()
      return
    }

    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      auth: { token }
    })

    setSocket(socket)

    socket.on('connect', onConnected)
    socket.on('disconnect', onDisconnected)
    socket.on('connect_error', error => onConnectError(error.message))

    registerChannelSocketHandlers(socket, { myId, ...channelContext })
    registerUserSocketHandlers(socket, { myId, ...userContext })
    registerDirectMessageSocketHandlers(socket, {
      serverUrl, token, myId, ...directMessageContext
    })

    return () => {
      onDisconnected()
      socket.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [name, authChecked, myId])
}
