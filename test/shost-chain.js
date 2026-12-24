// Walk the serverhoss chain: /d -> var SRC -> playerPath -> stream.php -> <source>
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
const BASE = 'https://serverhoss.com';
const fs = require('fs');

(async () => {
  const id = 'qp7p6kxq8hou';
  const pageUrl = `${BASE}/d/${id}`;
  const html = await (await fetch(pageUrl, { headers: { 'user-agent': UA } })).text();
  const playerSrc = (/(?:var\s+SRC\s*=\s*|SRC\s*=\s*)['"]([^'"]+)/.exec(html) || [])[1];
  console.log('playerSrc', (playerSrc || '').slice(0, 70));
  const playerUrl = playerSrc.startsWith('http') ? playerSrc : BASE + playerSrc;
  const pHtml = await (await fetch(playerUrl, { headers: { 'user-agent': UA, referer: pageUrl } })).text();
  fs.writeFileSync('/root/.hermes/cache/scratch/shost-player.html', pHtml);
  console.log('player page', pHtml.length, 'playerPath?', /playerPath/.test(pHtml));
  let pp = (/(?:const|let|var)\s+playerPath\s*=\s*["']([^"']+)/.exec(pHtml) || [])[1];
  console.log('playerPath raw', (pp || '').slice(0, 140));
  if (!pp) {
    console.log([...pHtml.matchAll(/(?:href|src|action|const\s+\w+)\s*=\s*["']([^"']{5,140})/g)].map((m) => m[1]).slice(0, 25).join('\n'));
    return;
  }
  pp = pp.replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&');
  const sHtml = await (await fetch(pp, { headers: { 'user-agent': UA, referer: pageUrl } })).text();
  fs.writeFileSync('/root/.hermes/cache/scratch/shost-stream.html', sHtml);
  const mp4 = (/<source\s+src="([^"]+)"/i.exec(sHtml) || [])[1];
  console.log('stream page', sHtml.length, 'mp4:', (mp4 || '').slice(0, 100));
  if (mp4) {
    const host = new URL(mp4).host;
    const r = await fetch(mp4, { headers: { 'user-agent': UA, range: 'bytes=0-1023', referer: BASE + '/' } });
    const b = Buffer.from(await r.arrayBuffer());
    console.log('cdn w/ referer base:', r.status, r.headers.get('content-type'), b.length, b.slice(4, 8).toString('latin1'));
    const r2 = await fetch(mp4, { headers: { 'user-agent': UA, range: 'bytes=0-1023', referer: pageUrl } });
    console.log('cdn w/ referer page:', r2.status, r2.headers.get('content-type'));
    const r3 = await fetch(mp4, { headers: { 'user-agent': UA, range: 'bytes=0-1023' } });
    console.log('cdn no referer:', r3.status, r3.headers.get('content-type'));
  }
})();
