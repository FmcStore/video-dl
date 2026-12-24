(async () => {
  for (let i = 0; i < 10; i++) {
    const r = await fetch('https://grab.marxg.us.ci/health', { cache: 'no-store' });
    const t = await r.text();
    console.log(i, r.status, t.slice(0, 60).replace(/\n/g, ' '), '| cf-cache', r.headers.get('cf-cache-status'));
    await new Promise((s) => setTimeout(s, 700));
  }
})();
