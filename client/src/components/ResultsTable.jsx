const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/

function isNumeric(value) {
  return (
    typeof value === 'number' ||
    (typeof value === 'string' && NUMERIC_PATTERN.test(value))
  )
}

function formatCell(value) {
  if (value === null || value === undefined) {
    return <span className="null-value">NULL</span>
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value)
}

function cellTitle(value) {
  if (value === null || value === undefined) return undefined
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export default function ResultsTable({
  columns,
  rows,
  truncated = false,
  durationMs,
}) {
  if (columns.length === 0) {
    return (
      <p className="empty">
        Statement ran successfully. It returned no result set.
      </p>
    )
  }

  // A column is "numeric" when every non-null value looks like a number.
  // Postgres sends NUMERIC and BIGINT as text, so strings are checked too.
  const numericColumns = columns.map((_, index) => {
    const values = rows
      .map((row) => row[index])
      .filter((value) => value !== null && value !== undefined)
    return values.length > 0 && values.every(isNumeric)
  })

  const rowLabel = rows.length === 1 ? 'row' : 'rows'

  return (
    <div>
      <p className="results-meta">
        {rows.length} {rowLabel}
        {durationMs !== undefined && ` · ${durationMs} ms`}
      </p>

      {truncated && (
        <p className="results-notice">
          Showing the first {rows.length} rows. Add a WHERE clause or a LIMIT
          to narrow the query.
        </p>
      )}

      <div className="table-scroll">
        <table className="results-table">
          <thead>
            <tr>
              {columns.map((name, index) => (
                <th key={index} className={numericColumns[index] ? 'num' : undefined}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="empty-row">
                  No rows returned
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((value, colIndex) => (
                    <td
                      key={colIndex}
                      className={numericColumns[colIndex] ? 'num' : undefined}
                      title={cellTitle(value)}
                    >
                      {formatCell(value)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}