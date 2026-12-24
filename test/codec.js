// moov atom usually sits at the END for mp42: fetch the tail and look for codec fourccs.
const BASE = 'http://127.0.0.1:8096';

async function tail(id, size) {
  const head = await fetch(`${BASE}/api/stream?id=${id}`, { method: 'HEAD' });
  const total = Number(head.headers.get('content-length') || 0);
  const start = Math.max(0, total - size);
  const r = await fetch(`${BASE}/api/stream?id=${id}`, { headers: { range: `bytes=${start}-` } });
  const buf = Buffer.from(await r.arrayBuffer());
  return { total, buf };
}

function scan(buf) {
  const s = buf.toString('latin1');
  const codecs = ['avc1', 'avcC', 'hvc1', 'hev1', 'hvcC', 'av01', 'av1C', 'vp09', 'vp08', 'mp4v', 'esds', 'avc3'];
  const found = codecs.filter((c) => s.includes(c));
  const moov = s.indexOf('moov');
  return { found, moovAt: moov, len: buf.length };
}

(async () => {
  for (const id of ['0k2m95bhceih', 'nxkazqpddflc', 'tthfhuhkvmp1']) {
    const { total, buf } = await tail(id, 2 * 1024 * 1024);
    console.log(id, 'total', total, JSON.stringify(scan(buf)));
  }
})();
