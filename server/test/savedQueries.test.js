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

const bearer = (token) => ({ Authorization: `Bearer ${token}` })

async function registerAndLogin(email) {
  await request(app)
    .post('/auth/register')
    .send({ email, password: 'password123', displayName: email })
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password: 'password123' })
  return { token: res.body.token, id: res.body.user.id }
}

async function createWorkspace(token, name) {
  const res = await request(app)
    .post('/workspaces')
    .set(bearer(token))
    .send({ name })
  return res.body.id
}

async function addMember(workspaceId, userId, role) {
  await pool.query(
    'INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, $3)',
    [workspaceId, userId, role]
  )
}

const queriesUrl = (workspaceId) => `/workspaces/${workspaceId}/queries`

async function saveQuery(token, workspaceId, body) {
  const res = await request(app)
    .post(queriesUrl(workspaceId))
    .set(bearer(token))
    .send(body)
  return res.body
}

let alice // owner
let bob // viewer in the test workspaces
let carol // not a member of anything

before(async () => {
  await pool.query('TRUNCATE users RESTART IDENTITY CASCADE')
  alice = await registerAndLogin('alice@example.com')
  bob = await registerAndLogin('bob@example.com')
  carol = await registerAndLogin('carol@example.com')
})

after(async () => {
  await pool.end()
})

describe('POST /workspaces/:id/queries', () => {
  let workspaceId

  before(async () => {
    workspaceId = await createWorkspace(alice.token, 'Create Tests')
    await addMember(workspaceId, bob.id, 'viewer')
  })

  it('rejects a request with no token', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .send({ title: 'No token', sql: 'SELECT 1' })
    assert.equal(res.status, 401)
  })

  it('creates a saved query', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(alice.token))
      .send({ title: 'Top earners', sql: 'SELECT 1' })

    assert.equal(res.status, 201)
    assert.equal(res.body.title, 'Top earners')
    assert.equal(res.body.sql, 'SELECT 1')
    assert.equal(res.body.workspace_id, workspaceId)
    assert.equal(res.body.created_by, alice.id)
  })

  it('trims the title', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(alice.token))
      .send({ title: '  Padded  ', sql: 'SELECT 1' })

    assert.equal(res.status, 201)
    assert.equal(res.body.title, 'Padded')
  })

  it('rejects a blank title', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(alice.token))
      .send({ title: '   ', sql: 'SELECT 1' })
    assert.equal(res.status, 400)
  })

  it('rejects a title over 100 characters', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(alice.token))
      .send({ title: 'x'.repeat(101), sql: 'SELECT 1' })
    assert.equal(res.status, 400)
  })

  it('rejects empty SQL', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(alice.token))
      .send({ title: 'Empty', sql: '   ' })
    assert.equal(res.status, 400)
  })

  it('forbids viewers from saving', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(bob.token))
      .send({ title: 'Viewer attempt', sql: 'SELECT 1' })
    assert.equal(res.status, 403)
  })

  it('returns 404 for a user who is not a member', async () => {
    const res = await request(app)
      .post(queriesUrl(workspaceId))
      .set(bearer(carol.token))
      .send({ title: 'Outsider', sql: 'SELECT 1' })
    assert.equal(res.status, 404)
  })
})

describe('GET /workspaces/:id/queries', () => {
  let workspaceId
  let otherWorkspaceId

  before(async () => {
    workspaceId = await createWorkspace(alice.token, 'List Tests')
    otherWorkspaceId = await createWorkspace(alice.token, 'Other Workspace')
    await addMember(workspaceId, bob.id, 'viewer')

    await saveQuery(alice.token, workspaceId, { title: 'Older', sql: 'SELECT 1' })
    await saveQuery(alice.token, workspaceId, { title: 'Newer', sql: 'SELECT 2' })
    await saveQuery(alice.token, otherWorkspaceId, {
      title: 'Elsewhere',
      sql: 'SELECT 3',
    })
  })

  it('lists the most recently changed query first', async () => {
    const res = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(alice.token))

    assert.equal(res.status, 200)
    assert.equal(res.body.length, 2)
    assert.equal(res.body[0].title, 'Newer')
    assert.equal(res.body[1].title, 'Older')
  })

  it('does not include queries from other workspaces', async () => {
    const res = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(alice.token))

    assert.ok(res.body.every((q) => q.workspace_id === workspaceId))
    assert.ok(res.body.every((q) => q.title !== 'Elsewhere'))
  })

  it('lets viewers list saved queries', async () => {
    const res = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(bob.token))

    assert.equal(res.status, 200)
    assert.equal(res.body.length, 2)
  })

  it('returns 404 for a user who is not a member', async () => {
    const res = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(carol.token))
    assert.equal(res.status, 404)
  })
})

