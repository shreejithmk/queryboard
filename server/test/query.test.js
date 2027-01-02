import { before, after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import request from 'supertest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

// Safety guard: never run these tests against the dev database.
const testUrl = process.env.TEST_DATABASE_URL
if (!testUrl || !testUrl.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must be set and end with _test')
}
process.env.DATABASE_URL = testUrl
process.env.QUERY_TIMEOUT_MS = '500'

const { default: app } = await import('../src/app.js')
const { default: pool } = await import('../src/db.js')

async function registerAndLogin(email) {
  await request(app)
    .post('/auth/register')
    .send({ email, password: 'password123', displayName: email })
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password: 'password123' })
  return res.body.token
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` })

let aliceToken
let bobToken
let workspaceId

const run = (token, body) =>
  request(app).post('/query/run').set(bearer(token)).send(body)

before(async () => {
  await pool.query('TRUNCATE users RESTART IDENTITY CASCADE')
  await pool.query('TRUNCATE sample.employees RESTART IDENTITY CASCADE')
  await pool.query(
    `INSERT INTO sample.employees (name, department, job_title, salary, hire_date)
     VALUES ('Test Person', 'QA', 'Tester', 1000, '2026-01-01'),
            ('Other Person', 'QA', 'Tester', 2000, '2026-01-02')`
  )

  aliceToken = await registerAndLogin('alice@example.com')
  bobToken = await registerAndLogin('bob@example.com')

  const ws = await request(app)
    .post('/workspaces')
    .set(bearer(aliceToken))
    .send({ name: 'Query Tests' })
  workspaceId = ws.body.id
})

after(async () => {
  await pool.end()
})

describe('POST /query/run', () => {
  it('rejects a request with no token', async () => {
    const res = await request(app)
      .post('/query/run')
      .send({ workspaceId, sql: 'SELECT 1' })
    assert.equal(res.status, 401)
  })

  it('runs a SELECT and returns the rows', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SELECT name FROM sample.employees ORDER BY id',
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.rowCount, 2)
    assert.deepEqual(res.body.columns, ['name'])
    assert.equal(res.body.rows[0][0], 'Test Person')
    assert.equal(res.body.truncated, false)
  })

  it('finds sample tables without the schema prefix', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SELECT COUNT(*)::int AS total FROM employees',
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.rows[0][0], 2)
  })

  it('accepts one trailing semicolon', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT 1 AS one;' })
    assert.equal(res.status, 200)
    assert.equal(res.body.rows[0][0], 1)
  })

  it('rejects multiple statements', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT 1; SELECT 2' })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /one statement/i)
  })

  it('blocks the COMMIT trick and leaves the data alone', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'COMMIT; DELETE FROM sample.employees',
    })
    assert.equal(res.status, 400)

    const count = await pool.query('SELECT COUNT(*)::int AS total FROM sample.employees')
    assert.equal(count.rows[0].total, 2)
  })

  it('blocks writes in the read-only transaction', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'DELETE FROM sample.employees',
    })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /read-only/i)
  })

  it('caps the number of rows returned', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SELECT * FROM generate_series(1, 1000) AS n',
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.rowCount, 500)
    assert.equal(res.body.truncated, true)
  })

  it('cancels a query that runs too long', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT pg_sleep(2)' })
    assert.equal(res.status, 408)
  })

  it('returns Postgres errors for invalid SQL', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELEC 1' })
    assert.equal(res.status, 400)
    assert.ok(res.body.error)
  })

  it('rejects empty SQL', async () => {
    const res = await run(aliceToken, { workspaceId, sql: '   ' })
    assert.equal(res.status, 400)
  })

  it('rejects a missing workspaceId', async () => {
    const res = await run(aliceToken, { sql: 'SELECT 1' })
    assert.equal(res.status, 400)
  })

  it('returns 404 for a user who is not a member of the workspace', async () => {
    const res = await run(bobToken, { workspaceId, sql: 'SELECT 1' })
    assert.equal(res.status, 404)
  })
})

describe('POST /query/run result shape', () => {
  it('returns column names even when there are no rows', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SELECT name, salary FROM sample.employees WHERE salary < 0',
    })

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.columns, ['name', 'salary'])
    assert.deepEqual(res.body.rows, [])
    assert.equal(res.body.rowCount, 0)
  })

  it('keeps duplicate column names', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT 1 AS a, 2 AS a' })

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.columns, ['a', 'a'])
    assert.deepEqual(res.body.rows, [[1, 2]])
  })

  it('returns dates as plain text', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: "SELECT DATE '2026-03-05' AS day",
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.rows[0][0], '2026-03-05')
  })

  it('reports how long the query took', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT 1' })

    assert.equal(res.status, 200)
    assert.equal(typeof res.body.durationMs, 'number')
    assert.ok(res.body.durationMs >= 0)
  })

  it('returns no columns for a statement without a result set', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SET LOCAL search_path = sample',
    })

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.columns, [])
    assert.deepEqual(res.body.rows, [])
  })
})

describe('POST /query/run error details', () => {
  it('reports the code and position of a syntax error', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELEC 1' })

    assert.equal(res.status, 400)
    assert.equal(res.body.code, '42601')
    assert.equal(res.body.position, 1)
  })

  it('counts leading whitespace in the position', async () => {
    const res = await run(aliceToken, { workspaceId, sql: '  SELEC 1' })

    assert.equal(res.status, 400)
    assert.equal(res.body.position, 3)
  })

  it('reports an unknown table', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'SELECT * FROM nope',
    })

    assert.equal(res.status, 400)
    assert.equal(res.body.code, '42P01')
    assert.equal(typeof res.body.position, 'number')
  })

  it('reports a blocked write with the read-only code', async () => {
    const res = await run(aliceToken, {
      workspaceId,
      sql: 'DELETE FROM sample.employees',
    })

    assert.equal(res.status, 400)
    assert.equal(res.body.code, '25006')
  })

  it('leaves the code off validation errors', async () => {
    const res = await run(aliceToken, { workspaceId, sql: 'SELECT 1; SELECT 2' })

    assert.equal(res.status, 400)
    assert.equal(res.body.code, undefined)
  })
})