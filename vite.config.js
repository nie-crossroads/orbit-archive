import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

const proxy = {
  '/api': 'http://127.0.0.1:3000',
}

function adminHistory() {
  const rewrite = (req, res, next) => {
    const url = req.url?.split('?')[0] || ''
    if (url === '/admin.html') {
      res.statusCode = 302
      res.setHeader('Location', '/admin/')
      res.end()
      return
    }
    if (url === '/admin') {
      res.statusCode = 302
      res.setHeader('Location', '/admin/')
      res.end()
      return
    }
    if (url === '/admin/' || url.startsWith('/admin/')) {
      req.url = '/admin.html'
    }
    next()
  }
  return {
    name: 'admin-history',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [vue(), adminHistory()],
  server: { proxy },
  preview: { proxy },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        catalog: fileURLToPath(new URL('./catalog.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
})
