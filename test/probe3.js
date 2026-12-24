const base = 'http://127.0.0.1:8096';
(async () => {
  const t0 = Date.now();
  const res = await fetch(base + '/api/zip?ids=nxkazqpddflc,tthfhuhkvmp1');
  console.log('ZIP status', res.status, res.headers.get('content-type'), res.headers.get('content-disposition'));
  let bytes = 0;
  const reader = res.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 40_000_000) { reader.cancel(); break; }
  }
  console.log('downloaded bytes', bytes, 'in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
})();
