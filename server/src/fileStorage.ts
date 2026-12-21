import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const uploadDir = path.join(process.cwd(), 'server', 'uploads')

const MAX_FILE_SIZE = 25 * 1024 * 1024

const allowedExtensions = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp',
  '.pdf', '.txt', '.zip', '.docx', '.xlsx', '.pptx'
])

export type StoredUpload = {
  storedName: string
  mimeType: string
  size: number
}

function detectMimeType(buffer: Buffer, extension: string): string | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )
  ) return extension === '.png' ? 'image/png' : null

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return extension === '.jpg' || extension === '.jpeg'
      ? 'image/jpeg'
      : null
  }

  if (
    buffer.length >= 6 &&
    ['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString('ascii'))
  ) return extension === '.gif' ? 'image/gif' : null

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return extension === '.webp' ? 'image/webp' : null

  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return extension === '.pdf' ? 'application/pdf' : null
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    const zipTypes: Record<string, string> = {
      '.zip': 'application/zip',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    }
    return zipTypes[extension] || null
  }

  if (extension === '.txt') {
    const text = buffer.toString('utf8')
    if (!text.includes('\u0000') && !text.includes('\ufffd')) {
      return 'text/plain; charset=utf-8'
    }
  }

  return null
}

export async function saveUploadedFile(
  originalName: string,
  buffer: Buffer
): Promise<StoredUpload> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Файл пустой')
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error('Максимальный размер файла — 25 МБ')
  }

  const extension = path.extname(originalName).toLowerCase()

  if (!allowedExtensions.has(extension)) {
    throw new Error('Этот тип файла пока не поддерживается')
  }

  const mimeType = detectMimeType(buffer, extension)

  if (!mimeType) {
    throw new Error('Содержимое файла не соответствует его типу')
  }

  await fs.mkdir(uploadDir, { recursive: true })

  const storedName = randomUUID()
  const filePath = path.join(uploadDir, storedName)

  await fs.writeFile(filePath, buffer, { flag: 'wx' })

  return {
    storedName,
    mimeType,
    size: buffer.length
  }
}

export async function deleteStoredFile(storedName: string) {
  if (!/^[0-9a-f-]{36}$/i.test(storedName)) return

  const filePath = path.join(uploadDir, storedName)

  try {
    await fs.unlink(filePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error
    }
  }
}

export function getStoredFilePath(storedName: string) {
  if (!/^[0-9a-f-]{36}$/i.test(storedName)) {
    throw new Error('Некорректный идентификатор файла')
  }

  return path.join(uploadDir, storedName)
}

export const MAX_UPLOAD_SIZE = MAX_FILE_SIZE
