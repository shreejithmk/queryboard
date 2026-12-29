import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { sql as sqlLanguage, PostgreSQL } from '@codemirror/lang-sql'
import { githubLight, githubDark } from '@uiw/codemirror-theme-github'
import { api } from '../api.js'
import { useColorScheme } from '../useColorScheme.js'

const STARTER_SQL = `-- Write your SQL here
SELECT name, department, salary
FROM sample.employees
WHERE salary > 50000
ORDER BY salary DESC;
`

// Created once, so the editor isn't rebuilt on every render.
const SQL_EXTENSIONS = [
  sqlLanguage({ dialect: PostgreSQL, upperCaseKeywords: true }),
]

export default function WorkspacePage() {
  const { id } = useParams()
  const scheme = useColorScheme()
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

      <div className="header-row">
        <div>
          <h1>{workspace.name}</h1>
          <p className="subtitle">
            Your role: <span className="badge">{workspace.role}</span>
          </p>
        </div>
        <button
          type="button"
          disabled
          title="Running queries arrives in Week 4"
        >
          Run
        </button>
      </div>

      <div className="editor-box">
        <CodeMirror
          value={sql}
          height="320px"
          theme={scheme === 'dark' ? githubDark : githubLight}
          extensions={SQL_EXTENSIONS}
          onChange={(value) => setSql(value)}
        />
      </div>

      <p className="editor-status">
        {sql.split('\n').length} lines · {sql.length} characters
      </p>

      <section className="results-panel">
        <h2>Results</h2>
        <p className="empty">Run a query to see results here.</p>
      </section>
    </div>
  )
}