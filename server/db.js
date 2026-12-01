import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

let pool
let orderSchema = false
let sectionSchema = false

export function hasOrderSchema() {
  return orderSchema
}

export function hasSectionSchema() {
  return sectionSchema
}

function denied(error) {
  return error?.code === 'ER_TABLEACCESS_DENIED_ERROR' || error?.code === 'ER_DBACCESS_DENIED_ERROR' || error?.errno === 1142
}

export function getPool() {
  if (!pool) throw new Error('数据库还没有准备好')
  return pool
}

function config() {
  const password = process.env.MYSQL_PASSWORD
  if (password === undefined) throw new Error('请设置 MYSQL_PASSWORD')
  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password,
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,
    charset: 'utf8mb4',
  }
}

export async function initDatabase() {
  const database = process.env.MYSQL_DATABASE || 'orbit_archive'
  pool = mysql.createPool({ ...config(), database })
  try {
    await pool.query('SELECT 1')
  } catch (error) {
    await pool.end()
    pool = undefined
    if (error?.code !== 'ER_BAD_DB_ERROR') throw error
    const connection = await mysql.createConnection(config())
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
    await connection.end()
    pool = mysql.createPool({ ...config(), database })
  }
  const schema = await readFile(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8')
  for (const statement of schema.split(';').map(item => item.trim()).filter(Boolean)) {
    try {
      await pool.query(statement)
    } catch (error) {
      if (error?.code !== 'ER_TABLEACCESS_DENIED_ERROR') throw error
    }
  }
  await ensureLinkOrder()
  const [tables] = await pool.query('SHOW TABLES')
  const names = new Set(tables.map(row => Object.values(row)[0]))
  for (const name of ['admins', 'sessions', 'links']) {
    if (!names.has(name)) throw new Error(`数据库里还没有 ${name} 表，当前账号也没有建表权限`)
  }
  const [columns] = await pool.query('SHOW COLUMNS FROM links')
  orderSchema = names.has('categories') && columns.some(row => row.Field === 'sort')
  sectionSchema = names.has('sections')
  if (!orderSchema) console.warn('当前数据库账号不能建表或改表，排序还没生效')
  if (!sectionSchema) console.warn('当前数据库没有栏目表')
}

async function ensureLinkOrder() {
  const [columns] = await pool.query('SHOW COLUMNS FROM links')
  const fields = new Set(columns.map(row => row.Field))
  if (!fields.has('sort')) {
    try {
      await pool.query('ALTER TABLE links ADD COLUMN sort INT NOT NULL DEFAULT 0 AFTER status')
    } catch (error) {
      if (!denied(error)) throw error
      return
    }
  }
  const [indexes] = await pool.query('SHOW INDEX FROM links')
  if (!indexes.some(row => row.Key_name === 'idx_links_order')) {
    try {
      await pool.query('ALTER TABLE links ADD KEY idx_links_order (type, category, sort, id)')
    } catch (error) {
      if (!denied(error)) throw error
    }
  }
}
