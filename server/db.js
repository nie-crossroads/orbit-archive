import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

let pool

export function getPool() {
  if (!pool) throw new Error('数据库还没有准备好')
  return pool
}

function config() {
  const password = process.env.MYSQL_PASSWORD
  if (password === undefined) throw new Error('请在 .env 里设置 MYSQL_PASSWORD')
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
  const [tables] = await pool.query('SHOW TABLES')
  const names = new Set(tables.map(row => Object.values(row)[0]))
  for (const name of ['admins', 'sessions', 'links']) {
    if (!names.has(name)) throw new Error(`数据库里还没有 ${name} 表，当前账号也没有建表权限`)
  }
}
