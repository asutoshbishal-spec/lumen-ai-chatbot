import { render, screen } from '@testing-library/react'
import ChatWindow from './ChatWindow.jsx'

const user = { email: 'user@example.com' }

test('renders markdown assistant messages and copy action', () => {
  render(
    <ChatWindow
      messages={[
        { role: 'user', content: 'What is Lumen?' },
        { role: 'assistant', content: 'Lumen is **your local AI assistant**.' },
      ]}
      user={user}
      isAiResponding={false}
    />
  )

  expect(screen.getByText('What is Lumen?')).toBeInTheDocument()
  expect(screen.getByText('your local AI assistant')).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Copy response' })
  ).toBeInTheDocument()
})

test('shows an accessible typing indicator while AI is responding', () => {
  render(
    <ChatWindow
      messages={[{ role: 'user', content: 'Hello' }]}
      user={user}
      isAiResponding={true}
    />
  )

  expect(screen.getByLabelText('AI is responding')).toBeInTheDocument()
})
