import { ensureCategory } from './categories.js'
import { getPool, hasOrderSchema, hasSectionSchema } from './db.js'
import { ensureSection } from './sectionsStore.js'

export function mapLink(row) {
  let tags = row.tags
  if (typeof tags === 'string') {
    try { tags = JSON.parse(tags) } catch { tags = [] }
  }
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    url: row.url,
    description: row.description || '',
    category: row.category || '未分类',
    tags: Array.isArray(tags) ? tags : [],
    source: row.source || '',
    author: row.author || '',
    icon: row.icon || '',
    color: row.color || '#24354c',
    published_at: String(row.published_at || '').slice(0, 10),
    status: row.status,
    sort: Number(row.sort ?? 0),
    category_sort: row.category_sort == null ? null : Number(row.category_sort),
  }
}

function fail(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  throw error
}

export function parseLink(body) {
  const type = String(body?.type || '').trim()
  if (!type || type.length > 32 || /[\u0000-\u001f]/.test(type)) fail('栏目需要 1 到 32 个字')

  const title = String(body?.title || '').trim()
  if (!title || title.length > 200) fail('标题需要 1 到 200 个字')

  const url = String(body?.url || '').trim()
  if (!/^https?:\/\/\S+$/i.test(url) || url.length > 500) fail('链接需要以 http 或 https 开头')

  const description = String(body?.description || '').trim()
  if (description.length > 500) fail('推荐语不超过 500 个字')

  const category = String(body?.category || '').trim()
  if (!category || category.length > 64) fail('请填写分类')

  const source = String(body?.source || '').trim()
  if (source.length > 200) fail('来源不超过 200 个字')

  const author = String(body?.author || '').trim()
  if (author.length > 100) fail('作者不超过 100 个字')

  const icon = String(body?.icon || '').trim()
  if (icon && !/^(fetched\/[a-z0-9-]{1,48}\.(svg|png|jpe?g|webp|gif|ico)|[a-z0-9-]{1,64}(\.(svg|png|jpe?g|webp|gif|ico))?)$/i.test(icon)) fail('图标请填写 logos 目录里的文件名')

  const color = String(body?.color || '#24354c').trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) fail('颜色需要是 # 加 6 位色值')

  const publishedAt = String(body?.published_at || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt) || Number.isNaN(Date.parse(publishedAt))) {
    fail('请选择收录日期')
  }

  const status = body?.status === 'hidden' ? 'hidden' : 'published'
  const rawTags = Array.isArray(body?.tags) ? body.tags : []
  const tags = []
  for (const tag of rawTags) {
    const text = String(tag || '').trim()
    if (!text || tags.includes(text)) continue
    if (text.length > 32) fail('单个标签不超过 32 个字')
    tags.push(text)
    if (tags.length > 12) fail('标签最多 12 个')
  }

  return {
    type,
    title,
    url,
    description,
    category,
    tags,
    source,
    author,
    icon,
    color,
    published_at: publishedAt,
    status,
  }
}

const baseColumns = `id, type, title, url, description, category, tags, source, author, icon, color,
  published_at, status`

function linkColumns() {
  return hasOrderSchema() ? `${baseColumns}, sort` : baseColumns
}

export async function nextSort(type, category) {
  const [rows] = await getPool().query(
    'SELECT COALESCE(MAX(sort), -1) + 1 AS next_sort FROM links WHERE type = ? AND category = ?',
    [type, category],
  )
  return Number(rows[0].next_sort)
}

export async function listPublicLinks() {
  const sql = hasOrderSchema()
    ? `SELECT l.id, l.type, l.title, l.url, l.description, l.category, l.tags, l.source, l.author,
        l.icon, l.color, l.published_at, l.status, l.sort, c.sort AS category_sort
     FROM links l
     LEFT JOIN categories c ON c.type = l.type AND c.name = l.category
     WHERE l.status = 'published'
     ORDER BY c.sort IS NULL, c.sort, l.sort, l.published_at DESC, l.id DESC`
    : `SELECT ${linkColumns()} FROM links WHERE status = 'published' ORDER BY published_at DESC, id DESC`
  const [rows] = await getPool().query(sql)
  return rows.map(mapLink)
}

export async function listAdminLinks() {
  const [rows] = await getPool().query(
    `SELECT ${linkColumns()} FROM links ORDER BY published_at DESC, id DESC`,
  )
  return rows.map(mapLink)
}

