const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
(async () => {
  for (const u of ['https://detik.watch/d/nxkazqpddflc', 'https://detik.watch/', 'https://detik.watch/f/7cxwmu2by6i']) {
    try {
      const t0 = Date.now();
      const r = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'manual' });
      const t = await r.text();
      console.log(u, r.status, r.headers.get('location'), t.length, Date.now() - t0 + 'ms', (t.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    } catch (e) {
      console.log(u, 'ERR', e.message, e.cause && (e.cause.code || e.cause.message));
    }
  }
})();
