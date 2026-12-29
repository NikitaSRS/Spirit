import type { FormEvent } from 'react'

type AuthScreenProps = {
  authMode: 'login' | 'register'
  onModeChange: (mode: 'login' | 'register') => void
  authError: string
  authLoading: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  draftName: string
  onDraftNameChange: (value: string) => void
  email: string
  onEmailChange: (value: string) => void
  password: string
  onPasswordChange: (value: string) => void
}

export default function AuthScreen({
  authMode, onModeChange, authError, authLoading, onSubmit,
  draftName, onDraftNameChange, email, onEmailChange,
  password, onPasswordChange
}: AuthScreenProps) {
  return (
    <main className="welcome">
      <div className="welcome-card">
        <img className="brand-mascot brand-mascot-large" src="/spirit-mascot.svg" alt="Маскот Spirit" />
        <div className="eyebrow">PRIVATE COMMUNITY</div>

        <h1>
          Найди своё <span>пространство.</span>
        </h1>

        <p>
          Spirit — маленькое закрытое место для большой компании.
        </p>

        <div className="auth-switch">
          <button
            type="button"
            className={authMode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => onModeChange('login')}
          >
            Вход
          </button>

          <button
            type="button"
            className={authMode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => onModeChange('register')}
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={onSubmit} className="join-form">
          {authMode === 'register' && (
            <>
              <label htmlFor="nickname">Имя аккаунта</label>
              <input
                id="nickname"
                value={draftName}
                onChange={event => onDraftNameChange(event.target.value)}
                placeholder="Твоё постоянное имя"
                maxLength={24}
                minLength={2}
                required
              />
            </>
          )}

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={event => onEmailChange(event.target.value)}
            placeholder="example@mail.com"
            required
          />

          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={event => onPasswordChange(event.target.value)}
            placeholder="Минимум 8 символов"
            minLength={8}
            maxLength={128}
            required
          />

          {authError && <div className="auth-error">{authError}</div>}

          <button className="primary wide" type="submit" disabled={authLoading}>
            {authLoading
              ? 'Подождите...'
              : authMode === 'login'
                ? 'Войти в Spirit →'
                : 'Создать аккаунт →'}
          </button>
        </form>

        <small>Твоё пространство. Твои люди. Твой Spirit.</small>
      </div>

      <div className="welcome-glow" />
    </main>
  )
}
