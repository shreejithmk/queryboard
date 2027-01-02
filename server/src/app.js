import express from 'express'
import cors from 'cors'
import pool from './db.js'
import authRouter from './routes/auth.js'
import workspacesRouter from './routes/workspaces.js'
import savedQueriesRouter from './routes/savedQueries.js'
import queryRouter from './routes/query.js'

const app = express()

app.use(cors())
app.use(express.json())
app.use('/auth', authRouter)
app.use('/workspaces/:workspaceId/queries', savedQueriesRouter)
app.use('/workspaces', workspacesRouter)
app.use('/query', queryRouter)

app.get('/', (req, res) => {
  res.send('QueryBoard API is running')
})

app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.get('/health/db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS time')
    res.json({ status: 'ok', dbTime: result.rows[0].time })
  } catch (err) {
    console.error('Database error:', err.message)
    res.status(500).json({ status: 'error', message: 'Database unavailable' })
  }
})

export default app