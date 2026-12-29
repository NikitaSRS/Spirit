import { Router } from 'express'
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { Account, Database } from '../types.js'
import { createToken, hashPassword } from '../services/auth.js'
import { publicAccount } from '../services/profile.js'
import { claimUnownedLegacyWorkspace } from '../services/workspaces.js'

type AuthRouterOptions = {
  database: Database
  saveDatabase: () => void
}

export function createAuthRouter({ database, saveDatabase }: AuthRouterOptions) {
  const router = Router()
  const colors = ['#9c82ff', '#55c6b0', '#f0a36d', '#e879a9', '#70a5f5']
  const adminEmail = 'admin@admin.com'

  router.post('/register', (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 24)
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')

    if (name.length < 2) {
      return res.status(400).json({ error: 'Никнейм должен содержать минимум 2 символа' })
    }

    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Укажи корректный email' })
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Пароль должен содержать от 8 до 128 символов' })
    }

    if (database.accounts.some(user => user.email === email)) {
      return res.status(409).json({ error: 'Аккаунт с таким email уже существует' })
    }

    const salt = randomBytes(16).toString('hex')
    const account: Account = {
      id: randomUUID(),
      name,
      username: name,
      email,
      salt,
      passwordHash: hashPassword(password, salt),
      color: colors[Math.floor(Math.random() * colors.length)],
      bio: '',
      customStatus: '',
      role: email === adminEmail ? 'admin' : 'member'
    }

    database.accounts.push(account)
    claimUnownedLegacyWorkspace(database, account)
    saveDatabase()

    res.status(201).json({
      token: createToken(account.id),
      user: publicAccount(account)
    })
  })

  router.post('/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    const account = database.accounts.find(user => user.email === email)

    if (!account) {
      return res.status(401).json({ error: 'Неверный email или пароль' })
    }

    const hash = Buffer.from(hashPassword(password, account.salt), 'hex')
    const savedHash = Buffer.from(account.passwordHash, 'hex')

    if (hash.length !== savedHash.length || !timingSafeEqual(hash, savedHash)) {
      return res.status(401).json({ error: 'Неверный email или пароль' })
    }

    res.json({
      token: createToken(account.id),
      user: publicAccount(account)
    })
  })

  return router
}
