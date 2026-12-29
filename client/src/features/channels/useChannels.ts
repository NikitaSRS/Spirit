import { useRef, useState } from 'react'
import type { Channel, ChannelCategory, UserRole } from '../../types.js'
import {
  loadChannelsRequest,
  createChannelRequest,
  updateChannelRequest,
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

  function chooseCategory(defaultCategoryId: string | null): string | null | undefined {
    if (categories.length === 0) return null

    const options = categories
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((category, index) => `${index + 1} — ${category.name}`)
    const currentIndex = categories
      .slice()
      .sort((a, b) => a.order - b.order)
      .findIndex(category => category.id === defaultCategoryId)
    const defaultChoice = currentIndex >= 0 ? String(currentIndex + 1) : '0'
    const answer = window.prompt(
      `Выбери категорию:\\n0 — Без категории\\n${options.join('\\n')}`,
      defaultChoice
    )
    if (answer === null) return undefined

    const selected = Number(answer)
    if (!Number.isInteger(selected) || selected < 0 || selected > categories.length) {
      window.alert('Укажи номер категории из списка.')
      return undefined
    }
    return selected === 0
      ? null
      : categories.slice().sort((a, b) => a.order - b.order)[selected - 1].id
  }

  async function createChannel() {
    if (role !== 'admin') return
    const channelName = window.prompt('Название нового канала:')
    if (!channelName || !channelName.trim()) return

    const categoryId = chooseCategory(categories[0]?.id || null)
    if (categoryId === undefined) return

    const token = localStorage.getItem('spirit-token')
    try {
      const data = await createChannelRequest(serverUrl, token || '', channelName.trim(), categoryId)
      setChannels(data.channels)
      setActiveChannel(data.channel.id)
      onChannelCreated(data.channel.id)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка создания канала')
    }
  }

  async function editChannel(channel: Channel) {
    if (role !== 'admin') return

    const name = window.prompt('Название канала:', channel.name)
    if (name === null) return
    if (name.trim().length < 2 || name.trim().length > 30) {
      window.alert('Название канала должно содержать от 2 до 30 символов.')
      return
    }

    const description = window.prompt('Описание канала (до 300 символов):', channel.description || '')
    if (description === null) return
    if (description.trim().length > 300) {
      window.alert('Описание не должно превышать 300 символов.')
      return
    }

    const categoryId = chooseCategory(channel.categoryId)
    if (categoryId === undefined) return

    const token = localStorage.getItem('spirit-token')
    try {
      const result = await updateChannelRequest(serverUrl, token || '', channel.id, {
        name: name.trim(),
        description: description.trim(),
        categoryId
      })
      setChannels(result.channels)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Не удалось сохранить канал')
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
    loadChannels, createChannel, editChannel, deleteChannel,
    createCategory, renameCategory, deleteCategory
  }
}
