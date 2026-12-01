<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import Search from '@vicons/tabler/es/Search'
import Refresh from '@vicons/tabler/es/Refresh'
import Plus from '@vicons/tabler/es/Plus'
import { api } from '../api.js'
import { sections } from '../../sections.js'

const PAGE_SIZE = 10
const router = useRouter()
const rows = ref([])
const sectionRows = ref([])
const loading = ref(true)
const keyword = ref('')
const type = ref('')
const status = ref('')
const page = ref(1)
const applied = ref({ keyword: '', type: '', status: '' })

const sectionName = id => sectionRows.value.find(item => item.id === id)?.nav || sections.find(item => item.id === id)?.nav || id
const typeOptions = computed(() => {
  const source = sectionRows.value.length ? sectionRows.value : sections
  const options = source.map(item => ({
    value: item.id,
    label: item.visible === false ? `${item.nav}（已隐藏）` : item.nav,
  }))
  for (const item of rows.value) {
    if (item.type && !options.some(option => option.value === item.type)) options.push({ value: item.type, label: item.type })
  }
  return options
})
const filtered = computed(() => rows.value.filter(item => {
  if (applied.value.type && item.type !== applied.value.type) return false
  if (applied.value.status && item.status !== applied.value.status) return false
  const query = applied.value.keyword.trim().toLowerCase()
  if (!query) return true
  return [item.title, item.url, item.category, item.description].join('\n').toLowerCase().includes(query)
}))
const shown = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

function search() {
  applied.value = { keyword: keyword.value, type: type.value, status: status.value }
  page.value = 1
}

function reset() {
  keyword.value = ''
  type.value = ''
  status.value = ''
  search()
}

async function load() {
  loading.value = true
  try {
    const [linkData, sectionData] = await Promise.all([
      api('/api/admin/links'),
      api('/api/admin/sections').catch(() => []),
    ])
    rows.value = linkData
    sectionRows.value = Array.isArray(sectionData) ? sectionData : []
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    loading.value = false
  }
}

async function toggle(row) {
  const next = row.status === 'published' ? 'hidden' : 'published'
  try {
    const saved = await api(`/api/admin/links/${row.id}/status`, { method: 'PATCH', body: { status: next } })
    Object.assign(row, saved)
  } catch (error) {
    ElMessage.error(error.message)
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`删除「${row.title}」后不能恢复。`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await api(`/api/admin/links/${row.id}`, { method: 'DELETE' })
    rows.value = rows.value.filter(item => item.id !== row.id)
    ElMessage.success('已删除')
  } catch (error) {
    ElMessage.error(error.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="crud">
    <el-card class="panel" shadow="never">
      <div class="search-bar">
        <label class="filter-pair">
          <span class="search-label">标题</span>
          <el-input v-model="keyword" placeholder="请输入标题" clearable class="search-input" @keyup.enter="search" />
        </label>
        <label class="filter-pair">
          <span class="search-label">栏目</span>
          <el-select v-model="type" clearable placeholder="全部" class="filter-select">
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </label>
        <label class="filter-pair">
          <span class="search-label">状态</span>
          <el-select v-model="status" clearable placeholder="全部" class="filter-select">
            <el-option label="已上架" value="published" />
            <el-option label="已下架" value="hidden" />
          </el-select>
        </label>
        <el-button type="primary" @click="search">
          <template #icon><Search class="btn-icon" /></template>
          查询
        </el-button>
        <el-button @click="reset">
          <template #icon><Refresh class="btn-icon" /></template>
          重置
        </el-button>
        <el-button type="primary" @click="router.push('/links/new')">
          <template #icon><Plus class="btn-icon" /></template>
          新建
        </el-button>
      </div>
    </el-card>

    <el-card class="panel" shadow="never">
      <el-table
        v-loading="loading"
        :data="shown"
        row-key="id"
        class="equal-table"
        :header-cell-style="{ textAlign: 'center' }"
        :cell-style="{ textAlign: 'center' }"
      >
        <el-table-column prop="title" label="标题" show-overflow-tooltip />
        <el-table-column label="栏目">
          <template #default="{ row }">{{ sectionName(row.type) }}</template>
        </el-table-column>
        <el-table-column prop="category" label="分类" />
        <el-table-column prop="published_at" label="收录日期" />
        <el-table-column label="状态">
          <template #default="{ row }">{{ row.status === 'published' ? '已上架' : '已下架' }}</template>
        </el-table-column>
        <el-table-column label="操作" class-name="ops" min-width="168">
          <template #default="{ row }">
            <el-button link type="primary" @click="router.push('/links/' + row.id)">编辑</el-button>
            <el-button link type="primary" @click="toggle(row)">{{ row.status === 'published' ? '下架' : '上架' }}</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          background
          layout="total, prev, pager, next"
          :total="filtered.length"
          :page-size="PAGE_SIZE"
        />
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.crud { display: flex; flex-direction: column; gap: 16px; }
.panel { border-radius: 8px; }
.search-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.filter-pair { display: inline-flex; align-items: center; gap: 12px; }
.search-label { color: var(--el-text-color-regular); font-size: 14px; }
.search-input, .filter-select { width: 220px; }
.equal-table :deep(td.ops .cell) { white-space: nowrap; }
.btn-icon { width: 14px; height: 14px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.equal-table { width: 100%; }
.equal-table :deep(.cell) { text-align: center; justify-content: center; }
</style>
