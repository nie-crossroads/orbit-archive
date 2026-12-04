<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import Search from '@vicons/tabler/es/Search'
import Refresh from '@vicons/tabler/es/Refresh'
import { api } from '../api.js'
import { sections } from '../../sections.js'

const PAGE_SIZE = 10
const rows = ref([])
const runs = ref([])
const sectionRows = ref([])
const categoryRows = ref([])
const loading = ref(true)
const page = ref(1)
const status = ref('pending')
const sourceKey = ref('')
const runId = ref('')
const applied = ref({ status: 'pending', sourceKey: '', runId: '' })
const publishing = ref(false)
const dialogOpen = ref(false)
const current = ref(null)
const form = reactive({ type: 'github', category: '' })

const sourceOptions = computed(() => {
  const keys = new Set(['github', 'github-rising'])
  for (const item of runs.value) if (item.source_key) keys.add(item.source_key)
  return [...keys]
})

const typeOptions = computed(() => {
  const source = sectionRows.value.length
    ? [...sectionRows.value].sort((a, b) => a.sort - b.sort || String(a.id).localeCompare(String(b.id)))
    : sections
  return source.map(item => ({
    value: item.id,
    label: item.visible === false ? `${item.nav}（已隐藏）` : item.nav,
  }))
})

const categoryOptions = computed(() => {
  const names = categoryRows.value
    .filter(item => item.type === form.type)
    .sort((a, b) => a.sort - b.sort || a.id - b.id)
    .map(item => item.name)
  if (!names.length) {
    const section = sections.find(item => item.id === form.type)
    if (section) names.push(...section.categories)
  }
  return names
})

const failedRuns = computed(() => {
  const seen = new Set()
  const failed = []
  for (const run of runs.value) {
    if (seen.has(run.source_key)) continue
    seen.add(run.source_key)
    if (run.status === 'failed') failed.push(run)
  }
  return failed
})
const shown = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return rows.value.slice(start, start + PAGE_SIZE)
})

function sourceLabel(key) {
  if (key === 'github') return '上周新建'
  if (key === 'github-rising') return '星数上涨'
  return key
}

function runError(run) {
  const name = sourceLabel(run.source_key)
  if (!run.error) return `${name} 采集失败`
  return run.error.startsWith(name) ? run.error : `${name}：${run.error}`
}

function runLabel(item) {
  const state = item.status === 'ok' ? '完成' : item.status === 'failed' ? '失败' : '进行中'
  return `#${item.id} ${sourceLabel(item.source_key)} ${state} ${item.found_count} 条`
}

function starsOf(row) {
  const total = Number(row.metrics?.stars)
  const week = Number(row.metrics?.starsWeek)
  const totalText = Number.isFinite(total) && total > 0 ? total.toLocaleString('zh-CN') : ''
  if (Number.isFinite(week) && week > 0) {
    const gain = `+${week.toLocaleString('zh-CN')}`
    return totalText ? `${gain} / ${totalText}` : gain
  }
  return totalText
}

function search() {
  applied.value = { status: status.value, sourceKey: sourceKey.value, runId: runId.value }
  page.value = 1
  return load()
}

function reset() {
  status.value = 'pending'
  sourceKey.value = ''
  runId.value = ''
  return search()
}

async function load() {
  loading.value = true
  try {
    const params = new URLSearchParams()
    if (applied.value.status) params.set('status', applied.value.status)
    if (applied.value.sourceKey) params.set('source_key', applied.value.sourceKey)
    if (applied.value.runId) params.set('run_id', applied.value.runId)
    const [items, runRows, sectionData, categoryData] = await Promise.all([
      api('/api/admin/collect/items?' + params.toString()),
      api('/api/admin/collect/runs'),
      api('/api/admin/sections').catch(() => []),
      api('/api/admin/categories').catch(() => []),
    ])
    rows.value = Array.isArray(items) ? items : []
    runs.value = Array.isArray(runRows) ? runRows : []
    sectionRows.value = Array.isArray(sectionData) ? sectionData : []
    categoryRows.value = Array.isArray(categoryData) ? categoryData : []
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    loading.value = false
  }
}

async function retry(row) {
  try {
    const saved = await api(`/api/admin/collect/items/${row.id}/summary`, { method: 'POST' })
    Object.assign(row, saved)
    ElMessage.success(saved.summary ? '已更新摘要' : '没有生成摘要')
  } catch (error) {
    ElMessage.error(error.message)
  }
}

async function ignore(row) {
  try {
    await ElMessageBox.confirm(`忽略「${row.title}」后不会出现在待确认里。`, '提示', { type: 'warning' })
  } catch { return }
  try {
    await api(`/api/admin/collect/items/${row.id}/ignore`, { method: 'POST' })
    if (applied.value.status === 'pending') rows.value = rows.value.filter(item => item.id !== row.id)
    else Object.assign(row, { status: 'ignored' })
    ElMessage.success('已忽略')
  } catch (error) {
    ElMessage.error(error.message)
  }
}

