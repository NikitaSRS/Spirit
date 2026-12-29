import { Search, X } from 'lucide-react'
import type { Channel, DmUser, PresenceUser, SearchResult } from '../types.js'

type SearchModalsProps = {
  showGlobalSearch: boolean
  setShowGlobalSearch: (show: boolean) => void
  channels: Channel[]
  users: PresenceUser[]
  myId: string
  globalSearchQuery: string
  setGlobalSearchQuery: (value: string) => void
  globalSearchChannel: string
  setGlobalSearchChannel: (value: string) => void
  globalSearchAuthor: string
  setGlobalSearchAuthor: (value: string) => void
  globalSearchDateFrom: string
  setGlobalSearchDateFrom: (value: string) => void
  globalSearchDateTo: string
  setGlobalSearchDateTo: (value: string) => void
  globalSearchResults: SearchResult[]
  globalSearchLoading: boolean
  globalSearchError: string
  runGlobalSearch: () => Promise<void>
  openSearchResult: (result: SearchResult) => void
  showDmSearch: boolean
  setShowDmSearch: (show: boolean) => void
  isDmOpen: boolean
  activeDmUser: DmUser | null
  dmSearchQuery: string
  setDmSearchQuery: (value: string) => void
  dmSearchAuthor: string
  setDmSearchAuthor: (value: string) => void
  dmSearchDateFrom: string
  setDmSearchDateFrom: (value: string) => void
  dmSearchDateTo: string
  setDmSearchDateTo: (value: string) => void
  dmSearchResults: SearchResult[]
  dmSearchLoading: boolean
  dmSearchError: string
  runDmSearch: () => Promise<void>
  openDmSearchResult: (result: SearchResult) => void
}

