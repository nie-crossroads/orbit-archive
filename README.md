# 星图索引

工具与文章收藏站。首页和收藏馆仍是两张静态页，收藏数据来自本机 MySQL。后台用 Vue Router 和 Element Plus 增删改链接。

## 目录

```text
index.html              首页。星空和进入收藏馆的过渡留在这里
catalog.html            收藏馆外壳，交给 CatalogApp.vue
admin.html              后台入口，路由挂在 /admin/
public/assets/          星空、溶入过渡和收藏馆样式，不要改这些动效
src/CatalogApp.vue      收藏馆
src/sections.js         栏目、预设分类、图标名
src/catalog.js          早期示例收藏，接口启动时不再写入
src/admin/              后台页面和路由
server/                 Fastify 接口、建表和初始化数据
```

## 本地开发

本机 MySQL 使用账号 `root`、密码 `123456`。接口会创建数据库 `orbit_archive`。连接写在 `.env`，可以从 `.env.example` 复制。

```sh
npm install
npm run dev
```

- 网站：<http://localhost:5173/>
- 收藏馆：<http://localhost:5173/catalog.html>
- 后台：<http://localhost:5173/admin/>

第一次启动会写入初始收藏，并创建后台账号 `admin` / `admin123`。这个密码只在管理员表还没有该账号时使用。

`npm run dev:web` 只开页面，`npm run dev:api` 只开接口。页面通过 Vite 把 `/api` 转到 `127.0.0.1:3000`。

## 部署

`npm run build` 生成 `dist/`。Nginx 提供静态文件，并把 `/api` 反代到 Node。`/admin` 都回到 `admin.html`，这样刷新后台子页面不会 404。

```nginx
location /api/ {
  proxy_pass http://127.0.0.1:3000;
}
location /admin {
  try_files $uri $uri/ /admin.html;
}
```

Node 用 `npm start` 常驻。站点走 HTTPS 时，把 `.env` 里的 `COOKIE_SECURE` 设为 `1`。
