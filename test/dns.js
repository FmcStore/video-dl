const dns = require('dns').promises;
(async () => {
  for (const h of ['grab.marxg.us.ci', 'router.marxg.us.ci', 'proxy.marxg.us.ci', 'solver.marxg.us.ci']) {
    try {
      const c = await dns.resolveCname(h);
      console.log(h.padEnd(24), 'CNAME ->', c.join(', '));
    } catch (e) {
      console.log(h.padEnd(24), 'CNAME ERR', e.code);
    }
  }
})();
