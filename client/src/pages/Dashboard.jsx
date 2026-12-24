import { useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <div className="card">
      <h1>Dashboard</h1>
      <p className="subtitle">Welcome, {user.display_name || user.email}</p>
      <p>Your workspaces will appear here.</p>
      <button onClick={handleLogout}>Log out</button>
    </div>
  )
}