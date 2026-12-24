(async () => {
  for (const p of ['/health', '/', '/app.js?v=2', '/api/resolve?url=nxkazqpddflc', '/nope']) {
    const r = await fetch('https://grab.marxg.us.ci' + p, { cache: 'no-store' });
    const h = {};
    r.headers.forEach((v, k) => { h[k] = v; });
    const body = (await r.text()).slice(0, 80).replace(/\n/g, ' ');
    console.log('\n==', p, r.status);
    console.log(JSON.stringify(h));
    console.log('body:', body);
  }
})();
