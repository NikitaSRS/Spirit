import type { Dispatch, FormEvent, RefObject, SetStateAction } from 'react'
import AvatarImage from '../../components/AvatarImage.js'
import {
  type NotificationSettings, type PrivacySettings, type AppearanceSettings,
  type KeybindAction, type KeybindSettings, type ThemeMode, type ThemePreset,
  defaultKeybindSettings, defaultAppearanceSettings, themePresets, formatKeybind
} from '../../types.js'

type SettingsTab = 'profile' | 'notifications' | 'privacy' | 'themes' | 'appearance' | 'keybinds' | 'about'

type SettingsModalProps = {
  showProfileSettings: boolean
  setShowProfileSettings: (value: boolean) => void
  settingsTab: SettingsTab
  setSettingsTab: (value: SettingsTab) => void
  saveProfile: (event: FormEvent<HTMLFormElement>) => void
  serverUrl: string
  avatarUrl: string
  token: string
  name: string
  accountUsername: string
  avatarInputRef: RefObject<HTMLInputElement | null>
  avatarUploading: boolean
  uploadAvatar: (file?: File) => void | Promise<void>
  removeAvatar: () => void | Promise<void>
  profileNameDraft: string
  setProfileNameDraft: (value: string) => void
  profileBioDraft: string
  setProfileBioDraft: (value: string) => void
  profileStatusDraft: string
  setProfileStatusDraft: (value: string) => void
  profileError: string
  profileSaving: boolean
  notificationSettings: NotificationSettings
  setNotificationSettings: Dispatch<SetStateAction<NotificationSettings>>
  saveNotificationSettings: () => void | Promise<void>
  notificationSaving: boolean
  privacySettings: PrivacySettings
  setPrivacySettings: Dispatch<SetStateAction<PrivacySettings>>
  savePrivacySettings: () => void | Promise<void>
  privacySaving: boolean
  themeMode: ThemeMode
  setThemeMode: (value: ThemeMode) => void
  themePreset: ThemePreset
  setThemePreset: (value: ThemePreset) => void
  themeCustomAccent: string
  setThemeCustomAccent: (value: string) => void
  appearanceSettings: AppearanceSettings
  setAppearanceSettings: Dispatch<SetStateAction<AppearanceSettings>>
  saveAppearanceSettings: () => void | Promise<void>
  appearanceSaving: boolean
  keybinds: KeybindSettings
  recordingShortcut: KeybindAction | null
  setRecordingShortcut: (value: KeybindAction | null) => void
  setKeybinds: Dispatch<SetStateAction<KeybindSettings>>
}

