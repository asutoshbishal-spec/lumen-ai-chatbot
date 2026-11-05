import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { useState } from 'react'

const ChatWindow = ({ messages, user, onFeatureSelect, isAiResponding, chatWindowRef }) => {
  const [copiedCode, setCopiedCode] = useState(null)

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good Morning'
    if (hour < 18) return 'Good Afternoon'
    return 'Good Evening'
  }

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

  const handleFeatureClick = (feature) => {
    if (onFeatureSelect) {
      onFeatureSelect(feature)
    }
  }

  const handleCopyCode = (code, language) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(`${language}-${code.slice(0, 20)}`)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const handleCopyMessage = (content) => {
    navigator.clipboard.writeText(content)
  }

  return (
    <div className="chat-window" ref={chatWindowRef}>
      <div className="chat-window-inner">
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="greeting-section">
              <h1 className="greeting-text">
                {getGreeting()}, {getUserName()}
              </h1>
              <p className="greeting-subtitle">How Can I Assist You Today?</p>
            </div>
            <div className="action-buttons">
              <button
                type="button"
                className="action-btn"
                onClick={() => handleFeatureClick('reasoning')}
              >
                <span className="action-icon">🧠</span>
                <span>Reasoning</span>
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => handleFeatureClick('create-image')}
              >
                <span className="action-icon">🎨</span>
                <span>Create Image</span>
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => handleFeatureClick('deep-research')}
              >
                <span className="action-icon">🔬</span>
                <span>Deep Research</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => (
              <div key={index} className={`message ${msg.role}`}>
                <div className="message-content">
                  {msg.role === 'assistant' ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ node, inline, className, children, ...props }) {
                          const match = /language-(\w+)/.exec(className || '')
                          const language = match ? match[1] : ''
                          const codeString = String(children).replace(/\n$/, '')

                          if (!inline && match) {
                            return (
                              <div className="code-block-wrapper">
                                <div className="code-block-header">
                                  <span className="code-language">{language}</span>
                                  <button
                                    className="copy-code-btn"
                                    onClick={() => handleCopyCode(codeString, language)}
                                    title="Copy code"
                                  >
                                    {copiedCode === `${language}-${codeString.slice(0, 20)}` ? 'Copied!' : 'Copy'}
                                  </button>
                                </div>
                                <SyntaxHighlighter
                                  style={vscDarkPlus}
                                  language={language}
                                  PreTag="div"
                                  className="code-block"
                                  {...props}
                                >
                                  {codeString}
                                </SyntaxHighlighter>
                              </div>
                            )
                          }
                          return (
                            <code className={className} {...props}>
                              {children}
                            </code>
                          )
                        },
                        a({ children, href, ...props }) {
                          return (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="markdown-link"
                              {...props}
                            >
                              {children}
                            </a>
                          )
                        },
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                    msg.content
                  )}
                </div>
                {msg.role === 'assistant' && (
                  <div className="message-actions">
                    <button
                      className="message-action-btn"
                      onClick={() => handleCopyMessage(msg.content)}
                      title="Copy response"
                    >
                      Copy
                    </button>
                  </div>
                )}
              </div>
            ))}
            {isAiResponding && (
              <div className="message assistant">
                <div className="message-content">
                  <div className="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default ChatWindow
