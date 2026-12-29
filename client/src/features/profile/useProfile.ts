import { useRef, useState, type Dispatch, type SetStateAction, type FormEvent } from 'react'
import type { Socket } from 'socket.io-client'
import type { DmUser } from '../../types.js'

type PresenceStatus = 'online' | 'dnd' | 'away' | 'invisible'

type ProfileUser = {
  bio?: string
  customStatus?: string
  presenceStatus?: PresenceStatus
  avatarUrl?: string
}

type UseProfileOptions = {
  serverUrl: string
  name: string
  setName: (name: string) => void
  myId: string
  socket: Socket | null
  setDmUsers: Dispatch<SetStateAction<DmUser[]>>
  refreshUsers: () => void | Promise<void>
}

export function useProfile({
  serverUrl, name, setName, myId, socket, setDmUsers, refreshUsers
}: UseProfileOptions) {
  const [bio, setBio] = useState('')
  const [customStatus, setCustomStatus] = useState('')
  const [presenceStatus, setPresenceStatus] = useState<PresenceStatus>('online')
  const [presenceMenuOpen, setPresenceMenuOpen] = useState(false)
  const presenceStatusRef = useRef(presenceStatus)
  presenceStatusRef.current = presenceStatus

  const [avatarUrl, setAvatarUrl] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')

  function applyProfileUser(user: ProfileUser) {
    setBio(user.bio || '')
    setCustomStatus(user.customStatus || '')
    setPresenceStatus(user.presenceStatus || 'online')
    setAvatarUrl(user.avatarUrl || '')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>, drafts: {
    name: string
    bio: string
    customStatus: string
  }) {
    event.preventDefault()
    setProfileError('')
    setProfileSaving(true)
    const token = localStorage.getItem('spirit-token')
    try {
      const response = await fetch(`${serverUrl}/api/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: drafts.name,
          bio: drafts.bio,
          customStatus: drafts.customStatus
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить профиль')
      setName(data.user.name)
      setBio(data.user.bio || '')
      setCustomStatus(data.user.customStatus || '')
      setAvatarUrl(data.user.avatarUrl || '')
      setDmUsers(current => current.map(user => user.id === myId
        ? { ...user, serverName: data.user.name, bio: data.user.bio, customStatus: data.user.customStatus, avatarUrl: data.user.avatarUrl || '' }
        : user))
      return true
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка сохранения профиля')
      return false
    } finally {
      setProfileSaving(false)
    }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setProfileError('Выбери файл изображения'); return }
    if (file.size > 5 * 1024 * 1024) { setProfileError('Аватар не должен превышать 5 МБ'); return }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAvatarUploading(true)
    setProfileError('')
    try {
      const response = await fetch(serverUrl + '/api/me/avatar', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name)
        },
        body: file
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить аватар')
      setAvatarUrl(data.user.avatarUrl ? data.user.avatarUrl + '?v=' + Date.now() : '')
      await refreshUsers()
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка загрузки аватара')
    } finally {
      setAvatarUploading(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ''
    }
  }

  async function removeAvatar() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAvatarUploading(true)
    setProfileError('')
    try {
      const response = await fetch(serverUrl + '/api/me/avatar', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось удалить аватар')
      setAvatarUrl('')
      await refreshUsers()
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Ошибка удаления аватара')
    } finally {
      setAvatarUploading(false)
    }
  }

  function changePresence(status: PresenceStatus) {
    setPresenceStatus(status)
    socket?.emit('presence:set', status)
    setPresenceMenuOpen(false)
  }

  return {
    bio, setBio, customStatus, setCustomStatus,
    presenceStatus, setPresenceStatus, presenceStatusRef,
    presenceMenuOpen, setPresenceMenuOpen, changePresence,
    avatarUrl, setAvatarUrl, avatarUploading, avatarInputRef,
    profileSaving, profileError, setProfileError,
    applyProfileUser, saveProfile, uploadAvatar, removeAvatar
  }
}
