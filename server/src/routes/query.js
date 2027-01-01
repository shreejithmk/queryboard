import { Router } from 'express'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.use(requireAuth)

const MAX_ROWS = 500
const MAX_SQL_LENGTH = 10000
const TIMEOUT_MS = Number.parseInt(process.env.QUERY_TIMEOUT_MS, 10) || 5000

router.post('/run', async (req, res) => {
  const { workspaceId, sql } = req.body ?? {}

  if (typeof sql !== 'string' || sql.trim() === '') {
    return res.status(400).json({ error: 'SQL is required' })
  }
  if (sql.length > MAX_SQL_LENGTH) {
    return res.status(400).json({ error: 'SQL is too long' })
  }

  const workspaceKey = String(workspaceId ?? '')
  if (!/^\d{1,18}$/.test(workspaceKey)) {
    return res.status(400).json({ error: 'A valid workspaceId is required' })
  }

  // Allow one optional trailing semicolon, but no other semicolons.
  const statement = sql.trim().replace(/;\s*$/, '')
  if (statement === '') {
    return res.status(400).json({ error: 'SQL is required' })
  }
  if (statement.includes(';')) {
    return res.status(400).json({ error: 'Run one statement at a time' })
  }

  try {
    const membership = await pool.query(
      'SELECT 1 FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
      [workspaceKey, req.user.id]
    )
    if (membership.rows.length === 0) {
      return res.status(404).json({ error: 'Workspace not found' })
    }
  } catch (err) {
    console.error('Membership check error:', err.message)
    return res.status(500).json({ error: 'Something went wrong' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN READ ONLY')
    await client.query(`SET LOCAL statement_timeout = ${TIMEOUT_MS}`)
    await client.query('SET LOCAL search_path = sample')

    const result = await client.query(statement)
    const allRows = result.rows ?? []

    res.json({
      rows: allRows.slice(0, MAX_ROWS),
      rowCount: Math.min(allRows.length, MAX_ROWS),
      truncated: allRows.length > MAX_ROWS,
    })
  } catch (err) {
    if (err.code === '57014') {
      return res
        .status(408)
        .json({ error: `Query took longer than ${TIMEOUT_MS} ms and was cancelled` })
    }
    if (err.severity) {
      // An error from Postgres about the user's SQL (syntax error, read-only, ...).
      return res.status(400).json({ error: err.message })
    }
    console.error('Run query error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  } finally {
    await client.query('ROLLBACK').catch(() => {})
    client.release()
  }
})

export default router