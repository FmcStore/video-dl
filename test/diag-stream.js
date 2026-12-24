// Diagnose playback failures: repeated + concurrent range requests through our proxy.
const BASE = 'http://127.0.0.1:8096';
const files = ['nxkazqpddflc', 'nus5g10g1qib', '0bhfxruv564h'];

async function one(id, range) {
  const t0 = Date.now();
  try {
    const r = await fetch(`${BASE}/api/stream?id=${id}`, {
      headers: range ? { range } : {},
    });
    const buf = Buffer.from(await r.arrayBuffer());
    return {
      id,
      range: range || '-',
      status: r.status,
      ct: r.headers.get('content-type'),
      len: r.headers.get('content-length'),
      cr: r.headers.get('content-range'),
      ar: r.headers.get('accept-ranges'),
      bytes: buf.length,
      head: buf.slice(0, 12).toString('hex'),
      ascii: buf.slice(4, 12).toString('latin1').replace(/[^\x20-\x7e]/g, '.'),
      ms: Date.now() - t0,
    };
  } catch (e) {
    return { id, range: range || '-', error: e.message, ms: Date.now() - t0 };
  }
}

(async () => {
  console.log('--- single, first 1KB ---');
  for (const id of files) console.log(JSON.stringify(await one(id, 'bytes=0-1023')));

  console.log('\n--- 5x concurrent ranges on one file (like a player) ---');
  const ranges = ['bytes=0-', 'bytes=0-65535', 'bytes=65536-131071', 'bytes=100000-', 'bytes=0-1'];
  const res = await Promise.all(files.slice(0, 2).flatMap((id) => ranges.map((r) => one(id, r))));
  for (const r of res) console.log(JSON.stringify(r));

  console.log('\n--- 12x sequential on same file (cache/expiry pressure) ---');
  for (let i = 0; i < 12; i++) {
    const r = await one('nxkazqpddflc', `bytes=${i * 1000}-${i * 1000 + 999}`);
    console.log(i, r.status, r.ct, r.bytes, r.ms + 'ms', r.error || '');
  }

  console.log('\n--- no-range GET (first 2KB only) ---');
  const nr = await fetch(`${BASE}/api/stream?id=nxkazqpddflc`);
  console.log('status', nr.status, 'ct', nr.headers.get('content-type'), 'len', nr.headers.get('content-length'));
  const reader = nr.body.getReader();
  const first = await reader.read();
  console.log('first chunk bytes', first.value ? first.value.length : 0);
  await reader.cancel();
})();
