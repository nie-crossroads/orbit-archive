import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import { hasOrderSchema, hasSectionSchema, initDatabase, getPool } from './db.js'
import { seedDatabase } from './seed.js'
import { createSession, deleteSession, readSession, sessionCookie, verifyPassword } from './auth.js'
import { deleteCategory, listCategories, renameCategory, reorderCategories } from './categories.js'
import {
  createSection,
  deleteSection,
  listSections,
  renameSection,
  reorderSections,
  setSectionVisible,
} from './sectionsStore.js'
import {
  deleteLink,
  getLink,
  insertLink,
  listAdminLinks,
  listPublicLinks,
  parseLink,
  reorderLinks,
  updateLink,
  updateLinkStatus,
} from './links.js'
import { previewLink } from './preview.js'
import { scheduleCollect } from './collect/schedule.js'
import { ignoreCollectItem, listCollectItems, listCollectRuns, publishCollectItem, retryCollectSummary } from './collect/store.js'

const dev = String(process.env.npm_lifecycle_event || '').startsWith('dev')
dotenv.config({
  path: fileURLToPath(new URL(dev ? '../.env.example' : '../.env', import.meta.url)),
  override: dev,
})

const app = Fastify({ logger: true })
await app.register(cookie)

app.setErrorHandler((error, request, reply) => {
  const status = error.statusCode || 500
  if (status >= 500) request.log.error(error)
  reply.code(status).send({ message: status >= 500 ? '服务暂时不可用' : error.message })
})

function linkId(request) {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    const error = new Error('找不到这条收藏')
    error.statusCode = 404
    throw error
  }
  return id
}

async function requireAdmin(request, reply) {
  const admin = await readSession(request.cookies[sessionCookie.name])
  if (!admin) return reply.code(401).send({ message: '请先登录' })
  request.admin = admin
}

app.get('/api/health', async () => ({ ok: true }))

app.get('/api/catalog', async () => ({
  links: await listPublicLinks(),
  categories: await listCategories(),
  sections: await listSections({ visibleOnly: true }),
}))

app.post('/api/admin/login', async (request, reply) => {
  const username = String(request.body?.username || '').trim()
  const password = String(request.body?.password || '')
  const [rows] = await getPool().query(
    'SELECT id, username, password_hash FROM admins WHERE username = ? LIMIT 1',
    [username],
  )
  const admin = rows[0]
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    return reply.code(401).send({ message: '账号或密码不正确' })
  }
  const token = await createSession(admin.id)
  reply.setCookie(sessionCookie.name, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1',
    maxAge: sessionCookie.maxAge,
  })
  return { username: admin.username }
})

app.post('/api/admin/logout', async (request, reply) => {
  await deleteSession(request.cookies[sessionCookie.name])
  reply.clearCookie(sessionCookie.name, { path: '/' })
  return { ok: true }
})

app.get('/api/admin/me', { preHandler: requireAdmin }, async request => ({
  username: request.admin.username,
}))

app.post('/api/admin/link-preview', { preHandler: requireAdmin }, async request => {
  return previewLink(request.body?.url)
})

app.get('/api/admin/collect/runs', { preHandler: requireAdmin }, async () => listCollectRuns())

app.get('/api/admin/collect/items', { preHandler: requireAdmin }, async request => listCollectItems(request.query))

app.post('/api/admin/collect/items/:id/summary', { preHandler: requireAdmin }, async request => retryCollectSummary(linkId(request)))

app.post('/api/admin/collect/items/:id/ignore', { preHandler: requireAdmin }, async request => ignoreCollectItem(linkId(request)))

app.post('/api/admin/collect/items/:id/publish', { preHandler: requireAdmin }, async request => publishCollectItem(linkId(request), request.body))

app.get('/api/admin/links', { preHandler: requireAdmin }, async () => listAdminLinks())

app.put('/api/admin/links/order', { preHandler: requireAdmin }, async request => {
  return reorderLinks(request.body?.ids)
})

