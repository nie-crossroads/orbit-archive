import { getPool } from '../db.js'
import { deleteLink, insertLink, parseLink } from '../links.js'
import { previewLink } from '../preview.js'
import { summarize } from './summary.js'

const staleMs = 30 * 60 * 1000

function fail(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  throw error
}

export function canonicalUrl(value) {
  try {
    const url = new URL(String(value || '').trim())
    url.hash = ''
    url.hostname = url.hostname.toLowerCase()
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '')
    return url.href
  } catch {
    return String(value || '').trim()
  }
}

function mapMetrics(value) {
  if (value && typeof value === 'object') return value
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch { return {} }
  }
  return {}
}

function mapItem(row, withText = false) {
  const item = {
    id: row.id,
    run_id: row.run_id,
    source_key: row.source_key,
    external_id: row.external_id,
    url: row.url,
    title: row.title,
    author: row.author || '',
    summary: row.summary || '',
    metrics: mapMetrics(row.metrics),
    status: row.status,
    link_id: row.link_id == null ? null : Number(row.link_id),
    error: row.error || '',
    fetched_at: row.fetched_at,
  }
  if (withText) item.raw_text = row.raw_text || ''
  return item
}

function today() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export async function startRun(sourceKey) {
  const pool = getPool()
  const [rows] = await pool.query(
    'SELECT id, status, started_at FROM collect_runs WHERE source_key = ? ORDER BY id DESC LIMIT 1',
    [sourceKey],
  )
  const latest = rows[0]
  if (latest?.status === 'running') {
    const started = Date.parse(String(latest.started_at).replace(' ', 'T'))
    const stale = Number.isNaN(started) || Date.now() - started > staleMs
    if (stale) {
      await pool.query(
        `UPDATE collect_runs SET status = 'failed', error = ?, finished_at = NOW() WHERE id = ? AND status = 'running'`,
        ['上次执行中断', latest.id],
      )
    } else {
      const [result] = await pool.query(
        `INSERT INTO collect_runs (source_key, status, found_count, error, finished_at) VALUES (?, 'failed', 0, ?, NOW())`,
        [sourceKey, '已有一轮还在执行'],
      )
      return { id: result.insertId, blocked: true }
    }
  }
  const [result] = await pool.query(
    `INSERT INTO collect_runs (source_key, status) VALUES (?, 'running')`,
    [sourceKey],
  )
  return { id: result.insertId, blocked: false }
}

export async function finishRun(id, status, foundCount, error) {
  await getPool().query(
    `UPDATE collect_runs SET status = ?, found_count = ?, error = ?, finished_at = NOW() WHERE id = ?`,
    [status, foundCount, String(error || '').slice(0, 500), id],
  )
}

async function knownUrls() {
  const pool = getPool()
  const [links] = await pool.query('SELECT url FROM links')
  const [items] = await pool.query('SELECT url FROM collect_items')
  const urls = new Set()
  for (const row of [...links, ...items]) urls.add(canonicalUrl(row.url))
  return urls
}

