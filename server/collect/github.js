const api = 'https://api.github.com'
const weekdays = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }

function headers(accept) {
  const result = {
    accept,
    'user-agent': 'OrbitArchive',
    'x-github-api-version': '2022-11-28',
  }
  const token = String(process.env.GITHUB_TOKEN || '').trim()
  if (token) result.authorization = `Bearer ${token}`
  return result
}

function shanghaiParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date)
  const pick = type => parts.find(part => part.type === type)?.value || ''
  return { year: pick('year'), month: pick('month'), day: pick('day'), weekday: pick('weekday') }
}

function shiftDate(year, month, day, offset) {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  date.setUTCDate(date.getUTCDate() + offset)
  const monthText = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dayText = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}-${monthText}-${dayText}`
}

export function lastWeekRange(now = new Date()) {
  const today = shanghaiParts(now)
  const offset = weekdays[today.weekday] ?? 0
  const end = shiftDate(today.year, today.month, today.day, -(offset + 1))
  const [year, month, day] = end.split('-')
  const start = shiftDate(year, month, day, -6)
  return {
    start,
    end,
    since: `${start}T00:00:00+08:00`,
    until: `${end}T23:59:59.999+08:00`,
  }
}

function githubError(response, body, fallback) {
  let detail = String(body?.message || '')
  if (/rate limit/i.test(detail)) detail = '接口额度用完了，把 GITHUB_TOKEN 写入 .env 后重新执行 npm run collect'
  else detail = detail.slice(0, 180)
  return Object.assign(new Error(detail ? `${fallback}：${detail}` : `${fallback}（${response.status}）`), { statusCode: response.status })
}

async function githubJson(url, accept) {
  let response
  try {
    response = await fetch(url, {
      headers: headers(accept),
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw Object.assign(new Error('没有连上 GitHub'), { statusCode: 502 })
  }
  const text = await response.text()
  let body = null
  try { body = text ? JSON.parse(text) : null }
  catch { body = null }
  if (!response.ok) throw githubError(response, body, 'GitHub 请求失败')
  return body
}

async function readmeOf(fullName) {
  const response = await fetch(`${api}/repos/${fullName}/readme`, {
    headers: headers('application/vnd.github.raw'),
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 404) return ''
  if (!response.ok) return ''
  const text = await response.text()
  return text.slice(0, 3500)
}

async function searchRepos(query, { sort, limit }) {
  const url = new URL(`${api}/search/repositories`)
  url.searchParams.set('q', query)
  url.searchParams.set('sort', sort)
  url.searchParams.set('order', 'desc')
  url.searchParams.set('per_page', String(limit))
  const data = await githubJson(url, 'application/vnd.github+json')
  return Array.isArray(data?.items) ? data.items : []
}

async function toItem(repo, extraMetrics) {
  const fullName = String(repo.full_name || '').trim()
  const htmlUrl = String(repo.html_url || '').trim()
  if (!fullName || !htmlUrl) return null
  let readme = ''
  try { readme = await readmeOf(fullName) }
  catch { /* 单个仓库读不到 README 时仍保留描述。 */ }
  const description = String(repo.description || '').trim()
  return {
    externalId: fullName.slice(0, 200),
    url: htmlUrl,
    title: fullName.slice(0, 200),
    author: String(repo.owner?.login || '').slice(0, 100),
    rawText: [description, readme].filter(Boolean).join('\n\n').slice(0, 4000),
    metrics: {
      stars: Number(repo.stargazers_count) || 0,
      language: repo.language ? String(repo.language).slice(0, 32) : '',
      createdAt: String(repo.created_at || '').slice(0, 40),
      ...extraMetrics,
    },
  }
}

export async function collectGithub(source) {
  const { start, end } = lastWeekRange()
  const extra = String(source.query || '').trim()
  const limit = Math.min(Math.max(Number(source.limit) || 10, 1), 20)
  const repos = await searchRepos([`created:${start}..${end}`, extra].filter(Boolean).join(' '), { sort: 'stars', limit })
  const items = []
  for (const repo of repos) {
    const item = await toItem(repo)
    if (item) items.push(item)
  }
  return items
}

const starBands = [[30, 200], [201, 1000], [1001, 5000], [5001, 40000]]
const dayMs = 24 * 60 * 60 * 1000

function gainedSince(history, sinceMs, untilMs) {
  let gained = 0
  for (const item of history) {
    const weekStart = Number(item?.week) * 1000
    if (!Number.isFinite(weekStart)) continue
    const days = Array.isArray(item.days) ? item.days : []
    for (let index = 0; index < days.length; index += 1) {
      const dayStart = weekStart + index * dayMs
      if (dayStart >= sinceMs && dayStart <= untilMs) gained += Number(days[index]) || 0
    }
  }
  return gained
}

async function starsSince(fullName, sinceMs, untilMs) {
  const url = `${api}/repos/${fullName}/stargazers/history?per_page=2`
  const history = await githubJson(url, 'application/vnd.github+json')
  return gainedSince(Array.isArray(history) ? history : [], sinceMs, untilMs)
}

export async function collectGithubRising(source) {
  if (!String(process.env.GITHUB_TOKEN || '').trim()) {
    throw Object.assign(new Error('统计星数上涨需要 GITHUB_TOKEN，请写入 .env 后重新执行 npm run collect'), { statusCode: 400 })
  }
  const { start, end, since, until } = lastWeekRange()
  const sinceMs = Date.parse(since)
  const untilMs = Date.parse(until)
  const limit = Math.min(Math.max(Number(source.limit) || 10, 1), 10)
  const minStarsWeek = Math.max(Number(source.minStarsWeek) || 40, 1)
  const seen = new Set()
  const candidates = []
  for (const [lowStars, highStars] of starBands) {
    const query = `pushed:${start}..${end} fork:false archived:false stars:${lowStars}..${highStars}`
    const repos = await searchRepos(query, { sort: 'stars', limit: 8 })
    for (const repo of repos) {
      const fullName = String(repo.full_name || '').trim()
      if (!fullName || seen.has(fullName.toLowerCase())) continue
      seen.add(fullName.toLowerCase())
      let gained = 0
      try { gained = await starsSince(fullName, sinceMs, untilMs) }
      catch (error) {
        if (error.statusCode !== 404) throw error
      }
      if (gained >= minStarsWeek) candidates.push({ repo, gained })
    }
  }
  candidates.sort((a, b) => b.gained - a.gained)
  const items = []
  for (const { repo, gained } of candidates.slice(0, limit)) {
    const item = await toItem(repo, { starsWeek: gained })
    if (item) items.push(item)
  }
  return items
}
