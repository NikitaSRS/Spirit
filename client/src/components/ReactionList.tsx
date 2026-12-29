import type { Reaction } from '../types.js'

type ReactionListProps = {
  reactions: Reaction[] | undefined
  myId: string
  onReact: (emoji: string) => void
}

export default function ReactionList({ reactions, myId, onReact }: ReactionListProps) {
  const grouped = (reactions || []).reduce<
    { emoji: string; count: number; mine: boolean }[]
  >((result, reaction) => {
    const existing = result.find(item => item.emoji === reaction.emoji)

    if (existing) {
      existing.count += 1
      if (reaction.userId === myId) existing.mine = true
    } else {
      result.push({
        emoji: reaction.emoji,
        count: 1,
        mine: reaction.userId === myId
      })
    }

    return result
  }, [])

  if (grouped.length === 0) return null

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 5,
      marginTop: 7
    }}>
      {grouped.map(item => (
        <button
          key={item.emoji}
          type="button"
          onClick={() => onReact(item.emoji)}
          title="Убрать или поставить реакцию"
          style={{
            border: item.mine
              ? '1px solid #9c82ff'
              : '1px solid rgba(255,255,255,0.1)',
            background: item.mine
              ? 'rgba(156,130,255,0.22)'
              : 'rgba(255,255,255,0.05)',
            color: '#eee9ff',
            borderRadius: 12,
            padding: '4px 9px',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          {item.emoji} {item.count}
        </button>
      ))}
    </div>
  )
}
