const checks = [
  ['https://grab.marxg.us.ci/health', 'json'],
  ['https://grab.marxg.us.ci/', 'html'],
  ['https://grab.marxg.us.ci/api/resolve?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc'), 'json'],
  ['https://grab.marxg.us.ci/api/resolve?url=' + encodeURIComponent('https://detik.watch/f/7cxwmu2by6i'), 'json'],
  ['https://proxy.marxg.us.ci/', 'any'],
  ['https://router.marxg.us.ci/', 'any'],
];

(async () => {
  for (const [url, kind] of checks) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 20000);
      const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' });
      clearTimeout(t);
      let extra = '';
      if (kind === 'json') {
        const j = await res.json().catch(() => null);
        extra = j ? `ok=${j.ok} kind=${j.kind || '-'} items=${j.items ? j.items.length : '-'} title=${(j.title || '').slice(0, 30)}` : 'bad json';
      } else {
        const txt = await res.text();
        extra = `${txt.length}b title=${(txt.match(/<title>([^<]*)/) || [])[1] || '-'}`;
      }
      console.log(res.status, url.slice(0, 70), '|', extra);
    } catch (e) {
      console.log('FAIL', url.slice(0, 70), e.message);
    }
  }
})();
