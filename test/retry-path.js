// Does the retry path itself fail? ?r=N forces a fresh scrape of detik.watch.
const BASE = 'http://127.0.0.1:8096';
const id = 'nxkazqpddflc';

(async () => {
  for (let i = 1; i <= 5; i++) {
    const t0 = Date.now();
    const r = await fetch(`${BASE}/api/stream?id=${id}&r=${i}`, { headers: { range: 'bytes=0-1023' } });
    const b = Buffer.from(await r.arrayBuffer());
    console.log(`r=${i}`, r.status, r.headers.get('content-type'), b.length + 'b', (Date.now() - t0) + 'ms',
      r.headers.get('content-type')?.includes('text') ? JSON.stringify(b.toString().slice(0, 90)) : '');
  }
})();
