const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
(async () => {
  for (const u of ['https://serverhoss.com/f/8sfh0vnsouq', 'https://serverhoss.com/']) {
    try {
      const t0 = Date.now();
      const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'text/html' } });
      const t = await r.text();
      console.log(u, r.status, t.length, Date.now() - t0 + 'ms', r.headers.get('content-type'), r.headers.get('server'));
      console.log('  title:', (t.match(/<title>([\s\S]*?)<\/title>/) || [])[1]?.slice(0, 80));
      console.log('  cards:', (t.match(/drive-file-card/g) || []).length, 'thumb-link:', (t.match(/thumb-link/g) || []).length,
        'SRC var:', /var\s+SRC\s*=/.test(t), 'folder-chip:', (t.match(/folder-chip/g) || []).length);
      if (r.status !== 200) console.log('  body:', t.slice(0, 300).replace(/\s+/g, ' '));
    } catch (e) { console.log(u, 'ERR', e.message, e.cause && e.cause.code); }
  }
})();
