import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

async function filesUnder(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  const result = await Promise.all(entries.map(entry => {
    const path = `${folder}/${entry.name}`;
    return entry.isDirectory() ? filesUnder(path) : path;
  }));
  return result.flat();
}

const files = (await filesUnder('dist')).filter(path => !path.endsWith('/sw.js')).sort();
const hash = createHash('sha256');
for (const path of files) hash.update(path).update('\0').update(await readFile(path));
const cacheName = 'midnight-' + hash.digest('hex').slice(0, 16);

await writeFile('dist/sw.js', `const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(files.map(file => './' + file.slice(5)))};
const ROOT = new URL('./', self.location);
const HOME = new URL('./index.html', ROOT);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url =>
    new Request(new URL(url, ROOT), { cache: 'reload' })
  ))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('midnight-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request.mode === 'navigate' ? HOME : event.request);
    return cached ?? fetch(event.request);
  })());
});
`);
