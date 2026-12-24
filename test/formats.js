// Check what every folder item actually serves: status, content-type, first bytes.
const BASE = 'http://127.0.0.1:8096';

async function main() {
  const r = await fetch(`${BASE}/api/resolve?url=${encodeURIComponent('https://detik.watch/f/7cxwmu2by6i')}`);
  const j = await r.json();
  console.log('folder items:', j.items.length);

  for (const it of j.items) {
    const out = { id: it.id, title: (it.title || '').slice(0, 40) };
    try {
      const s = await fetch(`${BASE}/api/stream?id=${it.id}`, { headers: { range: 'bytes=0-4095' } });
      out.status = s.status;
      out.ct = s.headers.get('content-type');
      out.cr = s.headers.get('content-range');
      const b = Buffer.from(await s.arrayBuffer());
      out.bytes = b.length;
      out.ftyp = b.slice(4, 8).toString('latin1');
      out.brand = b.slice(8, 12).toString('latin1');
      // mp4 boxes start at 4 with 'ftyp'; webm starts with 1a45dfa3
      out.hex = b.slice(0, 4).toString('hex');
      // scan for codec fourccs in the first 4KB
      const headStr = b.toString('latin1');
      out.codecs = ['avc1', 'hvc1', 'hev1', 'av01', 'vp09', 'mp4v'].filter((c) => headStr.includes(c));
    } catch (e) {
      out.error = e.message;
    }
    console.log(JSON.stringify(out));
  }
}
main();
