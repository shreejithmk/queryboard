const TITLES_BY_CODE = {
  '42601': 'Syntax error',
  '42P01': 'Table not found',
  '42703': 'Column not found',
  '42883': 'Function not found',
  '22012': 'Division by zero',
  '25006': 'Read-only queries only',
}

function getTitle(error) {
  if (error.status === 408) return 'Query timed out'
  if (error.code && TITLES_BY_CODE[error.code]) return TITLES_BY_CODE[error.code]
  if (error.code) return 'Query failed'
  return "Can't run this query"
}

// Turn Postgres's character position (counting from 1) into a line and column.
function locate(sql, position) {
  const safePosition = Math.min(Math.max(position, 1), sql.length + 1)
  const lines = sql.slice(0, safePosition - 1).split('\n')
  return { line: lines.length, column: lines[lines.length - 1].length + 1 }
}

export default function ErrorPanel({ error, sql = '' }) {
  const location = error.position ? locate(sql, error.position) : null
  const lineText = location ? sql.split('\n')[location.line - 1] : ''

  return (
    <div className="error-panel" role="alert">
      <p className="error-title">{getTitle(error)}</p>
      <p className="error-message">{error.message}</p>

      {location && (
        <>
          <p className="error-location">
            Line {location.line}, column {location.column}
          </p>
          <pre className="error-snippet">
            {lineText}
            {'\n'}
            {' '.repeat(location.column - 1)}^
          </pre>
        </>
      )}

      {error.hint && <p className="error-hint">Hint: {error.hint}</p>}
    </div>
  )
}