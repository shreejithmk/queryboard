import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pool from '../src/db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const seedFile = path.resolve(__dirname, '../../db/seeds/sample.sql')

try {
  const sql = fs.readFileSync(seedFile, 'utf8')
  await pool.query(sql)

  const employees = await pool.query(
    'SELECT COUNT(*)::int AS count FROM sample.employees'
  )
  const orders = await pool.query(
    'SELECT COUNT(*)::int AS count FROM sample.orders'
  )
  console.log(
    `Seeded ${employees.rows[0].count} employees and ${orders.rows[0].count} orders`
  )
} catch (err) {
  console.error('Seed failed:', err.message)
  process.exitCode = 1
} finally {
  await pool.end()
}