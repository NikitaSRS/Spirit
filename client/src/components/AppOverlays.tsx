import { X } from 'lucide-react'
import UserCard from './UserCard.js'
import SettingsModal, { type SettingsModalProps } from './SettingsModal.js'
import type { Dispatch, SetStateAction } from 'react'
import type { DmUser } from '../types.js'

type AppOverlaysProps = Omit<SettingsModalProps, 'serverUrl' | 'token'> & {
  dmNotification: { fromName: string; text: string } | null
  setDmNotification: Dispatch<SetStateAction<{ fromName: string; text: string } | null>>
  selectedUserCard: DmUser | null
  setSelectedUserCard: Dispatch<SetStateAction<DmUser | null>>
  SERVER_URL: string
  openDm: (user: DmUser) => void | Promise<void>
}

export default function AppOverlays(props: AppOverlaysProps) {
  const {
    dmNotification, setDmNotification, selectedUserCard, setSelectedUserCard,
    SERVER_URL, openDm, showProfileSettings, setShowProfileSettings,
    settingsTab, setSettingsTab, saveProfile, avatarUrl, name,
    accountUsername, avatarInputRef, avatarUploading, uploadAvatar, removeAvatar,
    profileNameDraft, setProfileNameDraft, profileBioDraft, setProfileBioDraft,
    profileStatusDraft, setProfileStatusDraft, profileError, profileSaving,
    notificationSettings, setNotificationSettings, saveNotificationSettings,
    notificationSaving, privacySettings, setPrivacySettings, savePrivacySettings,
    privacySaving, themeMode, setThemeMode, themePreset, setThemePreset,
    themeCustomAccent, setThemeCustomAccent, appearanceSettings, setAppearanceSettings,
    saveAppearanceSettings, appearanceSaving, keybinds, recordingShortcut,
    setRecordingShortcut, setKeybinds
  } = props

  return (
    <>
          {dmNotification && (
  <div style={{
    position: 'fixed',
    top: 20,
    right: 20,
    zIndex: 9999,
    width: 300,
    padding: 14,
    borderRadius: 12,
    background: '#29243b',
    border: '1px solid #554777',
    boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
    color: '#fff'
  }}>
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8
    }}>
      <strong style={{ fontSize: 13 }}>
        Новое сообщение
      </strong>

      <button
        onClick={() => setDmNotification(null)}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#aaa0c4',
          cursor: 'pointer'
        }}
      >
        <X size={16} />
      </button>
    </div>

    <div style={{ fontSize: 12, color: '#bba9ff', marginBottom: 5 }}>
      {dmNotification.fromName}
    </div>

    <div style={{
      fontSize: 13,
      color: '#e5e0f0',
      overflowWrap: 'anywhere'
    }}>
      {dmNotification.text}
    </div>
  </div>
)}


            {selectedUserCard && (
        <UserCard
          user={selectedUserCard}
          serverUrl={SERVER_URL}
          token={localStorage.getItem('spirit-token') || ''}
          onClose={() => setSelectedUserCard(null)}
          onMessage={user => { setSelectedUserCard(null); void openDm(user) }}
        />
      )}

      <SettingsModal
        showProfileSettings={showProfileSettings}
        setShowProfileSettings={setShowProfileSettings}
        settingsTab={settingsTab}
        setSettingsTab={setSettingsTab}
        saveProfile={saveProfile}
        serverUrl={SERVER_URL}
        avatarUrl={avatarUrl}
        token={localStorage.getItem('spirit-token') || ''}
        name={name}
        accountUsername={accountUsername}
        avatarInputRef={avatarInputRef}
        avatarUploading={avatarUploading}
        uploadAvatar={uploadAvatar}
        removeAvatar={removeAvatar}
        profileNameDraft={profileNameDraft}
        setProfileNameDraft={setProfileNameDraft}
        profileBioDraft={profileBioDraft}
        setProfileBioDraft={setProfileBioDraft}
        profileStatusDraft={profileStatusDraft}
        setProfileStatusDraft={setProfileStatusDraft}
        profileError={profileError}
        profileSaving={profileSaving}
        notificationSettings={notificationSettings}
        setNotificationSettings={setNotificationSettings}
        saveNotificationSettings={saveNotificationSettings}
        notificationSaving={notificationSaving}
        privacySettings={privacySettings}
        setPrivacySettings={setPrivacySettings}
        savePrivacySettings={savePrivacySettings}
        privacySaving={privacySaving}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        themePreset={themePreset}
        setThemePreset={setThemePreset}
        themeCustomAccent={themeCustomAccent}
        setThemeCustomAccent={setThemeCustomAccent}
        appearanceSettings={appearanceSettings}
        setAppearanceSettings={setAppearanceSettings}
        saveAppearanceSettings={saveAppearanceSettings}
        appearanceSaving={appearanceSaving}
        keybinds={keybinds}
        recordingShortcut={recordingShortcut}
        setRecordingShortcut={setRecordingShortcut}
        setKeybinds={setKeybinds}
      />

    </>
  )
}
