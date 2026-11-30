import { reactive } from 'vue'

export const THEME_COLORS = [
  '#409EFF',
  '#3375B9',
  '#67C23A',
  '#13C2C2',
  '#E6A23C',
  '#F56C6C',
  '#F472B6',
  '#9B59B6',
  '#626AEF',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#6366F1',
  '#14B8A6',
]

const DARK_KEY = 'orbit_admin_dark'
const COLOR_KEY = 'orbit_admin_primary'
const COLLAPSE_KEY = 'orbit_admin_collapse'

function parseHex(hex) {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function mix(hex, target, weight) {
  const a = parseHex(hex)
  const b = parseHex(target)
  const w = weight / 100
  const r = Math.round(a.r * (1 - w) + b.r * w)
  const g = Math.round(a.g * (1 - w) + b.g * w)
  const bl = Math.round(a.b * (1 - w) + b.b * w)
  return `#${[r, g, bl].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

export const theme = reactive({
  dark: localStorage.getItem(DARK_KEY) === '1',
  primary: localStorage.getItem(COLOR_KEY) || '#409EFF',
  collapsed: localStorage.getItem(COLLAPSE_KEY) === '1',
})

export function applyTheme() {
  const root = document.documentElement
  root.classList.toggle('dark', theme.dark)
  root.style.setProperty('--el-color-primary', theme.primary)
  const rgb = parseHex(theme.primary)
  root.style.setProperty('--el-color-primary-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`)
  for (const n of [3, 5, 7, 8, 9]) {
    root.style.setProperty(`--el-color-primary-light-${n}`, mix(theme.primary, '#ffffff', n * 10))
  }
  root.style.setProperty('--el-color-primary-dark-2', mix(theme.primary, '#000000', 20))
}

export function setDark(value) {
  theme.dark = value
  localStorage.setItem(DARK_KEY, value ? '1' : '0')
  applyTheme()
}

export function setPrimary(color) {
  theme.primary = color
  localStorage.setItem(COLOR_KEY, color)
  applyTheme()
}

export function toggleCollapsed() {
  theme.collapsed = !theme.collapsed
  localStorage.setItem(COLLAPSE_KEY, theme.collapsed ? '1' : '0')
}

applyTheme()
