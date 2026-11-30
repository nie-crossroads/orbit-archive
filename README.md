# 星图档案

Vue 3 + Vite 纯静态收藏目录。页面按 `design-gpt` 的首页和收藏馆还原。收藏写在 `src/catalog.js`，构建后和网页一起发布。浏览器星标保存在本地。

## 开发

```sh
npm install
npm run dev
npm run build
```

新增或修改链接后重新构建，把 `dist/` 交给 Nginx 提供 HTTPS 访问。
