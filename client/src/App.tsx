
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import {
  Hash, Volume2, Plus, Settings, Headphones, Send,
  Smile, Paperclip, Users, Search, ChevronDown, Radio,
  MessageCircle, Sparkles, CircleHelp, LogOut, Trash2,
  UserPlus, X
} from 'lucide-react'

type ChatMessage = {
  id: string
  user: string
  text: string
  time: string
  channel?: string
  system?: boolean
}

type PresenceUser = {
  id: string
  accountId?: string
  name: string
  color: string
}

type Channel = {
  id: string
  name: string
  createdAt: string
}

type ChannelHistory = {
  channel: string
  messages: ChatMessage[]
}

type UserRole = 'admin' | 'member'

type DmUser = {
  id: string
  name: string
  color: string
  role?: UserRole
  online: boolean
}

type DirectMessage = {
  id: string
  fromId: string
  toId: string
  fromName: string
  text: string
  time: string
  readAt: string | null
}

type DmConversation = {
  user: DmUser
  lastMessage: DirectMessage
  unreadCount: number
}

type ViewMode = 'server' | 'dms'

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  `${window.location.protocol}//${window.location.hostname}:3001`

const palette = ['#9c82ff', '#55c6b0', '#f0a36d', '#e879a9', '#70a5f5']

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [users, setUsers] = useState<PresenceUser[]>([])
  const [channels, setChannels] = useState<Channel[]>([])

  const [name, setName] = useState('')
  const [myId, setMyId] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [draftName, setDraftName] = useState('')
  const [role, setRole] = useState<UserRole>('member')

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)

  const [draft, setDraft] = useState('')
  const [connected, setConnected] = useState(false)
  const [activeChannel, setActiveChannel] = useState('general')
  const [showMembers, setShowMembers] = useState(true)

  // Переключение между сервером и личными сообщениями
  const [viewMode, setViewMode] = useState<ViewMode>('server')

  // Личные сообщения
  const [dmUsers, setDmUsers] = useState<DmUser[]>([])
  const [activeDmUser, setActiveDmUser] = useState<DmUser | null>(null)
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([])
  const [dmDraft, setDmDraft] = useState('')
  const [unread, setUnread] = useState<Record<string, number>>({})

  // Spirit 0.8 — список диалогов и поиск
  const [dmConversations, setDmConversations] = useState<DmConversation[]>([])
  const [dmSearch, setDmSearch] = useState('')
  const [showNewMessage, setShowNewMessage] = useState(false)

  const activeChannelRef = useRef(activeChannel)
  activeChannelRef.current = activeChannel

  const activeDmUserRef = useRef(activeDmUser)
  activeDmUserRef.current = activeDmUser

  const viewModeRef = useRef(viewMode)
  viewModeRef.current = viewMode

  // =================================
  // ЗАГРУЗКА КАНАЛОВ
  // =================================

  async function loadChannels() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(`${SERVER_URL}/api/channels`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) throw new Error('Не удалось загрузить каналы')

      const data = await response.json()
      const loadedChannels: Channel[] = data.channels || []

      setChannels(loadedChannels)

      if (
        loadedChannels.length > 0 &&
        !loadedChannels.some(channel => channel.id === activeChannelRef.current)
      ) {
        setActiveChannel(loadedChannels[0].id)
      }
    } catch (error) {
      console.error('Ошибка загрузки каналов:', error)
    }
  }

  // =================================
  // ЗАГРУЗКА ПОЛЬЗОВАТЕЛЕЙ
  // =================================

  async function loadDmUsers() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(`${SERVER_URL}/api/users`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) throw new Error('Не удалось загрузить пользователей')

      const data = await response.json()
      setDmUsers(data.users || [])
    } catch (error) {
      console.error('Ошибка загрузки пользователей:', error)
    }
  }

  // =================================
  // ЗАГРУЗКА ПОСЛЕДНИХ ДИАЛОГОВ
  // =================================

  async function loadDmConversations() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(`${SERVER_URL}/api/dms`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) {
        throw new Error('Не удалось загрузить диалоги')
      }

      const data = await response.json()
      setDmConversations(data.conversations || [])
    } catch (error) {
      console.error('Ошибка загрузки диалогов:', error)
    }
  }

  // =================================
  // НЕПРОЧИТАННЫЕ СООБЩЕНИЯ
  // =================================

  async function loadUnread() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(`${SERVER_URL}/api/dms/unread`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (!response.ok) return

      const data = await response.json()
      setUnread(data.unread || {})
    } catch (error) {
      console.error('Ошибка загрузки непрочитанных сообщений:', error)
    }
  }

  async function refreshDmData() {
    await Promise.all([
      loadDmUsers(),
      loadUnread(),
      loadDmConversations()
    ])
  }

  // =================================
  // ПОИСК УЧАСТНИКОВ
  // =================================

  const filteredDmUsers = useMemo(() => {
    const query = dmSearch.trim().toLowerCase()

    if (!query) return dmUsers

    return dmUsers.filter(user =>
      user.name.toLowerCase().includes(query)
    )
  }, [dmUsers, dmSearch])

  // =================================
  // ОТКРЫТИЕ ЛИЧНОГО ДИАЛОГА
  // =================================

  async function openDm(user: DmUser) {
    setViewMode('dms')
    setShowNewMessage(false)
    setDmSearch('')
    setActiveDmUser(user)
    activeDmUserRef.current = user
    setDmMessages([])
    setDmDraft('')

    const token = localStorage.getItem('spirit-token')
    if (!token) return

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(user.id)}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось открыть диалог')
      }

      if (activeDmUserRef.current?.id !== user.id) return

      setDmMessages(data.messages || [])

      await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(user.id)}/read`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      setUnread(prev => {
        const next = { ...prev }
        delete next[user.id]
        return next
      })

      refreshDmData()
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : 'Ошибка загрузки диалога'
      )
    }
  }

  function addDmMessage(message: DirectMessage) {
    setDmMessages(prev => {
      if (prev.some(item => item.id === message.id)) return prev
      return [...prev, message]
    })
  }

  // =================================
  // ВОССТАНОВЛЕНИЕ АВТОРИЗАЦИИ
  // =================================

  useEffect(() => {
    const token = localStorage.getItem('spirit-token')

    if (!token) {
      setAuthChecked(true)
      return
    }

    fetch(`${SERVER_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async response => {
        if (!response.ok) throw new Error('Сессия истекла')
        return response.json()
      })
      .then(data => {
        setName(data.user.name)
        setMyId(data.user.id)
        setRole(data.user.role || 'member')
      })
      .catch(() => {
        localStorage.removeItem('spirit-token')
      })
      .finally(() => {
        setAuthChecked(true)
      })
  }, [])

  useEffect(() => {
    if (!name || !authChecked) return

    loadChannels()
    refreshDmData()
  }, [name, authChecked])

  // =================================
  // РЕГИСТРАЦИЯ И ВХОД
  // =================================

  async function enter(e: FormEvent) {
    e.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    try {
      const endpoint =
        authMode === 'register' ? '/api/register' : '/api/login'

      const body =
        authMode === 'register'
          ? {
              name: draftName.trim(),
              email: email.trim(),
              password
            }
          : {
              email: email.trim(),
              password
            }

      const response = await fetch(`${SERVER_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось выполнить вход')
      }

      localStorage.setItem('spirit-token', data.token)

      setName(data.user.name)
      setMyId(data.user.id)
      setRole(data.user.role || 'member')
      setPassword('')
      setDraftName('')
      setViewMode('server')
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Ошибка соединения с сервером'
      )
    } finally {
      setAuthLoading(false)
    }
  }

  // =================================
  // СОЗДАНИЕ КАНАЛА
  // =================================

  async function createChannel() {
    if (role !== 'admin') return

    const channelName = window.prompt('Название нового канала:')
    if (!channelName || !channelName.trim()) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(`${SERVER_URL}/api/channels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: channelName.trim() })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось создать канал')
      }

      setChannels(data.channels || [])
      setViewMode('server')
      setActiveDmUser(null)
      activeDmUserRef.current = null
      setActiveChannel(data.channel.id)
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : 'Ошибка создания канала'
      )
    }
  }

  // =================================
  // УДАЛЕНИЕ КАНАЛА
  // =================================

  async function deleteChannel(channel: Channel) {
    if (role !== 'admin') return

    const confirmed = window.confirm(
      `Удалить канал #${channel.name}?\n\nВсе сообщения этого канала также будут удалены. Это действие нельзя отменить.`
    )

    if (!confirmed) return

    const token = localStorage.getItem('spirit-token')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/channels/${encodeURIComponent(channel.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось удалить канал')
      }

      const updatedChannels: Channel[] = data.channels || []
      setChannels(updatedChannels)

      if (activeChannelRef.current === channel.id) {
        setMessages([])

        if (updatedChannels.length > 0) {
          setActiveChannel(updatedChannels[0].id)
        }
      }
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : 'Ошибка удаления канала'
      )
    }
  }

  // =================================
  // ПОДКЛЮЧЕНИЕ SOCKET.IO
  // =================================

  useEffect(() => {
    if (!name || !authChecked || !myId) return

    const token = localStorage.getItem('spirit-token')

    if (!token) {
      setName('')
      return
    }

    const s = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      auth: { token }
    })

    setSocket(s)

    s.on('connect', () => {
      setConnected(true)
      refreshDmData()
    })

    s.on('disconnect', () => {
      setConnected(false)
    })

    s.on('connect_error', error => {
      setConnected(false)
      console.error('Spirit connection error:', error.message)
    })

    s.on('channel:history', (data: ChannelHistory) => {
      if (
        viewModeRef.current === 'server' &&
        data.channel === activeChannelRef.current
      ) {
        setMessages(data.messages)
      }
    })

    s.on('message', (item: ChatMessage) => {
      if (
        viewModeRef.current === 'server' &&
        item.channel === activeChannelRef.current
      ) {
        setMessages(prev => [...prev, item].slice(-150))
      }
    })

    s.on('channels:updated', (updatedChannels: Channel[]) => {
      setChannels(updatedChannels)

      if (
        updatedChannels.length > 0 &&
        !updatedChannels.some(
          channel => channel.id === activeChannelRef.current
        )
      ) {
        setMessages([])
        setActiveChannel(updatedChannels[0].id)
      }
    })

    s.on('presence', (list: PresenceUser[]) => {
      setUsers(list)

      const onlineIds = new Set(
        list.map(user => user.accountId).filter(Boolean)
      )

      setDmUsers(prev =>
        prev.map(user => ({
          ...user,
          online: onlineIds.has(user.id)
        }))
      )

      setDmConversations(prev =>
        prev.map(conversation => ({
          ...conversation,
          user: {
            ...conversation.user,
            online: onlineIds.has(conversation.user.id)
          }
        }))
      )
    })

    // Новое личное сообщение
    s.on('dm:message', (message: DirectMessage) => {
      const currentDm = activeDmUserRef.current

      const belongsToCurrentUser =
        message.fromId === myId || message.toId === myId

      if (!belongsToCurrentUser) return

      const otherUserId =
        message.fromId === myId ? message.toId : message.fromId

      if (currentDm?.id === otherUserId) {
        addDmMessage(message)

        if (message.toId === myId) {
          fetch(
            `${SERVER_URL}/api/dms/${encodeURIComponent(otherUserId)}/read`,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` }
            }
          )

          setUnread(prev => {
            const next = { ...prev }
            delete next[otherUserId]
            return next
          })
        }
      } else if (message.toId === myId) {
        setUnread(prev => ({
          ...prev,
          [otherUserId]: (prev[otherUserId] || 0) + 1
        }))
      }

      refreshDmData()
    })

    // Собеседник прочитал наши сообщения
    s.on('dm:read', (data: { userId: string; readAt: string }) => {
      setDmMessages(prev =>
        prev.map(message =>
          message.fromId === myId && message.toId === data.userId
            ? { ...message, readAt: data.readAt }
            : message
        )
      )
    })

    return () => {
      s.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [name, authChecked, myId])

  // =================================
  // ВХОД В ВЫБРАННЫЙ КАНАЛ
  // =================================

  useEffect(() => {
    if (!socket || !connected) return

    setMessages([])

    socket.emit('channel:join', {
      channel: activeChannel
    })
  }, [socket, connected, activeChannel])

  // =================================
  // ПЕРЕКЛЮЧЕНИЕ РАЗДЕЛОВ
  // =================================

  function openServer() {
    setViewMode('server')
    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmDraft('')
    setShowNewMessage(false)
    setDmSearch('')
  }

  function openDmSection() {
    setViewMode('dms')
    setShowNewMessage(false)
    setDmSearch('')
    refreshDmData()
  }

  function changeChannel(channelId: string) {
    setViewMode('server')

    if (channelId === activeChannel && !activeDmUser) return

    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmDraft('')
    setMessages([])
    setActiveChannel(channelId)
  }

  // =================================
  // ЦВЕТ И ИМЯ
  // =================================

  const myColor = useMemo(
    () =>
      palette[
        Math.abs(
          name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
        ) % palette.length
      ],
    [name]
  )

  const channelName =
    channels.find(channel => channel.id === activeChannel)?.name || 'общий'

  const isDmOpen = viewMode === 'dms' && Boolean(activeDmUser)

  // =================================
  // ОТПРАВКА СООБЩЕНИЙ
  // =================================

  function send(e: FormEvent) {
    e.preventDefault()

    const text = draft.trim()
    if (!text || !socket || !connected) return

    socket.emit('chat:send', {
      text,
      channel: activeChannel
    })

    setDraft('')
  }

  async function sendDm(e: FormEvent) {
    e.preventDefault()

    const text = dmDraft.trim()
    const recipient = activeDmUser

    if (!text || !recipient || !connected) return

    const token = localStorage.getItem('spirit-token')
    if (!token) return

    setDmDraft('')

    try {
      const response = await fetch(
        `${SERVER_URL}/api/dms/${encodeURIComponent(recipient.id)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ text })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось отправить сообщение')
      }

      addDmMessage(data.message)
      refreshDmData()
    } catch (error) {
      setDmDraft(text)
      window.alert(
        error instanceof Error ? error.message : 'Ошибка отправки сообщения'
      )
    }
  }

  // =================================
  // ВЫХОД
  // =================================

  function logout() {
    localStorage.removeItem('spirit-token')
    localStorage.removeItem('spirit-name')

    socket?.disconnect()
    setSocket(null)
    setName('')
    setMyId('')
    setEmail('')
    setPassword('')
    setMessages([])
    setUsers([])
    setChannels([])
    setDmUsers([])
    setActiveDmUser(null)
    activeDmUserRef.current = null
    setDmMessages([])
    setUnread({})
    setDmConversations([])
    setDmSearch('')
    setShowNewMessage(false)
    setRole('member')
    setConnected(false)
    setActiveChannel('general')
    setViewMode('server')
  }

  // =================================
  // ЗАГРУЗКА
  // =================================

  if (!authChecked) {
    return (
      <main className="welcome">
        <div className="welcome-card">
          <div className="brand-mark large">S</div>
          <h2>Загружаем Spirit...</h2>
        </div>
        <div className="welcome-glow" />
      </main>
    )
  }

  // =================================
  // ЭКРАН ВХОДА
  // =================================

  if (!name) {
    return (
      <main className="welcome">
        <div className="welcome-card">
          <div className="brand-mark large">S</div>
          <div className="eyebrow">PRIVATE COMMUNITY</div>

          <h1>
            Найди своё <span>пространство.</span>
          </h1>

          <p>
            Spirit — маленькое закрытое место для большой компании.
          </p>

          <div className="auth-switch">
            <button
              type="button"
              className={authMode === 'login' ? 'auth-tab active' : 'auth-tab'}
              onClick={() => {
                setAuthMode('login')
                setAuthError('')
              }}
            >
              Вход
            </button>

            <button
              type="button"
              className={authMode === 'register' ? 'auth-tab active' : 'auth-tab'}
              onClick={() => {
                setAuthMode('register')
                setAuthError('')
              }}
            >
              Регистрация
            </button>
          </div>

          <form onSubmit={enter} className="join-form">
            {authMode === 'register' && (
              <>
                <label htmlFor="nickname">Твой никнейм</label>
                <input
                  id="nickname"
                  value={draftName}
                  onChange={e => setDraftName(e.target.value)}
                  placeholder="Как тебя называть?"
                  maxLength={24}
                  minLength={2}
                  required
                />
              </>
            )}

            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@mail.com"
              required
            />

            <label htmlFor="password">Пароль</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Минимум 8 символов"
              minLength={8}
              maxLength={128}
              required
            />

            {authError && <div className="auth-error">{authError}</div>}

            <button
              className="primary wide"
              type="submit"
              disabled={authLoading}
            >
              {authLoading
                ? 'Подождите...'
                : authMode === 'login'
                  ? 'Войти в Spirit →'
                  : 'Создать аккаунт →'}
            </button>
          </form>

          <small>
            Твоё пространство. Твои люди. Твой Spirit.
          </small>
        </div>

        <div className="welcome-glow" />
      </main>
    )
  }

  // =================================
  // ОСНОВНОЙ ИНТЕРФЕЙС
  // =================================

  const currentTitle = isDmOpen
    ? activeDmUser?.name || 'Личные сообщения'
    : `#${channelName}`

  return (
    <div className="app-shell">
      {/* ЛЕВАЯ ПАНЕЛЬ НАВИГАЦИИ */}
      <aside className="rail">
        <div className="rail-logo">S</div>
        <div className="rail-divider" />

        <button
          className={`rail-button ${viewMode === 'server' ? 'active' : ''}`}
          title="Сервер Spirit"
          onClick={openServer}
        >
          <Sparkles size={20} />
        </button>

        <button
          className={`rail-button ${viewMode === 'dms' ? 'active' : ''}`}
          title="Личные сообщения"
          onClick={openDmSection}
          style={{ position: 'relative' }}
        >
          <MessageCircle size={19} />

          {Object.values(unread).some(count => count > 0) && (
            <i
              style={{
                position: 'absolute',
                right: 5,
                top: 5,
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#e879a9'
              }}
            />
          )}
        </button>

        <button className="rail-button" title="Добавить пространство">
          <Plus size={21} />
        </button>

        <div className="rail-bottom">
          <button className="rail-button">
            <Settings size={19} />
          </button>
        </div>
      </aside>

      {/* БОКОВАЯ ПАНЕЛЬ */}
      <aside className="sidebar">
        <button className="workspace-switch">
          <div className="mini-mark">S</div>
          <span>
            <b>
              {viewMode === 'dms' ? 'Личные сообщения' : 'Spirit Space'}
            </b>
            <small>
              {viewMode === 'dms'
                ? 'Твои личные переписки'
                : 'Приватное сообщество'}
            </small>
          </span>
          <ChevronDown size={16} />
        </button>

        <div className="sidebar-scroll">
          {viewMode === 'server' ? (
            <>
              {/* КАНАЛЫ СЕРВЕРА */}
              <div className="section-label">
                ТВОИ КАНАЛЫ

                {role === 'admin' && (
                  <button title="Создать канал" onClick={createChannel}>
                    <Plus size={15} />
                  </button>
                )}
              </div>

              <div className="channel-group">
                {channels.map(channel => (
                  <div
                    key={channel.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 3,
                      width: '100%'
                    }}
                  >
                    <button
                      className={`channel ${
                        activeChannel === channel.id && viewMode === 'server'
                          ? 'selected'
                          : ''
                      }`}
                      onClick={() => changeChannel(channel.id)}
                      style={{ flex: 1, minWidth: 0 }}
                    >
                      <Hash size={17} />
                      {channel.name}
                    </button>

                    {role === 'admin' && (
                      <button
                        type="button"
                        title={`Удалить канал ${channel.name}`}
                        onClick={() => deleteChannel(channel)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          width: 27,
                          height: 27,
                          border: 'none',
                          borderRadius: 6,
                          background: 'transparent',
                          color: '#8e88a6',
                          cursor: 'pointer'
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}

                {channels.length === 0 && (
                  <p style={{
                    padding: '8px 12px',
                    color: '#8e88a6',
                    fontSize: 12
                  }}>
                    Загружаем каналы...
                  </p>
                )}
              </div>

              {/* ГОЛОСОВЫЕ КОМНАТЫ */}
              <div className="section-label voice-label" style={{ marginTop: 25 }}>
                ГОЛОСОВЫЕ КОМНАТЫ
                <button title="Добавить комнату">
                  <Plus size={15} />
                </button>
              </div>

              <button className="channel">
                <Volume2 size={17} /> лаунж
              </button>

              <button className="channel">
                <Volume2 size={17} /> игровой вечер
              </button>

              <div className="voice-hint">
                <Radio size={15} />
                <span>Голосовые комнаты подключим следующим этапом.</span>
              </div>

              <div className="sidebar-promo">
                <div className="promo-icon">
                  <Sparkles size={17} />
                </div>
                <b>Твоё место.</b>
                <p>Только свои люди. Только ваши правила.</p>
              </div>
            </>
          ) : (
            <>
              {/* ЛИЧНЫЕ СООБЩЕНИЯ */}
              <div className="section-label">
                ЛИЧНЫЕ СООБЩЕНИЯ

                <button
                  title="Новое сообщение"
                  onClick={() => {
                    setShowNewMessage(true)
                    setDmSearch('')
                  }}
                >
                  <UserPlus size={15} />
                </button>
              </div>

              <button
                className="channel"
                onClick={() => {
                  setShowNewMessage(true)
                  setDmSearch('')
                }}
                style={{
                  width: '100%',
                  color: '#b9a7ff',
                  marginBottom: 10
                }}
              >
                <Plus size={17} />
                Новое сообщение
              </button>

              {/* ПОИСК */}
              <div style={{ position: 'relative', margin: '0 0 16px' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: 11,
                    color: '#8e88a6'
                  }}
                />

                <input
                  value={dmSearch}
                  onChange={e => {
                    setDmSearch(e.target.value)

                    if (e.target.value.trim()) {
                      setShowNewMessage(true)
                    }
                  }}
                  placeholder="Поиск участников..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 30px 9px 34px',
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.08)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#eee9ff',
                    outline: 'none',
                    fontSize: 12
                  }}
                />

                {dmSearch && (
                  <button
                    onClick={() => setDmSearch('')}
                    title="Очистить поиск"
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: 8,
                      border: 'none',
                      background: 'transparent',
                      color: '#aaa1bf',
                      cursor: 'pointer'
                    }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {showNewMessage ? (
                <>
                  <div className="section-label">
                    НОВЫЙ ДИАЛОГ

                    <button
                      title="Закрыть поиск"
                      onClick={() => {
                        setShowNewMessage(false)
                        setDmSearch('')
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {filteredDmUsers.map(user => (
                    <button
                      key={user.id}
                      className={`channel dm-channel ${
                        activeDmUser?.id === user.id ? 'selected' : ''
                      }`}
                      onClick={() => openDm(user)}
                      style={{ width: '100%' }}
                    >
                      <span
                        className="avatar"
                        style={{
                          width: 23,
                          height: 23,
                          minWidth: 23,
                          fontSize: 11,
                          background: user.color,
                          position: 'relative'
                        }}
                      >
                        {user.name.slice(0, 1).toUpperCase()}

                        <i
                          style={{
                            position: 'absolute',
                            right: -2,
                            bottom: -1,
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            border: '2px solid #211d30',
                            background: user.online ? '#55c6b0' : '#777185'
                          }}
                        />
                      </span>

                      <span style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                        textAlign: 'left'
                      }}>
                        {user.name}
                      </span>

                      <UserPlus size={14} />
                    </button>
                  ))}

                  {filteredDmUsers.length === 0 && (
                    <p style={{
                      padding: '8px 12px',
                      color: '#8e88a6',
                      fontSize: 12
                    }}>
                      Участники не найдены
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="section-label">
                    ПОСЛЕДНИЕ ДИАЛОГИ

                    <button
                      title="Обновить"
                      onClick={refreshDmData}
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  {dmConversations.map(conversation => {
                    const user = conversation.user
                    const lastMessage = conversation.lastMessage
                    const isMine = lastMessage.fromId === myId

                    return (
                      <button
                        key={user.id}
                        className={`channel dm-channel ${
                          activeDmUser?.id === user.id ? 'selected' : ''
                        }`}
                        onClick={() => openDm(user)}
                        style={{
                          width: '100%',
                          alignItems: 'center',
                          minHeight: 48
                        }}
                      >
                        <span
                          className="avatar"
                          style={{
                            width: 28,
                            height: 28,
                            minWidth: 28,
                            fontSize: 12,
                            background: user.color,
                            position: 'relative'
                          }}
                        >
                          {user.name.slice(0, 1).toUpperCase()}

                          <i
                            style={{
                              position: 'absolute',
                              right: -2,
                              bottom: -1,
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              border: '2px solid #211d30',
                              background: user.online ? '#55c6b0' : '#777185'
                            }}
                          />
                        </span>

                        <span style={{
                          display: 'flex',
                          flexDirection: 'column',
                          overflow: 'hidden',
                          flex: 1,
                          textAlign: 'left',
                          minWidth: 0,
                          gap: 3
                        }}>
                          <span style={{
                            fontSize: 12,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {user.name}
                          </span>

                          <span style={{
                            fontSize: 10,
                            color: '#8e88a6',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {isMine ? 'Вы: ' : ''}
                            {lastMessage.text}
                          </span>
                        </span>

                        <span style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 4,
                          flexShrink: 0
                        }}>
                          <small style={{
                            fontSize: 9,
                            color: '#8e88a6'
                          }}>
                            {lastMessage.time}
                          </small>

                          {conversation.unreadCount > 0 && (
                            <span style={{
                              minWidth: 18,
                              height: 18,
                              padding: '0 4px',
                              borderRadius: 10,
                              background: '#9c82ff',
                              color: '#fff',
                              fontSize: 10,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              {conversation.unreadCount}
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}

                  {dmConversations.length === 0 && (
                    <p style={{
                      padding: '8px 12px',
                      color: '#8e88a6',
                      fontSize: 12
                    }}>
                      Пока нет переписок. Нажми «Новое сообщение», чтобы начать.
                    </p>
                  )}
                </>
              )}

              <div className="voice-hint" style={{ marginTop: 20 }}>
                <MessageCircle size={15} />
                <span>
                  {showNewMessage
                    ? 'Выбери участника для новой переписки.'
                    : 'Твои последние личные переписки.'}
                </span>
              </div>
            </>
          )}
        </div>

        {/* ПРОФИЛЬ */}
        <div className="profile-bar">
          <div className="avatar" style={{ background: myColor }}>
            {name.slice(0, 1).toUpperCase()}
          </div>

          <div className="profile-copy">
            <b>{name}</b>
            <small>
              {role === 'admin' ? 'Администратор' : 'Участник'}
              {' · '}
              {connected ? 'В сети' : 'Подключение...'}
            </small>
          </div>

          <button className="icon-button" title="Выйти" onClick={logout}>
            <LogOut size={17} />
          </button>

          <button className="icon-button" title="Настройки">
            <Settings size={17} />
          </button>
        </div>
      </aside>

      {/* ЦЕНТРАЛЬНАЯ ОБЛАСТЬ */}
      <main className="chat-area">
        <header className="topbar">
          <div className="channel-heading">
            <div className="hash-icon">
              {isDmOpen
                ? <MessageCircle size={20} />
                : <Hash size={20} />}
            </div>

            <div>
              <b>{currentTitle}</b>
              <small>
                {isDmOpen
                  ? activeDmUser?.online
                    ? 'В сети'
                    : 'Не в сети'
                  : viewMode === 'dms'
                    ? 'Твои личные переписки'
                    : 'Место, где собираются свои'}
              </small>
            </div>
          </div>

          <div className="top-actions">
            <span className={`connection ${connected ? 'online' : ''}`}>
              <i />
              {connected ? 'Сервер онлайн' : 'Нет соединения'}
            </span>

            {viewMode === 'server' && (
              <button className="icon-button" title="Поиск">
                <Search size={19} />
              </button>
            )}

            <button
              className="icon-button"
              onClick={() => setShowMembers(!showMembers)}
              title="Участники"
            >
              <Users size={19} />
            </button>

            <button className="icon-button" title="Помощь">
              <CircleHelp size={19} />
            </button>
          </div>
        </header>

        <section className="messages">
          {isDmOpen ? (
            <>
              <div className="channel-intro">
                <div
                  className="avatar"
                  style={{
                    background: activeDmUser?.color,
                    width: 58,
                    height: 58,
                    fontSize: 25
                  }}
                >
                  {activeDmUser?.name.slice(0, 1).toUpperCase()}
                </div>

                <h2>{activeDmUser?.name}</h2>
                <p>Это начало вашей личной переписки.</p>

                <div className="intro-line">
                  <span /> ЛИЧНЫЙ ДИАЛОГ <span />
                </div>
              </div>

              {dmMessages.map(message => {
                const isMine = message.fromId === myId

                return (
                  <article className="message" key={message.id}>
                    <div
                      className="avatar message-avatar"
                      style={{
                        background: isMine
                          ? myColor
                          : activeDmUser?.color || '#9c82ff'
                      }}
                    >
                      {(isMine ? name : message.fromName)
                        .slice(0, 1)
                        .toUpperCase()}
                    </div>

                    <div className="message-body">
                      <div className="message-meta">
                        <b>{isMine ? name : message.fromName}</b>
                        <time>{message.time}</time>
                      </div>

                      <p>{message.text}</p>

                      {isMine && (
                        <small style={{
                          color: '#9b91b8',
                          fontSize: 10
                        }}>
                          {message.readAt ? 'Прочитано' : 'Отправлено'}
                        </small>
                      )}
                    </div>
                  </article>
                )
              })}
            </>
          ) : viewMode === 'dms' ? (
            <div className="channel-intro">
              <div className="intro-symbol">
                <MessageCircle size={27} />
              </div>

              <h2>Личные сообщения</h2>
              <p>Выбери участника слева, чтобы начать переписку.</p>

              <div className="intro-line">
                <span /> ТВОИ ЛИЧНЫЕ ДИАЛОГИ <span />
              </div>
            </div>
          ) : (
            <>
              <div className="channel-intro">
                <div className="intro-symbol">
                  <Hash size={27} />
                </div>

                <h2>Добро пожаловать в #{channelName}!</h2>

                <p>Это начало вашей истории. Напиши первое сообщение.</p>

                <div className="intro-line">
                  <span /> SPIRIT COMMUNITY <span />
                </div>
              </div>

              {messages.map((m, i) => (
                <article
                  className={`message ${m.system ? 'system-message' : ''}`}
                  key={m.id || i}
                >
                  <div
                    className="avatar message-avatar"
                    style={{
                      background:
                        palette[
                          Math.abs(
                            m.user
                              .split('')
                              .reduce((a, c) => a + c.charCodeAt(0), 0)
                          ) % palette.length
                        ]
                    }}
                  >
                    {m.user.slice(0, 1).toUpperCase()}
                  </div>

                  <div className="message-body">
                    <div className="message-meta">
                      <b>{m.user}</b>
                      <time>{m.time}</time>
                    </div>
                    <p>{m.text}</p>
                  </div>
                </article>
              ))}
            </>
          )}
        </section>

        {/* ПОЛЕ ВВОДА */}
        <div className="composer-wrap">
          {isDmOpen ? (
            <form className="composer" onSubmit={sendDm}>
              <button
                type="button"
                className="composer-plus"
                title="Вложения (скоро)"
              >
                <Plus size={20} />
              </button>

              <input
                value={dmDraft}
                onChange={e => setDmDraft(e.target.value)}
                placeholder={`Написать ${activeDmUser?.name}...`}
                maxLength={2000}
              />

              <button
                type="button"
                className="icon-button composer-tool"
                title="Файлы (скоро)"
              >
                <Paperclip size={18} />
              </button>

              <button
                type="button"
                className="icon-button composer-tool"
                title="Реакции (скоро)"
              >
                <Smile size={19} />
              </button>

              <button
                className="send-button"
                type="submit"
                disabled={!dmDraft.trim() || !connected}
                title="Отправить"
              >
                <Send size={18} />
              </button>
            </form>
          ) : viewMode === 'server' ? (
            <form className="composer" onSubmit={send}>
              <button
                type="button"
                className="composer-plus"
                title="Вложения (скоро)"
              >
                <Plus size={20} />
              </button>

              <input
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder={`Написать в #${channelName}...`}
              />

              <button
                type="button"
                className="icon-button composer-tool"
                title="Файлы (скоро)"
              >
                <Paperclip size={18} />
              </button>

              <button
                type="button"
                className="icon-button composer-tool"
                title="Реакции (скоро)"
              >
                <Smile size={19} />
              </button>

              <button
                className="send-button"
                type="submit"
                disabled={!draft.trim() || !connected}
                title="Отправить"
              >
                <Send size={18} />
              </button>
            </form>
          ) : null}

          {(isDmOpen || viewMode === 'server') && (
            <div className="composer-foot">
              <span><kbd>Enter</kbd> чтобы отправить</span>
              <span>Будь добр к своим ✦</span>
            </div>
          )}
        </div>
      </main>

      {/* СПИСОК УЧАСТНИКОВ — ТОЛЬКО В СЕРВЕРЕ */}
      {showMembers && viewMode === 'server' && (
        <aside className="members">
          <div className="members-title">
            УЧАСТНИКИ — {dmUsers.length + 1}
          </div>

          <div className="member-section">
            В СЕТИ — {users.length}
          </div>

          <div className="member" style={{ cursor: 'default' }}>
            <div className="avatar small-avatar" style={{ background: myColor }}>
              {name.slice(0, 1).toUpperCase()}
              <i />
            </div>
            <span>
              {name}
              <small>это ты</small>
            </span>
          </div>

          {dmUsers.map(user => (
            <button
              className="member"
              key={user.id}
              onClick={() => openDm(user)}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit'
              }}
              title={`Написать ${user.name}`}
            >
              <div
                className="avatar small-avatar"
                style={{ background: user.color }}
              >
                {user.name.slice(0, 1).toUpperCase()}
                <i
                  style={{
                    background: user.online ? '#55c6b0' : '#777185'
                  }}
                />
              </div>

              <span>
                {user.name}
                {user.role === 'admin' && <small>Администратор</small>}
              </span>
            </button>
          ))}

          {dmUsers.length === 0 && (
            <p className="empty-members">Пока никого нет</p>
          )}

          <div className="member-note">
            <Headphones size={16} />
            Голосовой статус появится позже
          </div>
        </aside>
      )}
    </div>
  )
}
