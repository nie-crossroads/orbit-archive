export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (response.status === 401 && !path.endsWith('/login') && !path.endsWith('/me')) {
    const { router } = await import('./router.js')
    if (router.currentRoute.value.path !== '/login') {
      router.push({ path: '/login', query: { redirect: router.currentRoute.value.fullPath } })
    }
  }
  if (!response.ok) {
    const error = new Error(data?.message || '请求失败')
    error.status = response.status
    throw error
  }
  return data
}
