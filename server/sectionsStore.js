import { sections } from '../src/sections.js'
import { getPool, hasOrderSchema, hasSectionSchema } from './db.js'

function fail(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  throw error
}

function cleanId(value) {
  const id = String(value || '').trim()
  if (!id || id.length > 32 || /[\u0000-\u001f]/.test(id)) fail('栏目代号需要 1 到 32 个字')
  return id
}

function cleanNav(value) {
  const nav = String(value || '').trim()
  if (!nav || nav.length > 32) fail('栏目名称需要 1 到 32 个字')
  return nav
}

export function mapSection(row) {
  return {
    id: row.id,
    nav: row.nav,
    sort: Number(row.sort ?? 0),
    visible: Number(row.visible) === 1,
  }
}

export async function listSections({ visibleOnly = false } = {}) {
  if (!hasSectionSchema()) return []
  const where = visibleOnly ? 'WHERE visible = 1' : ''
  const [rows] = await getPool().query(
    `SELECT id, nav, sort, visible FROM sections ${where} ORDER BY sort, id`,
  )
  return rows.map(mapSection)
}

export async function ensureSection(id, nav) {
  if (!hasSectionSchema()) return
  const key = cleanId(id)
  const preset = sections.find(item => item.id === key)
  const label = cleanNav(nav || preset?.nav || key)
  const pool = getPool()
  const [rows] = await pool.query('SELECT COALESCE(MAX(sort), -1) + 1 AS next_sort FROM sections')
  await pool.query(
    'INSERT INTO sections (id, nav, sort, visible) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE id = id',
    [key, label, Number(rows[0].next_sort)],
  )
}

export async function syncSections() {
  const pool = getPool()
  const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM sections')
  if (Number(countRows[0].total) === 0) {
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index]
      await pool.query(
        'INSERT INTO sections (id, nav, sort, visible) VALUES (?, ?, ?, 1)',
        [section.id, section.nav, index],
      )
    }
  }
  const sources = ["SELECT DISTINCT type AS id FROM links WHERE type <> ''"]
  if (hasOrderSchema()) sources.push("SELECT DISTINCT type AS id FROM categories WHERE type <> ''")
  const [rows] = await pool.query(sources.join(' UNION '))
  for (const row of rows) await ensureSection(row.id)
}

export async function createSection(id, nav) {
  if (!hasSectionSchema()) fail('当前数据库没有栏目表', 403)
  const key = cleanId(id)
  const label = cleanNav(nav)
  const pool = getPool()
  const [existing] = await pool.query('SELECT id FROM sections WHERE id = ? LIMIT 1', [key])
  if (existing.length) fail('这个栏目代号已经有了')
  const [rows] = await pool.query('SELECT COALESCE(MAX(sort), -1) + 1 AS next_sort FROM sections')
  await pool.query(
    'INSERT INTO sections (id, nav, sort, visible) VALUES (?, ?, ?, 1)',
    [key, label, Number(rows[0].next_sort)],
  )
  return listSections()
}

export async function renameSection(id, nav) {
  if (!hasSectionSchema()) fail('当前数据库没有栏目表', 403)
  const key = cleanId(id)
  const label = cleanNav(nav)
  const pool = getPool()
  const [found] = await pool.query('SELECT nav FROM sections WHERE id = ? LIMIT 1', [key])
  if (!found.length) fail('找不到这个栏目', 404)
  if (found[0].nav !== label) await pool.query('UPDATE sections SET nav = ? WHERE id = ?', [label, key])
  return listSections()
}

export async function setSectionVisible(id, visible) {
  if (!hasSectionSchema()) fail('当前数据库没有栏目表', 403)
  const key = cleanId(id)
  const flag = visible ? 1 : 0
  const pool = getPool()
  const [found] = await pool.query('SELECT id FROM sections WHERE id = ? LIMIT 1', [key])
  if (!found.length) fail('找不到这个栏目', 404)
  await pool.query('UPDATE sections SET visible = ? WHERE id = ?', [flag, key])
  return listSections()
}

export async function reorderSections(ids) {
  if (!hasSectionSchema()) fail('当前数据库没有栏目表', 403)
  const cleaned = Array.isArray(ids) ? ids.map(id => String(id || '').trim()) : []
  if (cleaned.some(id => !id) || new Set(cleaned).size !== cleaned.length) fail('栏目顺序不正确')
  const pool = getPool()
  const [rows] = await pool.query('SELECT id FROM sections ORDER BY sort, id')
  const current = rows.map(row => row.id)
  const same = cleaned.length === current.length && cleaned.every(id => current.includes(id))
  if (!same) fail('栏目顺序不完整')
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    for (let index = 0; index < cleaned.length; index += 1) {
      await connection.query('UPDATE sections SET sort = ? WHERE id = ?', [index, cleaned[index]])
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  return listSections()
}

export async function deleteSection(id) {
  if (!hasSectionSchema()) fail('当前数据库没有栏目表', 403)
  const key = cleanId(id)
  const pool = getPool()
  const [found] = await pool.query('SELECT id FROM sections WHERE id = ? LIMIT 1', [key])
  if (!found.length) fail('找不到这个栏目', 404)
  const [linkRows] = await pool.query('SELECT COUNT(*) AS total FROM links WHERE type = ?', [key])
  const links = Number(linkRows[0].total)
  let categoryCount = 0
  if (hasOrderSchema()) {
    const [categoryRows] = await pool.query('SELECT COUNT(*) AS total FROM categories WHERE type = ?', [key])
    categoryCount = Number(categoryRows[0].total)
  }
  if (links || categoryCount) {
    const parts = []
    if (categoryCount) parts.push(`${categoryCount} 个分类`)
    if (links) parts.push(`${links} 个网站`)
    fail(`这个栏目下还有 ${parts.join('和')}，不能删除`)
  }
  await pool.query('DELETE FROM sections WHERE id = ?', [key])
  return listSections()
}
