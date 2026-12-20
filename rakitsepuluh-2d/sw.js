const prefix = 'rakitsepuluh-' + self.registration.scope
const version = prefix + '__BUILD__'
const files = __FILES__

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(files)))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== version).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(version)
    const cached = await cache.match(request.mode === 'navigate' ? './index.html' : request)
    if (!cached) return fetch(request)
    const range = request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
    if (!range) return cached
    const data = await cached.blob()
    const start = Number(range[1])
    const end = Math.min(Number(range[2] || data.size - 1), data.size - 1)
    if (start > end) return new Response(null, { status: 416 })
    return new Response(data.slice(start, end + 1, data.type), { status: 206, headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${data.size}`,
      'Content-Length': String(end - start + 1),
      'Content-Type': data.type,
    } })
  })())
})
