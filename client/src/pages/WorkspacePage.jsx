import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { api } from '../api.js'

const STARTER_SQL = '-- Write your SQL here\nSELECT 1;\n'

export default function WorkspacePage() {
  const { id } = useParams()
  const [workspace, setWorkspace] = useState(null)
  const [error, setError] = useState('')
  const [sql, setSql] = useState(STARTER_SQL)

  useEffect(() => {
    let cancelled = false

    api(`/workspaces/${id}`)
      .then((data) => {
        if (!cancelled) setWorkspace(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  if (error) {
    return (
      <div className="card">
        <h1>Oops</h1>
        <p className="error">{error}</p>
        <p className="footer">
          <Link to="/dashboard">Back to workspaces</Link>
        </p>
      </div>
    )
  }

  if (!workspace) {
    return <p>Loading workspace...</p>
  }

  return (
    <div className="card editor-card">
      <p className="back-link">
        <Link to="/dashboard">← All workspaces</Link>
      </p>

      <h1>{workspace.name}</h1>
      <p className="subtitle">Your role: {workspace.role}</p>

      <div className="editor-box">
        <CodeMirror
          value={sql}
          height="320px"
          theme="light"
          onChange={(value) => setSql(value)}
        />
      </div>

      <p className="editor-status">
        {sql.split('\n').length} lines · {sql.length} characters
      </p>
    </div>
  )
}