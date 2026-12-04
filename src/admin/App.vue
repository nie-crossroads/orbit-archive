<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Check from '@vicons/tabler/es/Check'
import Globe from '@vicons/tabler/es/Globe'
import LayoutSidebarLeftCollapse from '@vicons/tabler/es/LayoutSidebarLeftCollapse'
import LayoutSidebarLeftExpand from '@vicons/tabler/es/LayoutSidebarLeftExpand'
import Settings from '@vicons/tabler/es/Settings'
import ArrowsSort from '@vicons/tabler/es/ArrowsSort'
import Bookmark from '@vicons/tabler/es/Bookmark'
import BrandGithub from '@vicons/tabler/es/BrandGithub'
import { api } from './api.js'
import { THEME_COLORS, setDark, setPrimary, theme, toggleCollapsed } from './theme.js'
import avatarImg from './assets/siteAvatar.jpg'

const route = useRoute()
const router = useRouter()
const settingsOpen = ref(false)

const crumbs = computed(() => {
  const items = [{ path: '/links', label: 'Orbit' }]
  if (route.path === '/links') {
    items.push({ path: '/links', label: '收藏列表' })
    return items
  }
  if (route.path === '/order') {
    items.push({ path: '/order', label: '排序' })
    return items
  }
  if (route.path === '/collect') {
    items.push({ path: '/collect', label: '待确认' })
    return items
  }
  items.push({ path: '/links', label: '收藏列表' })
  if (typeof route.meta.title === 'string') items.push({ path: route.path, label: route.meta.title })
  return items
})

async function logout() {
  settingsOpen.value = false
  await api('/api/admin/logout', { method: 'POST' })
  router.push('/login')
}
</script>

<template>
  <router-view v-if="route.meta.public" />
  <el-container v-else class="layout">
    <el-aside class="aside" :width="theme.collapsed ? '64px' : '220px'">
      <div class="brand" :class="{ compact: theme.collapsed }">
        {{ theme.collapsed ? 'OR' : 'Orbit' }}
      </div>
      <el-menu
        class="side-menu"
        router
        :collapse="theme.collapsed"
        :collapse-transition="false"
        :default-active="route.path.startsWith('/links') ? '/links' : route.path"
      >
        <el-menu-item index="/links">
          <i class="menu-svg"><Bookmark /></i>
          <span>收藏列表</span>
        </el-menu-item>
        <el-menu-item index="/order">
          <i class="menu-svg"><ArrowsSort /></i>
          <span>排序</span>
        </el-menu-item>
        <el-menu-item index="/collect">
          <i class="menu-svg"><BrandGithub /></i>
          <span>待确认</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container class="body">
      <el-header class="header">
        <div class="header-left">
          <button class="icon-btn" type="button" :title="theme.collapsed ? '展开菜单' : '收起菜单'" @click="toggleCollapsed()">
            <LayoutSidebarLeftExpand v-if="theme.collapsed" />
            <LayoutSidebarLeftCollapse v-else />
          </button>
          <el-breadcrumb separator=">">
            <el-breadcrumb-item
              v-for="(item, index) in crumbs"
              :key="item.path + index"
              :to="index < crumbs.length - 1 ? item.path : undefined"
            >
              {{ item.label }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <a class="icon-btn" href="/" target="_blank" rel="noreferrer" title="打开网站">
            <Globe />
          </a>
          <button class="icon-btn" type="button" title="设置" @click="settingsOpen = true">
            <Settings />
          </button>
          <el-dropdown trigger="hover" @command="logout">
            <span class="avatar-trigger">
              <img class="avatar" :src="avatarImg" alt="">
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>

  <el-drawer v-model="settingsOpen" title="布局设置" size="300px" append-to-body>
    <div class="drawer-block">
      <p class="drawer-label">主题颜色</p>
      <div class="color-grid">
        <button
          v-for="color in THEME_COLORS"
          :key="color"
          type="button"
          class="color-dot"
          :style="{ background: color }"
          :title="color"
          @click="setPrimary(color)"
        >
          <Check v-if="theme.primary === color" class="color-check" />
        </button>
      </div>
    </div>
    <div class="drawer-block">
      <p class="drawer-label">界面设置</p>
      <div class="drawer-row">
        <span>暗黑模式</span>
        <el-switch :model-value="theme.dark" @update:model-value="setDark" />
      </div>
    </div>
  </el-drawer>
  </el-container>
</template>

<style scoped>
.layout { height: 100%; }
.aside {
  display: flex;
  flex-direction: column;
  background: #191a23;
  overflow: hidden;
  transition: width 0.2s ease;
}
.brand {
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-family: "MutterKrause", Georgia, serif;
  font-size: 22px;
  font-style: italic;
  letter-spacing: 0.02em;
  background: #191a23;
}
.brand.compact { font-size: 18px; letter-spacing: 0; }
.side-menu {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  border-right: none !important;
  background: #191a23 !important;
  padding-bottom: 24px;
}
.side-menu :deep(.el-menu) {
  background: #191a23 !important;
  border-right: none;
}
.side-menu :deep(.el-menu-item) {
  color: rgba(255, 255, 255, 0.78) !important;
  background: #191a23 !important;
}
.side-menu :deep(.el-menu-item:hover) {
  background: rgba(255, 255, 255, 0.06) !important;
  color: #fff !important;
}
.side-menu :deep(.el-menu-item.is-active) {
  background: var(--el-color-primary) !important;
  color: #fff !important;
}
.side-menu :deep(.el-menu--collapse .el-menu-item) { padding: 0 20px !important; }
.menu-svg {
  display: inline-flex;
  width: 18px;
  height: 18px;
  margin-right: 10px;
  color: currentColor;
}
.menu-svg :deep(svg) { width: 18px; height: 18px; }
.side-menu :deep(.el-menu--collapse .menu-svg) { margin-right: 0; }
.body { min-width: 0; background: var(--el-bg-color-page); }
.header {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px 0 16px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color);
}
.header-left, .header-right { display: flex; align-items: center; gap: 12px; }
.icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--el-text-color-regular);
  cursor: pointer;
  text-decoration: none;
}
.icon-btn :deep(svg) { width: 18px; height: 18px; }
.icon-btn:hover { background: var(--el-fill-color); color: var(--el-color-primary); }
.avatar-trigger { display: inline-flex; outline: none; cursor: pointer; }
.avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; display: block; }
.main { background: var(--el-bg-color-page); }
.drawer-block + .drawer-block { margin-top: 28px; }
.drawer-label { margin: 0 0 12px; font-size: 14px; color: var(--el-text-color-primary); }
.drawer-row { display: flex; align-items: center; justify-content: space-between; }
.color-grid { display: grid; grid-template-columns: repeat(8, 20px); gap: 10px; }
.color-dot {
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 4px;
  padding: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.color-check { width: 12px; height: 12px; color: #fff; }
</style>
