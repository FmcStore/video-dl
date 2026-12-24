const base = 'http://127.0.0.1:8096';
(async () => {
  for (const id of ['nxkazqpddflc', 'tthfhuhkvmp1', '0k2m95bhceih']) {
    const r = await fetch(base + '/api/resolve?url=' + encodeURIComponent(id));
    const d = await r.json();
    console.log(id, r.status, d.ok ? (d.title || '').slice(0, 40) + ' | ' + d.source : d.error);
  }
  const z = await fetch(base + '/api/zip?ids=nxkazqpddflc,tthfhuhkvmp1');
  console.log('zip', z.status, (await z.text()).slice(0, 200));
})();
