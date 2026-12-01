import { hashPassword } from './auth.js'
import { backfillLinkSort, syncCategories } from './categories.js'
import { getPool, hasOrderSchema, hasSectionSchema } from './db.js'
import { syncSections } from './sectionsStore.js'

export async function seedDatabase() {
  await seedAdmin()
  if (hasSectionSchema()) await syncSections()
  if (hasOrderSchema()) await syncCatalogOrder()
}

export async function syncCatalogOrder() {
  await syncCategories()
  await backfillLinkSort()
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

