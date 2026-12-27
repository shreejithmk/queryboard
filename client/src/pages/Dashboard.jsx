import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../useAuth.js'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [workspaces, setWorkspaces] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  useEffect(() => {
    let cancelled = false

    api('/workspaces')
      .then((data) => {
        if (!cancelled) setWorkspaces(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    setCreateError('')

    const trimmed = name.trim()
    if (!trimmed) {
      setCreateError('Enter a workspace name')
      return
    }

    setCreating(true)
    try {
      const created = await api('/workspaces', {
        method: 'POST',
        body: { name: trimmed },
      })
      setWorkspaces((prev) => [created, ...prev])
      setName('')
    } catch (err) {
      setCreateError(err.message)
    } finally {
      setCreating(false)
    }
  }

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <div className="card wide">
      <div className="header-row">
        <div>
          <h1>Workspaces</h1>
          <p className="subtitle">Welcome, {user.display_name || user.email}</p>
        </div>
        <button className="secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <form className="inline-form" onSubmit={handleCreate}>
        <input
          type="text"
          placeholder="New workspace name"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={creating}>
          {creating ? 'Creating...' : 'Create'}
        </button>
      </form>
      {createError && <p className="error">{createError}</p>}

      {loading && <p className="empty">Loading workspaces...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && workspaces.length === 0 && (
        <p className="empty">No workspaces yet. Create your first one above.</p>
      )}

      <ul className="workspace-list">
        {workspaces.map((w) => (
          <li key={w.id}>
            <Link to={`/workspaces/${w.id}`}>{w.name}</Link>
            <span className="badge">{w.role}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}