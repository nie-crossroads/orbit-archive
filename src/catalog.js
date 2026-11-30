// 公开收藏。这个文件会打进静态页面，只放准备公开的链接。
// 新增、修改或下架后执行 npm run build，再把 dist/ 上传到服务器。
const records = [
  { type: 'frontend', title: 'Vue', category: 'UI框架', tags: ['Vue'], description: '用组件和响应式数据构建界面，官方文档从基础写到工程实践。', url: 'https://cn.vuejs.org/', icon: 'vue', color: '#203d34', source: 'Vue 官方文档', published_at: '2026-11-19' },
  { type: 'frontend', title: 'React', category: 'UI框架', tags: ['React'], description: '用组件描述界面，文档用交互示例说明状态如何驱动更新。', url: 'https://zh-hans.react.dev/', icon: 'react', color: '#1c3a4a', source: 'React 官方文档', published_at: '2026-11-18' },
  { type: 'frontend', title: 'Lucide', category: '图标', tags: ['图标'], description: '一套开源线性图标，可以按名称检索并复制到项目里。', url: 'https://lucide.dev/', icon: '', color: '#24354c', published_at: '2026-11-17' },
  { type: 'frontend', title: 'Google Fonts', category: '字体', tags: ['字体'], description: '按语言和风格浏览可以免费使用的网络字体。', url: 'https://fonts.google.com/', icon: '', color: '#24354c', published_at: '2026-11-16' },
  { type: 'backend', title: 'FastAPI', category: '接口', tags: ['Python'], description: '用类型标注描述接口，并自动生成可以试用的文档。', url: 'https://fastapi.tiangolo.com/', icon: '', color: '#203d34', published_at: '2026-11-15' },
  { type: 'backend', title: 'PostgreSQL', category: '数据库', tags: ['数据库'], description: '开源关系数据库，适合作为网站和接口的数据存储。', url: 'https://www.postgresql.org/', icon: '', color: '#1c3a4a', published_at: '2026-11-14' },
  { type: 'agent', title: 'Cursor', category: '编程助手', tags: ['Agent'], description: '在编辑器里阅读代码、修改文件，并把多处改动一次完成。', url: 'https://cursor.com/', icon: '', color: '#24354c', published_at: '2026-11-13' },
  { type: 'agent', title: 'n8n', category: '工作流', tags: ['自动化'], description: '把模型、接口和定时任务串成可以重复运行的流程。', url: 'https://n8n.io/', icon: '', color: '#3d302c', published_at: '2026-11-12' },
  { type: 'github', title: 'GitHub', category: '工具库', tags: ['代码协作'], description: '托管项目代码，通过议题与拉取请求协作维护。', url: 'https://github.com/', icon: 'github', color: '#e2e7ec', published_at: '2026-11-11' },
  { type: 'github', title: 'create-vue', category: '示例项目', tags: ['Vue'], description: '官方脚手架，用来生成一个可以直接运行的 Vue 项目。', url: 'https://github.com/vuejs/create-vue', icon: 'vue', color: '#203d34', source: 'vuejs/create-vue', published_at: '2026-11-10' },
  { type: 'site', title: 'Cloudflare Pages', category: '作品', tags: ['部署'], description: '从仓库或静态文件发布自己的网站。', url: 'https://pages.cloudflare.com/', icon: 'cloudflare', color: '#443025', published_at: '2026-11-09' },
  { type: 'site', title: 'Notion', category: '笔记', tags: ['知识管理'], description: '用页面和数据库整理个人笔记、阅读清单和项目记录。', url: 'https://www.notion.com/', icon: 'notion', color: '#e4e7e9', published_at: '2026-11-08' },
]

export const links = records.map((item, index) => ({
  id: index + 1,
  type: item.type,
  title: item.title,
  url: item.url,
  description: item.description || '',
  category: item.category || '未分类',
  tags: Array.isArray(item.tags) ? item.tags : [],
  source: item.source || '',
  author: item.author || '',
  icon: item.icon || '',
  color: item.color || '#24354c',
  published_at: String(item.published_at || ''),
}))
