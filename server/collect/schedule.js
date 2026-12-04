import { runCollect } from './run.js'

const weekdays = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
let running = false

function shanghaiParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const pick = type => parts.find(part => part.type === type)?.value || ''
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    weekday: pick('weekday'),
    hour: Number(pick('hour')),
    minute: Number(pick('minute')),
    second: Number(pick('second')),
  }
}

function shiftDate(year, month, day, offset) {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  date.setUTCDate(date.getUTCDate() + offset)
  const monthText = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dayText = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}-${monthText}-${dayText}`
}

export function nextMondaySix(now = new Date()) {
  const today = shanghaiParts(now)
  const offset = weekdays[today.weekday] ?? 0
  const daysAhead = (7 - offset) % 7
  const when = shiftDate(today.year, today.month, today.day, daysAhead)
  const at = Date.parse(`${when}T06:00:00+08:00`)
  if (at > now.getTime()) return at
  const later = shiftDate(today.year, today.month, today.day, daysAhead + 7)
  return Date.parse(`${later}T06:00:00+08:00`)
}

async function tick() {
  if (running) return
  running = true
  try {
    await runCollect()
  } catch (error) {
    console.error(error?.message || error)
  } finally {
    running = false
  }
}

export function scheduleCollect() {
  const at = nextMondaySix()
  const when = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at)
  console.log(`下次采集：${when}（上海时间，抓取上一周）`)
  setTimeout(async () => {
    await tick()
    scheduleCollect()
  }, Math.max(0, at - Date.now()))
}
