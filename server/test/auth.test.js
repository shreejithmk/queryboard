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

// Import the app only after DATABASE_URL points at the test database.
const { default: app } = await import('../src/app.js')
const { default: pool } = await import('../src/db.js')

const existingUser = {
  email: 'existing@example.com',
  password: 'password123',
  displayName: 'Existing User',
}

before(async () => {
  await pool.query('TRUNCATE users RESTART IDENTITY CASCADE')
  await request(app).post('/auth/register').send(existingUser)
})

after(async () => {
  await pool.end()
})

describe('POST /auth/register', () => {
  it('creates a user and does not leak the password hash', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'newuser@example.com',
      password: 'password123',
      displayName: 'New User',
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.email, 'newuser@example.com')
    assert.equal(res.body.password_hash, undefined)
  })

  it('stores a bcrypt hash instead of the password', async () => {
    const result = await pool.query(
      'SELECT password_hash FROM users WHERE email = $1',
      [existingUser.email]
    )
    const stored = result.rows[0].password_hash

    assert.ok(stored.startsWith('$2'))
    assert.notEqual(stored, existingUser.password)
  })

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/auth/register').send(existingUser)
    assert.equal(res.status, 409)
  })

  it('rejects a short password with 400', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'short@example.com', password: '123' })
    assert.equal(res.status, 400)
  })

  it('rejects an invalid email with 400', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'password123' })
    assert.equal(res.status, 400)
  })
})

describe('POST /auth/login', () => {
  it('returns a token for correct credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: existingUser.email, password: existingUser.password })

    assert.equal(res.status, 200)
    assert.ok(res.body.token)
    assert.equal(res.body.user.email, existingUser.email)
  })

  it('rejects a wrong password with 401', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: existingUser.email, password: 'wrongpassword' })
    assert.equal(res.status, 401)
  })

  it('gives the same 401 message for an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email: existingUser.email, password: 'wrongpassword' })
    const unknownEmail = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })

    assert.equal(unknownEmail.status, 401)
    assert.equal(unknownEmail.body.error, wrongPassword.body.error)
  })

  it('rejects missing fields with 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: existingUser.email })
    assert.equal(res.status, 400)
  })
})

describe('GET /auth/me', () => {
  let token

  before(async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: existingUser.email, password: existingUser.password })
    token = res.body.token
  })

  it('rejects a request with no token', async () => {
    const res = await request(app).get('/auth/me')
    assert.equal(res.status, 401)
  })

  it('rejects a tampered token', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}x`)
    assert.equal(res.status, 401)
  })

  it('returns the user for a valid token', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)

    assert.equal(res.status, 200)
    assert.equal(res.body.email, existingUser.email)
    assert.equal(res.body.password_hash, undefined)
  })
})