describe('PUT /workspaces/:id/queries/:queryId', () => {
  let workspaceId
  let otherWorkspaceId
  let saved

  before(async () => {
    workspaceId = await createWorkspace(alice.token, 'Update Tests')
    otherWorkspaceId = await createWorkspace(alice.token, 'Update Other')
    await addMember(workspaceId, bob.id, 'viewer')
    saved = await saveQuery(alice.token, workspaceId, {
      title: 'Original',
      sql: 'SELECT 1',
    })
  })

  it('updates the title and SQL', async () => {
    const res = await request(app)
      .put(`${queriesUrl(workspaceId)}/${saved.id}`)
      .set(bearer(alice.token))
      .send({ title: 'Renamed', sql: 'SELECT 2' })

    assert.equal(res.status, 200)
    assert.equal(res.body.title, 'Renamed')
    assert.equal(res.body.sql, 'SELECT 2')
    assert.ok(new Date(res.body.updated_at) >= new Date(res.body.created_at))
  })

  it('forbids viewers from updating', async () => {
    const res = await request(app)
      .put(`${queriesUrl(workspaceId)}/${saved.id}`)
      .set(bearer(bob.token))
      .send({ title: 'Hijacked', sql: 'SELECT 99' })
    assert.equal(res.status, 403)
  })

  it('returns 404 when the query belongs to another workspace', async () => {
    const res = await request(app)
      .put(`${queriesUrl(otherWorkspaceId)}/${saved.id}`)
      .set(bearer(alice.token))
      .send({ title: 'Wrong place', sql: 'SELECT 1' })
    assert.equal(res.status, 404)
  })

  it('returns 404 for a non-numeric query id', async () => {
    const res = await request(app)
      .put(`${queriesUrl(workspaceId)}/abc`)
      .set(bearer(alice.token))
      .send({ title: 'Nope', sql: 'SELECT 1' })
    assert.equal(res.status, 404)
  })
})

describe('DELETE /workspaces/:id/queries/:queryId', () => {
  let workspaceId
  let saved

  before(async () => {
    workspaceId = await createWorkspace(alice.token, 'Delete Tests')
    await addMember(workspaceId, bob.id, 'viewer')
    saved = await saveQuery(alice.token, workspaceId, {
      title: 'To delete',
      sql: 'SELECT 1',
    })
  })

  it('forbids viewers from deleting', async () => {
    const res = await request(app)
      .delete(`${queriesUrl(workspaceId)}/${saved.id}`)
      .set(bearer(bob.token))
    assert.equal(res.status, 403)

    const list = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(alice.token))
    assert.equal(list.body.length, 1)
  })

  it('deletes a saved query', async () => {
    const res = await request(app)
      .delete(`${queriesUrl(workspaceId)}/${saved.id}`)
      .set(bearer(alice.token))
    assert.equal(res.status, 204)

    const list = await request(app)
      .get(queriesUrl(workspaceId))
      .set(bearer(alice.token))
    assert.equal(list.body.length, 0)
  })

  it('returns 404 when it is already deleted', async () => {
    const res = await request(app)
      .delete(`${queriesUrl(workspaceId)}/${saved.id}`)
      .set(bearer(alice.token))
    assert.equal(res.status, 404)
  })
})