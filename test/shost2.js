const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
(async () => {
  const r = await fetch('https://serverhoss.com/f/8sfh0vnsouq', { headers: { 'user-agent': UA } });
  const t = await r.text();
  require('fs').writeFileSync('/root/.hermes/cache/scratch/shost-folder.html', t);
  const links = [...t.matchAll(/href="(\/[def]\/[A-Za-z0-9]+)"[^>]*([^>]*)>/g)].slice(0, 12);
  for (const l of links) console.log(l[1], '|', l[2].replace(/\s+/g, ' ').slice(0, 90));
  console.log('---classes---');
  const cls = new Set([...t.matchAll(/class="([^"]{2,60})"/g)].map((m) => m[1]));
  console.log([...cls].join('\n'));
})();
