
import { useMemo, useState } from 'react'

const getDateGroup = (createdAt) => {
  const date = new Date(createdAt)

  if (Number.isNaN(date.getTime())) return 'Older'

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const conversationDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  )

  const daysAgo = Math.floor(
    (today.getTime() - conversationDate.getTime()) / 86400000
  )

  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  if (daysAgo >= 2 && daysAgo <= 7) return 'Previous 7 Days'

  return 'Older'
}

const ChatSidebar = ({
  conversations = [],
  selectedConversation,
  onSelectConversation,
  onDeleteConversation,
  user,
  isCollapsed = false,
  isMobileOpen = false,
  width = 280,
  onResizeStart,
  onResizeKeyDown,
  isResizing = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('')

  const groupedConversations = useMemo(() => {
    const filtered = conversations.filter((conversation) =>
      (conversation.title || 'New Chat')
        .toLowerCase()
        .includes(searchTerm.trim().toLowerCase())
    )

    const groups = [
      { title: 'Today', items: [] },
      { title: 'Yesterday', items: [] },
      { title: 'Previous 7 Days', items: [] },
      { title: 'Older', items: [] },
    ]

    filtered.forEach((conversation) => {
      const groupName = getDateGroup(conversation.created_at)
      const group = groups.find((item) => item.title === groupName)

      group?.items.push(conversation)
    })

    return groups.filter((group) => group.items.length > 0)
  }, [conversations, searchTerm])

  const hasConversations = conversations.length > 0
  const hasSearchResults = groupedConversations.length > 0

  const getUserName = () => {
    // Try to get name from user metadata first
    if (user?.user_metadata?.name) {
      return user.user_metadata.name
    }
    // Try to get from email
    if (user?.email) {
      return user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1)
    }
    return 'User'
  }

  const handleDeleteConversation = (e, conversationId) => {
    e.stopPropagation()
    if (onDeleteConversation) {
      onDeleteConversation(conversationId)
    }
  }

  return (
    <aside
      className={`chat-sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''} ${isResizing ? 'resizing' : ''}`}
      style={{ width: isCollapsed ? 0 : width }}
      aria-label="Conversation sidebar"
    >
      <div className="sidebar-header">
        <div className="sidebar-logo">L</div>
        <div className="sidebar-brand">
          <h2>Lumen</h2>
          <span className="sidebar-subtitle">Your Local AI Assistant</span>
        </div>
      </div>

      <div className="sidebar-search">
        <span className="search-icon" aria-hidden="true">
          ⌕
        </span>
        <input
          type="search"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Search conversations"
        />
      </div>

      <div className="conversations-list">
        {!hasConversations ? (
          <div className="sidebar-empty">
            <p>No conversations yet</p>
          </div>
        ) : !hasSearchResults ? (
          <div className="sidebar-empty">
            <p>No matching conversations</p>
          </div>
        ) : (
          groupedConversations.map((group) => (
            <section className="conversation-group" key={group.title}>
              <h3 className="conversation-group-title">
                {group.title}
              </h3>

              {group.items.map((conversation) => {
                const isActive =
                  selectedConversation?.id === conversation.id

                return (
                  <div
                    key={conversation.id}
                    className={`conversation-item ${
                      isActive ? 'active' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="conversation-select-btn"
                      title={conversation.title || 'New Chat'}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => onSelectConversation(conversation)}
                    >
                      <span className="conversation-item-title">
                        {conversation.title || 'New Chat'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="conversation-delete-btn"
                      onClick={(e) => handleDeleteConversation(e, conversation.id)}
                      title="Delete conversation"
                      aria-label={`Delete conversation ${conversation.title || 'New Chat'}`}
                    >
                      ✕
                    </button>
                  </div>
                )
              })}
            </section>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="user-avatar">
            {getUserName().charAt(0)}
          </div>
          <div className="user-info">
            <div className="user-name">{getUserName()}</div>
            <div className="user-email">{user?.email || ''}</div>
          </div>
        </div>
      </div>

      {!isCollapsed && (
        <div
          className="sidebar-resize-handle"
          onMouseDown={onResizeStart}
          onKeyDown={onResizeKeyDown}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={240}
          aria-valuemax={420}
          aria-valuenow={Math.round(width)}
          aria-valuetext={`${Math.round(width)} pixels`}
          tabIndex={0}
          title="Drag or use arrow keys to resize sidebar"
        />
      )}
    </aside>
  )
}

export default ChatSidebar
