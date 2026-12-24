// Does detik.watch throttle under concurrent fresh resolves (what 3 retries + reload cause)?
const BASE = 'http://127.0.0.1:8096';
const id = 'nxkazqpddflc';

(async () => {
  const jobs = [];
  for (let i = 0; i < 8; i++) {
    jobs.push((async () => {
      const t0 = Date.now();
      try {
        const r = await fetch(`${BASE}/api/stream?id=${id}&r=${100 + i}`, { headers: { range: 'bytes=0-255' } });
        const b = Buffer.from(await r.arrayBuffer());
        const ok = (r.headers.get('content-type') || '').startsWith('video');
        return `${i} ${r.status} ${ok ? 'VIDEO' : b.toString().slice(0, 70)} ${Date.now() - t0}ms`;
      } catch (e) { return `${i} ERR ${e.message}`; }
    })());
  }
  const res = await Promise.all(jobs);
  for (const r of res) console.log(r);
})();
