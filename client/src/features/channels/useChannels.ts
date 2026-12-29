import { useRef, useState } from 'react'
import type { Channel, ChannelCategory, UserRole } from '../../types.js'
import {
  loadChannelsRequest,
  createChannelRequest,
  deleteChannelRequest,
  createChannelCategoryRequest,
  renameChannelCategoryRequest,
  deleteChannelCategoryRequest
} from './actions.js'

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
  const [categories, setCategories] = useState<ChannelCategory[]>([])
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
      const loaded = await loadChannelsRequest(serverUrl, token)
      setChannels(loaded.channels)
      setCategories(loaded.categories)

      if (
        loaded.channels.length > 0 &&
        !loaded.channels.some(channel => channel.id === activeChannelRef.current)
      ) {
        setActiveChannel(loaded.channels[0].id)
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
      if (wasActive && updatedChannels.length > 0) setActiveChannel(updatedChannels[0].id)
      onChannelDeleted(channel.id, updatedChannels, wasActive)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления канала')
    }
  }

  async function createCategory() {
    if (role !== 'admin') return
    const name = window.prompt('Название новой категории:')
    if (!name?.trim()) return

    const token = localStorage.getItem('spirit-token')
    try {
      const updated = await createChannelCategoryRequest(serverUrl, token || '', name.trim())
      setCategories(updated)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Не удалось создать категорию')
    }
  }

  async function renameCategory(category: ChannelCategory) {
    if (role !== 'admin') return
    const name = window.prompt('Новое название категории:', category.name)
    if (!name?.trim() || name.trim() === category.name) return

    const token = localStorage.getItem('spirit-token')
    try {
      const updated = await renameChannelCategoryRequest(serverUrl, token || '', category.id, name.trim())
      setCategories(updated)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Не удалось переименовать категорию')
    }
  }

  async function deleteCategory(category: ChannelCategory) {
    if (role !== 'admin') return

    const affectedChannels = channels.filter(channel => channel.categoryId === category.id)
    const otherCategories = categories.filter(item => item.id !== category.id)
    let moveToCategoryId: string | null = null

    if (affectedChannels.length > 0) {
      const choices = otherCategories.map((item, index) => `${index + 1} — ${item.name}`)
      const answer = window.prompt(
        `В категории «${category.name}» находятся каналы: ${affectedChannels.map(item => `#${item.name}`).join(', ')}.\n\nКуда перенести каналы?\n0 — Без категории\n${choices.join('\n')}`,
        '0'
      )
      if (answer === null) return

      const selected = Number(answer)
      if (!Number.isInteger(selected) || selected < 0 || selected > otherCategories.length) {
        window.alert('Укажи номер категории из списка.')
        return
      }
      moveToCategoryId = selected === 0 ? null : otherCategories[selected - 1].id
    } else if (!window.confirm(`Удалить пустую категорию «${category.name}»?`)) {
      return
    }

    const token = localStorage.getItem('spirit-token')
    try {
      const result = await deleteChannelCategoryRequest(
        serverUrl, token || '', category.id, moveToCategoryId
      )
      setCategories(result.categories)
      setChannels(result.channels)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Не удалось удалить категорию')
    }
  }

  return {
    channels, setChannels,
    categories, setCategories,
    activeChannel, setActiveChannel, activeChannelRef,
    channelsLoading, channelsError,
    loadChannels, createChannel, deleteChannel,
    createCategory, renameCategory, deleteCategory
  }
}
