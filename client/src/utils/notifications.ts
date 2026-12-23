import type { NotificationSettings } from '../types.js'

export function playNotificationSound(settings: NotificationSettings) {
  if (!settings.enabled || !settings.soundEnabled) return
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return

  try {
    const context = new AudioContextClass()
    const now = context.currentTime
    const patterns: Record<NotificationSettings['sound'], number[]> = {
      soft: [520],
      chime: [660, 880],
      pop: [760, 420]
    }
    const frequencies = patterns[settings.sound]
    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const start = now + index * 0.12
      oscillator.type = settings.sound === 'pop' ? 'triangle' : 'sine'
      oscillator.frequency.setValueAtTime(frequency, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.2)
    })
    window.setTimeout(() => { void context.close() }, frequencies.length * 140 + 500)
  } catch (error) {
    console.warn('Не удалось воспроизвести звук уведомления:', error)
  }
}
