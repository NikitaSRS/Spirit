import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type {
  AppearanceSettings, NotificationSettings, PrivacySettings, UserRole
} from '../../types.js'

export type AuthUser = {
  id: string
  name: string
  username?: string
  bio?: string
  customStatus?: string
  presenceStatus?: 'online' | 'dnd' | 'away' | 'invisible'
  notificationSettings?: Partial<NotificationSettings>
  privacySettings?: Partial<PrivacySettings>
  appearanceSettings?: Partial<AppearanceSettings>
  avatarUrl?: string
  role?: UserRole
}

type UseAuthOptions = {
  serverUrl: string
  onUserLoaded: (user: AuthUser) => void
  onAuthenticated: () => void
}

export function useAuth({ serverUrl, onUserLoaded, onAuthenticated }: UseAuthOptions) {
  const [name, setName] = useState('')
  const [accountUsername, setAccountUsername] = useState('')
  const [myId, setMyId] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [draftName, setDraftName] = useState('')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('spirit-token')
    if (!token) {
      setAuthChecked(true)
      return
    }

    fetch(`${serverUrl}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async response => {
        if (!response.ok) throw new Error('Сессия истекла')
        return response.json()
      })
      .then(data => {
        const user = data.user as AuthUser
        setName(user.name)
        setAccountUsername(user.username || user.name)
        setMyId(user.id)
        onUserLoaded(user)
      })
      .catch(() => localStorage.removeItem('spirit-token'))
      .finally(() => setAuthChecked(true))
  }, [])

  async function enter(event: FormEvent) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    try {
      const endpoint = authMode === 'register' ? '/api/register' : '/api/login'
      const body = authMode === 'register'
        ? { name: draftName.trim(), email: email.trim(), password }
        : { email: email.trim(), password }
      const response = await fetch(`${serverUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось выполнить вход')

      localStorage.setItem('spirit-token', data.token)
      const user = data.user as AuthUser
      setName(user.name)
      setAccountUsername(user.username || user.name)
      setMyId(user.id)
      onUserLoaded(user)
      setPassword('')
      setDraftName('')
      onAuthenticated()
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Ошибка соединения с сервером')
    } finally {
      setAuthLoading(false)
    }
  }

  function resetAuthState() {
    setName('')
    setAccountUsername('')
    setMyId('')
    setEmail('')
    setPassword('')
    setDraftName('')
    setAuthMode('login')
    setAuthError('')
    setAuthLoading(false)
  }

  return {
    name, setName, accountUsername, setAccountUsername, myId, setMyId,
    email, setEmail, password, setPassword, draftName, setDraftName,
    authMode, setAuthMode, authError, setAuthError, authLoading, authChecked,
    enter, resetAuthState
  }
}