export default function SearchModals(props: SearchModalsProps) {
  const {
    showGlobalSearch, setShowGlobalSearch, channels, users, myId,
    globalSearchQuery, setGlobalSearchQuery, globalSearchChannel, setGlobalSearchChannel,
    globalSearchAuthor, setGlobalSearchAuthor, globalSearchDateFrom, setGlobalSearchDateFrom,
    globalSearchDateTo, setGlobalSearchDateTo, globalSearchResults, globalSearchLoading,
    globalSearchError, runGlobalSearch, openSearchResult,
    showDmSearch, setShowDmSearch, isDmOpen, activeDmUser,
    dmSearchQuery, setDmSearchQuery, dmSearchAuthor, setDmSearchAuthor,
    dmSearchDateFrom, setDmSearchDateFrom, dmSearchDateTo, setDmSearchDateTo,
    dmSearchResults, dmSearchLoading, dmSearchError, runDmSearch, openDmSearchResult
  } = props

  return (
    <>
              {showGlobalSearch && (
                <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Поиск по сообщениям" onMouseDown={event => { if (event.target === event.currentTarget) setShowGlobalSearch(false) }}>
                  <section className="search-modal">
                    <div className="search-modal-header">
                      <div><b>Поиск по каналам</b><small>Общая история сообщений сервера</small></div>
                      <button type="button" className="icon-button" onClick={() => setShowGlobalSearch(false)} title="Закрыть"><X size={18} /></button>
                    </div>
                    <form className="global-search-form" onSubmit={event => { event.preventDefault(); void runGlobalSearch() }}>
                      <Search size={18} />
                      <input autoFocus value={globalSearchQuery} onChange={event => setGlobalSearchQuery(event.target.value)} placeholder="Что будем искать?" maxLength={100} />
                      <button type="submit" disabled={globalSearchLoading || globalSearchQuery.trim().length < 2}>{globalSearchLoading ? 'Ищем…' : 'Найти'}</button>
                    </form>
                    <div className="search-filters">
                      <label>Канал
                        <select value={globalSearchChannel} onChange={event => setGlobalSearchChannel(event.target.value)}>
                          <option value="">Все каналы</option>
                          {channels.map(channel => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
                        </select>
                      </label>
                      <label>Автор
                        <select value={globalSearchAuthor} onChange={event => setGlobalSearchAuthor(event.target.value)}>
                          <option value="">Все авторы</option>
                          <option value={myId}>Мои сообщения</option>
                          {users.filter(user => user.id !== myId).map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
                        </select>
                      </label>
                      <label>С даты<input type="date" value={globalSearchDateFrom} onChange={event => setGlobalSearchDateFrom(event.target.value)} /></label>
                      <label>По дату<input type="date" value={globalSearchDateTo} onChange={event => setGlobalSearchDateTo(event.target.value)} /></label>
                      <button type="button" className="search-filter-reset" onClick={() => { setGlobalSearchChannel(''); setGlobalSearchAuthor(''); setGlobalSearchDateFrom(''); setGlobalSearchDateTo(''); }}>Сбросить</button>
                    </div>
                    {globalSearchError && <p className="search-feedback error">{globalSearchError}</p>}
                    {!globalSearchError && globalSearchResults.length === 0 && !globalSearchLoading && <p className="search-feedback">Введи запрос и нажми «Найти».</p>}
                    <div className="search-results">
                      {globalSearchResults.map(result => (
                        <button type="button" className="search-result" key={result.type + '-' + result.message.id} onClick={() => openSearchResult(result)}>
                          <span className="search-result-meta">{result.type === 'channel' ? '#' + (result.channel?.name || result.message.channel || 'канал') : 'Личное сообщение · ' + (result.user?.name || 'пользователь')}</span>
                          <span className="search-result-text">{result.message.text || 'Вложение'}</span>
                          <span className="search-result-time">{result.message.time}</span>
                        </button>
                      ))}
                    </div>
                    {globalSearchResults.length > 0 && <div className="search-result-count">Найдено: {globalSearchResults.length}{globalSearchResults.length === 100 ? ' · показаны первые 100' : ''}</div>}
                  </section>
                </div>
              )}
              {showDmSearch && isDmOpen && activeDmUser && (
                <div className="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Поиск в личном диалоге" onMouseDown={event => { if (event.target === event.currentTarget) setShowDmSearch(false) }}>
                  <section className="search-modal">
                    <div className="search-modal-header">
                      <div><b>Поиск в диалоге</b><small>Только переписка с {activeDmUser.name}</small></div>
                      <button type="button" className="icon-button" onClick={() => setShowDmSearch(false)} title="Закрыть"><X size={18} /></button>
                    </div>
                    <form className="global-search-form" onSubmit={event => { event.preventDefault(); void runDmSearch() }}>
                      <Search size={18} />
                      <input autoFocus value={dmSearchQuery} onChange={event => setDmSearchQuery(event.target.value)} placeholder="Найти сообщение в этом диалоге" maxLength={100} />
                      <button type="submit" disabled={dmSearchLoading || dmSearchQuery.trim().length < 2}>{dmSearchLoading ? 'Ищем…' : 'Найти'}</button>
                    </form>
                    <div className="search-filters">
                      <label>Автор
                        <select value={dmSearchAuthor} onChange={event => setDmSearchAuthor(event.target.value)}>
                          <option value="">Все участники</option>
                          <option value="me">Мои сообщения</option>
                          <option value="other">{activeDmUser.name}</option>
                        </select>
                      </label>
                      <label>С даты<input type="date" value={dmSearchDateFrom} onChange={event => setDmSearchDateFrom(event.target.value)} /></label>
                      <label>По дату<input type="date" value={dmSearchDateTo} onChange={event => setDmSearchDateTo(event.target.value)} /></label>
                      <button type="button" className="search-filter-reset" onClick={() => { setDmSearchAuthor(''); setDmSearchDateFrom(''); setDmSearchDateTo(''); }}>Сбросить</button>
                    </div>
                    {dmSearchError && <p className="search-feedback error">{dmSearchError}</p>}
                    {!dmSearchError && dmSearchResults.length === 0 && !dmSearchLoading && <p className="search-feedback">Введи запрос и нажми «Найти».</p>}
                    <div className="search-results">
                      {dmSearchResults.map(result => (
                        <button type="button" className="search-result" key={result.message.id} onClick={() => openDmSearchResult(result)}>
                          <span className="search-result-meta">{result.message.fromId === myId ? 'Ты' : activeDmUser.name}</span>
                          <span className="search-result-text">{result.message.text || 'Вложение'}</span>
                          <span className="search-result-time">{result.message.time}</span>
                        </button>
                      ))}
                    </div>
                    {dmSearchResults.length > 0 && <div className="search-result-count">Найдено: {dmSearchResults.length}{dmSearchResults.length === 100 ? ' · показаны первые 100' : ''}</div>}
                  </section>
                </div>
              )}
    </>
  )
}
