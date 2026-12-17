// Scoped to this GitHub Pages project; authorization is requested from the initiating tab.
// Never cache API responses, credentials or private documents.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  const base = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || e.request.method !== "GET" ||
      ![base+"api/images",base+"api/collaboration/files"].includes(url.pathname)) return;
  e.respondWith((async () => {
    const client = await self.clients.get(e.clientId);
    if (!client) return new Response("Sign in required",{status:401});
    const token = await new Promise(resolve => {
      const c = new MessageChannel();
      const timer = setTimeout(() => resolve(""),3000);
      c.port1.onmessage = event => { clearTimeout(timer); resolve(event.data); c.port1.close(); };
      client.postMessage({type:"research-token"},[c.port2]);
    });
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return new Response("Sign in required",{status:401});
    return fetch("https://system-design-porject-3-web.vercel.app/" + url.pathname.slice(base.length) + url.search, {
      headers:{Authorization:"Bearer "+token,"X-Research-Client":"pages"},
      credentials:"omit",cache:"no-store",mode:"cors"
    });
  })());
});
