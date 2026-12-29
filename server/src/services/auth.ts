import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto'

function getSecret() {
  return process.env.SPIRIT_SECRET || 'change-this-secret-before-deployment'
}

export function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString('hex')
}

export function createToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({
    userId,
    expires: Date.now() + 30 * 24 * 60 * 60 * 1000
  })).toString('base64url')

  const signature = createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url')

  return `${payload}.${signature}`
}

export function verifyToken(token: string): string | null {
  try {
    const [payload, signature] = token.split('.')

    if (!payload || !signature) return null

    const expected = createHmac('sha256', getSecret())
      .update(payload)
      .digest('base64url')

    const a = Buffer.from(signature)
    const b = Buffer.from(expected)

    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null
    }

    const data = JSON.parse(
      Buffer.from(payload, 'base64url').toString()
    )

    if (
      typeof data.userId !== 'string' ||
      typeof data.expires !== 'number' ||
      data.expires < Date.now()
    ) {
      return null
    }

    return data.userId
  } catch {
    return null
  }
}
