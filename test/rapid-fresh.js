// How does detik.watch react to rapid repeated scrapes (what the retry loop does)?
const BASE = 'http://127.0.0.1:8096';

(async () => {
  for (let i = 1; i <= 10; i++) {
    const t0 = Date.now();
    const r = await fetch(`${BASE}/api/stream?id=nxkazqpddflc&r=${i}`, { headers: { range: 'bytes=0-511' } });
    const b = Buffer.from(await r.arrayBuffer());
    const ok = r.headers.get('content-type')?.startsWith('video');
    console.log(i, r.status, r.headers.get('content-type'), b.length + 'b', (Date.now() - t0) + 'ms', ok ? '' : JSON.stringify(b.toString().slice(0, 120)));
  }
})();
