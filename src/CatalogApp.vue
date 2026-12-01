<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { sections } from './sections.js'

const homeHref = 'index.html'
const brandIcon = 'assets/orbit.svg'
const iconUrl = icon => /\.(svg|png|jpe?g|webp|gif|ico)$/i.test(icon) ? 'assets/logos/' + icon : 'assets/logos/' + icon + '.svg'
const type = ref(sections[0].id)
const category = ref('全部分类')
const saved = ref([])
const rows = ref([])
const categoryRows = ref([])
const sectionRows = ref([])
const loading = ref(true)
const loadError = ref('')

try {
  const old = JSON.parse(localStorage.getItem('orbit-stars') || '[]')
  if (Array.isArray(old)) saved.value = old.filter(item => typeof item === 'string')
} catch { /* 星标只存在当前浏览器，读不到时从空列表开始。 */ }

onMounted(async () => {
  try {
    const response = await fetch('/api/catalog')
    if (!response.ok) throw new Error('unavailable')
    const data = await response.json()
    const list = Array.isArray(data) ? data : data?.links
    const stored = Array.isArray(data) ? [] : data?.categories
    const storedSections = Array.isArray(data) ? [] : data?.sections
    rows.value = (Array.isArray(list) ? list : []).filter(item => /^https?:\/\//i.test(item.url))
    categoryRows.value = Array.isArray(stored) ? stored : []
    sectionRows.value = Array.isArray(storedSections) ? storedSections : []
  } catch {
    loadError.value = '收藏暂时无法加载。'
  } finally {
    loading.value = false
  }
})

function categoriesOf(section) {
  const stored = categoryRows.value
    .filter(item => item.type === section.id)
    .sort((a, b) => a.sort - b.sort || a.id - b.id)
    .map(item => item.name)
  const names = stored.length ? [...stored] : [...(section.categories || [])]
  for (const item of rows.value) {
    if (item.type === section.id && item.category && !names.includes(item.category)) names.push(item.category)
  }
  return names
}

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, '') }
  catch { return '' }
}

const fallbackIcon = ['M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z']
const navSections = computed(() => {
  if (!sectionRows.value.length) return sections
  return [...sectionRows.value]
    .sort((a, b) => a.sort - b.sort || String(a.id).localeCompare(String(b.id)))
    .map(item => {
      const preset = sections.find(section => section.id === item.id)
      return {
        id: item.id,
        nav: item.nav,
        categories: preset?.categories || [],
        icon: preset?.icon || fallbackIcon,
      }
    })
})
const current = computed(() => navSections.value.find(item => item.id === type.value) || navSections.value[0] || { id: '', nav: '', categories: [], icon: fallbackIcon })
const inType = computed(() => rows.value.filter(item => item.type === type.value))
const categories = computed(() => ['全部分类', ...categoriesOf(current.value)])
const filtered = computed(() => {
  const names = categoriesOf(current.value)
  const rank = name => {
    const index = names.indexOf(name)
    return index === -1 ? names.length : index
  }
  return inType.value.filter(item => category.value === '全部分类' || item.category === category.value)
    .sort((a, b) => rank(a.category) - rank(b.category) || a.sort - b.sort || b.published_at.localeCompare(a.published_at) || b.id - a.id)
})
const groups = computed(() => {
  const grouped = new Map()
  for (const item of filtered.value) {
    const name = item.category || '未分类'
    if (!grouped.has(name)) grouped.set(name, [])
    grouped.get(name).push(item)
  }
  return Array.from(grouped, ([name, items]) => ({ name, items }))
})

watch(categories, values => {
  if (!values.includes(category.value)) category.value = '全部分类'
})

watch(navSections, items => {
  if (!items.some(item => item.id === type.value)) {
    type.value = items[0]?.id || ''
    category.value = '全部分类'
  }
})

function reset() {
  category.value = '全部分类'
}
function setType(next) {
  category.value = '全部分类'
  type.value = next
  window.scrollTo(0, 0)
}
function setCategory(next, name) {
  type.value = next
  category.value = name
  window.scrollTo(0, 0)
}
function toggle(url) {
  saved.value = saved.value.includes(url)
    ? saved.value.filter(item => item !== url)
    : [...saved.value, url]
  try { localStorage.setItem('orbit-stars', JSON.stringify(saved.value)) } catch { /* 无存储权限时星标只保留在本次访问。 */ }
}
</script>

<template>
  <header class="catalog-header">
    <div class="bar wrap">
      <a class="brand" :href="homeHref" target="_top" aria-label="星图索引首页">
        <img class="brand-icon" :src="brandIcon" alt="" width="34" height="34">
        <b>星图索引</b><small>CROSSROADS</small>
      </a>
      <nav aria-label="栏目">
        <div class="nav-item" v-for="n in navSections" :key="n.id">
          <button :class="{ active: type === n.id }" :aria-pressed="type === n.id" aria-haspopup="true"
            @click="setType(n.id)">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path v-for="(d, i) in n.icon" :key="i" :d="d" />
            </svg>
            {{ n.nav }}
          </button>
          <div class="nav-menu">
            <div role="group" :aria-label="n.nav + '分类'">
              <button v-for="c in categoriesOf(n)" :key="c" :class="{ chosen: type === n.id && category === c }"
                :aria-pressed="type === n.id && category === c" @click="setCategory(n.id, c)">{{ c }}</button>
            </div>
          </div>
        </div>
      </nav>
    </div>
  </header>
  <main class="wrap library" id="library" tabindex="-1">
    <h1 id="library-title" class="sr-only">{{ current.nav }}</h1>

    <div id="results" tabindex="-1">
      <div class="state" v-if="loading" role="status">正在加载收藏…</div>
      <div class="state" v-else-if="loadError">
        <h2>收藏暂时无法加载</h2>
        <p>{{ loadError }}</p>
      </div>
      <div v-else-if="filtered.length" class="collection-groups">
        <p class="sr-only" aria-live="polite">{{ filtered.length }} 项收藏</p>
        <section class="resource-group" v-for="group in groups" :key="group.name">
          <div class="group-heading">
            <h2>{{ group.name }}</h2><span class="count">{{ group.items.length }} 项收藏</span>
          </div>
          <div class="cards">
            <article v-for="item in group.items" :key="item.id">
              <div class="cardtop">
                <div class="logo" :style="{ '--tile': item.color || '#24354c' }">
                  <img v-if="item.icon" :src="iconUrl(item.icon)" alt=""><b v-else>{{ item.title.slice(0, 1) }}</b>
                </div>
                <span class="kind">{{ item.category }}</span>
                <button class="star" :aria-label="(saved.includes(item.url) ? '取消星标 ' : '添加星标 ') + item.title"
                  :aria-pressed="saved.includes(item.url)" @click="toggle(item.url)"><i class="bookmark" aria-hidden="true"></i></button>
              </div>
              <h3><a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.title }} <span class="external" aria-hidden="true">↗</span></a></h3>
              <p>{{ item.description }}</p>
              <div class="cardfoot">
                <span>{{ item.source || host(item.url) }}<template v-if="item.author"> · {{ item.author }}</template></span>
              </div>
            </article>
          </div>
        </section>
      </div>
      <div class="state" v-else>
        <h2>没有找到匹配的收藏</h2>
        <p>这个分类里还没有收藏。</p>
        <button @click="reset">查看全部分类</button>
      </div>
    </div>
  </main>
</template>
