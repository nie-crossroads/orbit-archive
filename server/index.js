import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import { initDatabase, getPool } from './db.js'
import { seedDatabase } from './seed.js'
import { createSession, deleteSession, readSession, sessionCookie, verifyPassword } from './auth.js'
import {
  deleteLink,
  getLink,
  insertLink,
  listAdminLinks,
  listPublicLinks,
  parseLink,
  updateLink,
  updateLinkStatus,
} from './links.js'
import { previewLink } from './preview.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })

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

app.get('/api/catalog', async () => listPublicLinks())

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

app.get('/api/admin/links', { preHandler: requireAdmin }, async () => listAdminLinks())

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
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
