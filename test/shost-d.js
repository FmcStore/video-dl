const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
const fs = require('fs');
(async () => {
  const id = 'qp7p6kxq8hou';
  const t0 = Date.now();
  const r = await fetch(`https://serverhoss.com/d/${id}`, { headers: { 'user-agent': UA, referer: 'https://serverhoss.com/' } });
  const t = await r.text();
  fs.writeFileSync('/root/.hermes/cache/scratch/shost-d.html', t);
  console.log('page', r.status, t.length, Date.now() - t0 + 'ms');
  const grab = (re) => (re.exec(t) || [])[1];
  console.log('title:', grab(/<title>([\s\S]*?)<\/title>/i));
  console.log('var SRC:', grab(/var\s+SRC\s*=\s*['"]([^'"]+)['"]/));
  console.log('SRC-like:', [...t.matchAll(/(?:SRC|src)\s*=\s*['"]([^'"]{10,120})['"]/g)].map((m) => m[1]).slice(0, 6));
  console.log('ip/player paths:', [...new Set([...t.matchAll(/["'](\/[a-z0-9]{2,12}(?:\/[^"']*)?)["']/gi)].map((m) => m[1]))].slice(0, 20));
  console.log('thumbnail:', grab(/class="thumbnail"\s+src="([^"]+)"/i));
})();
