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

const { default: app } = await import('../src/app.js')
const { default: pool } = await import('../src/db.js')

async function registerAndLogin(email) {
  await request(app)
    .post('/auth/register')
    .send({ email, password: 'password123', displayName: email })
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password: 'password123' })
  return { token: res.body.token, id: res.body.user.id }
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` })

let alice
let bob

before(async () => {
  await pool.query('TRUNCATE users RESTART IDENTITY CASCADE')
  alice = await registerAndLogin('alice@example.com')
  bob = await registerAndLogin('bob@example.com')
})

after(async () => {
  await pool.end()
})

describe('POST /workspaces', () => {
  it('rejects a request with no token', async () => {
    const res = await request(app).post('/workspaces').send({ name: 'Nope' })
    assert.equal(res.status, 401)
  })

  it('creates a workspace owned by the caller', async () => {
    const res = await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: '  Analytics  ' })

    assert.equal(res.status, 201)
    assert.equal(res.body.name, 'Analytics')
    assert.equal(res.body.owner_id, alice.id)
    assert.equal(res.body.role, 'owner')
  })

  it('also creates the owner membership row', async () => {
    const result = await pool.query(
      `SELECT role FROM workspace_members WHERE user_id = $1`,
      [alice.id]
    )
    assert.equal(result.rows.length, 1)
    assert.equal(result.rows[0].role, 'owner')
  })

  it('rejects a blank name with 400', async () => {
    const res = await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: '   ' })
    assert.equal(res.status, 400)
  })

  it('rejects a name over 100 characters with 400', async () => {
    const res = await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: 'x'.repeat(101) })
    assert.equal(res.status, 400)
  })

  it('rejects a non-string name with 400', async () => {
    const res = await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: 123 })
    assert.equal(res.status, 400)
  })
})

describe('GET /workspaces', () => {
  let bobWorkspaceId

  before(async () => {
    await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: 'Second Workspace' })

    const res = await request(app)
      .post('/workspaces')
      .set(bearer(bob.token))
      .send({ name: 'Bob Only' })
    bobWorkspaceId = res.body.id
  })

  it('rejects a request with no token', async () => {
    const res = await request(app).get('/workspaces')
    assert.equal(res.status, 401)
  })

  it('lists only the caller\'s workspaces', async () => {
    const res = await request(app)
      .get('/workspaces')
      .set(bearer(alice.token))

    assert.equal(res.status, 200)
    assert.equal(res.body.length, 2)
    assert.ok(res.body.every((w) => w.owner_id === alice.id))
    assert.ok(res.body.every((w) => w.id !== bobWorkspaceId))
  })

  it('returns the newest workspace first', async () => {
    const res = await request(app)
      .get('/workspaces')
      .set(bearer(alice.token))
    assert.equal(res.body[0].name, 'Second Workspace')
  })

  it('shows another user only their own workspace', async () => {
    const res = await request(app)
      .get('/workspaces')
      .set(bearer(bob.token))

    assert.equal(res.status, 200)
    assert.equal(res.body.length, 1)
    assert.equal(res.body[0].name, 'Bob Only')
  })
})

describe('GET /workspaces/:id', () => {
  let workspaceId

  before(async () => {
    const res = await request(app)
      .post('/workspaces')
      .set(bearer(alice.token))
      .send({ name: 'Detail Test' })
    workspaceId = res.body.id
  })

  it('rejects a request with no token', async () => {
    const res = await request(app).get(`/workspaces/${workspaceId}`)
    assert.equal(res.status, 401)
  })

  it('returns the workspace and role for a member', async () => {
    const res = await request(app)
      .get(`/workspaces/${workspaceId}`)
      .set(bearer(alice.token))

    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'Detail Test')
    assert.equal(res.body.role, 'owner')
  })

  it('returns 404 for a user who is not a member', async () => {
    const res = await request(app)
      .get(`/workspaces/${workspaceId}`)
      .set(bearer(bob.token))
    assert.equal(res.status, 404)
  })

  it('returns 404 for a non-numeric id', async () => {
    const res = await request(app)
      .get('/workspaces/abc')
      .set(bearer(alice.token))
    assert.equal(res.status, 404)
  })
})