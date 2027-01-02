import { Router } from 'express'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'

// mergeParams lets this router see :workspaceId from the URL it is mounted on.
const router = Router({ mergeParams: true })

const ID_PATTERN = /^\d{1,18}$/
const MAX_SQL_LENGTH = 10000

const COLUMNS = `id, workspace_id, created_by, title, sql_text AS sql,
                 created_at, updated_at`

router.use(requireAuth)

// Looks up the caller's role in the workspace. Non-members get a 404, so the
// existence of someone else's workspace is never revealed.
async function requireMember(req, res, next) {
  const { workspaceId } = req.params
  if (!ID_PATTERN.test(workspaceId)) {
    return res.status(404).json({ error: 'Workspace not found' })
  }

  try {
    const result = await pool.query(
      'SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
      [workspaceId, req.user.id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Workspace not found' })
    }
    req.role = result.rows[0].role
    next()
  } catch (err) {
    console.error('Membership check error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
}

// Members who are not viewers may change saved queries.
function requireEditor(req, res, next) {
  if (req.role === 'viewer') {
    return res
      .status(403)
      .json({ error: 'Viewers cannot change saved queries' })
  }
  next()
}

function parseBody(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const sql = typeof body?.sql === 'string' ? body.sql : ''

  if (title.length < 1 || title.length > 100) {
    return { error: 'Title must be 1 to 100 characters' }
  }
  if (sql.trim() === '') {
    return { error: 'SQL is required' }
  }
  if (sql.length > MAX_SQL_LENGTH) {
    return { error: 'SQL is too long' }
  }
  return { title, sql }
}

router.use(requireMember)

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${COLUMNS} FROM saved_queries
       WHERE workspace_id = $1
       ORDER BY updated_at DESC, id DESC`,
      [req.params.workspaceId]
    )
    res.json(result.rows)
  } catch (err) {
    console.error('List saved queries error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

router.post('/', requireEditor, async (req, res) => {
  const parsed = parseBody(req.body)
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error })
  }

  try {
    const result = await pool.query(
      `INSERT INTO saved_queries (workspace_id, created_by, title, sql_text)
       VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [req.params.workspaceId, req.user.id, parsed.title, parsed.sql]
    )
    res.status(201).json(result.rows[0])
  } catch (err) {
    console.error('Create saved query error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

router.put('/:queryId', requireEditor, async (req, res) => {
  const { workspaceId, queryId } = req.params
  if (!ID_PATTERN.test(queryId)) {
    return res.status(404).json({ error: 'Saved query not found' })
  }

  const parsed = parseBody(req.body)
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error })
  }

  try {
    const result = await pool.query(
      `UPDATE saved_queries
       SET title = $1, sql_text = $2, updated_at = NOW()
       WHERE id = $3 AND workspace_id = $4
       RETURNING ${COLUMNS}`,
      [parsed.title, parsed.sql, queryId, workspaceId]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Saved query not found' })
    }
    res.json(result.rows[0])
  } catch (err) {
    console.error('Update saved query error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

router.delete('/:queryId', requireEditor, async (req, res) => {
  const { workspaceId, queryId } = req.params
  if (!ID_PATTERN.test(queryId)) {
    return res.status(404).json({ error: 'Saved query not found' })
  }

  try {
    const result = await pool.query(
      'DELETE FROM saved_queries WHERE id = $1 AND workspace_id = $2',
      [queryId, workspaceId]
    )
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Saved query not found' })
    }
    res.status(204).end()
  } catch (err) {
    console.error('Delete saved query error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

export default router