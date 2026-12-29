import AttachmentImage from './AttachmentImage.js'
import type { ChannelSticker } from '../types.js'

type StickerPickerProps = {
  channelName: string
  stickers: ChannelSticker[]
  loading: boolean
  uploading: boolean
  serverUrl: string
  token: string
  onClose: () => void
  onAdd: () => void
  onSend: (sticker: ChannelSticker) => void | Promise<void>
  onDelete: (sticker: ChannelSticker) => void | Promise<void>
}

export default function StickerPicker({
  channelName,
  stickers,
  loading,
  uploading,
  serverUrl,
  token,
  onClose,
  onAdd,
  onSend,
  onDelete
}: StickerPickerProps) {
  return (
    <div className="sticker-picker" role="dialog" aria-label="Стикеры канала">
      <div className="gif-picker-heading">
        <b>Стикеры · #{channelName}</b>
        <button type="button" onClick={onClose} aria-label="Закрыть стикеры">×</button>
      </div>
      <div className="sticker-picker-actions">
        <span>Общая коллекция канала. Добавлять и удалять могут все участники.</span>
        <button type="button" onClick={onAdd} disabled={uploading}>
          {uploading ? 'Загрузка…' : '+ Добавить'}
        </button>
      </div>
      {loading ? (
        <div className="gif-empty">Загружаю стикеры…</div>
      ) : stickers.length ? (
        <div className="sticker-picker-grid">
          {stickers.map(sticker => (
            <div className="sticker-picker-item" key={sticker.id}>
              <button
                type="button"
                className="sticker-send"
                title={'Отправить ' + sticker.name}
                onClick={() => void onSend(sticker)}
              >
                <AttachmentImage
                  url={serverUrl + sticker.attachment.url}
                  token={token}
                  alt={sticker.name}
                />
              </button>
              <button
                type="button"
                className="sticker-delete"
                title="Удалить стикер"
                aria-label={'Удалить ' + sticker.name}
                onClick={() => void onDelete(sticker)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="gif-empty">В этом канале пока нет стикеров. Добавь первый!</div>
      )}
    </div>
  )
}
