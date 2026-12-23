import { useEffect, useState, type CSSProperties } from 'react'

type AvatarImageProps = {
  url?: string
  token: string
  fallback: string
  serverUrl: string
  className?: string
  style?: CSSProperties
}

export default function AvatarImage({ url, token, fallback, serverUrl, className = 'avatar', style }: AvatarImageProps) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let objectUrl = ''
    let active = true
    if (!url) { setSrc(''); return }
    fetch(serverUrl + url, { headers: { Authorization: 'Bearer ' + token } })
      .then(response => { if (!response.ok) throw new Error(''); return response.blob() })
      .then(blob => { objectUrl = URL.createObjectURL(blob); if (active) setSrc(objectUrl) })
      .catch(() => { if (active) setSrc('') })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, token, serverUrl])
  return src ? <img className={className} src={src} alt="" style={style} /> : <div className={className} style={style}>{fallback.slice(0, 1).toUpperCase()}</div>
}
