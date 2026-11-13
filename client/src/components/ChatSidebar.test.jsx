import { render, screen, fireEvent } from '@testing-library/react'
import ChatSidebar from './ChatSidebar.jsx'

const conversations = [
  {
    id: 'conv-1',
    title: 'Today chat',
    created_at: new Date().toISOString(),
  },
  {
    id: 'conv-2',
    title: 'Older chat',
    created_at: '2020-01-01T00:00:00.000Z',
  },
]

const renderSidebar = (props = {}) => {
  const onSelectConversation = vi.fn()
  const onDeleteConversation = vi.fn()

  render(
    <ChatSidebar
      conversations={conversations}
      selectedConversation={conversations[0]}
      onSelectConversation={onSelectConversation}
      onDeleteConversation={onDeleteConversation}
      user={{ email: 'user@example.com' }}
      width={280}
      onResizeStart={vi.fn()}
      onResizeKeyDown={vi.fn()}
      {...props}
    />
  )

  return { onSelectConversation, onDeleteConversation }
}

test('conversation select and delete controls are separate buttons', () => {
  const { onSelectConversation, onDeleteConversation } = renderSidebar()

  const selectButton = screen.getByRole('button', { name: 'Today chat' })
  const deleteButton = screen.getByRole('button', {
    name: 'Delete conversation Today chat',
  })

  expect(selectButton.querySelector('button')).toBeNull()
  expect(deleteButton.closest('.conversation-item')).toBe(
    selectButton.closest('.conversation-item')
  )

  fireEvent.click(deleteButton)
  expect(onDeleteConversation).toHaveBeenCalledWith('conv-1')
  expect(onSelectConversation).not.toHaveBeenCalled()

  fireEvent.click(selectButton)
  expect(onSelectConversation).toHaveBeenCalledWith(conversations[0])
})

test('sidebar search filters conversation titles', () => {
  renderSidebar()

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations' }), {
    target: { value: 'older' },
  })

  expect(screen.queryByRole('button', { name: 'Today chat' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Older chat' })).toBeInTheDocument()
})
