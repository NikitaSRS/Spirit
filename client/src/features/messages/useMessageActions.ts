import { useState, type FormEvent } from 'react'
import type { Socket } from 'socket.io-client'
import type { ChatMessage, DirectMessage, MessageAttachment, MessageReply, DmUser } from '../../types.js'
import {
  sendDirectMessageRequest, editDirectMessageRequest, deleteDirectMessageRequest,
  toggleDirectMessageReactionRequest
} from '../dms/api.js'
import {
  editChannelMessageRequest, deleteChannelMessageRequest,
  toggleChannelReactionRequest, sendChannelMessage
} from './actions.js'

type Options = {
  serverUrl: string
  myId: string
  activeChannel: string
  activeDmUser: DmUser | null
  socket: Socket | null
  connected: boolean
  dmDraft: string
  setDmDraft: (value: string) => void
  dmMessages: DirectMessage[]
  setDmMessages: React.Dispatch<React.SetStateAction<DirectMessage[]>>
  addDmMessage: (message: DirectMessage) => void
  refreshDmData: () => void
  stopDmTyping: (targetId?: string) => void
  pendingFiles: MessageAttachment[]
  setPendingFiles: React.Dispatch<React.SetStateAction<MessageAttachment[]>>
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
}

export function useMessageActions(options: Options) {
  const {
    serverUrl, myId, activeChannel, activeDmUser, socket, connected,
    dmDraft, setDmDraft, setDmMessages, addDmMessage, refreshDmData,
    stopDmTyping, pendingFiles, setPendingFiles, setMessages
  } = options
  const [draft, setDraft] = useState('')
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null)
  const [editingDmId, setEditingDmId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [replyTo, setReplyTo] = useState<MessageReply | null>(null)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [openMessageMenu, setOpenMessageMenu] = useState<string | null>(null)

  function cancelEdit() {
    setEditingChannelId(null)
    setEditingDmId(null)
    setEditDraft('')
  }

  function send(e: FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if ((!text && pendingFiles.length === 0) || !socket || !connected) return
    sendChannelMessage(socket, activeChannel, text, replyTo?.messageId || null, pendingFiles)
    setPendingFiles([])
    setDraft('')
    setReplyTo(null)
  }

  async function sendDm(e: FormEvent) {
    e.preventDefault()
    const text = dmDraft.trim()
    const recipient = activeDmUser
    if ((!text && pendingFiles.length === 0) || !recipient || !connected) return
    stopDmTyping(recipient.id)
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
      refreshDmData()
    } catch (error) {
      setDmDraft(text)
      window.alert(error instanceof Error ? error.message : 'Ошибка отправки сообщения')
    }
  }

  function startEditChannel(message: ChatMessage) {
    if (message.authorId !== myId) return
    setEditingChannelId(message.id)
    setEditingDmId(null)
    setEditDraft(message.text)
  }

  function startEditDm(message: DirectMessage) {
    if (message.fromId !== myId) return
    setEditingDmId(message.id)
    setEditingChannelId(null)
    setEditDraft(message.text)
  }

  async function saveChannelEdit(messageId: string) {
    const text = editDraft.trim()
    if (!text) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const message = await editChannelMessageRequest(serverUrl, token, messageId, text)
      setMessages(prev => prev.map(item => item.id === messageId ? message : item))
      cancelEdit()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка редактирования')
    }
  }

  async function saveDmEdit(message: DirectMessage) {
    const text = editDraft.trim()
    if (!text || !activeDmUser) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const updatedMessage = await editDirectMessageRequest(serverUrl, token, activeDmUser.id, message.id, text)
      setDmMessages(prev => prev.map(item => item.id === message.id ? updatedMessage : item))
      cancelEdit()
      refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка редактирования')
    }
  }

  async function deleteChannelMessage(message: ChatMessage) {
    if (message.authorId !== myId || !window.confirm('Удалить это сообщение?')) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      await deleteChannelMessageRequest(serverUrl, token, message.id)
      setMessages(prev => prev.filter(item => item.id !== message.id))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления')
    }
  }

  async function deleteDmMessage(message: DirectMessage) {
    if (message.fromId !== myId || !activeDmUser || !window.confirm('Удалить это личное сообщение?')) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      await deleteDirectMessageRequest(serverUrl, token, activeDmUser.id, message.id)
      setDmMessages(prev => prev.filter(item => item.id !== message.id))
      refreshDmData()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка удаления')
    }
  }

  async function toggleChannelReaction(message: ChatMessage, emoji: string) {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const updatedMessage = await toggleChannelReactionRequest(serverUrl, token, message.id, emoji)
      setMessages(prev => prev.map(item => item.id === message.id ? updatedMessage : item))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка реакции')
    }
  }

  async function toggleDmReaction(message: DirectMessage, emoji: string) {
    if (!activeDmUser) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    try {
      const updatedMessage = await toggleDirectMessageReactionRequest(serverUrl, token, activeDmUser.id, message.id, emoji)
      setDmMessages(prev => prev.map(item => item.id === message.id ? updatedMessage : item))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Ошибка реакции')
    }
  }

  return {
    draft, setDraft, editingChannelId, setEditingChannelId,
    editingDmId, setEditingDmId, editDraft, setEditDraft,
    replyTo, setReplyTo, showEmojiPicker, setShowEmojiPicker,
    openMessageMenu, setOpenMessageMenu, cancelEdit,
    send, sendDm, startEditChannel, startEditDm,
    saveChannelEdit, saveDmEdit, deleteChannelMessage,
    deleteDmMessage, toggleChannelReaction, toggleDmReaction
  }
}
