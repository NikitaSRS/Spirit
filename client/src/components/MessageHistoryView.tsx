import type { ReactNode } from 'react'
import { Hash, MessageCircle } from 'lucide-react'
import AvatarImage from './AvatarImage.js'
import DirectMessageTimeline from '../features/messages/DirectMessageTimeline.js'
import ChannelMessageTimeline from '../features/messages/ChannelMessageTimeline.js'
import type { AppearanceSettings, ChatMessage, DirectMessage, DmUser, MessageAttachment, MessageReply, ViewMode } from '../types.js'

type MessageProfile = {
  id?: string
  name: string
  serverName?: string
  color?: string
  avatarUrl?: string
}

type Props = {
  viewMode: ViewMode
  isDmOpen: boolean
  activeDmUser: DmUser | null
  channelName: string
  serverUrl: string
  messages: ChatMessage[]
  dmMessages: DirectMessage[]
  unreadMessageId: string | null
  myId: string
  accountUsername: string
  name: string
  appearanceSettings: AppearanceSettings
  messagesContainerRef: { current: HTMLElement | null }
  unreadDividerRef: { current: HTMLDivElement | null }
  getProfile: (accountId?: string) => MessageProfile | undefined
  editingDmId: string | null
  editingChannelId: string | null
  editDraft: string
  setEditDraft: (value: string) => void
  setEditingDmId: (value: string | null) => void
  saveDmEdit: (message: DirectMessage) => void
  saveChannelEdit: (messageId: string) => void
  cancelEdit: () => void
  renderAttachments: (attachments: MessageAttachment[] | undefined) => ReactNode
  toggleDmReaction: (message: DirectMessage, emoji: string) => void
  toggleChannelReaction: (message: ChatMessage, emoji: string) => void
  setReplyTo: (reply: MessageReply | null) => void
  openMessageMenu: string | null
  setOpenMessageMenu: (value: string | null) => void
  togglePinnedMessage: (message: ChatMessage) => void
  startEditChannel: (message: ChatMessage) => void
  deleteChannelMessage: (message: ChatMessage) => void
  startEditDm: (message: DirectMessage) => void
  deleteDmMessage: (message: DirectMessage) => void
}

