import { useState } from 'react'
import type { Channel, DmUser, SearchResult } from '../../types.js'
import { searchMessagesRequest } from '../../services/search.js'

type UseMessageSearchOptions = {
  serverUrl: string
  myId: string
  activeDmUser: DmUser | null
  channels: Channel[]
  dmUsers: DmUser[]
  openDm: (user: DmUser) => void
  changeChannel: (channelId: string) => void
  setPendingChannelSearchId: (id: string) => void
  setShowGlobalSearch: (show: boolean) => void
}

export function useMessageSearch({
  serverUrl, myId, activeDmUser, channels, dmUsers, openDm,
  changeChannel, setPendingChannelSearchId, setShowGlobalSearch
}: UseMessageSearchOptions) {
  const [globalSearchQuery, setGlobalSearchQuery] = useState('')
  const [globalSearchChannel, setGlobalSearchChannel] = useState('')
  const [globalSearchAuthor, setGlobalSearchAuthor] = useState('')
  const [globalSearchDateFrom, setGlobalSearchDateFrom] = useState('')
  const [globalSearchDateTo, setGlobalSearchDateTo] = useState('')
  const [showDmSearch, setShowDmSearch] = useState(false)
  const [dmSearchQuery, setDmSearchQuery] = useState('')
  const [dmSearchAuthor, setDmSearchAuthor] = useState('')
  const [dmSearchDateFrom, setDmSearchDateFrom] = useState('')
  const [dmSearchDateTo, setDmSearchDateTo] = useState('')
  const [dmSearchResults, setDmSearchResults] = useState<SearchResult[]>([])
  const [dmSearchLoading, setDmSearchLoading] = useState(false)
  const [dmSearchError, setDmSearchError] = useState('')
  const [globalSearchResults, setGlobalSearchResults] = useState<SearchResult[]>([])
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false)
  const [globalSearchError, setGlobalSearchError] = useState('')

  async function runGlobalSearch() {
    const query = globalSearchQuery.trim()
    if (query.length < 2) {
      setGlobalSearchError('Введи минимум 2 символа для поиска')
      setGlobalSearchResults([])
      return
    }
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setGlobalSearchLoading(true)
    setGlobalSearchError('')
    try {
      const results = await searchMessagesRequest(serverUrl, token, {
        q: query, scope: 'channels', channelId: globalSearchChannel,
        authorId: globalSearchAuthor, dateFrom: globalSearchDateFrom, dateTo: globalSearchDateTo
      })
      setGlobalSearchResults(results)
    } catch (error) {
      setGlobalSearchError(error instanceof Error ? error.message : 'Ошибка поиска')
      setGlobalSearchResults([])
    } finally { setGlobalSearchLoading(false) }
  }

  async function runDmSearch() {
    const query = dmSearchQuery.trim()
    if (query.length < 2) {
      setDmSearchError('Введи минимум 2 символа для поиска')
      setDmSearchResults([])
      return
    }
    if (!activeDmUser) return
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setDmSearchLoading(true)
    setDmSearchError('')
    try {
      const results = await searchMessagesRequest(serverUrl, token, {
        q: query, scope: 'dms', userId: activeDmUser.id,
        authorId: dmSearchAuthor ? (dmSearchAuthor === 'me' ? myId : activeDmUser.id) : '',
        dateFrom: dmSearchDateFrom, dateTo: dmSearchDateTo
      })
      setDmSearchResults(results)
    } catch (error) {
      setDmSearchError(error instanceof Error ? error.message : 'Ошибка поиска')
      setDmSearchResults([])
    } finally { setDmSearchLoading(false) }
  }

  function openDmSearchResult(result: SearchResult) {
    setShowDmSearch(false)
    const element = document.querySelector('[data-message-id="' + result.message.id + '"]')
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (element) {
      element.classList.add('search-result-focused')
      window.setTimeout(() => element.classList.remove('search-result-focused'), 1800)
    } else {
      window.alert('Это сообщение больше недоступно: возможно, оно было удалено.')
    }
  }

  function openSearchResult(result: SearchResult) {
    setShowGlobalSearch(false)
    if (result.type === 'channel' && result.channel) {
      if (!channels.some(channel => channel.id === result.channel?.id)) {
        window.alert('Этот канал больше недоступен.')
        return
      }
      setPendingChannelSearchId(result.message.id)
      changeChannel(result.channel.id)
      return
    }
    if (result.type === 'dm' && result.user) {
      const user = dmUsers.find(item => item.id === result.user?.id)
      if (user) openDm(user)
      else void openDm({ id: result.user.id, name: result.user.name, color: '#9c82ff', online: false })
    }
  }

  return {
    globalSearchQuery, setGlobalSearchQuery, globalSearchChannel, setGlobalSearchChannel,
    globalSearchAuthor, setGlobalSearchAuthor, globalSearchDateFrom, setGlobalSearchDateFrom,
    globalSearchDateTo, setGlobalSearchDateTo, globalSearchResults, globalSearchLoading,
    globalSearchError, showDmSearch, setShowDmSearch, dmSearchQuery, setDmSearchQuery,
    dmSearchAuthor, setDmSearchAuthor, dmSearchDateFrom, setDmSearchDateFrom,
    dmSearchDateTo, setDmSearchDateTo, dmSearchResults, setDmSearchResults, dmSearchLoading, dmSearchError, setDmSearchError,
    runGlobalSearch, runDmSearch, openSearchResult, openDmSearchResult
  }
}
