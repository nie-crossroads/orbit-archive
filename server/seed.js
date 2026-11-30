import { hashPassword } from './auth.js'
import { getPool } from './db.js'

export async function seedDatabase() {
  await seedAdmin()
}

async function seedAdmin() {
  const pool = getPool()
  const username = process.env.ADMIN_USERNAME || 'admin'
  const password = process.env.ADMIN_PASSWORD || 'admin123'
  const [rows] = await pool.query('SELECT id FROM admins WHERE username = ? LIMIT 1', [username])
  if (rows.length) return
  await pool.query(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
    [username, await hashPassword(password)],
  )
}