function requireSections() {
  if (!hasSectionSchema()) {
    const error = new Error('当前数据库没有栏目表')
    error.statusCode = 403
    throw error
  }
}

app.get('/api/admin/sections', { preHandler: requireAdmin }, async () => {
  requireSections()
  return listSections()
})

app.post('/api/admin/sections', { preHandler: requireAdmin }, async request => {
  requireSections()
  return createSection(request.body?.id, request.body?.nav)
})

app.put('/api/admin/sections/order', { preHandler: requireAdmin }, async request => {
  requireSections()
  return reorderSections(request.body?.ids)
})

app.patch('/api/admin/sections', { preHandler: requireAdmin }, async request => {
  requireSections()
  return renameSection(request.body?.id, request.body?.nav)
})

app.patch('/api/admin/sections/visible', { preHandler: requireAdmin }, async request => {
  requireSections()
  return setSectionVisible(request.body?.id, request.body?.visible !== false && request.body?.visible !== 0)
})

app.delete('/api/admin/sections', { preHandler: requireAdmin }, async request => {
  requireSections()
  return deleteSection(request.body?.id)
})

app.get('/api/admin/categories', { preHandler: requireAdmin }, async () => {
  if (!hasOrderSchema()) {
    const error = new Error('当前数据库账号不能建表或改表，排序还没生效')
    error.statusCode = 403
    throw error
  }
  return listCategories()
})

app.put('/api/admin/categories/order', { preHandler: requireAdmin }, async request => {
  const type = String(request.body?.type || '').trim()
  if (!type || type.length > 32) {
    const error = new Error('请选择栏目')
    error.statusCode = 400
    throw error
  }
  return reorderCategories(type, request.body?.names)
})

app.patch('/api/admin/categories', { preHandler: requireAdmin }, async request => {
  const type = String(request.body?.type || '').trim()
  if (!type || type.length > 32) {
    const error = new Error('请选择栏目')
    error.statusCode = 400
    throw error
  }
  return renameCategory(type, request.body?.from, request.body?.to)
})

app.delete('/api/admin/categories', { preHandler: requireAdmin }, async request => {
  const type = String(request.body?.type || '').trim()
  if (!type || type.length > 32) {
    const error = new Error('请选择栏目')
    error.statusCode = 400
    throw error
  }
  return deleteCategory(type, request.body?.name)
})

app.get('/api/admin/links/:id', { preHandler: requireAdmin }, async request => {
  const link = await getLink(linkId(request))
  if (!link) {
    const error = new Error('找不到这条收藏')
    error.statusCode = 404
    throw error
  }
  return link
})

app.post('/api/admin/links', { preHandler: requireAdmin }, async request => {
  return insertLink(parseLink(request.body))
})

app.put('/api/admin/links/:id', { preHandler: requireAdmin }, async request => {
  const link = await updateLink(linkId(request), parseLink(request.body))
  if (!link) {
    const error = new Error('找不到这条收藏')
    error.statusCode = 404
    throw error
  }
  return link
})

app.patch('/api/admin/links/:id/status', { preHandler: requireAdmin }, async request => {
  const status = request.body?.status === 'hidden' ? 'hidden' : request.body?.status
  if (status !== 'published' && status !== 'hidden') {
    const error = new Error('状态不正确')
    error.statusCode = 400
    throw error
  }
  const link = await updateLinkStatus(linkId(request), status)
  if (!link) {
    const error = new Error('找不到这条收藏')
    error.statusCode = 404
    throw error
  }
  return link
})

app.delete('/api/admin/links/:id', { preHandler: requireAdmin }, async request => {
  const removed = await deleteLink(linkId(request))
  if (!removed) {
    const error = new Error('找不到这条收藏')
    error.statusCode = 404
    throw error
  }
  return { ok: true }
})

const port = Number(process.env.PORT || 3000)
try {
  await initDatabase()
  await seedDatabase()
  await app.listen({ port, host: '127.0.0.1' })
  scheduleCollect()
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
