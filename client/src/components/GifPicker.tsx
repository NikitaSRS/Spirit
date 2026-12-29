import AttachmentImage from './AttachmentImage.js'
import { BookmarkPlus } from 'lucide-react'
import type { GiphySearchResult } from '../services/media.js'
import type { SavedGif } from '../types.js'

type GifPickerProps = {
  tab: 'search' | 'saved'
  onTabChange: (tab: 'search' | 'saved') => void
  query: string
  onQueryChange: (query: string) => void
  results: GiphySearchResult[]
  loading: boolean
  savedGifs: SavedGif[]
  savedLoading: boolean
  uploading: boolean
  savingGiphyIds: string[]
  serverUrl: string
  token: string
  onClose: () => void
  onSearch: () => void | Promise<void>
  onLoadSaved: () => void | Promise<void>
  onSelect: (gif: GiphySearchResult) => void | Promise<void>
  onToggleFavorite: (gif: GiphySearchResult) => void | Promise<void>
  onSelectSaved: (gif: SavedGif) => void | Promise<void>
  onRemoveSaved: (attachmentId: string) => void | Promise<void>
}

export default function GifPicker({
  tab,
  onTabChange,
  query,
  onQueryChange,
  results,
  loading,
  savedGifs,
  savedLoading,
  uploading,
  savingGiphyIds,
  serverUrl,
  token,
  onClose,
  onSearch,
  onLoadSaved,
  onSelect,
  onToggleFavorite,
  onSelectSaved,
  onRemoveSaved
}: GifPickerProps) {
  const isSaved = (gif: GiphySearchResult) =>
    savedGifs.some(item => item.originalName === 'giphy-' + gif.id + '.gif')

  return (
    <div className="gif-picker" role="dialog" aria-label="GIF и личная коллекция">
      <div className="gif-picker-heading">
        <b>GIF</b>
        <button type="button" onClick={onClose} aria-label="Закрыть GIF">×</button>
      </div>
      <div className="gif-library-tabs">
        <button type="button" className={tab === 'search' ? 'active' : ''} onClick={() => onTabChange('search')}>Поиск</button>
        <button
          type="button"
          className={tab === 'saved' ? 'active' : ''}
          onClick={() => { onTabChange('saved'); void onLoadSaved() }}
        >
          Мои GIF ({savedGifs.length})
        </button>
      </div>
      {tab === 'search' ? <>
        <form className="gif-search" onSubmit={event => { event.preventDefault(); void onSearch() }}>
          <input
            value={query}
            onChange={event => onQueryChange(event.target.value)}
            placeholder="Найти GIF..."
            maxLength={100}
          />
          <button type="submit" disabled={loading || query.trim().length < 2}>{loading ? '...' : 'Найти'}</button>
        </form>
        <div className="gif-picker-grid">
          {results.map(gif => (
            <div className="gif-search-item" key={gif.id}>
              <button
                type="button"
                className="gif-search-send"
                title="Отправить GIF"
                onClick={() => void onSelect(gif)}
                disabled={uploading}
              >
                <img src={gif.previewUrl} alt={gif.title} loading="lazy" />
              </button>
              <button
                type="button"
                className={`gif-search-save ${isSaved(gif) ? 'is-saved' : ''}`}
                title={isSaved(gif) ? 'Убрать из избранного' : 'Сохранить в избранное'}
                aria-label={isSaved(gif) ? 'Убрать GIF из избранного' : 'Сохранить GIF в избранное'}
                onClick={() => void onToggleFavorite(gif)}
                disabled={uploading || savingGiphyIds.includes(gif.id)}
              >
                {isSaved(gif) ? '★' : <BookmarkPlus size={15} />}
              </button>
            </div>
          ))}
        </div>
        {!loading && query.trim().length >= 2 && results.length === 0 && (
          <div className="gif-empty">Ничего не найдено. Попробуй другой запрос.</div>
        )}
        <div className="gif-attribution">Powered by GIPHY</div>
      </> : <>
        {savedLoading ? <div className="gif-empty">Загружаю коллекцию…</div> : savedGifs.length ? (
          <div className="gif-picker-grid">
            {savedGifs.map(gif => (
              <div className="saved-gif-item" key={gif.id}>
                <button type="button" title="Отправить GIF" onClick={() => void onSelectSaved(gif)}>
                  <AttachmentImage url={serverUrl + gif.url} token={token} alt="Сохранённый GIF" />
                </button>
                <button
                  type="button"
                  className="saved-gif-remove"
                  title="Убрать из коллекции"
                  aria-label="Убрать из коллекции"
                  onClick={() => void onRemoveSaved(gif.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="gif-empty">Здесь пока пусто. Сохраняй GIF из сообщений кнопкой закладки.</div>
        )}
      </>}
    </div>
  )
}
