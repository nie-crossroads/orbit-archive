# 星图索引

仓库名 `orbit-archive`。公开页面是 Vue 3 + Vite，收藏存在本机 MySQL，接口是 Fastify。后台是同一套前端里的 `/admin/`，用 Vue Router 和 Element Plus。

## 命令

```sh
npm install
npm run dev
npm run build
```

`npm run dev` 同时启动 Vite 和 `server/index.js`。开发地址是 `http://localhost:5173/`，后台是 `http://localhost:5173/admin/`。改了页面、样式或交互后，在浏览器里把受影响的流程点一遍再结束。

`.env` 是生产环境配置，不要改。`npm run dev` 和 `npm run dev:api` 读取 `.env.example`：本机 MySQL，用户 `root`，密码 `123456`，库名 `orbit_archive`。`npm start` 读取 `.env`。接口启动时会建库建表，不会往 `links` 写入初始收藏。本地后台初始账号是 `admin` / `admin123`，只在该账号还不存在时创建。

## 页面

`index.html` 和 `catalog.html` 仍是两个构建入口，写在 `vite.config.js` 里，不能合成一个单页，也不能删。

- `index.html`：首页。星空在 `public/assets/sky.js`，进入详情的过渡在 `public/assets/enter.js`。
- `catalog.html`：详情页外壳。`src/main.js` 把 `src/CatalogApp.vue` 挂到 `#app`。数据来自 `GET /api/catalog`。
- `admin.html`：后台。只在这里使用 Vue Router，历史模式的 base 是 `/admin/`。
- `design-gpt/`：本地设计参照，已被忽略，不参与构建，也不要改它的版式。

首页品牌英文是 `ORBIT INDEX`，按钮文案是「进入星图」。详情页品牌英文是 `CROSSROADS`。

收藏馆不要套上 `public/assets/style.css` 以外的组件库样式。Element Plus 只出现在后台，后台页面不要引用 `style.css` 或 `motion.css`。

## 详情页

栏目预设和图标写在 `src/sections.js`。栏目是否显示、显示名和导航顺序在 `sections` 表。`type` 对栏目 id。分类顺序在 `categories.sort`，同一分类里的网站顺序在 `links.sort`。后台「排序」可以调整这三层，也可以隐藏栏目。隐藏的栏目不出现在收藏馆，数据和后台仍保留。栏目下没有分类和网站、分类下没有网站时，才可以删除。新收藏排在该分类最后。后台新增的分类会补进对应栏目的下拉菜单。

- 点栏目：显示该栏目全部分类。
- 悬停栏目：下拉列出分类；鼠标离开后收起，并带过渡。
- 点某个分类：只显示该分类。
- 卡片星标存在 `localStorage` 的 `orbit-stars`。链接用可公开访问的 `https` 地址。

详情页样式在 `public/assets/style.css`。只改用户点名的结构，其余布局保持不动。

## 首页过渡

只在用户要求时改 `enter.js`。

- 按钮描边高光 `520ms`，页面溶化 `3000ms`。
- 过渡用真实首页和详情 iframe，不用截图替换。iframe 地址仍是 `catalog.html`。
- 结束时 `history.pushState` 留在已经渲染好的详情页，不要 `location.assign`。
- 浏览器返回要回到带星空和行星的首页。
- 详情页里要能出现 `.cards article`，过渡会等卡片出现后再开始溶化。

## 后端

`server/index.js` 提供公开目录和管理接口。表在 `server/schema.sql`：`admins`、`sessions`、`links`、`categories`、`sections`。公开接口只返回 `published`，收藏馆只显示 `visible` 的栏目。下架把状态改成 `hidden`，删除才移除记录。已有库启动时会补上 `links.sort`、`categories` 和 `sections`。

已有动效文件不要为了接接口去改：`public/assets/sky.js`、`enter.js`、`arrive.js`、`motion.css`，以及 `index.html` 的结构。

## 不要做

- 不要把首页和收藏馆改成 Vue Router。后台才用路由。
- 不要把 `.taste-skill/`、`.workbuddy/`、`design-max/`、`design-workbud/`、`design-gpt/` 加进仓库。
- 不要主动提交或推送。用户要求提交时，不要包含 `.env`、`node_modules/` 和 `dist/`。`.env.example` 可以提交。

## 提交

只在用户要求时提交。说明里只写这次改动涉及的类型，一行一类，不写空项：

```text
refactor：重构
docs：优化文档
chore：升级 SDK、移除废弃代码
style：样式调整
fix：bug 修复
feat：增加一个功能
perf：优化代码
```

一次提交可以有多行。`chore` 只用于升级依赖、移除废弃代码这类日常改动。

GitHub Contributors 里只能有作者「打酱油的大白菜」。提交时不要改 git config。作者和提交者都用这一次命令的环境变量：

```text
GIT_AUTHOR_NAME=打酱油的大白菜
GIT_AUTHOR_EMAIL=51286508+nie-crossroads@users.noreply.github.com
GIT_COMMITTER_NAME=打酱油的大白菜
GIT_COMMITTER_EMAIL=51286508+nie-crossroads@users.noreply.github.com
```

不要使用 `--author` 把身份改成别的人。不要添加 `Co-authored-by`、`Signed-off-by` 或其他带 Cursor、Workbuddy、cursoragent、workbuddyagent 等 agent 名称或邮箱的信息。
