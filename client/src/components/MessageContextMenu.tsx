import type { ReactNode } from 'react'

type MessageContextMenuProps = {
  reactionEmojis: string[]
  onReact: (emoji: string) => void
  onClose: () => void
  children?: ReactNode
}

export default function MessageContextMenu({
  reactionEmojis,
  onReact,
  onClose,
  children
}: MessageContextMenuProps) {
  return (
    <div className="message-context-menu">
      <div className="message-reaction-row">
        {reactionEmojis.map(emoji => (
          <button
            key={emoji}
            type="button"
            title={`Поставить ${emoji}`}
            onClick={() => {
              onReact(emoji)
              onClose()
            }}
            className="message-reaction-button"
          >
            {emoji}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
