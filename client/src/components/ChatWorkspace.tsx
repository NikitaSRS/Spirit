import type { DragEvent, Dispatch, SetStateAction } from 'react'
import { Hash, Paperclip, Search, Users, Sparkles, MessageCircle, CircleHelp } from 'lucide-react'
import MessageHistoryView from './MessageHistoryView.js'
import MessageComposer from './MessageComposer.js'
import ConversationModals from './ConversationModals.js'
import SearchModals from './SearchModals.js'
import MembersPanel from './MembersPanel.js'

type Props =
  Omit<Parameters<typeof MessageHistoryView>[0], 'serverUrl' | 'unreadMessageId'> &
  Omit<Parameters<typeof MessageComposer>[0], 'serverUrl' | 'token' | 'onDmDraftChange' | 'onSendChannel' | 'onSendDm' | 'onUploadFiles' | 'onAddChannelSticker' | 'onSearchGifs' | 'onLoadSavedGifs' | 'onSelectGif' | 'onToggleGifFavorite' | 'onSelectSavedGif' | 'onRemoveSavedGif' | 'onLoadStickers' | 'onSendSticker' | 'onDeleteSticker'> &
  Omit<Parameters<typeof ConversationModals>[0], 'serverUrl' | 'token' | 'onOpenPinned'> &
  Omit<Parameters<typeof SearchModals>[0], never> &
  Omit<Parameters<typeof MembersPanel>[0], 'serverUrl' | 'token' | 'onSelectUser' | 'onReloadUsers'> & {
    SERVER_URL: string
    handleDragEnter: (event: DragEvent<HTMLElement>) => void
    handleDragOver: (event: DragEvent<HTMLElement>) => void
    handleDragLeave: (event: DragEvent<HTMLElement>) => void
    handleFileDrop: (event: DragEvent<HTMLElement>) => void
    isDragActive: boolean
    currentTitle: string
    isOtherTyping: boolean
    connected: boolean
    unreadChannelMessageId: Parameters<typeof MessageHistoryView>[0]['unreadMessageId']
    openPinnedMessage: Parameters<typeof ConversationModals>[0]['onOpenPinned']
    handleDmDraftChange: Parameters<typeof MessageComposer>[0]['onDmDraftChange']
    send: Parameters<typeof MessageComposer>[0]['onSendChannel']
    sendDm: Parameters<typeof MessageComposer>[0]['onSendDm']
    uploadSelectedFiles: Parameters<typeof MessageComposer>[0]['onUploadFiles']
    addChannelSticker: Parameters<typeof MessageComposer>[0]['onAddChannelSticker']
    searchGifs: Parameters<typeof MessageComposer>[0]['onSearchGifs']
    loadSavedGifs: Parameters<typeof MessageComposer>[0]['onLoadSavedGifs']
    selectGif: Parameters<typeof MessageComposer>[0]['onSelectGif']
    toggleSearchGifFavorite: Parameters<typeof MessageComposer>[0]['onToggleGifFavorite']
    selectSavedGif: Parameters<typeof MessageComposer>[0]['onSelectSavedGif']
    removeSavedGif: Parameters<typeof MessageComposer>[0]['onRemoveSavedGif']
    loadChannelStickers: (channelId: string) => void | Promise<void>
    sendChannelSticker: Parameters<typeof MessageComposer>[0]['onSendSticker']
    deleteChannelSticker: Parameters<typeof MessageComposer>[0]['onDeleteSticker']
    setShowPinnedMessages: Dispatch<SetStateAction<boolean>>
    setDmSearchQuery: (value: string) => void
    setDmSearchAuthor: (value: string) => void
    setDmSearchDateFrom: (value: string) => void
    setDmSearchDateTo: (value: string) => void
    setDmSearchResults: (value: Parameters<typeof SearchModals>[0]['dmSearchResults']) => void
    setDmSearchError: (value: string) => void
    setShowMembers: Dispatch<SetStateAction<boolean>>
    activeChannel: string
    setSelectedUserCard: (user: Parameters<typeof MembersPanel>[0]['dmUsers'][number]) => void
    loadDmUsers: () => void | Promise<void>
  }

