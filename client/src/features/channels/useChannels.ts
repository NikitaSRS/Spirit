import { useRef, useState } from 'react'
import type { Channel, UserRole } from '../../types.js'
import { loadChannelsRequest, createChannelRequest, deleteChannelRequest } from './actions.js'

type UseChannelsOptions = {
  serverUrl: string
  role: UserRole
  onChannelCreated: (channelId: string) => void
  onChannelDeleted: (channelId: string, remainingChannels: Channel[], wasActive: boolean) => void
}

export function useChannels({
  serverUrl, role, onChannelCreated, onChannelDeleted
}: UseChannelsOptions) {
  const [channels, setChannels] = useState<Channel[]>([])
  const [activeChannel, setActiveChannel] = useState('general')
  const [channelsLoading, setChannelsLoading] = useState(true)
  const [channelsError, setChannelsError] = useState('')
  const activeChannelRef = useRef(activeChannel)
  activeChannelRef.current = activeChannel

  async function loadChannels() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setChannelsLoading(true)
    setChannelsError('')
    try {
      const loadedChannels = await loadChannelsRequest(serverUrl, token)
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

  async function createChannel() {
    if (role !== 'admin') return
    const channelName = window.prompt('Название нового канала:')
    if (!channelName || !channelName.trim()) return

    const token = localStorage.getItem('spirit-token')
    try {
      const data = await createChannelRequest(serverUrl, token || '', channelName.trim())
      setChannels(data.channels)
      setActiveChannel(data.channel.id)
      onChannelCreated(data.channel.id)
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
      const updatedChannels = await deleteChannelRequest(serverUrl, token || '', channel.id)
      setChannels(updatedChannels)

      const wasActive = activeChannelRef.current === channel.id
      if (wasActive) {
        setActiveChannel(updatedChannels.length > 0 ? updatedChannels[0].id : 'general')
      }
      onChannelDeleted(channel.id, updatedChannels, wasActive)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления канала')
    }
  }

  return {
    channels, setChannels,
    activeChannel, setActiveChannel, activeChannelRef,
    channelsLoading, channelsError,
    loadChannels, createChannel, deleteChannel
  }
}
