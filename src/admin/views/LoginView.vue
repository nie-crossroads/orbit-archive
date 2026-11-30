<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import Lock from '@vicons/tabler/es/Lock'
import User from '@vicons/tabler/es/User'
import { api } from '../api.js'
import loginBg from '../assets/admin-login-bg.jpg'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const form = reactive({ username: '', password: '' })

onMounted(() => {
  document.documentElement.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
})
onUnmounted(() => {
  document.documentElement.style.overflow = ''
  document.body.style.overflow = ''
})

async function submit() {
  loading.value = true
  try {
    await api('/api/admin/login', { method: 'POST', body: form })
    ElMessage.success('登录成功')
    router.push(typeof route.query.redirect === 'string' ? route.query.redirect : '/links')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login" :style="{ backgroundImage: `url(${loginBg})` }">
    <div class="panel">
      <h1 class="title-left">Login</h1>
      <h1 class="title-right">Orbit</h1>
      <el-form class="form" @submit.prevent="submit">
        <el-form-item>
          <el-input v-model="form.username" placeholder="Username" autocomplete="username">
            <template #prefix><User class="tabler-icon" /></template>
          </el-input>
        </el-form-item>
        <el-form-item>
          <el-input v-model="form.password" type="password" placeholder="Password" show-password autocomplete="current-password" @keyup.enter="submit">
            <template #prefix><Lock class="tabler-icon" /></template>
          </el-input>
        </el-form-item>
        <el-button class="submit" :loading="loading" native-type="submit">Log in</el-button>
      </el-form>
      <p class="intro">
        A map of tools and pages.<br>
        Add one whenever<br>
        you find it.
      </p>
    </div>
  </div>
</template>

<style scoped>
.login {
  height: 100%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background-size: cover;
  background-position: center;
  font-family: "MutterKrause", "Segoe UI", "Microsoft YaHei", sans-serif;
}
.panel {
  position: relative;
  width: min(585px, calc(100% - 48px));
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto 1fr;
  column-gap: 24px;
  row-gap: 22px;
  padding: 42px 32px;
  border-radius: 18px;
  background: transparent;
  box-shadow:
    0 0 8px rgba(255, 255, 255, 0.9),
    0 0 22px rgba(220, 255, 240, 0.5),
    0 0 48px rgba(255, 255, 255, 0.32);
}
.title-left { grid-column: 1; grid-row: 1; }
.title-right { grid-column: 2; grid-row: 1; }
h1 {
  margin: 0;
  text-align: center;
  font-size: 34px;
  font-weight: 400;
  font-style: italic;
  letter-spacing: 0.02em;
  color: #fff;
  line-height: 1.2;
}
.form {
  grid-column: 1;
  grid-row: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.intro {
  grid-column: 2;
  grid-row: 2;
  align-self: end;
  margin: 0;
  text-align: center;
  font-size: 22px;
  font-style: italic;
  line-height: 2.35;
  color: #fff;
}
.form :deep(.el-input) {
  --el-text-color-placeholder: #ffffff;
  --el-text-color-regular: #ffffff;
  --el-input-icon-color: #ffffff;
  --el-input-text-color: #ffffff;
}
.form :deep(.el-form-item) { width: 100%; margin-bottom: 20px; }
.form :deep(.el-input__wrapper) {
  padding: 4px 0;
  background: transparent;
  box-shadow: none;
  border-radius: 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.55);
}
.form :deep(.el-input__wrapper:hover),
.form :deep(.el-input__wrapper.is-focus) {
  background: transparent;
  box-shadow: none;
  border-bottom-color: #fff;
}
.form :deep(.el-input__inner),
.form :deep(.el-input__inner::placeholder),
.form :deep(.el-input__prefix),
.form :deep(.el-input__suffix),
.submit {
  font-family: "MutterKrause", "Segoe UI", "Microsoft YaHei", sans-serif;
  font-style: italic;
}
.form :deep(.el-input__inner) { color: #fff; height: 34px; }
.form :deep(.el-input__inner::placeholder),
.form :deep(.el-input__inner::-webkit-input-placeholder) { color: #fff; opacity: 1; }
.form :deep(.el-input__prefix),
.form :deep(.el-input__suffix) { color: #fff; }
.tabler-icon { width: 16px; height: 16px; color: #fff; }
.submit {
  width: 128px;
  height: 36px;
  margin-top: 11px;
  border: none;
  border-radius: 999px;
  background: #2ea043;
  color: #fff;
  font-size: 16px;
  letter-spacing: 0.02em;
}
.submit:hover,
.submit:focus { background: #4aa557; color: #fff; }
@media (max-width: 800px) {
  .panel {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto auto;
    padding: 28px 24px;
  }
  .title-left { grid-row: 1; grid-column: 1; }
  .title-right { grid-row: 2; grid-column: 1; }
  .form { grid-row: 3; grid-column: 1; }
  .intro { grid-row: 4; grid-column: 1; }
}
</style>
