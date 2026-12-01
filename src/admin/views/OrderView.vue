<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api } from '../api.js'
import { sections } from '../../sections.js'

const loading = ref(true)
const saving = ref(false)
const blocked = ref('')
const creating = ref(false)
const draft = ref({ id: '', nav: '' })
const sectionId = ref(sections[0].id)
const categoryName = ref('')
const categories = ref([])
const links = ref([])
const sectionRows = ref([])

const typeOptions = computed(() => {
  const source = sectionRows.value.length
    ? [...sectionRows.value].sort((a, b) => a.sort - b.sort || String(a.id).localeCompare(String(b.id)))
    : sections
  const options = source.map(item => ({
    value: item.id,
    label: item.visible === false ? `${item.nav}（已隐藏）` : item.nav,
  }))
  for (const item of [...categories.value, ...links.value]) {
    if (item.type && !options.some(option => option.value === item.type)) options.push({ value: item.type, label: item.type })
  }
  return options
})

const orderedSections = computed(() => [...sectionRows.value].sort((a, b) => a.sort - b.sort || String(a.id).localeCompare(String(b.id))))

const sectionCategories = computed(() => categories.value
  .filter(item => item.type === sectionId.value)
  .sort((a, b) => a.sort - b.sort || a.id - b.id))

const sectionLinks = computed(() => links.value
  .filter(item => item.type === sectionId.value && item.category === categoryName.value)
  .sort((a, b) => a.sort - b.sort || b.published_at.localeCompare(a.published_at) || b.id - a.id))

watch(sectionCategories, items => {
  if (!items.some(item => item.name === categoryName.value)) categoryName.value = items[0]?.name || ''
})

function countOf(name) {
  return links.value.filter(item => item.type === sectionId.value && item.category === name).length
}

async function load() {
  loading.value = true
  try {
    const [categoryData, linkData, sectionData] = await Promise.all([
      api('/api/admin/categories'),
      api('/api/admin/links'),
      api('/api/admin/sections'),
    ])
    categories.value = Array.isArray(categoryData) ? categoryData : []
    links.value = Array.isArray(linkData) ? linkData : []
    sectionRows.value = Array.isArray(sectionData) ? sectionData : []
  } catch (error) {
    if (error.status === 403) blocked.value = error.message
    else ElMessage.error(error.message)
  } finally {
    loading.value = false
  }
}

