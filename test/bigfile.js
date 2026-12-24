// Full stream of the biggest folder item through the public domain, counting bytes.
const BASE = process.env.BASE || 'https://grab.marxg.us.ci';
const id = process.env.ID || '0k2m95bhceih';

(async () => {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/stream?id=${id}`, { headers: { range: 'bytes=0-' } });
  console.log('status', r.status, 'ct', r.headers.get('content-type'), 'len', r.headers.get('content-length'), 'cr', r.headers.get('content-range'));
  let got = 0;
  let chunks = 0;
  try {
    for await (const c of r.body) { got += c.length; chunks++; }
  } catch (e) {
    console.log('STREAM ERROR at', got, 'bytes:', e.message);
  }
  console.log('received', got, 'bytes in', chunks, 'chunks,', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  const expect = Number((r.headers.get('content-range') || '').split('/')[1] || r.headers.get('content-length') || 0);
  console.log(expect ? (got === expect ? 'COMPLETE' : `TRUNCATED ${expect - got} bytes short`) : 'no length');
})();
