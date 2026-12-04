import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import dotenv from 'dotenv'
import { getPool, initDatabase } from '../db.js'
import { collectGithub, collectGithubRising } from './github.js'
import { sources } from './sources.js'
import { fillSummary, finishRun, insertCandidate, startRun } from './store.js'

function readEnvFile(name) {
  try {
    return dotenv.parse(readFileSync(fileURLToPath(new URL(`../../${name}`, import.meta.url))))
  } catch {
    return {}
  }
}

function fillSecrets() {
  const local = readEnvFile('.env')
  for (const key of ['GITHUB_TOKEN', 'SUMMARY_API_BASE', 'SUMMARY_API_KEY', 'SUMMARY_MODEL']) {
    if (String(process.env[key] || '').trim()) continue
    const value = String(local[key] || '').trim()
    if (value) process.env[key] = value
  }
}

function loadEnv() {
  const dev = process.argv.includes('--dev') || String(process.env.npm_lifecycle_event || '').startsWith('dev')
  const envFile = dev ? '.env.example' : '.env'
  for (const [key, value] of Object.entries(readEnvFile(envFile))) {
    if (dev || process.env[key] === undefined) process.env[key] = value
  }
  fillSecrets()
}

async function collectSource(source) {
  if (source.type === 'github') return collectGithub(source)
  if (source.type === 'github-rising') return collectGithubRising(source)
  throw new Error(`还没有实现来源 ${source.sourceKey}`)
}

export async function runCollect() {
  loadEnv()
  for (const source of sources) {
    const run = await startRun(source.sourceKey)
    if (run.blocked) {
      console.log(`${source.sourceKey} 已有一轮还在执行`)
      continue
    }
    let found = 0
    try {
      const rows = await collectSource(source)
      for (const row of rows) {
        const saved = await insertCandidate(run.id, source.sourceKey, row)
        if (!saved) continue
        found += 1
        await fillSummary(saved, source.type.startsWith('github') ? 'GitHub' : source.sourceKey)
      }
      await finishRun(run.id, 'ok', found, '')
      console.log(`${source.sourceKey} 新入库 ${found} 条`)
    } catch (error) {
      const message = `${source.sourceKey === 'github-rising' ? '星数上涨' : source.sourceKey === 'github' ? '上周新建' : source.sourceKey}：${error.message || '采集失败'}`
      await finishRun(run.id, 'failed', found, message)
      console.error(message)
    }
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  try {
    loadEnv()
    await initDatabase()
    await runCollect()
  } catch (error) {
    console.error(error.message || error)
    process.exitCode = 1
  } finally {
    try { await getPool().end() } catch { /* 数据库还没连上时直接退出。 */ }
  }
}
