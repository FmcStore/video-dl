(async () => {
  const paths = ['/health', '/health?x=1', '/health/', '/HEALTH', '/api/resolve?url=nxkazqpddflc', '/api/resolve?url=abc&z=1'];
  for (const p of paths) {
    const r = await fetch('https://grab.marxg.us.ci' + p, { cache: 'no-store' });
    const pw = r.headers.get('x-powered-by') || '-';
    const ct = r.headers.get('content-type') || '-';
    console.log(p.padEnd(34), r.status, 'x-powered-by=' + pw, 'ct=' + ct);
  }
})();
