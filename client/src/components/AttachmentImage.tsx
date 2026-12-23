import { useEffect, useState } from 'react'

type AttachmentImageProps = {
  url: string
  token: string
  alt: string
  large?: boolean
  onLoad?: () => void
}

export default function AttachmentImage({ url, token, alt, large = false, onLoad }: AttachmentImageProps) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let objectUrl = ''
    let active = true
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(response => { if (!response.ok) throw new Error(''); return response.blob() })
      .then(blob => { objectUrl = URL.createObjectURL(blob); if (active) setSrc(objectUrl) })
      .catch(() => undefined)
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, token])
  return src ? <img src={src} alt={alt} onLoad={onLoad} style={large ? { display: 'block', maxWidth: '100%', maxHeight: '78vh', width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 8 } : { maxWidth: 200, maxHeight: 150, objectFit: 'contain', borderRadius: 5 }} /> : <span style={{ fontSize: 22 }}>🖼️</span>
}
