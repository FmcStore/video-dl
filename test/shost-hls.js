const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
const BASE = 'https://serverhoss.com';
(async () => {
  const s = fs.readFileSync('/root/.hermes/cache/scratch/shost-stream.html', 'utf8');
  // show the player section
  const i = s.indexOf('<source');
  console.log('--- around source ---');
  console.log(s.slice(Math.max(0, i - 500), i + 400).replace(/\s+/g, ' '));
  console.log('--- all m3u8/mp4 mentions ---');
  console.log([...new Set([...s.matchAll(/https?:[^"'\s]+\.(?:m3u8|mp4|ts)/g)].map((m) => m[0]))].slice(0, 10).join('\n'));

  const mp4 = (/<source\s+src="([^"]+)"/i.exec(s) || [])[1];
  const m = await fetch(mp4, { headers: { 'user-agent': UA, referer: BASE + '/' } });
  const m3u8 = await m.text();
  console.log('--- master.m3u8 ---');
  console.log(m3u8.slice(0, 1200));
  console.log('ct:', m.headers.get('content-type'));
  fs.writeFileSync('/root/.hermes/cache/scratch/shost-master.m3u8', m3u8);
})();
