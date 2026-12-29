import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import type { Request } from 'express'
import type { Account, ChannelCategory, Database } from '../types.js'
import { LEGACY_WORKSPACE_ID } from '../storage/migrations/workspaces.js'

type AuthAccess = {
  getRequestAccount(req: Request): Account | null
}

type ChannelCategoryDependencies = {
  database: Database
  saveDatabase: () => void
  authAccess: AuthAccess
  emitCategoriesUpdated: (categories: ChannelCategory[]) => void
  emitChannelsUpdated: (channels: Database['channels']) => void
}

export function createChannelCategoryRouter({
  database,
  saveDatabase,
  authAccess,
  emitCategoriesUpdated,
  emitChannelsUpdated
}: ChannelCategoryDependencies) {
  const router = Router()

  router.post('/channel-categories', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    if (account.role !== 'admin') return res.status(403).json({ error: 'Управлять категориями может только администратор' })

    const name = String(req.body?.name || '').trim()
    if (name.length < 2 || name.length > 32) {
      return res.status(400).json({ error: 'Название категории должно содержать от 2 до 32 символов' })
    }
    if (database.categories.some(category =>
      category.workspaceId === LEGACY_WORKSPACE_ID &&
      category.name.toLocaleLowerCase() === name.toLocaleLowerCase()
    )) {
      return res.status(409).json({ error: 'Категория с таким названием уже существует' })
    }
    if (database.categories.filter(category =>
      category.workspaceId === LEGACY_WORKSPACE_ID
    ).length >= 30) {
      return res.status(400).json({ error: 'Нельзя создать больше 30 категорий' })
    }

    const category: ChannelCategory = {
      id: `category-${randomUUID()}`,
      workspaceId: LEGACY_WORKSPACE_ID,
      name,
      order: database.categories.filter(item =>
        item.workspaceId === LEGACY_WORKSPACE_ID
      ).length
    }
    database.categories.push(category)
    saveDatabase()
    emitCategoriesUpdated(database.categories)
    res.status(201).json({ category, categories: database.categories })
  })

  router.patch('/channel-categories/:id', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    if (account.role !== 'admin') return res.status(403).json({ error: 'Управлять категориями может только администратор' })

    const category = database.categories.find(item =>
      item.id === req.params.id && item.workspaceId === LEGACY_WORKSPACE_ID
    )
    if (!category) return res.status(404).json({ error: 'Категория не найдена' })

    const name = String(req.body?.name || '').trim()
    if (name.length < 2 || name.length > 32) {
      return res.status(400).json({ error: 'Название категории должно содержать от 2 до 32 символов' })
    }
    if (database.categories.some(item =>
      item.id !== category.id &&
      item.workspaceId === category.workspaceId &&
      item.name.toLocaleLowerCase() === name.toLocaleLowerCase()
    )) {
      return res.status(409).json({ error: 'Категория с таким названием уже существует' })
    }

    category.name = name
    saveDatabase()
    emitCategoriesUpdated(database.categories)
    res.json({ category, categories: database.categories })
  })

  router.delete('/channel-categories/:id', (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })
    if (account.role !== 'admin') return res.status(403).json({ error: 'Управлять категориями может только администратор' })

    const categoryIndex = database.categories.findIndex(item =>
      item.id === req.params.id && item.workspaceId === LEGACY_WORKSPACE_ID
    )
    if (categoryIndex === -1) return res.status(404).json({ error: 'Категория не найдена' })

    const categoryId = database.categories[categoryIndex].id
    const affectedChannels = database.channels.filter(channel =>
      channel.workspaceId === LEGACY_WORKSPACE_ID && channel.categoryId === categoryId
    )
    const hasMoveTarget = Object.prototype.hasOwnProperty.call(req.body || {}, 'moveToCategoryId')
    const moveToCategoryId = req.body?.moveToCategoryId

    if (affectedChannels.length > 0 && !hasMoveTarget) {
      return res.status(400).json({ error: 'Укажите категорию для переноса каналов или null, чтобы оставить их без категории' })
    }
    if (moveToCategoryId !== null && moveToCategoryId !== undefined) {
      const target = database.categories.find(item =>
        item.id === moveToCategoryId &&
        item.workspaceId === LEGACY_WORKSPACE_ID
      )
      if (!target || target.id === categoryId) {
        return res.status(400).json({ error: 'Некорректная категория для переноса каналов' })
      }
    }

    if (affectedChannels.length > 0) {
      const targetOrder = moveToCategoryId
        ? Math.max(-1, ...database.channels
            .filter(channel =>
              channel.workspaceId === LEGACY_WORKSPACE_ID &&
              channel.categoryId === moveToCategoryId
            )
            .map(channel => channel.order)) + 1
        : 0
      affectedChannels.forEach((channel, index) => {
        channel.categoryId = moveToCategoryId || null
        channel.order = targetOrder + index
      })
    }

    database.categories.splice(categoryIndex, 1)
    database.categories
      .filter(item => item.workspaceId === LEGACY_WORKSPACE_ID)
      .forEach((category, index) => { category.order = index })
    saveDatabase()
    emitCategoriesUpdated(database.categories)
    if (affectedChannels.length > 0) emitChannelsUpdated(database.channels)

    res.json({
      ok: true,
      categories: database.categories,
      channels: database.channels
    })
  })

  return router
}
