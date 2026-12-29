import { defaultAppearanceSettings, defaultNotificationSettings, defaultPrivacySettings, type Account, type Database } from '../types.js'

export function publicAccount(account: Account) {
  return {
    id: account.id,
    name: account.name,
    username: account.username || account.name,
    email: account.email,
    color: account.color,
    bio: account.bio || '',
    customStatus: account.customStatus || '',
    avatarUrl: account.avatarStoredName ? '/api/avatars/' + account.id : '',
    presenceStatus: account.presenceStatus || 'online',
    notificationSettings: {
      ...defaultNotificationSettings,
      ...(account.notificationSettings || {})
    },
    privacySettings: {
      ...defaultPrivacySettings,
      ...(account.privacySettings || {})
    },
    appearanceSettings: {
      ...defaultAppearanceSettings,
      ...(account.appearanceSettings || {})
    },
    role: account.role
  }
}


export function updateProfile(database: Database, account: Account, input: unknown): { error?: string; authoredMessageIds: string[] } {
  const values = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const name = String(values.name ?? account.name).trim()
  const bio = String(values.bio ?? account.bio ?? '').trim()
  const customStatus = String(values.customStatus ?? account.customStatus ?? '').trim()

  if (name.length < 2 || name.length > 24) {
    return { error: 'Никнейм должен содержать от 2 до 24 символов', authoredMessageIds: [] }
  }
  if (bio.length > 160) {
    return { error: 'Информация о себе не должна превышать 160 символов', authoredMessageIds: [] }
  }
  if (customStatus.length > 60) {
    return { error: 'Статус не должен превышать 60 символов', authoredMessageIds: [] }
  }

  account.name = name
  account.bio = bio
  account.customStatus = customStatus

  const authoredMessageIds = new Set(
    database.messages.filter(message => message.authorId === account.id).map(message => message.id)
  )
  for (const message of database.messages) {
    if (message.authorId === account.id) message.user = name
    if (message.replyTo && authoredMessageIds.has(message.replyTo.messageId)) {
      message.replyTo.user = name
    }
  }

  return { authoredMessageIds: [...authoredMessageIds] }
}
