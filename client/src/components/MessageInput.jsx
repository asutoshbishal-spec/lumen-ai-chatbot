import { useState, useRef, useEffect } from 'react'

const MessageInput = ({ onSendMessage, isAiResponding, onStopGeneration }) => {
  const [message, setMessage] = useState('')
  const textareaRef = useRef(null)

  const autoResize = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px'
    }
  }

  useEffect(() => {
    autoResize()
  }, [message])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (message.trim() && !isAiResponding) {
      onSendMessage(message)
      setMessage('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleStop = () => {
    if (onStopGeneration) {
      onStopGeneration()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="message-input">
      <div className="message-input-wrapper">
        <textarea
          ref={textareaRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Enter to send, Shift+Enter for new line)"
          className="message-input-field"
          rows={1}
          maxLength={8000}
          disabled={isAiResponding}
          aria-label="Message input"
        />
        {isAiResponding ? (
          <button
            type="button"
            onClick={handleStop}
            className="stop-btn"
            title="Stop generation"
            aria-label="Stop AI response generation"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="send-btn"
            disabled={!message.trim()}
            title="Send message"
            aria-label="Send message"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="22" y1="2" x2="11" y2="13"></line>
              <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>
          </button>
        )}
      </div>
    </form>
  )
}

export default MessageInput
