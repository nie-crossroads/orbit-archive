import { lookup } from 'node:dns/promises'
import { mkdir, writeFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const logosDir = fileURLToPath(new URL('../public/assets/logos/fetched/', import.meta.url))
const htmlLimit = 700 * 1024
const iconLimit = 512 * 1024

function fail(message) {
  const error = new Error(message)
  error.statusCode = 400
  throw error
}

function isPrivate(ip) {
  const value = ip.toLowerCase()
  if (value.startsWith('::ffff:')) return isPrivate(value.slice(7))
  if (value.includes(':')) {
    return value === '::1' || value === '::' || value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe8') || value.startsWith('fe9') || value.startsWith('fea') || value.startsWith('feb')
  }
  const parts = value.split('.').map(Number)
  if (parts.length !== 4 || parts.some(part => Number.isNaN(part) || part < 0 || part > 255)) return true
  const [a, b] = parts
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
}

async function assertPublic(raw) {
  let url
  try { url = new URL(raw) }
  catch { fail('请输入有效链接') }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') fail('只支持 http 或 https')
  if (url.username || url.password) fail('这个地址不能抓取')
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) fail('这个地址不能抓取')
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (!addresses.length || addresses.some(item => isPrivate(item.address))) fail('这个地址不能抓取')
  return url
}

async function readLimited(raw, limit) {
  let current = raw
  for (let hop = 0; hop < 4; hop += 1) {
    const url = await assertPublic(current)
    let response
    try {
      response = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; OrbitArchive/1.0)',
          accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8',
        },
      })
    } catch {
      fail('没有打开这个网站，请检查链接')
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location')
      if (!location) fail('网站没有返回可读取的页面')
      current = new URL(location, url).href
      continue
    }
    if (!response.ok || !response.body) fail('网站暂时无法打开')
    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        break
      }
      chunks.push(value)
    }
    return {
      url: response.url || url.href,
      bytes: Buffer.concat(chunks.map(chunk => Buffer.from(chunk))),
      type: response.headers.get('content-type') || '',
    }
  }
  fail('跳转次数过多')
}

function decode(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, 'i'))
  return match ? match[1] ?? match[2] ?? match[3] ?? '' : ''
}

function meta(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || []
  for (const tag of tags) {
    const property = (attr(tag, 'property') || attr(tag, 'name')).toLowerCase()
    if (property === key) return decode(attr(tag, 'content'))
  }
  return ''
}

function colorOf(value) {
  const text = value.trim()
  const full = text.match(/^#([0-9a-f]{6})$/i)
  if (full) return `#${full[1].toLowerCase()}`
  const short = text.match(/^#([0-9a-f]{3})$/i)
  if (short) return `#${short[1].split('').map(char => char + char).join('').toLowerCase()}`
  return ''
}

function iconCandidates(html, pageUrl) {
  const found = []
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = attr(tag, 'rel').toLowerCase().split(/\s+/)
    const href = attr(tag, 'href')
    if (!href || href.startsWith('data:')) continue
    let score = 0
    if (rel.includes('apple-touch-icon')) score = 3
    else if (rel.includes('icon')) score = 2
    else if (rel.includes('shortcut')) score = 1
    if (!score) continue
    try { found.push({ href: new URL(href, pageUrl).href, score }) }
    catch { /* 相对地址无法解析时跳过。 */ }
  }
  found.sort((a, b) => b.score - a.score)
  try { found.push({ href: new URL('/favicon.ico', pageUrl).href, score: 0 }) }
  catch { /* 页面地址异常时不再追加默认图标。 */ }
  return [...new Set(found.map(item => item.href))]
}

function imageExt(bytes) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpg'
  if (bytes.length >= 6) {
    const gif = bytes.toString('ascii', 0, 6)
    if (gif === 'GIF87a' || gif === 'GIF89a') return 'gif'
  }
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (bytes.length >= 4 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return 'ico'
  const head = bytes.subarray(0, 240).toString('utf8').trimStart().toLowerCase()
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'svg'
  return ''
}

async function saveIcon(pageUrl, html) {
  const host = new URL(pageUrl).hostname.replace(/^www\./, '')
  const slug = host.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'site'
  for (const candidate of iconCandidates(html, pageUrl)) {
    try {
      const file = await readLimited(candidate, iconLimit)
      const ext = imageExt(file.bytes)
      if (!ext) continue
      const name = `fetched/${slug}.${ext}`
      await mkdir(logosDir, { recursive: true })
      await writeFile(path.join(logosDir, `${slug}.${ext}`), file.bytes)
      return name
    } catch { /* 某个图标地址失败时继续试下一个。 */ }
  }
  return ''
}

export async function previewLink(raw) {
  const page = await readLimited(String(raw || '').trim(), htmlLimit)
  const html = page.bytes.toString('utf8')
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = (meta(html, 'og:title') || (titleMatch ? decode(titleMatch[1]) : '')).slice(0, 200)
  const description = (meta(html, 'og:description') || meta(html, 'description')).slice(0, 500)
  const source = (meta(html, 'og:site_name')).slice(0, 200)
  const color = colorOf(meta(html, 'theme-color'))
  const icon = await saveIcon(page.url, html)
  return { url: page.url, title, description, source, color, icon }
}
