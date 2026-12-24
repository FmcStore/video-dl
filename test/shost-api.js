// End-to-end test of the new host path (serverhoss, HLS).
const BASE = process.env.BASE || 'http://127.0.0.1:8096';
const LINK = 'https://serverhoss.com/f/8sfh0vnsouq';

(async () => {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/resolve?url=${encodeURIComponent(LINK)}`);
  const j = await r.json();
  console.log('resolve folder', r.status, Date.now() - t0 + 'ms', 'ok:', j.ok, 'err:', j.error || '');
  if (!j.ok) return;
  console.log('  title:', j.title, '| host:', j.host, '| items:', j.items.length, '| pages:', j.pages);
  console.log('  first item:', JSON.stringify(j.items[0]).slice(0, 150));

  const id = j.items[0].id;
  const r2 = await fetch(`${BASE}/api/resolve?url=${encodeURIComponent('https://serverhoss.com/d/' + id)}`);
  const f = await r2.json();
  console.log('resolve file', r2.status, 'ok:', f.ok, 'hls:', f.hls, 'title:', (f.title || '').slice(0, 50));
  console.log('  source:', (f.source || '').slice(0, 90));

  // HLS master through our proxy
  const m = await fetch(`${BASE}/api/hls?id=${id}&host=${encodeURIComponent(f.host)}`);
  const mtxt = await m.text();
  console.log('master', m.status, m.headers.get('content-type'), mtxt.length);
  console.log(mtxt.split('\n').slice(0, 8).join('\n').slice(0, 400));

  if (m.ok) {
    const first = mtxt.split('\n').find((l) => l.startsWith('/api/hls'));
    if (first) {
      const v = await fetch(BASE + first);
      const vt = await v.text();
      console.log('variant', v.status, vt.length, vt.split('\n').slice(0, 5).join(' | ').slice(0, 200));
      const seg = vt.split('\n').find((l) => l.startsWith('/api/hls'));
      if (seg) {
        const sr = await fetch(BASE + seg, { headers: { range: 'bytes=0-1023' } });
        const sb = Buffer.from(await sr.arrayBuffer());
        console.log('segment', sr.status, sr.headers.get('content-type'), sb.length, 'sync:', sb[0] === 0x47 ? '0x47 TS' : sb.slice(0, 4).toString('hex'));
      }
    }
  }

  // download path (ffmpeg remux)
  const dl = await fetch(`${BASE}/api/stream?id=${id}&host=${encodeURIComponent(f.host)}&dl=1`);
  console.log('download', dl.status, dl.headers.get('content-type'), dl.headers.get('content-disposition'));
  const buf = Buffer.from(await dl.arrayBuffer());
  console.log('  bytes:', buf.length, 'ftyp at', buf.indexOf('ftyp'));
})();