export default function SettingsModal(props: SettingsModalProps) {
  const {
    showProfileSettings, setShowProfileSettings, settingsTab, setSettingsTab,
    saveProfile, serverUrl, avatarUrl, token, name, accountUsername,
    avatarInputRef, avatarUploading, uploadAvatar, removeAvatar,
    profileNameDraft, setProfileNameDraft, profileBioDraft, setProfileBioDraft,
    profileStatusDraft, setProfileStatusDraft, profileError, profileSaving,
    notificationSettings, setNotificationSettings, saveNotificationSettings,
    notificationSaving, privacySettings, setPrivacySettings, savePrivacySettings,
    privacySaving, themeMode, setThemeMode, themePreset, setThemePreset,
    themeCustomAccent, setThemeCustomAccent, appearanceSettings,
    setAppearanceSettings, saveAppearanceSettings, appearanceSaving,
    keybinds, recordingShortcut, setRecordingShortcut, setKeybinds
  } = props

  if (!showProfileSettings) return null

  return (
    <div className="profile-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowProfileSettings(false) }}>
              <form className="profile-modal settings-modal" onSubmit={saveProfile}>
                <div className="profile-modal-heading">
                  <div><h2>Настройки Spirit</h2><p>Персональные параметры и уведомления</p></div>
                  <button type="button" className="icon-button" onClick={() => setShowProfileSettings(false)} aria-label="Закрыть">×</button>
                </div>
                <div className="settings-tabs" role="tablist" aria-label="Разделы настроек">
                  <button type="button" role="tab" aria-selected={settingsTab === 'profile'} className={settingsTab === 'profile' ? 'active' : ''} onClick={() => setSettingsTab('profile')}>Профиль</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'notifications'} className={settingsTab === 'notifications' ? 'active' : ''} onClick={() => setSettingsTab('notifications')}>Уведомления</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'privacy'} className={settingsTab === 'privacy' ? 'active' : ''} onClick={() => setSettingsTab('privacy')}>Приватность</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'themes'} className={settingsTab === 'themes' ? 'active' : ''} onClick={() => setSettingsTab('themes')}>Темы</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'appearance'} className={settingsTab === 'appearance' ? 'active' : ''} onClick={() => setSettingsTab('appearance')}>Интерфейс</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'keybinds'} className={settingsTab === 'keybinds' ? 'active' : ''} onClick={() => setSettingsTab('keybinds')}>Клавиши</button>
                  <button type="button" role="tab" aria-selected={settingsTab === 'about'} className={settingsTab === 'about' ? 'active' : ''} onClick={() => setSettingsTab('about')}>О приложении</button>
                </div>
                {settingsTab === 'profile' ? (
                  <>
                    <div className="profile-avatar-editor">
                      <AvatarImage serverUrl={SERVER_URL} url={avatarUrl} token={localStorage.getItem('spirit-token') || ''} fallback={name} className="avatar profile-avatar-preview" />
                      <div className="profile-avatar-actions">
                        <b>Аватар профиля</b><small>PNG, JPG, GIF или WebP · до 5 МБ</small>
                        <div>
                          <button type="button" className="profile-cancel-button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading}>{avatarUploading ? 'Загрузка…' : 'Выбрать изображение'}</button>
                          {avatarUrl && <button type="button" className="profile-cancel-button" onClick={removeAvatar} disabled={avatarUploading}>Удалить</button>}
                        </div>
                        <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={event => void uploadAvatar(event.target.files?.[0])} />
                      </div>
                    </div>
                    <div className="profile-account-name"><span>Имя аккаунта</span><b>{accountUsername || name}</b><small>Постоянное имя, указанное при регистрации. В личных сообщениях отображается именно оно.</small></div>
                    <label className="profile-field"><span>Ник на сервере</span><input value={profileNameDraft} onChange={event => setProfileNameDraft(event.target.value)} minLength={2} maxLength={24} required /><small>От 2 до 24 символов. Это имя будут видеть в каналах.</small></label>
                    <label className="profile-field"><span>О себе</span><textarea value={profileBioDraft} onChange={event => setProfileBioDraft(event.target.value)} maxLength={160} rows={3} placeholder="Расскажи немного о себе..." /><small>{profileBioDraft.length}/160</small></label>
                    <label className="profile-field"><span>Пользовательский статус</span><input value={profileStatusDraft} onChange={event => setProfileStatusDraft(event.target.value)} maxLength={60} placeholder="Например: играю, не беспокоить..." /><small>{profileStatusDraft.length}/60</small></label>
                    {profileError && <p className="profile-form-error">{profileError}</p>}
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Отмена</button>
                      <button type="submit" className="profile-save-button" disabled={profileSaving}>{profileSaving ? 'Сохранение...' : 'Сохранить профиль'}</button>
                    </div>
                  </>
                ) : settingsTab === 'notifications' ? (
                  <>
                    <div className="settings-panel-intro"><b>Управление уведомлениями</b><span>Выбери, о каких событиях Spirit будет сообщать.</span></div>
                    <div className="notification-settings-section">
                      <label className="notification-setting"><input type="checkbox" checked={notificationSettings.enabled} onChange={event => setNotificationSettings(current => ({ ...current, enabled: event.target.checked }))} /><span><b>Все уведомления</b><small>Главный переключатель уведомлений Spirit</small></span></label>
                      <label className="notification-setting"><input type="checkbox" checked={notificationSettings.directMessages} onChange={event => setNotificationSettings(current => ({ ...current, directMessages: event.target.checked }))} /><span><b>Личные сообщения</b><small>Показывать уведомления о новых личных сообщениях</small></span></label>
                      <label className="notification-setting"><input type="checkbox" checked={notificationSettings.channelMessages} onChange={event => setNotificationSettings(current => ({ ...current, channelMessages: event.target.checked }))} /><span><b>Сообщения в каналах</b><small>Уведомления о новых сообщениях в каналах</small></span></label>
                      <div className="settings-section-divider" />
                      <label className="notification-setting"><input type="checkbox" checked={notificationSettings.soundEnabled} onChange={event => setNotificationSettings(current => ({ ...current, soundEnabled: event.target.checked }))} /><span><b>Звуковые уведомления</b><small>Воспроизводить звук при входящем уведомлении</small></span></label>
                      <label className="profile-field"><span>Звук уведомления</span><select value={notificationSettings.sound} onChange={event => setNotificationSettings(current => ({ ...current, sound: event.target.value as NotificationSettings['sound'] }))}><option value="soft">Мягкий</option><option value="chime">Колокольчик</option><option value="pop">Короткий сигнал</option></select></label>
                    </div>
                    {profileError && <p className="profile-form-error">{profileError}</p>}
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Закрыть</button>
                      <button type="button" className="profile-save-button" onClick={() => void saveNotificationSettings()} disabled={notificationSaving}>{notificationSaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                    </div>
                  </>
                ) : settingsTab === 'privacy' ? (
                  <>
                    <div className="settings-panel-intro"><b>Приватность и видимость</b><span>Управляй тем, какую информацию о тебе видят другие участники.</span></div>
                    <div className="notification-settings-section">
                      <label className="notification-setting"><input type="checkbox" checked={privacySettings.showOnlineStatus} onChange={event => setPrivacySettings(current => ({ ...current, showOnlineStatus: event.target.checked }))} /><span><b>Показывать онлайн-статус</b><small>Если выключить, другие участники будут видеть тебя не в сети.</small></span></label>
                      <label className="notification-setting"><input type="checkbox" checked={privacySettings.showCustomStatus} onChange={event => setPrivacySettings(current => ({ ...current, showCustomStatus: event.target.checked }))} /><span><b>Показывать пользовательский статус</b><small>Скрывает текстовый статус в списке участников и карточке.</small></span></label>
                      <label className="notification-setting"><input type="checkbox" checked={privacySettings.showBio} onChange={event => setPrivacySettings(current => ({ ...current, showBio: event.target.checked }))} /><span><b>Показывать информацию «О себе»</b><small>Скрывает описание профиля от других участников.</small></span></label>
                    </div>
                    {profileError && <p className="profile-form-error">{profileError}</p>}
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-cancel-button" onClick={() => setShowProfileSettings(false)}>Закрыть</button>
                      <button type="button" className="profile-save-button" onClick={() => void savePrivacySettings()} disabled={privacySaving}>{privacySaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                    </div>
                  </>
                ) : settingsTab === 'themes' ? (
                  <>
                    <div className="settings-panel-intro"><b>Оформление Spirit</b><span>Настрой внешний вид приложения. Выбор сохраняется на этом устройстве.</span></div>
                    <div className="theme-settings-section">
                      <div className="theme-setting-group">
                        <b>Режим</b>
                        <div className="theme-choice-row">
                          <button type="button" className={themeMode === 'dark' ? 'active' : ''} onClick={() => setThemeMode('dark')}>Тёмная</button>
                          <button type="button" className={themeMode === 'light' ? 'active' : ''} onClick={() => setThemeMode('light')}>Светлая</button>
                        </div>
                      </div>
                      <div className="theme-setting-group">
                        <b>Цветовая тема</b>
                        <div className="theme-preset-grid">
                          {themePresets.map(item => (
                            <button type="button" key={item.id} className={themePreset === item.id ? 'active' : ''} onClick={() => setThemePreset(item.id)}>
                              <i style={{ background: item.accent }} />
                              {item.name}
                            </button>
                          ))}
                          <label className={`theme-custom-button ${themePreset === 'custom' ? 'active' : ''}`}>
                            <i style={{ background: themeCustomAccent }} />
                            <span>Свой цвет</span>
                            <input
                              type="color"
                              aria-label="Выбрать собственный акцентный цвет"
                              value={themeCustomAccent}
                              onClick={() => setThemePreset('custom')}
                              onChange={event => { setThemeCustomAccent(event.target.value); setThemePreset('custom') }}
                            />
                          </label>
                        </div>
                      </div>
                      <button type="button" className="theme-reset-button" onClick={() => { setThemeMode('dark'); setThemePreset('violet') }}>Сбросить оформление</button>
                    </div>
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-save-button" onClick={() => setShowProfileSettings(false)}>Готово</button>
                    </div>
                  </>
                ) : settingsTab === 'appearance' ? (
                  <>
                    <div className="settings-panel-intro"><b>Персонализация интерфейса</b><span>Эти параметры сохраняются в аккаунте и применяются только к твоему интерфейсу.</span></div>
                    <div className="appearance-settings-section">
                      <div className="appearance-setting-group">
                        <b>Плотность интерфейса</b>
                        <div className="theme-choice-row">
                          <button type="button" className={appearanceSettings.density === 'comfortable' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, density: 'comfortable' }))}>Обычная</button>
                          <button type="button" className={appearanceSettings.density === 'compact' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, density: 'compact' }))}>Компактная</button>
                        </div>
                        <small>Компактный режим уменьшает расстояния между сообщениями и элементами списков.</small>
                      </div>
                      <div className="appearance-setting-group">
                        <b>Размер текста</b>
                        <div className="theme-choice-row">
                          <button type="button" className={appearanceSettings.textSize === 'small' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'small' }))}>Маленький</button>
                          <button type="button" className={appearanceSettings.textSize === 'medium' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'medium' }))}>Обычный</button>
                          <button type="button" className={appearanceSettings.textSize === 'large' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, textSize: 'large' }))}>Крупный</button>
                        </div>
                      </div>
                      <div className="appearance-setting-group">
                        <b>Отображение сообщений</b>
                        <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.showAvatars} onChange={event => setAppearanceSettings(current => ({ ...current, showAvatars: event.target.checked }))} /><span><b>Показывать аватары</b><small>Скрыть аватары рядом с сообщениями, если хочется больше места.</small></span></label>
                        <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.showTimestamps} onChange={event => setAppearanceSettings(current => ({ ...current, showTimestamps: event.target.checked }))} /><span><b>Показывать время сообщений</b><small>Включить или скрыть время рядом с именем автора.</small></span></label>
                        <label className="notification-setting"><input type="checkbox" checked={appearanceSettings.groupMessages} onChange={event => setAppearanceSettings(current => ({ ...current, groupMessages: event.target.checked }))} /><span><b>Группировать сообщения</b><small>Убирать повторный аватар и имя у следующих подряд сообщений одного автора.</small></span></label>
                      </div>
                      <div className="appearance-setting-group">
                        <b>Ширина боковой панели</b>
                        <div className="theme-choice-row">
                          <button type="button" className={appearanceSettings.sidebarWidth === 'narrow' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'narrow' }))}>Узкая</button>
                          <button type="button" className={appearanceSettings.sidebarWidth === 'standard' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'standard' }))}>Обычная</button>
                          <button type="button" className={appearanceSettings.sidebarWidth === 'wide' ? 'active' : ''} onClick={() => setAppearanceSettings(current => ({ ...current, sidebarWidth: 'wide' }))}>Широкая</button>
                        </div>
                      </div>
                    </div>
                    {profileError && <p className="profile-form-error">{profileError}</p>}
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-cancel-button" onClick={() => setAppearanceSettings(defaultAppearanceSettings)}>Сбросить</button>
                      <button type="button" className="profile-save-button" onClick={() => void saveAppearanceSettings()} disabled={appearanceSaving}>{appearanceSaving ? 'Сохранение…' : 'Сохранить настройки'}</button>
                    </div>
                  </>
                ) : settingsTab === 'about' ? (
                  <>
                    <div className="about-app">
                      <div className="about-app-brand">
                        <img className="about-app-logo brand-image" src="/spirit-mascot.svg" alt="Маскот Spirit" />
                        <div><h3>Spirit</h3><span>Твоё место. Твой круг.</span></div>
                      </div>
                      <div className="about-app-version">
                        <span>Версия приложения</span>
                        <b>1.7.13 Vega</b>
                        <small>What's New</small>
                      </div>
                      <div className="about-app-description">
                        <b>О Spirit</b>
                        <p>Spirit — приватное пространство для общения своего сообщества. Здесь можно переписываться в каналах и личных сообщениях, делиться файлами и настраивать своё пространство.</p>
                      </div>
                      <div className="about-app-details">
                        <div><span>Проект</span><b>Spirit</b></div>
                        <div><span>Назначение</span><b>Приватное сообщество</b></div>
                        <div><span>Текущий этап</span><b>Vega — интерфейс и визуальная идентичность</b></div>
                      </div>
                      <p className="about-app-footer">Создано с ❤️ для своего круга.</p>
                    </div>
                    <div className="profile-modal-actions">
                      <button type="button" className="profile-save-button" onClick={() => setShowProfileSettings(false)}>Готово</button>
                    </div>
                  </>
                ) : settingsTab === 'keybinds' ? (
                  <div className="keybind-settings">
                    <div className="settings-panel-intro"><b>Горячие клавиши</b><span>На Mac используй Command, на Windows и Linux — Ctrl.</span></div>
                    <div className="keybind-list">
                      {([['search', 'Открыть поиск'], ['newDm', 'Новое личное сообщение'], ['channels', 'Открыть каналы'], ['dms', 'Открыть личные сообщения'], ['settings', 'Открыть настройки']] as [KeybindAction, string][]).map(([action, label]) => (
                        <div className="keybind-row" key={action}>
                          <span>{label}</span>
                          <button type="button" className={recordingShortcut === action ? 'keybind-recording' : 'keybind-edit'} onClick={() => setRecordingShortcut(action)}>{recordingShortcut === action ? 'Нажми Ctrl / ⌘ + Alt + клавишу…' : formatKeybind(keybinds[action])}</button>
                        </div>
                      ))}
                      <div className="keybind-row"><span>Закрыть активное окно</span><kbd>Esc</kbd></div>
                    </div>
                    <p className="keybind-note">Нажми на сочетание, чтобы изменить его. Для команд Spirit используется Ctrl / ⌘ + Alt. Настройки сохраняются в этом браузере. Сочетания не срабатывают во время ввода текста.</p>
                    <div className="profile-modal-actions keybind-actions">
                      <button type="button" className="profile-cancel-button" onClick={() => { setKeybinds(defaultKeybindSettings); setRecordingShortcut(null) }}>Сбросить по умолчанию</button>
                    </div>
                  </div>
    ) : null}
              </form>
            </div>
          )
  )
}
