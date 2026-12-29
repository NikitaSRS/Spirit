import { Router } from 'express'
import type { createAuthAccess } from '../middleware/auth.js'

type AuthAccess = ReturnType<typeof createAuthAccess>

export function createGiphyRouter({ authAccess }: { authAccess: AuthAccess }) {
  const router = Router()

  router.get('/gifs/search', async (req, res) => {
    const account = authAccess.getRequestAccount(req)
    if (!account) return res.status(401).json({ error: 'Необходима авторизация' })

    const apiKey = process.env.GIPHY_API_KEY
    if (!apiKey) return res.status(503).json({ error: 'GIPHY_API_KEY не настроен на сервере' })

    const query = String(req.query.q || '').trim().slice(0, 100)
    if (query.length < 2) return res.status(400).json({ error: 'Введи минимум 2 символа для поиска' })

    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 24))

    try {
      const url = new URL('https://api.giphy.com/v1/gifs/search')
      url.searchParams.set('api_key', apiKey)
      url.searchParams.set('q', query)
      url.searchParams.set('limit', String(limit))
      url.searchParams.set('rating', 'g')
      url.searchParams.set('lang', 'ru')

      const response = await fetch(url)
      if (!response.ok) return res.status(502).json({ error: 'GIPHY временно недоступен' })

      const payload = await response.json() as {
        data?: Array<{
          id?: string
          title?: string
          images?: { fixed_width?: { url?: string }; original?: { url?: string } }
        }>
      }

      const gifs = (payload.data || []).map(item => ({
        id: item.id || '',
        title: item.title || 'GIF',
        previewUrl: item.images?.fixed_width?.url || '',
        originalUrl: item.images?.original?.url || item.images?.fixed_width?.url || ''
      })).filter(item => item.id && item.previewUrl && item.originalUrl)

      res.setHeader('Cache-Control', 'public, max-age=60')
      res.json({ gifs })
    } catch (error) {
      console.error('GIPHY search failed:', error)
      res.status(502).json({ error: 'Не удалось выполнить поиск GIF' })
    }
  })

  return router
}
