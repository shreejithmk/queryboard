import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { sql as sqlLanguage, PostgreSQL } from '@codemirror/lang-sql'
import { githubLight, githubDark } from '@uiw/codemirror-theme-github'
import { api } from '../api.js'
import { useColorScheme } from '../useColorScheme.js'
import ResultsTable from '../components/ResultsTable.jsx'
import ErrorPanel from '../components/ErrorPanel.jsx'
import { DEMO_RESULTS, DEMO_ERRORS } from '../demoResults.js'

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
  const [demoKey, setDemoKey] = useState('normal') // TEMPORARY until Day 26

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

  const demoResult = DEMO_RESULTS[demoKey]
  const demoError = DEMO_ERRORS[demoKey]

  let panel
  if (demoError) {
    panel = <ErrorPanel error={demoError.error} sql={demoError.sql} />
  } else if (demoResult) {
    panel = (
      <ResultsTable
        columns={demoResult.columns}
        rows={demoResult.rows}
        truncated={demoResult.truncated}
        durationMs={demoResult.durationMs}
      />
    )
  } else {
    panel = <p className="empty">Run a query to see results here.</p>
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
          title="Running queries arrives on Day 26"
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
        <div className="results-header">
          <h2>Results</h2>
          <label className="demo-picker">
            Demo data (temporary)
            <select
              value={demoKey}
              onChange={(e) => setDemoKey(e.target.value)}
            >
              <option value="none">Before running a query</option>
              <optgroup label="Results">
                <option value="normal">Sample rows</option>
                <option value="empty">No rows</option>
                <option value="truncated">More than 500 rows</option>
                <option value="noResultSet">No result set</option>
              </optgroup>
              <optgroup label="Errors">
                <option value="syntax">Syntax error</option>
                <option value="table">Unknown table (second line)</option>
                <option value="column">Unknown column (with hint)</option>
                <option value="readOnly">Blocked write</option>
                <option value="timeout">Timeout</option>
                <option value="validation">Two statements</option>
              </optgroup>
            </select>
          </label>
        </div>

        {panel}
      </section>
    </div>
  )
}