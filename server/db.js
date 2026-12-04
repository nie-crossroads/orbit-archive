import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

let pool
let orderSchema = false
let sectionSchema = false

export function hasOrderSchema() {
  return orderSchema
}

export function hasSectionSchema() {
  return sectionSchema
}

function denied(error) {
  return error?.code === 'ER_TABLEACCESS_DENIED_ERROR' || error?.code === 'ER_DBACCESS_DENIED_ERROR' || error?.errno === 1142
}

export function getPool() {
  if (!pool) throw new Error('数据库还没有准备好')
  return pool
}

function config() {
  const password = process.env.MYSQL_PASSWORD
  if (password === undefined) throw new Error('请设置 MYSQL_PASSWORD')
  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password,
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,
    charset: 'utf8mb4',
  }
}

export async function initDatabase() {
  const database = process.env.MYSQL_DATABASE || 'orbit_archive'
  pool = mysql.createPool({ ...config(), database })
  try {
    await pool.query('SELECT 1')
  } catch (error) {
    await pool.end()
    pool = undefined
    if (error?.code !== 'ER_BAD_DB_ERROR') throw error
    const connection = await mysql.createConnection(config())
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
    await connection.end()
    pool = mysql.createPool({ ...config(), database })
  }
  const schema = await readFile(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8')
  for (const statement of schema.split(';').map(item => item.trim()).filter(Boolean)) {
    try {
      await pool.query(statement)
    } catch (error) {
      if (error?.code !== 'ER_TABLEACCESS_DENIED_ERROR') throw error
    }
  }
  await ensureLinkOrder()
  await ensureComments()
  const [tables] = await pool.query('SHOW TABLES')
  const names = new Set(tables.map(row => Object.values(row)[0]))
  for (const name of ['admins', 'sessions', 'links']) {
    if (!names.has(name)) throw new Error(`数据库里还没有 ${name} 表，当前账号也没有建表权限`)
  }
  const [columns] = await pool.query('SHOW COLUMNS FROM links')
  orderSchema = names.has('categories') && columns.some(row => row.Field === 'sort')
  sectionSchema = names.has('sections')
  if (!orderSchema) console.warn('当前数据库账号不能建表或改表，排序还没生效')
  if (!sectionSchema) console.warn('当前数据库没有栏目表')
}

const columnComments = {
  admins: [
    ['id', "INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '管理员编号'"],
    ['username', "VARCHAR(64) NOT NULL COMMENT '登录名'"],
    ['password_hash', "VARCHAR(255) NOT NULL COMMENT '密码哈希'"],
    ['created_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'"],
  ],
  sessions: [
    ['token', "CHAR(64) NOT NULL COMMENT '登录令牌'"],
    ['admin_id', "INT UNSIGNED NOT NULL COMMENT '管理员编号'"],
    ['expires_at', "DATETIME NOT NULL COMMENT '过期时间'"],
  ],
  links: [
    ['id', "INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '收藏编号'"],
    ['type', "VARCHAR(32) NOT NULL COMMENT '栏目 id'"],
    ['title', "VARCHAR(200) NOT NULL COMMENT '标题'"],
    ['url', "VARCHAR(500) NOT NULL COMMENT '链接'"],
    ['description', "VARCHAR(500) NOT NULL DEFAULT '' COMMENT '推荐语'"],
    ['category', "VARCHAR(64) NOT NULL DEFAULT '未分类' COMMENT '分类名称'"],
    ['tags', "JSON NOT NULL COMMENT '标签'"],
    ['source', "VARCHAR(200) NOT NULL DEFAULT '' COMMENT '来源'"],
    ['author', "VARCHAR(100) NOT NULL DEFAULT '' COMMENT '作者'"],
    ['icon', "VARCHAR(64) NOT NULL DEFAULT '' COMMENT '图标文件名，相对 logos 目录'"],
    ['color', "VARCHAR(16) NOT NULL DEFAULT '#24354c' COMMENT '卡片底色'"],
    ['published_at', "DATE NOT NULL COMMENT '收录日期'"],
    ['status', "ENUM('published', 'hidden') NOT NULL DEFAULT 'published' COMMENT '上架状态：published 上架，hidden 下架'"],
    ['sort', "INT NOT NULL DEFAULT 0 COMMENT '同一分类中的显示顺序'"],
    ['created_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'"],
    ['updated_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'"],
  ],
  sections: [
    ['id', "VARCHAR(32) NOT NULL COMMENT '栏目 id'"],
    ['nav', "VARCHAR(32) NOT NULL COMMENT '导航显示名'"],
    ['sort', "INT NOT NULL DEFAULT 0 COMMENT '导航顺序'"],
    ['visible', "TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否在收藏馆显示：1 显示，0 隐藏'"],
    ['created_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'"],
  ],
  categories: [
    ['id', "INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分类编号'"],
    ['type', "VARCHAR(32) NOT NULL COMMENT '所属栏目 id'"],
    ['name', "VARCHAR(64) NOT NULL COMMENT '分类名称'"],
    ['sort', "INT NOT NULL DEFAULT 0 COMMENT '栏目内的显示顺序'"],
    ['created_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'"],
  ],
  collect_runs: [
    ['id', "INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '执行编号'"],
    ['source_key', "VARCHAR(64) NOT NULL COMMENT '来源标识'"],
    ['status', "ENUM('running', 'ok', 'failed') NOT NULL COMMENT '执行状态：running 进行中，ok 完成，failed 失败'"],
    ['found_count', "INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '本次新入库条数'"],
    ['error', "VARCHAR(500) NOT NULL DEFAULT '' COMMENT '失败原因'"],
    ['started_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '开始时间'"],
    ['finished_at', "DATETIME NULL COMMENT '结束时间'"],
  ],
  collect_items: [
    ['id', "INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '候选编号'"],
    ['run_id', "INT UNSIGNED NOT NULL COMMENT '所属执行编号'"],
    ['source_key', "VARCHAR(64) NOT NULL COMMENT '来源标识'"],
    ['external_id', "VARCHAR(200) NOT NULL COMMENT '来源侧编号，GitHub 为 owner/repo'"],
    ['url', "VARCHAR(500) NOT NULL COMMENT '链接'"],
    ['title', "VARCHAR(200) NOT NULL COMMENT '标题'"],
    ['author', "VARCHAR(100) NOT NULL DEFAULT '' COMMENT '作者'"],
    ['raw_text', "TEXT NOT NULL COMMENT '送去生成摘要的原文'"],
    ['summary', "VARCHAR(500) NOT NULL DEFAULT '' COMMENT '模型生成的摘要'"],
    ['metrics', "JSON NOT NULL COMMENT '来源指标，如星数和语言'"],
    ['status', "ENUM('pending', 'published', 'ignored') NOT NULL DEFAULT 'pending' COMMENT '审核状态：pending 待确认，published 已发布，ignored 已忽略'"],
    ['link_id', "INT UNSIGNED NULL COMMENT '发布后对应的收藏编号'"],
    ['error', "VARCHAR(500) NOT NULL DEFAULT '' COMMENT '摘要失败原因'"],
    ['fetched_at', "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间'"],
  ],
}

const tableComments = {
  admins: '后台管理员',
  sessions: '后台登录会话',
  links: '收藏',
  sections: '栏目',
  categories: '分类',
  collect_runs: '采集执行记录',
  collect_items: '待确认的采集候选',
}

async function ensureComments() {
  const database = process.env.MYSQL_DATABASE || 'orbit_archive'
  for (const [table, comment] of Object.entries(tableComments)) {
    const [tables] = await pool.query(
      'SELECT TABLE_COMMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [database, table],
    )
    if (!tables.length || tables[0].TABLE_COMMENT === comment) continue
    try {
      await pool.query(`ALTER TABLE \`${table}\` COMMENT = ?`, [comment])
    } catch (error) {
      if (!denied(error)) throw error
    }
  }
  for (const [table, columns] of Object.entries(columnComments)) {
    const [rows] = await pool.query(
      'SELECT COLUMN_NAME, COLUMN_COMMENT FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [database, table],
    )
    if (!rows.length) continue
    const current = new Map(rows.map(row => [row.COLUMN_NAME, row.COLUMN_COMMENT]))
    const pending = columns.filter(([name, definition]) => {
      const comment = definition.match(/COMMENT '([^']*)'/)?.[1] || ''
      return current.has(name) && current.get(name) !== comment
    })
    if (!pending.length) continue
    const sql = `ALTER TABLE \`${table}\` ${pending.map(([name, definition]) => `MODIFY COLUMN \`${name}\` ${definition}`).join(', ')}`
    try {
      await pool.query(sql)
    } catch (error) {
      if (!denied(error)) throw error
    }
  }
}

async function ensureLinkOrder() {
  const [columns] = await pool.query('SHOW COLUMNS FROM links')
  const fields = new Set(columns.map(row => row.Field))
  if (!fields.has('sort')) {
    try {
      await pool.query('ALTER TABLE links ADD COLUMN sort INT NOT NULL DEFAULT 0 AFTER status')
    } catch (error) {
      if (!denied(error)) throw error
      return
    }
  }
  const [indexes] = await pool.query('SHOW INDEX FROM links')
  if (!indexes.some(row => row.Key_name === 'idx_links_order')) {
    try {
      await pool.query('ALTER TABLE links ADD KEY idx_links_order (type, category, sort, id)')
    } catch (error) {
      if (!denied(error)) throw error
    }
  }
}