export default function MessageHistoryView({
  viewMode, isDmOpen, activeDmUser, channelName, serverUrl, messages, dmMessages,
  unreadMessageId, myId, accountUsername, name, appearanceSettings, messagesContainerRef,
  unreadDividerRef, getProfile, editingDmId, editingChannelId, editDraft, setEditDraft,
  setEditingDmId, saveDmEdit, saveChannelEdit, cancelEdit, renderAttachments,
  toggleDmReaction, toggleChannelReaction, setReplyTo, openMessageMenu, setOpenMessageMenu,
  togglePinnedMessage, startEditChannel, deleteChannelMessage, startEditDm, deleteDmMessage
}: Props) {
  return (
          <section className="messages" ref={messagesContainerRef}>
          {viewMode === 'whatsNew' ? (
            <div className="whats-new-home">
              <div className="whats-new-home-hero">
                <img src="/spirit-mascot.svg" alt="Маскот Spirit" />
                <div><span className="whats-new-eyebrow">WELCOME TO SPIRIT</span><h1>Что нового?</h1><p>Добро пожаловать в своё пространство. Здесь собраны последние обновления и важные изменения.</p></div>
                <span className="whats-new-current">1.8.2 Polaris</span>
              </div>
              <article className="whats-new-release whats-new-release-current"><div className="whats-new-release-heading"><span>1.8.2 Polaris</span><b>Новое</b></div><h2>Управление каналами</h2><p>Теперь администратор может создавать и настраивать текстовые каналы, выбирая для них подходящую категорию.</p><ul><li>При создании канала можно сразу выбрать категорию или оставить его без категории.</li><li>Можно изменить название и описание канала.</li><li>Канал можно перенести в другую категорию или убрать из категории.</li><li>Удаление канала по-прежнему требует подтверждения.</li></ul></article>
              <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.13 Vega</span><b>Новое</b></div><h2>Эмодзи стали частью общения</h2><p>Добавили быстрый выбор эмодзи прямо рядом с полем ввода — в каналах и личных сообщениях.</p><ul><li>Панель стандартных эмодзи с добавлением в текст сообщения.</li><li>Отдельные сообщения, состоящие только из эмодзи, отображаются крупнее.</li><li>После выбора эмодзи фокус возвращается в поле ввода: можно сразу продолжить печатать или отправить сообщение клавишей Enter.</li><li>Упростили композер вложений: одна кнопка «плюс» вместо двух одинаковых кнопок прикрепления.</li></ul></article>
              <div className="whats-new-home-grid">
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.12 Vega</span><small>Keyboard Shortcuts</small></div><h3>Горячие клавиши</h3><p>Быстрый переход к поиску, личным сообщениям, каналам и настройкам. Комбинации можно переназначить в настройках Spirit.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.11 Vega</span><small>Interface Customization</small></div><h3>Настройка интерфейса</h3><p>Плотность отображения, размер текста, аватары, время сообщений, группировка и ширина боковой панели — под свой стиль.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.10 Vega</span><small>What's New</small></div><h3>История обновлений на главной</h3><p>Отдельная стартовая страница с важными изменениями Spirit и быстрым доступом по нажатию на логотип.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.9 Vega</span><small>Privacy & Visibility</small></div><h3>Настройки приватности</h3><p>Переключатели видимости онлайн-статуса, пользовательского статуса и информации «О себе».</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.8 Vega</span><small>Interface Polish</small></div><h3>Полировка интерфейса</h3><p>Улучшены состояния фокуса и отключённых элементов, полосы прокрутки и поддержка уменьшения анимации.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.7 Vega</span><small>Spirit Identity</small></div><h3>Собственный образ Spirit</h3><p>Фирменный космический маскот и обновлённый логотип в основных частях приложения.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.6 Vega</span><small>About the App</small></div><h3>О приложении</h3><p>Отдельная страница с описанием Spirit, назначением и номером версии.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.5 Vega</span><small>User Cards</small></div><h3>Карточки пользователей</h3><p>Карточки участников, постоянное имя аккаунта и отдельный серверный ник.</p></article>
                <article className="whats-new-release"><div className="whats-new-release-heading"><span>1.7.4 Vega</span><small>Themes</small></div><h3>Темы оформления</h3><p>Светлая и тёмная темы, готовые цветовые акценты и выбор собственного цвета.</p></article>
              </div>
              <div className="whats-new-home-footer"><span>Последние изменения и новые возможности Spirit — в одном месте.</span></div>
            </div>
          ) : isDmOpen ? (
            <>
              <div className="channel-intro">
                <AvatarImage serverUrl={serverUrl}
                url={activeDmUser?.avatarUrl}
                token={localStorage.getItem('spirit-token') || ''}
                fallback={activeDmUser?.name || '?'}
                className="avatar"
                style={{ width: 58, height: 58, fontSize: 25 }}
              />

                <h2>{activeDmUser?.name}</h2>
                {activeDmUser?.serverName && activeDmUser.serverName !== activeDmUser.name && <p>Ник на сервере: {activeDmUser.serverName}</p>}
                <p>Это начало вашей личной переписки.</p>

                <div className="intro-line">
                  <span /> ЛИЧНЫЙ ДИАЛОГ <span />
                </div>
              </div>

              <DirectMessageTimeline
                messages={dmMessages}
                myId={myId}
                accountUsername={accountUsername}
                name={name}
                serverUrl={serverUrl}
                appearanceSettings={appearanceSettings}
                unreadDividerRef={unreadDividerRef}
                getProfile={getProfile}
                editingDmId={editingDmId}
                editDraft={editDraft}
                setEditDraft={setEditDraft}
                setEditingDmId={setEditingDmId}
                saveDmEdit={saveDmEdit}
                renderAttachments={renderAttachments}
                toggleDmReaction={toggleDmReaction}
                setReplyTo={setReplyTo}
                openMessageMenu={openMessageMenu}
                setOpenMessageMenu={setOpenMessageMenu}
                startEditDm={startEditDm}
                deleteDmMessage={deleteDmMessage}
              />
            </>
          ) : viewMode === 'dms' ? (
            <div className="channel-intro">
              <div className="intro-symbol">
                <MessageCircle size={27} />
              </div>
              <h2>Личные сообщения</h2>
              <p>Выбери участника слева, чтобы начать переписку.</p>
              <div className="intro-line">
                <span /> ТВОИ ЛИЧНЫЕ ДИАЛОГИ <span />
              </div>
            </div>
          ) : (
            <>
              <div className="channel-intro">
                <div className="intro-symbol">
                  <Hash size={27} />
                </div>
                <h2>Добро пожаловать в #{channelName}!</h2>
                <p>Это начало вашей истории. Напиши первое сообщение.</p>
                <div className="intro-line">
                  <span /> SPIRIT COMMUNITY <span />
                </div>
              </div>

              <ChannelMessageTimeline
                messages={messages}
                unreadMessageId={unreadMessageId}
                myId={myId}
                serverUrl={serverUrl}
                appearanceSettings={appearanceSettings}
                unreadDividerRef={unreadDividerRef}
                getProfile={getProfile}
                editingChannelId={editingChannelId}
                editDraft={editDraft}
                setEditDraft={setEditDraft}
                saveChannelEdit={saveChannelEdit}
                cancelEdit={cancelEdit}
                renderAttachments={renderAttachments}
                toggleChannelReaction={toggleChannelReaction}
                setReplyTo={setReplyTo}
                openMessageMenu={openMessageMenu}
                setOpenMessageMenu={setOpenMessageMenu}
                togglePinnedMessage={togglePinnedMessage}
                startEditChannel={startEditChannel}
                deleteChannelMessage={deleteChannelMessage}
              />
            </>
          )}
    </section>
  )
}
