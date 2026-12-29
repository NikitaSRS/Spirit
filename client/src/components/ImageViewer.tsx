import { useEffect } from 'react'
import AttachmentImage from './AttachmentImage.js'
import type { MessageAttachment } from '../types.js'

type ImageViewerProps = {
  images: MessageAttachment[]
  index: number
  onClose: () => void
  onMove: (direction: number) => void
  onDownload: (attachment: MessageAttachment) => void | Promise<void>
  serverUrl: string
  token: string
}

export default function ImageViewer({
  images,
  index,
  onClose,
  onMove,
  onDownload,
  serverUrl,
  token
}: ImageViewerProps) {
  const currentImage = images[index]

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') onMove(-1)
      if (event.key === 'ArrowRight') onMove(1)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, onMove])

  if (!currentImage) return null

  return (
    <div
      className="image-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Просмотр изображения: ${currentImage.originalName}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="image-viewer-toolbar">
        <span title={currentImage.originalName}>
          {currentImage.originalName} · {index + 1} / {images.length}
        </span>
        <div>
          <button type="button" onClick={() => void onDownload(currentImage)} title="Скачать оригинал" aria-label="Скачать оригинал">↓</button>
          <button type="button" onClick={onClose} title="Закрыть" aria-label="Закрыть просмотр">×</button>
        </div>
      </div>
      {images.length > 1 && <>
        <button type="button" className="image-viewer-nav image-viewer-prev" onClick={() => onMove(-1)} aria-label="Предыдущее изображение" title="Предыдущее изображение">‹</button>
        <button type="button" className="image-viewer-nav image-viewer-next" onClick={() => onMove(1)} aria-label="Следующее изображение" title="Следующее изображение">›</button>
      </>}
      <AttachmentImage
        url={`${serverUrl}${currentImage.url}`}
        token={token}
        alt={currentImage.originalName}
        large
      />
    </div>
  )
}