export async function getLink(id) {
  const [rows] = await getPool().query(
    `SELECT ${linkColumns()} FROM links WHERE id = ? LIMIT 1`,
    [id],
  )
  return rows[0] ? mapLink(rows[0]) : null
}

export async function insertLink(input) {
  if (hasSectionSchema()) await ensureSection(input.type)
  if (!hasOrderSchema()) {
    const [result] = await getPool().query(
      `INSERT INTO links
        (type, title, url, description, category, tags, source, author, icon, color, published_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.type, input.title, input.url, input.description, input.category,
        JSON.stringify(input.tags), input.source, input.author, input.icon,
        input.color, input.published_at, input.status,
      ],
    )
    return getLink(result.insertId)
  }
  await ensureCategory(input.type, input.category)
  const sort = await nextSort(input.type, input.category)
  const [result] = await getPool().query(
    `INSERT INTO links
      (type, title, url, description, category, tags, source, author, icon, color, published_at, status, sort)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.type, input.title, input.url, input.description, input.category,
      JSON.stringify(input.tags), input.source, input.author, input.icon,
      input.color, input.published_at, input.status, sort,
    ],
  )
  return getLink(result.insertId)
}

export async function updateLink(id, input) {
  const previous = await getLink(id)
  if (!previous) return null
  if (hasSectionSchema()) await ensureSection(input.type)
  if (!hasOrderSchema()) {
    const [result] = await getPool().query(
      `UPDATE links SET
        type = ?, title = ?, url = ?, description = ?, category = ?, tags = ?,
        source = ?, author = ?, icon = ?, color = ?, published_at = ?, status = ?
       WHERE id = ?`,
      [
        input.type, input.title, input.url, input.description, input.category,
        JSON.stringify(input.tags), input.source, input.author, input.icon,
        input.color, input.published_at, input.status, id,
      ],
    )
    if (!result.affectedRows) return null
    return getLink(id)
  }
  await ensureCategory(input.type, input.category)
  const sort = previous.type === input.type && previous.category === input.category
    ? previous.sort
    : await nextSort(input.type, input.category)
  const [result] = await getPool().query(
    `UPDATE links SET
      type = ?, title = ?, url = ?, description = ?, category = ?, tags = ?,
      source = ?, author = ?, icon = ?, color = ?, published_at = ?, status = ?, sort = ?
     WHERE id = ?`,
    [
      input.type, input.title, input.url, input.description, input.category,
      JSON.stringify(input.tags), input.source, input.author, input.icon,
      input.color, input.published_at, input.status, sort, id,
    ],
  )
  if (!result.affectedRows) return null
  return getLink(id)
}

export async function reorderLinks(ids) {
  if (!hasOrderSchema()) fail('当前数据库账号不能建表或改表，排序还没生效', 403)
  const numbers = Array.isArray(ids) ? ids.map(id => Number(id)) : []
  if (!numbers.length || numbers.some(id => !Number.isInteger(id) || id <= 0) || new Set(numbers).size !== numbers.length) {
    fail('网站顺序不正确')
  }
  const pool = getPool()
  const [rows] = await pool.query(
    `SELECT id, type, category FROM links WHERE id IN (${numbers.map(() => '?').join(',')})`,
    numbers,
  )
  if (rows.length !== numbers.length) fail('找不到这些收藏')
  const type = rows[0].type
  const category = rows[0].category
  if (rows.some(row => row.type !== type || row.category !== category)) fail('只能调整同一分类里的顺序')
  const [all] = await pool.query(
    'SELECT id FROM links WHERE type = ? AND category = ?',
    [type, category],
  )
  if (all.length !== numbers.length) fail('请一次提交这个分类的全部收藏')
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    for (let index = 0; index < numbers.length; index += 1) {
      await connection.query('UPDATE links SET sort = ? WHERE id = ?', [index, numbers[index]])
    }
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  const [ordered] = await pool.query(
    `SELECT ${linkColumns()} FROM links WHERE type = ? AND category = ? ORDER BY sort, published_at DESC, id DESC`,
    [type, category],
  )
  return ordered.map(mapLink)
}

export async function updateLinkStatus(id, status) {
  const [result] = await getPool().query(
    'UPDATE links SET status = ? WHERE id = ?',
    [status, id],
  )
  if (!result.affectedRows) return null
  return getLink(id)
}

export async function deleteLink(id) {
  const [result] = await getPool().query('DELETE FROM links WHERE id = ?', [id])
  return result.affectedRows > 0
}