async function moveSection(index, delta) {
  const next = index + delta
  const items = orderedSections.value
  if (next < 0 || next >= items.length || saving.value) return
  const ids = items.map(item => item.id)
  const [id] = ids.splice(index, 1)
  ids.splice(next, 0, id)
  saving.value = true
  try {
    sectionRows.value = await api('/api/admin/sections/order', { method: 'PUT', body: { ids } })
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function toggleSection(row, visible) {
  if (saving.value) return
  saving.value = true
  try {
    sectionRows.value = await api('/api/admin/sections/visible', {
      method: 'PATCH',
      body: { id: row.id, visible },
    })
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function renameSection(row) {
  let value = row.nav
  try {
    const result = await ElMessageBox.prompt('栏目名称', '修改栏目', {
      inputValue: row.nav,
      inputValidator: text => {
        const name = String(text || '').trim()
        if (!name || name.length > 32) return '请填写 1 到 32 个字'
        return true
      },
    })
    value = String(result.value || '').trim()
  } catch {
    return
  }
  if (value === row.nav) return
  saving.value = true
  try {
    sectionRows.value = await api('/api/admin/sections', {
      method: 'PATCH',
      body: { id: row.id, nav: value },
    })
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function removeSection(row) {
  try {
    await ElMessageBox.confirm(`删除栏目「${row.nav}」后不能恢复。栏目下还有分类或网站时不能删除。`, '提示', { type: 'warning' })
  } catch { return }
  saving.value = true
  try {
    sectionRows.value = await api('/api/admin/sections', { method: 'DELETE', body: { id: row.id } })
    if (!sectionRows.value.some(item => item.id === sectionId.value)) sectionId.value = sectionRows.value[0]?.id || ''
    ElMessage.success('已删除')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function createSection() {
  const id = draft.value.id.trim()
  const nav = draft.value.nav.trim()
  if (!id || id.length > 32 || !nav || nav.length > 32) {
    ElMessage.error('代号和名称都需要 1 到 32 个字')
    return
  }
  saving.value = true
  try {
    sectionRows.value = await api('/api/admin/sections', { method: 'POST', body: { id, nav } })
    creating.value = false
    draft.value = { id: '', nav: '' }
    sectionId.value = id
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function moveCategory(index, delta) {
  const next = index + delta
  const items = sectionCategories.value
  if (next < 0 || next >= items.length || saving.value) return
  const names = items.map(item => item.name)
  const [name] = names.splice(index, 1)
  names.splice(next, 0, name)
  saving.value = true
  try {
    categories.value = await api('/api/admin/categories/order', {
      method: 'PUT',
      body: { type: sectionId.value, names },
    })
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function removeCategory(row) {
  try {
    await ElMessageBox.confirm(`删除分类「${row.name}」后不能恢复。分类下还有网站时不能删除。`, '提示', { type: 'warning' })
  } catch { return }
  saving.value = true
  try {
    categories.value = await api('/api/admin/categories', {
      method: 'DELETE',
      body: { type: sectionId.value, name: row.name },
    })
    ElMessage.success('已删除')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function rename(row) {
  let value = row.name
  try {
    const result = await ElMessageBox.prompt('分类名称', '修改分类', {
      inputValue: row.name,
      inputValidator: text => {
        const name = String(text || '').trim()
        if (!name || name.length > 64) return '请填写 1 到 64 个字'
        return true
      },
    })
    value = String(result.value || '').trim()
  } catch {
    return
  }
  if (value === row.name) return
  saving.value = true
  try {
    categories.value = await api('/api/admin/categories', {
      method: 'PATCH',
      body: { type: sectionId.value, from: row.name, to: value },
    })
    links.value = links.value.map(item => (
      item.type === sectionId.value && item.category === row.name ? { ...item, category: value } : item
    ))
    if (categoryName.value === row.name) categoryName.value = value
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

async function moveLink(index, delta) {
  const next = index + delta
  const items = sectionLinks.value
  if (next < 0 || next >= items.length || saving.value) return
  const ids = items.map(item => item.id)
  const [id] = ids.splice(index, 1)
  ids.splice(next, 0, id)
  saving.value = true
  try {
    const ordered = await api('/api/admin/links/order', { method: 'PUT', body: { ids } })
    const idsInGroup = new Set(ordered.map(item => item.id))
    links.value = [...links.value.filter(item => !idsInGroup.has(item.id)), ...ordered]
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div v-loading="loading" class="order-page">
    <el-alert v-if="blocked" :title="blocked" type="warning" show-icon :closable="false" />
    <el-card class="panel" shadow="never">
      <label class="filter-pair">
        <span class="search-label">栏目</span>
        <el-select v-model="sectionId" class="filter-select">
          <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </label>
      <p class="hint">越靠前，收藏馆里越靠前。新收藏默认排在该分类最后。</p>
    </el-card>

    <el-card class="panel" shadow="never">
      <template #header>
        <div class="card-head">
          <span>栏目</span>
          <el-button type="primary" :disabled="saving || !!blocked" @click="creating = true">新建栏目</el-button>
        </div>
      </template>
      <el-table :data="orderedSections" row-key="id" empty-text="还没有栏目">
        <el-table-column prop="nav" label="名称" />
        <el-table-column prop="id" label="代号" />
        <el-table-column label="收藏馆显示" width="120">
          <template #default="{ row }">
            <el-switch :model-value="row.visible" :disabled="saving" @change="value => toggleSection(row, value)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="180">
          <template #default="{ $index, row }">
            <el-button link type="primary" :disabled="saving || $index === 0" @click="moveSection($index, -1)">上移</el-button>
            <el-button link type="primary" :disabled="saving || $index === orderedSections.length - 1" @click="moveSection($index, 1)">下移</el-button>
            <el-button link type="primary" :disabled="saving" @click="renameSection(row)">改名</el-button>
            <el-button link type="danger" :disabled="saving" @click="removeSection(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <div class="columns">
      <el-card class="panel" shadow="never">
        <template #header>分类顺序</template>
        <el-table :data="sectionCategories" row-key="id" empty-text="这个栏目还没有分类">
          <el-table-column prop="name" label="分类" />
          <el-table-column label="网站" width="80">
            <template #default="{ row }">{{ countOf(row.name) }}</template>
          </el-table-column>
          <el-table-column label="操作" min-width="180">
            <template #default="{ $index, row }">
              <el-button link type="primary" :disabled="saving || $index === 0" @click="moveCategory($index, -1)">上移</el-button>
              <el-button link type="primary" :disabled="saving || $index === sectionCategories.length - 1" @click="moveCategory($index, 1)">下移</el-button>
              <el-button link type="primary" :disabled="saving" @click="rename(row)">改名</el-button>
              <el-button link type="danger" :disabled="saving" @click="removeCategory(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card class="panel" shadow="never">
        <template #header>
          <div class="card-head">
            <span>网站顺序</span>
            <el-select v-model="categoryName" class="filter-select" placeholder="选择分类">
              <el-option v-for="item in sectionCategories" :key="item.id" :label="item.name" :value="item.name" />
            </el-select>
          </div>
        </template>
        <el-table :data="sectionLinks" row-key="id" empty-text="这个分类里还没有网站">
          <el-table-column prop="title" label="标题" show-overflow-tooltip />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">{{ row.status === 'published' ? '已上架' : '已下架' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="140">
            <template #default="{ $index }">
              <el-button link type="primary" :disabled="saving || $index === 0" @click="moveLink($index, -1)">上移</el-button>
              <el-button link type="primary" :disabled="saving || $index === sectionLinks.length - 1" @click="moveLink($index, 1)">下移</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>

    <el-dialog v-model="creating" title="新建栏目" width="420px">
      <el-form label-width="72px" @submit.prevent>
        <el-form-item label="代号">
          <el-input v-model="draft.id" maxlength="32" placeholder="例如 design" />
        </el-form-item>
        <el-form-item label="名称">
          <el-input v-model="draft.nav" maxlength="32" placeholder="导航上显示的名字" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="creating = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="createSection">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.order-page { display: flex; flex-direction: column; gap: 16px; }
.panel { border-radius: 8px; }
.filter-pair { display: inline-flex; align-items: center; gap: 12px; }
.search-label { color: var(--el-text-color-regular); font-size: 14px; }
.filter-select { width: 220px; }
.hint { margin: 12px 0 0; color: var(--el-text-color-secondary); font-size: 13px; }
.columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 16px; }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
@media (max-width: 960px) {
  .columns { grid-template-columns: 1fr; }
}
</style>
