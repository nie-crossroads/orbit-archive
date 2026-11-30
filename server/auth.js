import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { getPool } from './db.js'

const scryptAsync = promisify(scrypt)
const SESSION_MS = 7 * 24 * 60 * 60 * 1000

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = (await scryptAsync(password, salt, 32)).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export async function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored || '').split('$')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const actual = Buffer.from(hash, 'hex')
  const expected = await scryptAsync(password, salt, actual.length)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

function utcSql(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ')
}

export async function createSession(adminId) {
  const token = randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + SESSION_MS)
  await getPool().query(
    'INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)',
    [token, adminId, utcSql(expires)],
  )
  return token
}

export async function readSession(token) {
  if (!/^[a-f0-9]{64}$/.test(token || '')) return null
  const [rows] = await getPool().query(
    `SELECT admins.id, admins.username
     FROM sessions
     JOIN admins ON admins.id = sessions.admin_id
     WHERE sessions.token = ? AND sessions.expires_at > UTC_TIMESTAMP()
     LIMIT 1`,
    [token],
  )
  return rows[0] || null
}

export async function deleteSession(token) {
  if (!token) return
  await getPool().query('DELETE FROM sessions WHERE token = ?', [token])
}

export const sessionCookie = {
  name: 'orbit_session',
  maxAge: SESSION_MS / 1000,
}
