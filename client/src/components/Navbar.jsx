import { useAuth } from '../contexts/AuthContext'

const Navbar = () => {
  const { user, logout } = useAuth()

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <h1>Lumen-your Ai chatbot</h1>
      </div>
      {user && (
        <div className="navbar-user">
          <span>{user.email}</span>
          <button onClick={logout} className="logout-btn">
            Logout
          </button>
        </div>
      )}
    </nav>
  )
}

export default Navbar
