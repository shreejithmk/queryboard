import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { keymap } from '@codemirror/view'
import { Prec } from '@codemirror/state'
import { sql as sqlLanguage, PostgreSQL } from '@codemirror/lang-sql'
import { githubLight, githubDark } from '@uiw/codemirror-theme-github'
import { api } from '../api.js'
import { useAuth } from '../useAuth.js'
import { useColorScheme } from '../useColorScheme.js'
import ResultsTable from '../components/ResultsTable.jsx'
import ErrorPanel from '../components/ErrorPanel.jsx'

const STARTER_SQL = `-- Write your SQL here
SELECT name, department, salary
FROM sample.employees
WHERE salary > 50000
ORDER BY salary DESC;
`

export default function WorkspacePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const scheme = useColorScheme()

  const [workspace, setWorkspace] = useState(null)
  const [error, setError] = useState('')
  const [sql, setSql] = useState(STARTER_SQL)
  const [running, setRunning] = useState(false)
  const [outcome, setOutcome] = useState(null)

  const inFlight = useRef(false)
  const runRef = useRef(() => {})

  async function runQuery() {
    if (inFlight.current || sql.trim() === '') return

    inFlight.current = true
    setRunning(true)
    const submittedSql = sql

    try {
      const data = await api('/query/run', {
        method: 'POST',
        body: { workspaceId: id, sql: submittedSql },
      })
      setOutcome({ kind: 'result', data })
    } catch (err) {
      if (err.status === 401) {
        logout()
        navigate('/login')
        return
      }
      setOutcome({
        kind: 'error',
        sql: submittedSql,
        error: {
          message: err.status
            ? err.message
            : 'Could not reach the server. Is the API running?',
          status: err.status,
          code: err.data?.code,
          position: err.data?.position,
          hint: err.data?.hint,
        },
      })
    } finally {
      inFlight.current = false
      setRunning(false)
    }
  }

  // Keep the keyboard shortcut pointing at the latest version of runQuery.
  useEffect(() => {
    runRef.current = runQuery
  })

  // Created once. Mod-Enter is Ctrl+Enter on Windows and Linux, Cmd+Enter on Mac.
  const extensions = useMemo(
    () => [
      sqlLanguage({ dialect: PostgreSQL, upperCaseKeywords: true }),
      Prec.highest(
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              runRef.current()
              return true
            },
          },
        ])
      ),
    ],
    []
  )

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

  let panel
  if (running) {
    panel = <p className="empty">Running query...</p>
  } else if (!outcome) {
    panel = <p className="empty">Run a query to see results here.</p>
  } else if (outcome.kind === 'error') {
    panel = <ErrorPanel error={outcome.error} sql={outcome.sql} />
  } else {
    panel = (
      <ResultsTable
        columns={outcome.data.columns}
        rows={outcome.data.rows}
        truncated={outcome.data.truncated}
        durationMs={outcome.data.durationMs}
      />
    )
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
          onClick={runQuery}
          disabled={running || sql.trim() === ''}
          title="Run query (Ctrl+Enter)"
        >
          {running ? 'Running...' : 'Run'}
        </button>
      </div>

      <div className="editor-box">
        <CodeMirror
          value={sql}
          height="320px"
          theme={scheme === 'dark' ? githubDark : githubLight}
          extensions={extensions}
          onChange={(value) => setSql(value)}
        />
      </div>

      <p className="editor-status">
        {sql.split('\n').length} lines · {sql.length} characters · Ctrl+Enter to run
      </p>

      <section className="results-panel">
        <h2>Results</h2>
        {panel}
      </section>
    </div>
  )
}