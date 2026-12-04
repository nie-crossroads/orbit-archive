import { createRouter, createWebHistory } from 'vue-router'
import { api } from './api.js'
import LoginView from './views/LoginView.vue'
import LinkList from './views/LinkList.vue'
import LinkForm from './views/LinkForm.vue'
import OrderView from './views/OrderView.vue'
import CollectView from './views/CollectView.vue'

export const router = createRouter({
  history: createWebHistory('/admin/'),
  routes: [
    { path: '/login', component: LoginView, meta: { public: true } },
    { path: '/', redirect: '/links' },
    { path: '/links', component: LinkList, meta: { title: '收藏列表' } },
    { path: '/order', component: OrderView, meta: { title: '排序' } },
    { path: '/collect', component: CollectView, meta: { title: '待确认' } },
    { path: '/links/new', component: LinkForm, meta: { title: '新增收藏' } },
    { path: '/links/:id', component: LinkForm, meta: { title: '编辑收藏' } },
  ],
})

router.beforeEach(async to => {
  if (to.meta.public) return true
  try {
    await api('/api/admin/me')
    return true
  } catch (error) {
    if (error.status === 401) return { path: '/login', query: { redirect: to.fullPath } }
    return { path: '/login' }
  }
})
