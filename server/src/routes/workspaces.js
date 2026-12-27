import { Router } from 'express'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// Every route in this file needs a logged-in user.
router.use(requireAuth)

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  const trimmed = typeof name === 'string' ? name.trim() : ''

  if (trimmed.length < 1 || trimmed.length > 100) {
    return res.status(400).json({ error: 'Name must be 1 to 100 characters' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const created = await client.query(
      `INSERT INTO workspaces (name, owner_id)
       VALUES ($1, $2)
       RETURNING id, name, owner_id, created_at`,
      [trimmed, req.user.id]
    )
    const workspace = created.rows[0]

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [workspace.id, req.user.id]
    )

    await client.query('COMMIT')
    res.status(201).json({ ...workspace, role: 'owner' })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})

    if (err.code === '23503') {
      return res.status(401).json({ error: 'User no longer exists' })
    }
    console.error('Create workspace error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  } finally {
    client.release()
  }
})

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT w.id, w.name, w.owner_id, w.created_at, m.role
       FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id
       WHERE m.user_id = $1
       ORDER BY w.created_at DESC, w.id DESC`,
      [req.user.id]
    )
    res.json(result.rows)
  } catch (err) {
    console.error('List workspaces error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

router.get('/:id', async (req, res) => {
  if (!/^\d{1,18}$/.test(req.params.id)) {
    return res.status(404).json({ error: 'Workspace not found' })
  }

  try {
    const result = await pool.query(
      `SELECT w.id, w.name, w.owner_id, w.created_at, m.role
       FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id
       WHERE w.id = $1 AND m.user_id = $2`,
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Workspace not found' })
    }
    res.json(result.rows[0])
  } catch (err) {
    console.error('Get workspace error:', err.message)
    res.status(500).json({ error: 'Something went wrong' })
  }
})

export default router