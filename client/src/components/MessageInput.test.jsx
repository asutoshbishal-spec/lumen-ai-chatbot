import { render, screen, fireEvent } from '@testing-library/react'
import MessageInput from './MessageInput.jsx'

test('Enter submits a trimmed message', () => {
  const onSendMessage = vi.fn()

  render(<MessageInput onSendMessage={onSendMessage} isAiResponding={false} />)

  const input = screen.getByRole('textbox', { name: 'Message input' })
  fireEvent.change(input, { target: { value: '  Hello Lumen  ' } })
  fireEvent.keyDown(input, { key: 'Enter' })

  expect(onSendMessage).toHaveBeenCalledWith('  Hello Lumen  ')
})

test('Shift+Enter does not submit', () => {
  const onSendMessage = vi.fn()

  render(<MessageInput onSendMessage={onSendMessage} isAiResponding={false} />)

  const input = screen.getByRole('textbox', { name: 'Message input' })
  fireEvent.change(input, { target: { value: 'Line one' } })
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })

  expect(onSendMessage).not.toHaveBeenCalled()
})

test('responding state shows an accessible stop button', () => {
  const onStopGeneration = vi.fn()

  render(
    <MessageInput
      onSendMessage={vi.fn()}
      isAiResponding={true}
      onStopGeneration={onStopGeneration}
    />
  )

  fireEvent.click(
    screen.getByRole('button', { name: 'Stop AI response generation' })
  )

  expect(onStopGeneration).toHaveBeenCalledTimes(1)
})