// The workspace receives the already-connected application state and callbacks.
export default function ChatWorkspace(props: Props) {
  const {
  SERVER_URL,
  handleDragEnter,
  handleDragOver,
  handleDragLeave,
  handleFileDrop,
  isDragActive,
  viewMode,
  isDmOpen,
  activeDmUser,
  currentTitle,
  isOtherTyping,
  connected,
  setShowPinnedMessages,
  loadAttachmentHistory,
  setShowGlobalSearch,
  setDmSearchQuery,
  setDmSearchAuthor,
  setDmSearchDateFrom,
  setDmSearchDateTo,
  setDmSearchResults,
  setDmSearchError,
  setShowDmSearch,
  showMembers,
  setShowMembers,
  channelName,
  activeChannel,
  messages,
  dmMessages,
  unreadChannelMessageId,
  myId,
  accountUsername,
  name,
  appearanceSettings,
  messagesContainerRef,
  unreadDividerRef,
  getProfile,
  editingDmId,
  editingChannelId,
  editDraft,
  setEditDraft,
  setEditingDmId,
  saveDmEdit,
  saveChannelEdit,
  cancelEdit,
  renderAttachments,
  toggleDmReaction,
  toggleChannelReaction,
  setReplyTo,
  openMessageMenu,
  setOpenMessageMenu,
  togglePinnedMessage,
  openPinnedMessage,
  startEditChannel,
  deleteChannelMessage,
  startEditDm,
  deleteDmMessage,
  draft,
  dmDraft,
  setDmDraft,
  setDraft,
  handleDmDraftChange,
  send,
  sendDm,
  pendingFiles,
  setPendingFiles,
  uploadingFiles,
  uploadSelectedFiles,
  addChannelSticker,
  fileInputRef,
  stickerInputRef,
  composerInputRef,
  replyTo,
  showEmojiPicker,
  setShowEmojiPicker,
  showGifPicker,
  setShowGifPicker,
  showStickerPicker,
  setShowStickerPicker,
  gifTab,
  setGifTab,
  gifQuery,
  setGifQuery,
  gifResults,
  gifLoading,
  savedGifs,
  savedGifsLoading,
  savingGiphyIds,
  searchGifs,
  loadSavedGifs,
  selectGif,
  toggleSearchGifFavorite,
  selectSavedGif,
  removeSavedGif,
  channelStickers,
  stickersLoading,
  stickerUploading,
  loadChannelStickers,
  sendChannelSticker,
  deleteChannelSticker,
  showAttachmentHistory,
  setShowAttachmentHistory,
  attachmentHistoryScope,
  attachmentHistory,
  attachmentHistoryLoading,
  attachmentHistoryError,
  openHistoryAttachment,
  showPinnedMessages,
  onClosePinned,
  imageViewer,
  setImageViewer,
  downloadAttachment,
  showGlobalSearch,
  channels,
  users,
  globalSearchQuery,
  setGlobalSearchQuery,
  globalSearchChannel,
  setGlobalSearchChannel,
  globalSearchAuthor,
  setGlobalSearchAuthor,
  globalSearchDateFrom,
  setGlobalSearchDateFrom,
  globalSearchDateTo,
  setGlobalSearchDateTo,
  globalSearchResults,
  globalSearchLoading,
  globalSearchError,
  runGlobalSearch,
  openSearchResult,
  showDmSearch,
  dmSearchQuery,
  dmSearchAuthor,
  dmSearchDateFrom,
  dmSearchDateTo,
  dmSearchResults,
  dmSearchLoading,
  dmSearchError,
  runDmSearch,
  openDmSearchResult,
  setSelectedUserCard,
  dmUsers,
  dmUsersLoading,
  dmUsersError,
  presenceStatus,
  role,
  avatarUrl,
  customStatus,
  loadDmUsers
  } = props

  return (
    <>
      <main className="chat-area" onDragEnter={handleDragEnter} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleFileDrop}>
        {isDragActive && <div className="file-drop-overlay" aria-live="polite"><div className="file-drop-message"><Paperclip size={25} /><b>Отпустите файлы, чтобы прикрепить</b><span>До 10 файлов на сообщение</span></div></div>}
        <header className="topbar">
          <div className="channel-heading">
            <div className="hash-icon">
              {viewMode === 'whatsNew' ? <Sparkles size={20} /> : isDmOpen ? <MessageCircle size={20} /> : <Hash size={20} />}
            </div>

            <div>
              <b>{currentTitle}</b>
              <small>
                {isDmOpen
                  ? isOtherTyping
                    ? 'Печатает…'
                    : activeDmUser?.presenceStatus === 'dnd'
                      ? 'Не беспокоить'
                      : activeDmUser?.presenceStatus === 'away'
                        ? 'Отошёл'
                        : activeDmUser?.online
                          ? 'В сети'
                          : 'Не в сети'
                  : viewMode === 'dms'
                    ? 'Твои личные переписки'
                    : 'Место, где собираются свои'}
              </small>
            </div>
          </div>

          <div className="top-actions">
            <span className={`connection ${connected ? 'online' : ''}`}>
              <i />
              {connected ? 'Сервер онлайн' : 'Нет соединения'}
            </span>

            {viewMode === 'server' && (
              <>
                <button className="icon-button" title="Закреплённые сообщения" onClick={() => setShowPinnedMessages(true)}>
                  📌
                </button>
                <button className="icon-button" title="История вложений" onClick={() => void loadAttachmentHistory('channels')}>
                  <Paperclip size={18} />
                </button>
                <button className="icon-button" title="Поиск по каналам" onClick={() => setShowGlobalSearch(true)}>
                  <Search size={19} />
                </button>
              </>
            )}
            {isDmOpen && (
              <button className="icon-button" title="История вложений диалога" onClick={() => void loadAttachmentHistory('dms')}>
                <Paperclip size={18} />
              </button>
            )}
            {isDmOpen && (
              <button className="icon-button" title="Поиск в этом диалоге" onClick={() => { setDmSearchQuery(''); setDmSearchAuthor(''); setDmSearchDateFrom(''); setDmSearchDateTo(''); setDmSearchResults([]); setDmSearchError(''); setShowDmSearch(true) }}>
                <Search size={19} />
              </button>
            )}

            <button
              className="icon-button"
              onClick={() => setShowMembers(!showMembers)}
              title="Участники"
            >
              <Users size={19} />
            </button>

            <button className="icon-button" title="Помощь">
              <CircleHelp size={19} />
            </button>
          </div>
        </header>

        <MessageHistoryView
          viewMode={viewMode}
          isDmOpen={isDmOpen}
          activeDmUser={activeDmUser}
          channelName={channelName}
          serverUrl={SERVER_URL}
          messages={messages}
          dmMessages={dmMessages}
          unreadMessageId={unreadChannelMessageId}
          myId={myId}
          accountUsername={accountUsername}
          name={name}
          appearanceSettings={appearanceSettings}
          messagesContainerRef={messagesContainerRef}
          unreadDividerRef={unreadDividerRef}
          getProfile={getProfile}
          editingDmId={editingDmId}
          editingChannelId={editingChannelId}
          editDraft={editDraft}
          setEditDraft={setEditDraft}
          setEditingDmId={setEditingDmId}
          saveDmEdit={saveDmEdit}
          saveChannelEdit={saveChannelEdit}
          cancelEdit={cancelEdit}
          renderAttachments={renderAttachments}
          toggleDmReaction={toggleDmReaction}
          toggleChannelReaction={toggleChannelReaction}
          setReplyTo={setReplyTo}
          openMessageMenu={openMessageMenu}
          setOpenMessageMenu={setOpenMessageMenu}
          togglePinnedMessage={togglePinnedMessage}
          startEditChannel={startEditChannel}
          deleteChannelMessage={deleteChannelMessage}
          startEditDm={startEditDm}
          deleteDmMessage={deleteDmMessage}
        />

        {/* ПОЛЕ ВВОДА */}
        <MessageComposer
          viewMode={viewMode}
          isDmOpen={isDmOpen}
          activeDmUser={activeDmUser}
          channelName={channelName}
          serverUrl={SERVER_URL}
          token={localStorage.getItem('spirit-token') || ''}
          connected={connected}
          draft={draft}
          dmDraft={dmDraft}
          setDmDraft={setDmDraft}
          setDraft={setDraft}
          onDmDraftChange={handleDmDraftChange}
          onSendChannel={send}
          onSendDm={sendDm}
          pendingFiles={pendingFiles}
          setPendingFiles={setPendingFiles}
          uploadingFiles={uploadingFiles}
          onUploadFiles={uploadSelectedFiles}
          onAddChannelSticker={addChannelSticker}
          fileInputRef={fileInputRef}
          stickerInputRef={stickerInputRef}
          composerInputRef={composerInputRef}
          replyTo={replyTo}
          setReplyTo={setReplyTo}
          showEmojiPicker={showEmojiPicker}
          setShowEmojiPicker={setShowEmojiPicker}
          showGifPicker={showGifPicker}
          setShowGifPicker={setShowGifPicker}
          showStickerPicker={showStickerPicker}
          setShowStickerPicker={setShowStickerPicker}
          gifTab={gifTab}
          setGifTab={setGifTab}
          gifQuery={gifQuery}
          setGifQuery={setGifQuery}
          gifResults={gifResults}
          gifLoading={gifLoading}
          savedGifs={savedGifs}
          savedGifsLoading={savedGifsLoading}
          savingGiphyIds={savingGiphyIds}
          onSearchGifs={searchGifs}
          onLoadSavedGifs={loadSavedGifs}
          onSelectGif={selectGif}
          onToggleGifFavorite={toggleSearchGifFavorite}
          onSelectSavedGif={selectSavedGif}
          onRemoveSavedGif={removeSavedGif}
          channelStickers={channelStickers}
          stickersLoading={stickersLoading}
          stickerUploading={stickerUploading}
          onLoadStickers={() => loadChannelStickers(activeChannel)}
          onSendSticker={sendChannelSticker}
          onDeleteSticker={deleteChannelSticker}
        />
        <ConversationModals
          showAttachmentHistory={showAttachmentHistory}
          setShowAttachmentHistory={setShowAttachmentHistory}
          attachmentHistoryScope={attachmentHistoryScope}
          attachmentHistory={attachmentHistory}
          attachmentHistoryLoading={attachmentHistoryLoading}
          attachmentHistoryError={attachmentHistoryError}
          loadAttachmentHistory={loadAttachmentHistory}
          openHistoryAttachment={openHistoryAttachment}
          showPinnedMessages={showPinnedMessages}
          viewMode={viewMode}
          messages={messages}
          channelName={channelName}
          onClosePinned={() => setShowPinnedMessages(false)}
          onOpenPinned={openPinnedMessage}
          imageViewer={imageViewer}
          setImageViewer={setImageViewer}
          downloadAttachment={downloadAttachment}
          serverUrl={SERVER_URL}
          token={localStorage.getItem('spirit-token') || ''}
        />
        <SearchModals
          showGlobalSearch={showGlobalSearch}
          setShowGlobalSearch={setShowGlobalSearch}
          channels={channels}
          users={users}
          myId={myId}
          globalSearchQuery={globalSearchQuery}
          setGlobalSearchQuery={setGlobalSearchQuery}
          globalSearchChannel={globalSearchChannel}
          setGlobalSearchChannel={setGlobalSearchChannel}
          globalSearchAuthor={globalSearchAuthor}
          setGlobalSearchAuthor={setGlobalSearchAuthor}
          globalSearchDateFrom={globalSearchDateFrom}
          setGlobalSearchDateFrom={setGlobalSearchDateFrom}
          globalSearchDateTo={globalSearchDateTo}
          setGlobalSearchDateTo={setGlobalSearchDateTo}
          globalSearchResults={globalSearchResults}
          globalSearchLoading={globalSearchLoading}
          globalSearchError={globalSearchError}
          runGlobalSearch={runGlobalSearch}
          openSearchResult={openSearchResult}
          showDmSearch={showDmSearch}
          setShowDmSearch={setShowDmSearch}
          isDmOpen={isDmOpen}
          activeDmUser={activeDmUser}
          dmSearchQuery={dmSearchQuery}
          setDmSearchQuery={setDmSearchQuery}
          dmSearchAuthor={dmSearchAuthor}
          setDmSearchAuthor={setDmSearchAuthor}
          dmSearchDateFrom={dmSearchDateFrom}
          setDmSearchDateFrom={setDmSearchDateFrom}
          dmSearchDateTo={dmSearchDateTo}
          setDmSearchDateTo={setDmSearchDateTo}
          dmSearchResults={dmSearchResults}
          dmSearchLoading={dmSearchLoading}
          dmSearchError={dmSearchError}
          runDmSearch={runDmSearch}
          openDmSearchResult={openDmSearchResult}
        />

      </main>

      <MembersPanel
        showMembers={showMembers}
        viewMode={viewMode}
        dmUsers={dmUsers}
        dmUsersLoading={dmUsersLoading}
        dmUsersError={dmUsersError}
        users={users}
        presenceStatus={presenceStatus}
        name={name}
        role={role}
        avatarUrl={avatarUrl}
        customStatus={customStatus}
        serverUrl={SERVER_URL}
        token={localStorage.getItem('spirit-token') || ''}
        onSelectUser={setSelectedUserCard}
        onReloadUsers={loadDmUsers}
      />
    </>
  )
}