export async function insertCandidate(runId, sourceKey, row) {
  const url = canonicalUrl(row.url)
  const urls = await knownUrls()
  if (urls.has(url)) return null
  try {
    const [result] = await getPool().query(
      `INSERT INTO collect_items
        (run_id, source_key, external_id, url, title, author, raw_text, metrics)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        runId,
        sourceKey,
        row.externalId,
        url.slice(0, 500),
        row.title,
        row.author || '',
        row.rawText || '',
        JSON.stringify(row.metrics || {}),
      ],
    )
    return { id: result.insertId, title: row.title, url, rawText: row.rawText || '' }
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') return null
    throw error
  }
}

export async function setSummary(id, summary, error) {
  await getPool().query(
    'UPDATE collect_items SET summary = ?, error = ? WHERE id = ?',
    [String(summary || '').slice(0, 500), String(error || '').slice(0, 500), id],
  )
}

export async function fillSummary(item, sourceLabel) {
  try {
    const result = await summarize({
      title: item.title,
      url: item.url,
      source: sourceLabel,
      text: item.rawText ?? item.raw_text,
    })
    await setSummary(item.id, result.summary, result.error)
  } catch (error) {
    await setSummary(item.id, '', String(error?.message || '摘要失败').slice(0, 500))
  }
}

export async function listCollectRuns() {
  const [rows] = await getPool().query(
    `SELECT id, source_key, status, found_count, error, started_at, finished_at
     FROM collect_runs ORDER BY id DESC LIMIT 20`,
  )
  return rows
}

export async function listCollectItems(query) {
  const status = String(query?.status || '').trim()
  if (status && !['pending', 'published', 'ignored'].includes(status)) fail('状态不正确')
  const sourceKey = String(query?.source_key || '').trim()
  if (sourceKey.length > 64) fail('来源不正确')
  const runId = String(query?.run_id || '').trim()
  if (runId && (!/^\d+$/.test(runId) || Number(runId) <= 0)) fail('执行记录不正确')
  const where = []
  const params = []
  if (status) {
    where.push('status = ?')
    params.push(status)
  }
  if (sourceKey) {
    where.push('source_key = ?')
    params.push(sourceKey)
  }
  if (runId) {
    where.push('run_id = ?')
    params.push(Number(runId))
  }
  const sql = `SELECT id, run_id, source_key, external_id, url, title, author, summary, metrics, status, link_id, error, fetched_at
    FROM collect_items ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY fetched_at DESC, id DESC LIMIT 100`
  const [rows] = await getPool().query(sql, params)
  return rows.map(row => mapItem(row))
}

async function readItem(id, withText) {
  const [rows] = await getPool().query('SELECT * FROM collect_items WHERE id = ? LIMIT 1', [id])
  return rows[0] ? mapItem(rows[0], withText) : null
}

export async function retryCollectSummary(id) {
  const item = await readItem(id, true)
  if (!item) fail('找不到这条候选', 404)
  await fillSummary(item, item.source_key === 'github' ? 'GitHub' : item.source_key)
  return readItem(id, false)
}

export async function ignoreCollectItem(id) {
  const item = await readItem(id, false)
  if (!item) fail('找不到这条候选', 404)
  if (item.status === 'published') fail('已经发布的候选不能忽略')
  if (item.status === 'ignored') return item
  await getPool().query(`UPDATE collect_items SET status = 'ignored' WHERE id = ? AND status = 'pending'`, [id])
  return readItem(id, false)
}

export async function publishCollectItem(id, body) {
  const existing = await readItem(id, false)
  if (!existing) fail('找不到这条候选', 404)
  if (existing.status === 'published' && existing.link_id) return { link_id: existing.link_id, item: existing }
  if (existing.status === 'ignored') fail('这条已经忽略')
  if (existing.status === 'published') fail('这条已经发布过，对应收藏已删除')

  const type = String(body?.type || '').trim()
  const category = String(body?.category || '').trim()
  let preview = null
  try { preview = await previewLink(existing.url) }
  catch { preview = null }
  const language = String(existing.metrics?.language || '').trim()
  const input = parseLink({
    type,
    title: existing.title,
    url: existing.url,
    description: existing.summary,
    category,
    tags: language ? [language] : [],
    source: existing.source_key === 'github' ? 'GitHub' : existing.source_key,
    author: existing.author,
    icon: preview?.icon || '',
    color: preview?.color || '#24354c',
    published_at: today(),
    status: 'published',
  })

  const pool = getPool()
  const connection = await pool.getConnection()
  let created = null
  try {
    await connection.beginTransaction()
    const [locked] = await connection.query('SELECT * FROM collect_items WHERE id = ? FOR UPDATE', [id])
    const row = locked[0]
    if (!row) fail('找不到这条候选', 404)
    if (row.status === 'published' && row.link_id) {
      await connection.commit()
      return { link_id: Number(row.link_id), item: mapItem(row) }
    }
    if (row.status !== 'pending') fail(row.status === 'ignored' ? '这条已经忽略' : '这条不能发布')
    const [links] = await connection.query('SELECT id, url FROM links')
    const same = links.find(link => canonicalUrl(link.url) === canonicalUrl(row.url))
    if (same) {
      await connection.query(
        `UPDATE collect_items SET status = 'published', link_id = ?, error = '' WHERE id = ?`,
        [same.id, id],
      )
      await connection.commit()
      return { link_id: Number(same.id), item: await readItem(id, false) }
    }
    created = await insertLink(input)
    await connection.query(
      `UPDATE collect_items SET status = 'published', link_id = ?, error = '' WHERE id = ?`,
      [created.id, id],
    )
    await connection.commit()
    return { link_id: created.id, item: await readItem(id, false) }
  } catch (error) {
    await connection.rollback()
    if (created?.id) await deleteLink(created.id).catch(() => {})
    throw error
  } finally {
    connection.release()
  }
}
