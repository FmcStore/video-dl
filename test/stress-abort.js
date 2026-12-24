// Stress the exact failure mode: abort range requests mid-body, like a player seeking.
const BASE = 'http://127.0.0.1:8096';
const ids = ['nxkazqpddflc', 'nus5g10g1qib', '0bhfxruv564h'];

async function abortedFetch(id, range) {
  const ctrl = new AbortController();
  const p = fetch(`${BASE}/api/stream?id=${id}`, {
    headers: range ? { range } : {},
    signal: ctrl.signal,
  }).then(async (r) => {
    const reader = r.body.getReader();
    const first = await reader.read();
    return { status: r.status, firstBytes: first.value ? first.value.length : 0 };
  });
  // kill it right after the first chunk lands
  setTimeout(() => ctrl.abort(), 40 + Math.random() * 90);
  try { return await p; } catch (e) { return { aborted: true }; }
}

(async () => {
  let ok = 0, aborted = 0;
  for (let i = 0; i < 60; i++) {
    const id = ids[i % ids.length];
    const start = Math.floor(Math.random() * 8000000);
    const r = await abortedFetch(id, `bytes=${start}-`);
    if (r.aborted) aborted++; else ok++;
    if (i % 10 === 9) console.log(`round ${i + 1}: ok=${ok} aborted=${aborted}`);
  }

  // after the storm the server must still answer correctly
  const probe = await fetch(`${BASE}/api/stream?id=nxkazqpddflc`, { headers: { range: 'bytes=0-2047' } });
  const buf = Buffer.from(await probe.arrayBuffer());
  console.log('post-storm:', probe.status, probe.headers.get('content-type'), buf.length, buf.slice(4, 12).toString('latin1'));
  const health = await fetch(`${BASE}/health`).then((r) => r.json());
  console.log('health:', JSON.stringify(health));
})();
