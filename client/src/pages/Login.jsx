import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const Login = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login(email.trim(), password)
      navigate('/chat')
    } catch (err) {
      setError(err.message || 'Unable to log in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container login-page">

      {/* Branding section */}
      <div className="auth-brand-panel">
        <div className="auth-brand">
          <div className="auth-brand-logo">L</div>
          <span>Lumen AI</span>
        </div>

        <div className="auth-brand-content">
          <p className="auth-eyebrow">YOUR AI WORKSPACE</p>
          <h1>Think smarter.<br />Create more.</h1>
          <p>
            Your personal AI workspace for exploring ideas,
            solving problems and bringing your creativity to life.
          </p>
        </div>

       <div className="auth-brand-footer">
  <span>Intelligent conversations. Endless possibilities.</span>
  <span className="developer-credit">Developed by Ash</span>
</div>
      </div>

      {/* Login form section */}
      <div className="auth-form-panel">
        <div className="auth-box login-box">

          <div className="auth-heading">
            <h2>Welcome back</h2>
            <p>Sign in to continue to your Lumen AI workspace.</p>
          </div>

          {error && (
            <div className="error auth-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>

            <div className="form-group">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <div className="password-label-row">
                <label htmlFor="login-password">Password</label>
                <Link to="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              <div className="password-input-wrapper">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="auth-btn"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>

          </form>

          <div className="auth-divider">
            <span>New to Lumen AI?</span>
          </div>

          <p className="auth-link">
            Don't have an account? <Link to="/signup">Create account</Link>
          </p>

        </div>
      </div>

    </div>
  )
}

export default Login