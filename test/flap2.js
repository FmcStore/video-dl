(async () => {
  const results = { 200: 0, other: 0 };
  const seq = [];
  for (let i = 0; i < 20; i++) {
    const r = await fetch('https://grab.marxg.us.ci/health', { cache: 'no-store' });
    seq.push(r.status);
    if (r.status === 200) results[200]++; else results.other++;
  }
  console.log('statuses:', seq.join(','));
  console.log('summary:', JSON.stringify(results));

  // also confirm the other hostnames still answer
  for (const [h, label] of [['https://router.marxg.us.ci/', 'router'], ['https://proxy.marxg.us.ci/', 'proxy'], ['https://solver.marxg.us.ci/', 'solver']]) {
    try {
      const r = await fetch(h);
      console.log(label, r.status);
    } catch (e) { console.log(label, 'ERR', e.message); }
  }
})();
