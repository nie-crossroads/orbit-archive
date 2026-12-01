import { sections } from '../src/sections.js'
import { getPool, hasOrderSchema } from './db.js'

function fail(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  throw error
}

export function mapCategory(row) {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    sort: Number(row.sort ?? 0),
  }
}

export async function listCategories() {
  if (!hasOrderSchema()) return []
  const [rows] = await getPool().query(
    'SELECT id, type, name, sort FROM categories ORDER BY type, sort, id',
  )
  return rows.map(mapCategory)
}

export async function ensureCategory(type, name) {
  const pool = getPool()
  const [rows] = await pool.query(
    'SELECT COALESCE(MAX(sort), -1) + 1 AS next_sort FROM categories WHERE type = ?',
    [type],
  )
  await pool.query(
    'INSERT INTO categories (type, name, sort) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = name',
    [type, name, Number(rows[0].next_sort)],
  )
}

export async function syncCategories() {
  const pool = getPool()
  const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM categories')
  if (Number(countRows[0].total) === 0) {
    for (const section of sections) {
      for (const name of section.categories) await ensureCategory(section.id, name)
    }
  }
  const [rows] = await getPool().query(
    "SELECT DISTINCT type, category AS name FROM links WHERE category <> ''",
  )
  for (const row of rows) await ensureCategory(row.type, row.name)
}

export async function backfillLinkSort() {
  const pool = getPool()
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const [countRows] = await connection.query('SELECT COUNT(*) AS custom FROM links WHERE sort <> 0')
    if (Number(countRows[0].custom) > 0) {
      await connection.commit()
      return
    }
    const [groups] = await connection.query('SELECT DISTINCT type, category FROM links')
    for (const group of groups) {
      const [links] = await connection.query(
        `SELECT id FROM links WHERE type = ? AND category = ?
         ORDER BY published_at DESC, id DESC`,
        [group.type, group.category],
      )
      for (let index = 0; index < links.length; index += 1) {
        await connection.query('UPDATE links SET sort = ? WHERE id = ?', [index, links[index].id])
      }
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

export async function reorderCategories(type, names) {
  if (!hasOrderSchema()) fail('当前数据库账号不能建表或改表，排序还没生效', 403)
  const cleaned = Array.isArray(names) ? names.map(name => String(name || '').trim()) : []
  if (cleaned.some(name => !name) || new Set(cleaned).size !== cleaned.length) fail('分类顺序不正确')
  const pool = getPool()
  const [rows] = await pool.query(
    'SELECT name FROM categories WHERE type = ? ORDER BY sort, id',
    [type],
  )
  const current = rows.map(row => row.name)
  const same = cleaned.length === current.length && cleaned.every(name => current.includes(name))
  if (!same) fail('分类顺序不完整')
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    for (let index = 0; index < cleaned.length; index += 1) {
      await connection.query(
        'UPDATE categories SET sort = ? WHERE type = ? AND name = ?',
        [index, type, cleaned[index]],
      )
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return listCategories()
}

export async function renameCategory(type, from, to) {
  if (!hasOrderSchema()) fail('当前数据库账号不能建表或改表，排序还没生效', 403)
  const previous = String(from || '').trim()
  const next = String(to || '').trim()
  if (!previous || !next || next.length > 64) fail('请填写分类')
  if (previous === next) return listCategories()
  const pool = getPool()
  const [duplicates] = await pool.query(
    'SELECT id FROM categories WHERE type = ? AND name = ? LIMIT 1',
    [type, next],
  )
  if (duplicates.length) fail('这个栏目里已经有同名分类')
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const [result] = await connection.query(
      'UPDATE categories SET name = ? WHERE type = ? AND name = ?',
      [next, type, previous],
    )
    if (!result.affectedRows) fail('找不到这个分类', 404)
    await connection.query(
      'UPDATE links SET category = ? WHERE type = ? AND category = ?',
      [next, type, previous],
    )
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return listCategories()
}

export async function deleteCategory(type, name) {
  if (!hasOrderSchema()) fail('当前数据库账号不能建表或改表，排序还没生效', 403)
  const key = String(type || '').trim()
  const label = String(name || '').trim()
  if (!key || key.length > 32 || !label || label.length > 64) fail('请选择分类')
  const pool = getPool()
  const [found] = await pool.query(
    'SELECT id FROM categories WHERE type = ? AND name = ? LIMIT 1',
    [key, label],
  )
  if (!found.length) fail('找不到这个分类', 404)
  const [linkRows] = await pool.query(
    'SELECT COUNT(*) AS total FROM links WHERE type = ? AND category = ?',
    [key, label],
  )
  const links = Number(linkRows[0].total)
  if (links) fail(`这个分类下还有 ${links} 个网站，不能删除`)
  await pool.query('DELETE FROM categories WHERE type = ? AND name = ?', [key, label])
  return listCategories()
}
