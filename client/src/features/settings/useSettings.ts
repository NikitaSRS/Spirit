import { useEffect, useState } from 'react'
import type {
  AppearanceSettings, NotificationSettings, PrivacySettings, KeybindAction,
  KeybindSettings, ThemeMode, ThemePreset
} from '../../types.js'
import {
  defaultAppearanceSettings, defaultKeybindSettings,
  defaultNotificationSettings, defaultPrivacySettings, themePresets
} from '../../types.js'

export type SettingsTab = 'profile' | 'notifications' | 'privacy' | 'themes' | 'appearance' | 'keybinds' | 'about'

type SettingsUser = {
  notificationSettings?: Partial<NotificationSettings>
  privacySettings?: Partial<PrivacySettings>
  appearanceSettings?: Partial<AppearanceSettings>
}

type UseSettingsOptions = {
  serverUrl: string
  onError: (message: string) => void
  onPrivacySaved: () => void | Promise<void>
}

export function useSettings({ serverUrl, onError, onPrivacySaved }: UseSettingsOptions) {
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(defaultNotificationSettings)
  const [notificationSaving, setNotificationSaving] = useState(false)
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(defaultPrivacySettings)
  const [privacySaving, setPrivacySaving] = useState(false)
  const [appearanceSettings, setAppearanceSettings] = useState<AppearanceSettings>(defaultAppearanceSettings)
  const [appearanceSaving, setAppearanceSaving] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile')
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const [profileBioDraft, setProfileBioDraft] = useState('')
  const [profileStatusDraft, setProfileStatusDraft] = useState('')
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => localStorage.getItem('spirit-theme-mode') === 'light' ? 'light' : 'dark')
  const [themePreset, setThemePreset] = useState<ThemePreset>(() => {
    const saved = localStorage.getItem('spirit-theme-preset')
    return saved === 'custom' || themePresets.some(item => item.id === saved) ? saved as ThemePreset : 'violet'
  })
  const [themeCustomAccent, setThemeCustomAccent] = useState(() => localStorage.getItem('spirit-theme-custom-accent') || '#9670f5')
  const [keybinds, setKeybinds] = useState<KeybindSettings>(() => {
    try {
      const saved = localStorage.getItem('spirit-keybinds')
      return saved ? { ...defaultKeybindSettings, ...JSON.parse(saved) } : defaultKeybindSettings
    } catch { return defaultKeybindSettings }
  })
  const [recordingShortcut, setRecordingShortcut] = useState<KeybindAction | null>(null)

  function applyUserSettings(user: SettingsUser) {
    setNotificationSettings({ ...defaultNotificationSettings, ...(user.notificationSettings || {}) })
    setPrivacySettings({ ...defaultPrivacySettings, ...(user.privacySettings || {}) })
    setAppearanceSettings({ ...defaultAppearanceSettings, ...(user.appearanceSettings || {}) })
  }

  useEffect(() => {
    const preset = themePresets.find(item => item.id === themePreset) || themePresets[0]
    const accent = themePreset === 'custom' ? themeCustomAccent : preset.accent
    const root = document.documentElement
    root.dataset.theme = themeMode
    root.style.setProperty('--purple', accent)
    root.style.setProperty('--purple-light', `color-mix(in srgb, ${accent} 72%, white)`)
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${accent} 14%, transparent)`)
    localStorage.setItem('spirit-theme-mode', themeMode)
    localStorage.setItem('spirit-theme-preset', themePreset)
    localStorage.setItem('spirit-theme-custom-accent', themeCustomAccent)
  }, [themeMode, themePreset, themeCustomAccent])

  useEffect(() => {
    localStorage.setItem('spirit-keybinds', JSON.stringify(keybinds))
  }, [keybinds])

  async function saveNotificationSettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setNotificationSaving(true)
    onError('')
    try {
      const response = await fetch(`${serverUrl}/api/me/notifications`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(notificationSettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки уведомлений')
      setNotificationSettings({ ...defaultNotificationSettings, ...data.notificationSettings })
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Ошибка сохранения настроек уведомлений')
    } finally {
      setNotificationSaving(false)
    }
  }

  async function savePrivacySettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setPrivacySaving(true)
    onError('')
    try {
      const response = await fetch(`${serverUrl}/api/me/privacy`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(privacySettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки приватности')
      setPrivacySettings({ ...defaultPrivacySettings, ...data.privacySettings })
      await onPrivacySaved()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Ошибка сохранения настроек приватности')
    } finally {
      setPrivacySaving(false)
    }
  }

  async function saveAppearanceSettings() {
    const token = localStorage.getItem('spirit-token')
    if (!token) return
    setAppearanceSaving(true)
    onError('')
    try {
      const response = await fetch(`${serverUrl}/api/me/appearance`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(appearanceSettings)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить настройки интерфейса')
      setAppearanceSettings({ ...defaultAppearanceSettings, ...data.appearanceSettings })
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Ошибка сохранения настроек интерфейса')
    } finally {
      setAppearanceSaving(false)
    }
  }

  return {
    notificationSettings, setNotificationSettings, notificationSaving,
    privacySettings, setPrivacySettings, privacySaving,
    appearanceSettings, setAppearanceSettings, appearanceSaving,
    settingsTab, setSettingsTab,
    profileNameDraft, setProfileNameDraft, profileBioDraft, setProfileBioDraft,
    profileStatusDraft, setProfileStatusDraft,
    themeMode, setThemeMode, themePreset, setThemePreset,
    themeCustomAccent, setThemeCustomAccent,
    keybinds, setKeybinds, recordingShortcut, setRecordingShortcut,
    applyUserSettings, saveNotificationSettings, savePrivacySettings, saveAppearanceSettings
  }
}
