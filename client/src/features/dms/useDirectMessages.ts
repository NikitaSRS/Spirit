import { useRef, useState, type FormEvent, type Dispatch, type SetStateAction } from 'react'
import type { DmConversation, DmUser, DirectMessage, MessageAttachment, MessageReply } from '../../types.js'
import {
  loadDmUsersRequest, loadDmConversationsRequest, loadUnreadMessagesRequest,
  loadDirectMessagesRequest, markDirectMessagesReadRequest, sendDirectMessageRequest
} from './api.js'

type UseDirectMessagesOptions = {
  serverUrl: string
  connected: boolean
  pendingFiles: MessageAttachment[]
  setPendingFiles: Dispatch<SetStateAction<MessageAttachment[]>>
  replyTo: MessageReply | null
  setReplyTo: Dispatch<SetStateAction<MessageReply | null>>
  stopTyping: (targetId?: string | null) => void
  beforeOpen: () => void
  cancelEdit: () => void
  resetScrollContext: () => void
}

export function useDirectMessages({
  serverUrl, connected, pendingFiles, setPendingFiles, replyTo, setReplyTo,
  stopTyping, beforeOpen, cancelEdit, resetScrollContext
}: UseDirectMessagesOptions) {
  const [dmUsers, setDmUsers] = useState<DmUser[]>([])
  const [dmUsersLoading, setDmUsersLoading] = useState(true)
  const [dmUsersError, setDmUsersError] = useState('')
  const [activeDmUser, setActiveDmUser] = useState<DmUser | null>(null)
  const activeDmUserRef = useRef(activeDmUser)
  activeDmUserRef.current = activeDmUser
  const [loadedDmUserId, setLoadedDmUserId] = useState<string | null>(null)
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([])
  const [dmDraft, setDmDraft] = useState('')
  const [unread, setUnread] = useState<Record<string, number>>({})
  const [dmConversations, setDmConversations] = useState<DmConversation[]>([])
  const [dmConversationsLoading, setDmConversationsLoading] = useState(true)
  const [dmConversationsError, setDmConversationsError] = useState('')

  async function loadDmUsers() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setDmUsersLoading(true)
    setDmUsersError('')
    try {
      setDmUsers(await loadDmUsersRequest(serverUrl, token))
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
      setDmConversations(await loadDmConversationsRequest(serverUrl, token))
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
      setUnread(await loadUnreadMessagesRequest(serverUrl, token))
    } catch (error) {
      console.error('Ошибка загрузки непрочитанных сообщений:', error)
    }
  }

  async function refreshDmData() {
    await Promise.all([loadDmUsers(), loadUnread(), loadDmConversations()])
  }

  function addDmMessage(message: DirectMessage) {
    setDmMessages(prev => {
      if (prev.some(item => item.id === message.id)) return prev
      return [...prev, message]
    })
  }

  async function openDm(user: DmUser) {
    beforeOpen()
    stopTyping()
    setActiveDmUser(user)
    activeDmUserRef.current = user
    resetScrollContext()
    setLoadedDmUserId(null)
    setDmMessages([])
    setDmDraft('')
    cancelEdit()

    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const loadedMessages = await loadDirectMessagesRequest(serverUrl, token, user.id)
      if (activeDmUserRef.current?.id !== user.id) return
      setDmMessages(loadedMessages)
      setLoadedDmUserId(user.id)
      await markDirectMessagesReadRequest(serverUrl, token, user.id)
      setUnread(prev => {
        const next = { ...prev }
        delete next[user.id]
        return next
      })
      void refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка загрузки диалога')
    }
  }

  async function sendDm(event: FormEvent) {
    event.preventDefault()
    const text = dmDraft.trim()
    const recipient = activeDmUser
    if ((!text && pendingFiles.length === 0) || !recipient || !connected) return
    stopTyping(recipient.id)
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setDmDraft('')
    try {
      const message = await sendDirectMessageRequest(serverUrl, token, recipient.id, {
        text, replyToMessageId: replyTo?.messageId || null,
        attachmentIds: pendingFiles.map(file => file.id)
      })
      addDmMessage(message)
      setPendingFiles([])
      setReplyTo(null)
      void refreshDmData()
    } catch (error) {
      setDmDraft(text)
      window.alert(error instanceof Error ? error.message : 'Ошибка отправки сообщения')
    }
  }

  function resetDirectMessages() {
    setDmUsers([])
    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmMessages([])
    setUnread({})
    setDmConversations([])
    setDmDraft('')
    setLoadedDmUserId(null)
    setDmUsersError('')
    setDmConversationsError('')
  }

  return {
    dmUsers, setDmUsers, dmUsersLoading, dmUsersError,
    activeDmUser, setActiveDmUser, activeDmUserRef,
    loadedDmUserId, setLoadedDmUserId,
    dmMessages, setDmMessages, dmDraft, setDmDraft,
    unread, setUnread, dmConversations, setDmConversations,
    dmConversationsLoading, dmConversationsError,
    loadDmUsers, loadDmConversations, loadUnread, refreshDmData,
    openDm, addDmMessage, sendDm, resetDirectMessages
  }
}
