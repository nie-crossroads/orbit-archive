function configured() {
  return Boolean(
    String(process.env.SUMMARY_API_BASE || '').trim()
    && String(process.env.SUMMARY_API_KEY || '').trim()
    && String(process.env.SUMMARY_MODEL || '').trim(),
  )
}

function messageText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map(part => (typeof part?.text === 'string' ? part.text : '')).join('')
}

export async function summarize({ title, url, source, text }) {
  if (!configured()) return { summary: '', error: '' }
  const base = String(process.env.SUMMARY_API_BASE).trim().replace(/\/+$/, '')
  let response
  try {
    response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: AbortSignal.timeout(30000),
      headers: {
        authorization: `Bearer ${process.env.SUMMARY_API_KEY.trim()}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.SUMMARY_MODEL.trim(),
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: '用中文写一段不超过 180 字的摘要，说明这个项目是做什么的、适合谁。不要标题，不要列表。',
          },
          {
            role: 'user',
            content: `标题：${title}\n链接：${url}\n来源：${source}\n正文：\n${String(text || '').slice(0, 4000)}`,
          },
        ],
      }),
    })
  } catch {
    return { summary: '', error: '摘要接口没有连上' }
  }
  if (!response.ok) return { summary: '', error: `摘要接口返回 ${response.status}` }
  let data
  try { data = await response.json() }
  catch { return { summary: '', error: '摘要接口没有返回内容' } }
  const summary = messageText(data?.choices?.[0]?.message?.content).replace(/\s+/g, ' ').trim().slice(0, 500)
  if (!summary) return { summary: '', error: '摘要接口没有返回内容' }
  return { summary, error: '' }
}
