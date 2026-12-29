import type { Request } from 'express'
import type { Account, Database } from '../types.js'
import { verifyToken } from '../services/auth.js'

export function createAuthAccess(database: Database) {
  function getAccountFromToken(token: string): Account | null {
    const userId = verifyToken(token)

    if (!userId) return null

    return database.accounts.find(user => user.id === userId) || null
  }

  function getRequestAccount(req: Request): Account | null {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : ''

    return getAccountFromToken(token)
  }

  return {
    getAccountFromToken,
    getRequestAccount
  }
}
