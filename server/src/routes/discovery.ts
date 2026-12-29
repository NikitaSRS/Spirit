import { Router } from 'express'
import type { Account, Database } from '../types.js'
import type { createAuthAccess } from '../middleware/auth.js'
import type { OnlineUser } from '../socket/runtime.js'

type AuthAccess = ReturnType<typeof createAuthAccess>

type DiscoveryRouterOptions = {
  database: Database
  authAccess: AuthAccess
  users: Map<string, OnlineUser>
  getOnlineAccountIds: () => Set<string>
}

export function createDiscoveryRouter({
  database,
  authAccess,
  users,
  getOnlineAccountIds
}: DiscoveryRouterOptions) {
  const router = Router()

  // ================================
  // SPIRIT 1.6 SUN — ПОИСК СООБЩЕНИЙ
  // ================================
  
  router.get('/search', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) {
      return res.status(401).json({ error: 'Необходима авторизация' })
    }
  
    const query = String(req.query.q || '').trim().slice(0, 100)
    if (query.length < 2) {
      return res.status(400).json({ error: 'Для поиска введи минимум 2 символа' })
    }
  
    const scope = String(req.query.scope || 'all')
    if (!['all', 'channels', 'dms'].includes(scope)) {
      return res.status(400).json({ error: 'Неизвестная область поиска' })
    }
  
    const channelId = String(req.query.channelId || '')
    const userId = String(req.query.userId || '')
    const authorId = String(req.query.authorId || '')
    const dateFrom = String(req.query.dateFrom || '')
    const dateTo = String(req.query.dateTo || '')
    const fromTime = dateFrom ? Date.parse(dateFrom + 'T00:00:00.000Z') : NaN
    const toTime = dateTo ? Date.parse(dateTo + 'T23:59:59.999Z') : NaN
  
    if ((dateFrom && !Number.isFinite(fromTime)) || (dateTo && !Number.isFinite(toTime))) {
      return res.status(400).json({ error: 'Некорректный диапазон дат' })
    }
    if (Number.isFinite(fromTime) && Number.isFinite(toTime) && fromTime > toTime) {
      return res.status(400).json({ error: 'Начальная дата позже конечной' })
    }
  
    const needle = query.toLocaleLowerCase()
    const matchesDate = (createdAt?: string) => {
      if (!dateFrom && !dateTo) return true
      if (!createdAt) return false
      const timestamp = Date.parse(createdAt)
      if (!Number.isFinite(timestamp)) return false
      if (Number.isFinite(fromTime) && timestamp < fromTime) return false
      if (Number.isFinite(toTime) && timestamp > toTime) return false
      return true
    }
  
    const channelResults = scope === 'dms' ? [] : database.messages
      .filter(message => !channelId || message.channel === channelId)
      .filter(message => !authorId || message.authorId === authorId)
      .filter(message => message.text.toLocaleLowerCase().includes(needle))
      .filter(message => matchesDate(message.createdAt))
      .map(message => ({
        type: 'channel' as const,
        message,
        channel: database.channels.find(channel => channel.id === message.channel) || null
      }))
  
    const dmResults = scope === 'channels' ? [] : database.directMessages
      .filter(message => message.fromId === account.id || message.toId === account.id)
      .filter(message => !userId || message.fromId === userId || message.toId === userId)
      .filter(message => !authorId || message.fromId === authorId)
      .filter(message => message.text.toLocaleLowerCase().includes(needle))
      .filter(message => matchesDate(message.createdAt))
      .map(message => {
        const otherId = message.fromId === account.id ? message.toId : message.fromId
        const other = database.accounts.find(user => user.id === otherId)
        return {
          type: 'dm' as const,
          message,
          user: other ? { id: other.id, name: other.username || other.name } : null
        }
      })
  
    const allResults = [...channelResults, ...dmResults]
      .sort((a, b) => {
        const at = Date.parse(a.message.createdAt || '')
        const bt = Date.parse(b.message.createdAt || '')
        return (Number.isFinite(bt) ? bt : 0) - (Number.isFinite(at) ? at : 0)
      })
  
    res.json({
      results: allResults.slice(0, 100),
      total: allResults.length,
      limited: allResults.length > 100
    })
  })
  
  // ================================
  // API ПОЛЬЗОВАТЕЛЕЙ
  // ================================
  
  router.get('/api/users', (req, res) => {
    const account = authAccess.getRequestAccount(req)
  
    if (!account) {
      return res.status(401).json({
        error: 'Необходима авторизация'
      })
    }
  
    const onlineIds = getOnlineAccountIds()
  
    const result = database.accounts
      .filter(user => user.id !== account.id)
      .map(user => ({
        id: user.id,
        name: user.username || user.name,
        serverName: user.name,
        color: user.color,
        avatarUrl: user.avatarStoredName ? '/api/avatars/' + user.id : '',
        bio: (user.privacySettings?.showBio ?? true) ? (user.bio || '') : '',
        customStatus: (user.privacySettings?.showCustomStatus ?? true) ? (user.customStatus || '') : '',
        role: user.role,
        online: onlineIds.has(user.id),
        presenceStatus: onlineIds.has(user.id)
          ? [...users.values()].find(online => online.accountId === user.id)?.presenceStatus || 'online'
          : 'invisible'
      }))
  
    res.json({ users: result })
  })

  return router
}
