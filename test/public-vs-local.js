// Compare local vs public (Cloudflare) responses for the same stream.
const targets = [
  ['local', 'http://127.0.0.1:8096'],
  ['public', 'https://grab.marxg.us.ci'],
];
const id = 'nxkazqpddflc';

async function probe(base, range, label) {
  const t0 = Date.now();
  try {
    const r = await fetch(`${base}/api/stream?id=${id}`, { headers: range ? { range } : {} });
    const ab = await r.arrayBuffer();
    const buf = Buffer.from(ab);
    return {
      label,
      range: range || '-',
      status: r.status,
      ct: r.headers.get('content-type'),
      len: r.headers.get('content-length'),
      cr: r.headers.get('content-range'),
      ar: r.headers.get('accept-ranges'),
      cf: r.headers.get('cf-cache-status'),
      server: r.headers.get('server'),
      bytes: buf.length,
      head: buf.slice(4, 12).toString('latin1').replace(/[^\x20-\x7e]/g, '.'),
      ms: Date.now() - t0,
    };
  } catch (e) {
    return { label, range: range || '-', error: e.message, ms: Date.now() - t0 };
  }
}

(async () => {
  for (const [name, base] of targets) {
    console.log('\n===== ' + name + ' =====');
    console.log(JSON.stringify(await probe(base, 'bytes=0-1023', name)));
    console.log(JSON.stringify(await probe(base, 'bytes=6000000-6001023', name)));
    console.log(JSON.stringify(await probe(base, null, name + ' full')));
  }
})();
