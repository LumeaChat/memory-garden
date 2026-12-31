// Retire the earlier Memory Garden worker without caching account responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(/^memory-garden-v\d+$/.test(name))await caches.delete(name);
  await self.clients.claim();
  await self.registration.unregister();
})()));
