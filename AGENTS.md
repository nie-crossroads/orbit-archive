# 星图索引

Vue 3 + Vite 纯静态站点，仓库名 `orbit-archive`。没有后端，也没有数据库。收藏只写在 `src/catalog.js`，改完后重新构建，把 `dist/` 交给静态托管。

## 命令

```sh
npm install
npm run dev
npm run build
```

开发地址是 `http://localhost:5173/`。改了页面、样式或交互后，在浏览器里把受影响的流程点一遍再结束。

## 页面

两个根目录 HTML 都是构建入口，写在 `vite.config.js` 里，不能删。

- `index.html`：首页。星空在 `public/assets/sky.js`，进入详情的过渡在 `public/assets/enter.js`。
- `catalog.html`：详情页外壳。`src/main.js` 把 `src/CatalogApp.vue` 挂到 `#app`。
- `design-gpt/`：本地设计参照，已被忽略，不参与构建，也不要改它的版式。

首页品牌英文是 `ORBIT INDEX`，按钮文案是「进入星图」。详情页品牌英文是 `CROSSROADS`。

## 详情页

栏目和分类写在 `CatalogApp.vue` 的 `sections`，条目写在 `src/catalog.js`。`type` 对栏目 id。

- 点栏目：显示该栏目全部分类。
- 悬停栏目：下拉列出分类；鼠标离开后收起，并带过渡。
- 点某个分类：只显示该分类。
- 卡片星标存在 `localStorage` 的 `orbit-stars`。链接用可公开访问的 `https` 地址。

详情页样式在 `public/assets/style.css`。只改用户点名的结构，其余布局保持不动。

## 首页过渡

只在用户要求时改 `enter.js`。

- 按钮描边高光 `520ms`，页面溶化 `3000ms`。
- 过渡用真实首页和详情 iframe，不用截图替换。
- 结束时 `history.pushState` 留在已经渲染好的详情页，不要 `location.assign`。
- 浏览器返回要回到带星空和行星的首页。

## 不要做

- 不要加服务端、数据库或 CloudBase。
- 不要为了多页面改成 Vue Router，除非用户明确要求。
- 不要把 `.taste-skill/`、`.workbuddy/`、`design-max/`、`design-workbud/`、`design-gpt/` 加进仓库。
- 不要主动提交或推送。用户要求提交时，不要包含 `.env`、`node_modules/` 和 `dist/`。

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