function openPublish(row) {
  current.value = row
  form.type = sectionRows.value.some(item => item.id === 'github') ? 'github' : (typeOptions.value[0]?.value || 'github')
  form.category = ''
  dialogOpen.value = true
}

async function publish() {
  if (!current.value) return
  if (!String(form.type || '').trim() || !String(form.category || '').trim()) {
    ElMessage.error('请选择栏目和分类')
    return
  }
  publishing.value = true
  try {
    const saved = await api(`/api/admin/collect/items/${current.value.id}/publish`, {
      method: 'POST',
      body: { type: form.type, category: String(form.category).trim() },
    })
    dialogOpen.value = false
    if (applied.value.status === 'pending') rows.value = rows.value.filter(item => item.id !== current.value.id)
    else Object.assign(current.value, saved.item)
    ElMessage.success('已发布到收藏')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    publishing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="crud">
    <el-card class="panel" shadow="never">
      <div class="search-bar">
        <label class="filter-pair">
          <span class="search-label">状态</span>
          <el-select v-model="status" clearable placeholder="全部" class="filter-select">
            <el-option label="待确认" value="pending" />
            <el-option label="已发布" value="published" />
            <el-option label="已忽略" value="ignored" />
          </el-select>
        </label>
        <label class="filter-pair">
          <span class="search-label">来源</span>
          <el-select v-model="sourceKey" clearable placeholder="全部" class="filter-select">
            <el-option v-for="key in sourceOptions" :key="key" :label="sourceLabel(key)" :value="key" />
          </el-select>
        </label>
        <label class="filter-pair">
          <span class="search-label">执行</span>
          <el-select v-model="runId" clearable placeholder="全部" class="filter-select">
            <el-option v-for="item in runs" :key="item.id" :label="runLabel(item)" :value="String(item.id)" />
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
      </div>
    </el-card>

    <el-alert
      v-for="run in failedRuns"
      :key="run.id"
      :title="runError(run)"
      type="error"
      show-icon
      :closable="false"
    />

    <el-card class="panel" shadow="never">
      <el-table v-loading="loading" :data="shown" row-key="id" class="equal-table">
        <el-table-column label="标题" min-width="180">
          <template #default="{ row }">
            <a class="title-link" :href="row.url" target="_blank" rel="noreferrer">{{ row.title }}</a>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="120">
          <template #default="{ row }">
            <el-tag :type="row.source_key === 'github-rising' ? 'warning' : 'success'" effect="plain">{{ sourceLabel(row.source_key) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="星数" width="140">
          <template #default="{ row }">{{ starsOf(row) }}</template>
        </el-table-column>
        <el-table-column label="摘要" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.summary">{{ row.summary }}</span>
            <span v-else-if="row.error" class="fail">{{ row.error }}</span>
            <span v-else class="muted">未配置摘要</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" class-name="ops" width="168" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="retry(row)">摘要</el-button>
            <el-button v-if="row.status === 'pending'" link type="primary" @click="openPublish(row)">发布</el-button>
            <el-button v-if="row.status === 'pending'" link type="danger" @click="ignore(row)">忽略</el-button>
            <span v-if="row.status === 'published'" class="muted">已发布</span>
            <span v-if="row.status === 'ignored'" class="muted">已忽略</span>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          background
          layout="total, prev, pager, next"
          :total="rows.length"
          :page-size="PAGE_SIZE"
        />
      </div>
    </el-card>

    <el-dialog v-model="dialogOpen" title="发布到收藏" width="480px">
      <p v-if="current" class="dialog-title">{{ current.title }}</p>
      <p v-if="current && !current.summary" class="muted">这条还没有摘要，发布后推荐语为空。</p>
      <el-form label-width="72px">
        <el-form-item label="栏目">
          <el-select v-model="form.type" filterable class="full">
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.category" filterable allow-create default-first-option placeholder="选择或输入分类" class="full">
            <el-option v-for="name in categoryOptions" :key="name" :label="name" :value="name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">取消</el-button>
        <el-button type="primary" :loading="publishing" @click="publish">发布</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.crud { display: flex; flex-direction: column; gap: 16px; }
.panel { border-radius: 8px; }
.search-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.filter-pair { display: inline-flex; align-items: center; gap: 12px; }
.search-label { color: var(--el-text-color-regular); font-size: 14px; }
.filter-select { width: 220px; }
.equal-table { width: 100%; }
.equal-table :deep(td.ops .cell) { white-space: nowrap; }
.btn-icon { width: 14px; height: 14px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.title-link { color: var(--el-color-primary); }
.muted { color: var(--el-text-color-secondary); }
.fail { color: var(--el-color-danger); }
.dialog-title { margin: 0 0 8px; }
.full { width: 100%; }
</style>
