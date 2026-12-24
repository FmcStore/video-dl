const base = 'http://127.0.0.1:8096';

(async () => {
  // 1. folder resolve
  const f = await fetch(base + '/api/resolve?url=' + encodeURIComponent('https://detik.watch/f/7cxwmu2by6i'));
  const fd = await f.json();
  console.log('FOLDER status', f.status, 'title=', fd.title, 'items=', fd.items?.length, 'pages=', fd.pages);
  console.log('first item:', JSON.stringify(fd.items?.[0]));

  // 2. HEAD size
  const h = await fetch(base + '/api/stream?id=' + fd.items[0].id, { method: 'HEAD' });
  console.log('HEAD status', h.status, 'len', h.headers.get('content-length'), 'cd', h.headers.get('content-disposition'));

  // 3. range GET (first 1024 bytes) -> expect 206
  const r = await fetch(base + '/api/stream?id=' + fd.items[0].id, { headers: { range: 'bytes=0-1023' } });
  const buf = Buffer.from(await r.arrayBuffer());
  console.log('RANGE status', r.status, 'bytes', buf.length, 'ctype', r.headers.get('content-type'), 'cr', r.headers.get('content-range'));

  // 4. download disposition
  const d = await fetch(base + '/api/stream?id=' + fd.items[0].id + '&dl=1', { method: 'HEAD' });
  console.log('DL HEAD', d.status, d.headers.get('content-disposition'));

  // 5. html page
  const p = await fetch(base + '/');
  console.log('PAGE', p.status, (await p.text()).length, 'bytes');
})();
