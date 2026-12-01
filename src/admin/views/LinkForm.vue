<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api } from '../api.js'
import { sections } from '../../sections.js'

const route = useRoute()
const router = useRouter()
const formRef = ref()
const loading = ref(false)
const saving = ref(false)
const fetching = ref(false)
const fetchUrl = ref('')
const editing = computed(() => route.params.id)
const links = ref([])
const storedCategories = ref([])
const storedSections = ref([])
const iconSrc = computed(() => {
  if (!form.icon) return ''
  const file = /\.(svg|png|jpe?g|webp|gif|ico)$/i.test(form.icon) ? form.icon : form.icon + '.svg'
  return '/assets/logos/' + file
})

function today() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const form = reactive({
  type: 'frontend',
  title: '',
  url: '',
  description: '',
  category: '',
  tags: [],
  source: '',
  author: '',
  icon: '',
  color: '#24354c',
  published_at: today(),
  status: 'published',
})

const typeOptions = computed(() => {
  const source = storedSections.value.length
    ? [...storedSections.value].sort((a, b) => a.sort - b.sort || String(a.id).localeCompare(String(b.id)))
    : sections
  const options = source.map(item => ({
    value: item.id,
    label: item.visible === false ? `${item.nav}（已隐藏）` : item.nav,
  }))
  for (const item of links.value) {
    if (item.type && !options.some(option => option.value === item.type)) options.push({ value: item.type, label: item.type })
  }
  if (form.type && !options.some(option => option.value === form.type)) options.push({ value: form.type, label: form.type })
  return options
})

const categoryOptions = computed(() => {
  const names = storedCategories.value
    .filter(item => item.type === form.type)
    .sort((a, b) => a.sort - b.sort || a.id - b.id)
    .map(item => item.name)
  if (!names.length) {
    const section = sections.find(item => item.id === form.type)
    if (section) names.push(...section.categories)
  }
  for (const item of links.value) {
    if (item.type === form.type && item.category && !names.includes(item.category)) names.push(item.category)
  }
  if (form.category && !names.includes(form.category)) names.push(form.category)
  return names
})

function normalizeType(value) {
  const text = String(value || '').trim()
  const hit = [...storedSections.value, ...sections].find(item => item.id === text || item.nav === text)
  form.type = hit ? hit.id : text
}

const rules = {
  type: [{ required: true, message: '请选择栏目', trigger: 'change' }],
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  url: [
    { required: true, message: '请填写链接', trigger: 'blur' },
    { pattern: /^https?:\/\/\S+$/i, message: '需要以 http 或 https 开头', trigger: 'blur' },
  ],
  category: [{ required: true, message: '请填写分类', trigger: 'change' }],
  published_at: [{ required: true, message: '请选择收录日期', trigger: 'change' }],
}

onMounted(async () => {
  const listJob = api('/api/admin/links').then(data => { links.value = Array.isArray(data) ? data : [] }).catch(() => {})
  const categoryJob = api('/api/admin/categories').then(data => { storedCategories.value = Array.isArray(data) ? data : [] }).catch(() => {})
  const sectionJob = api('/api/admin/sections').then(data => { storedSections.value = Array.isArray(data) ? data : [] }).catch(() => {})
  if (!editing.value) {
    await Promise.all([listJob, categoryJob, sectionJob])
    return
  }
  loading.value = true
  try {
    Object.assign(form, await api('/api/admin/links/' + editing.value))
    await Promise.all([listJob, categoryJob, sectionJob])
  } catch (error) {
    ElMessage.error(error.message)
    router.push('/links')
  } finally {
    loading.value = false
  }
})

async function fetchMeta() {
  const url = fetchUrl.value.trim()
  if (!/^https?:\/\/\S+$/i.test(url)) {
    ElMessage.error('请输入以 http 或 https 开头的链接')
    return
  }
  fetching.value = true
  try {
    const data = await api('/api/admin/link-preview', { method: 'POST', body: { url } })
    form.url = data.url || url
    if (data.title) form.title = data.title
    if (data.description) form.description = data.description
    if (data.source) form.source = data.source
    if (data.color) form.color = data.color
    if (data.icon) form.icon = data.icon
    ElMessage.success(data.title || data.description || data.icon ? '已填入网站信息，可以再修改' : '没有读到网站简介，已填入链接')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    fetching.value = false
  }
}

async function save() {
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    if (!form.color) form.color = '#24354c'
    const body = { ...form, tags: [...form.tags] }
    if (editing.value) await api('/api/admin/links/' + editing.value, { method: 'PUT', body })
    else await api('/api/admin/links', { method: 'POST', body })
    ElMessage.success('已保存')
    router.push('/links')
  } catch (error) {
    if (error?.message) ElMessage.error(error.message)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <el-card v-loading="loading" shadow="never">
    <template #header>{{ editing ? '编辑收藏' : '新增收藏' }}</template>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px" @submit.prevent>
      <el-form-item v-if="!editing" label="待解析链接">
        <div class="fetch-bar">
          <el-input v-model="fetchUrl" placeholder="https:// 要收藏的链接" clearable @keyup.enter="fetchMeta" />
          <el-button type="primary" :loading="fetching" @click="fetchMeta">获取数据</el-button>
        </div>
      </el-form-item>
      <el-divider v-if="!editing" class="fetch-divider" />
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="标题" prop="title">
            <el-input v-model="form.title" maxlength="200" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="链接" prop="url">
            <el-input v-model="form.url" placeholder="https://" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="栏目" prop="type">
            <el-select v-model="form.type" filterable allow-create default-first-option placeholder="选择或输入新栏目" class="full" @change="normalizeType">
              <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="分类" prop="category">
            <el-select v-model="form.category" filterable allow-create default-first-option placeholder="选择或输入新分类" class="full" @change="value => { form.category = String(value || '').trim() }">
              <el-option v-for="name in categoryOptions" :key="name" :label="name" :value="name" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="收录日期" prop="published_at">
            <el-date-picker v-model="form.published_at" type="date" value-format="YYYY-MM-DD" class="full" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="推荐语">
        <el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" show-word-limit />
      </el-form-item>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="来源">
            <el-input v-model="form.source" maxlength="200" placeholder="可留空" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="作者">
            <el-input v-model="form.author" maxlength="100" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="图标">
        <el-image v-if="iconSrc" :src="iconSrc" fit="contain" class="site-icon">
          <template #error><div class="site-icon empty">无图标</div></template>
        </el-image>
        <div v-else class="site-icon empty">获取后显示</div>
      </el-form-item>
      <el-form-item label="上架">
        <el-switch v-model="form.status" active-value="published" inactive-value="hidden" active-text="上架" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
        <el-button @click="router.push('/links')">返回</el-button>
      </el-form-item>
    </el-form>
  </el-card>
</template>

<style scoped>
.full { width: 100%; }
.fetch-bar { display: flex; gap: 12px; width: 100%; }
.fetch-bar .el-input { flex: 1; }
.fetch-divider { margin: 4px 0 18px; border-top-color: var(--el-color-primary); }
.site-icon { width: 64px; height: 64px; border-radius: 8px; background: var(--el-fill-color-light); }
.site-icon.empty { display: flex; align-items: center; justify-content: center; color: var(--el-text-color-secondary); font-size: 12px; }
:deep(.el-date-editor.full) { width: 100%; }
</style>
