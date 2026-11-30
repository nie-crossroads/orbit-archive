import { getPool } from './db.js'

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
  }
}

function fail(message) {
  const error = new Error(message)
  error.statusCode = 400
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

const columns = `id, type, title, url, description, category, tags, source, author, icon, color,
  published_at, status`

export async function listPublicLinks() {
  const [rows] = await getPool().query(
    `SELECT ${columns} FROM links WHERE status = 'published' ORDER BY published_at DESC, id DESC`,
  )
  return rows.map(mapLink)
}

export async function listAdminLinks() {
  const [rows] = await getPool().query(
    `SELECT ${columns} FROM links ORDER BY published_at DESC, id DESC`,
  )
  return rows.map(mapLink)
}

export async function getLink(id) {
  const [rows] = await getPool().query(
    `SELECT ${columns} FROM links WHERE id = ? LIMIT 1`,
    [id],
  )
  return rows[0] ? mapLink(rows[0]) : null
}

export async function insertLink(input) {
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

export async function updateLink(id, input) {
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
