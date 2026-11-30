<script setup>
import { ref, computed, watch } from 'vue'
import { links } from './catalog.js'

const homeHref = 'index.html'
const brandIcon = 'assets/orbit.svg'
const iconUrl = icon => 'assets/logos/' + icon + '.svg'
const sections = [
  { id: 'frontend', nav: '前端', categories: ['UI框架', '图标', '字体'], icon: ['M4 4.5h7.2v7.2H4z', 'M12.8 4.5H20v4.6h-7.2z', 'M12.8 11.7H20v7.8h-7.2z', 'M4 14.3h7.2v5.2H4z'] },
  { id: 'backend', nav: '后端', categories: ['接口', '数据库'], icon: ['M5 5h14v5.2H5z', 'M5 13.8h14v5.2H5z', 'M8 7.6h2', 'M8 16.4h2'] },
  { id: 'agent', nav: 'Agent', categories: ['编程助手', '工作流'], icon: ['M12 3.2 13.7 8.3 19 10l-5.3 1.7L12 16.8l-1.7-5.1L5 10l5.3-1.7z', 'M17.2 15.2l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'] },
  { id: 'github', nav: 'github项目', categories: ['工具库', '示例项目'], icon: ['M6.5 5.1a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z', 'M6.5 15.3a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z', 'M16.6 5.1a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z', 'M6.5 8.7v6.6', 'M16.6 8.7c0 2.8-4.2 3.4-7.2 4.6-1.6.6-2.9 1.5-2.9 4'] },
  { id: 'site', nav: '我的网站', categories: ['作品', '笔记'], icon: ['M12 4.2a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6z', 'M4.2 12h15.6', 'M12 4.2c2 2.3 3 4.9 3 7.8s-1 5.5-3 7.8c-2-2.3-3-4.9-3-7.8s1-5.5 3-7.8z'] },
]
const type = ref(sections[0].id)
const category = ref('全部分类')
const saved = ref([])

try {
  const old = JSON.parse(localStorage.getItem('orbit-stars') || '[]')
  if (Array.isArray(old)) saved.value = old.filter(item => typeof item === 'string')
} catch { /* 星标只存在当前浏览器，读不到时从空列表开始。 */ }

const rows = links.filter(item => /^https?:\/\//i.test(item.url))

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, '') }
  catch { return '' }
}

const current = computed(() => sections.find(item => item.id === type.value) || sections[0])
const inType = computed(() => rows.filter(item => item.type === type.value))
const categories = computed(() => ['全部分类', ...current.value.categories])
const filtered = computed(() => {
  return inType.value.filter(item => category.value === '全部分类' || item.category === category.value)
    .sort((a, b) => b.published_at.localeCompare(a.published_at))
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
        <div class="nav-item" v-for="n in sections" :key="n.id">
          <button :class="{ active: type === n.id }" :aria-pressed="type === n.id" aria-haspopup="true"
            @click="setType(n.id)">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path v-for="(d, i) in n.icon" :key="i" :d="d" />
            </svg>
            {{ n.nav }}
          </button>
          <div class="nav-menu">
            <div role="group" :aria-label="n.nav + '分类'">
              <button v-for="c in n.categories" :key="c" :class="{ chosen: type === n.id && category === c }"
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
      <div v-if="filtered.length" class="collection-groups">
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
