const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
(async () => {
  const s = fs.readFileSync('/root/.hermes/cache/scratch/shost-stream.html', 'utf8');
  // look for download links / player.js
  console.log('download-ish hits:', [...new Set([...s.matchAll(/(?:href|src|url)\s*[:=]\s*["']([^"']*(?:dl|download|player\.js|\.mp4|m3u8)[^"']*)["']/gi)].map((m) => m[1]))].slice(0, 12));
  const pj = await (await fetch('https://serverhoss.com/player.js', { headers: { 'user-agent': UA, referer: 'https://serverhoss.com/' } })).text();
  console.log('player.js len', pj.length, 'hls?', /hls/i.test(pj), 'mp4?', /mp4/i.test(pj), 'download?', /download/i.test(pj));
  fs.writeFileSync('/root/.hermes/cache/scratch/shost-player.js', pj);
  console.log(pj.slice(0, 600).replace(/\s+/g, ' '));

  const base = 'https://hls-01.overfetch.video/s/bbAFktYbhsCPmpNRmjmXGg/1798015862/i/oYmpLRD3W-vF2Ltfmqu/';
  for (const u of [base + '720p/index.m3u8', base + '480p/index.m3u8']) {
    const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://serverhoss.com/' } });
    const t = await r.text();
    console.log('---', u.slice(-20), r.status, r.headers.get('content-type'), t.length);
    console.log(t.slice(0, 500).replace(/\n+/g, ' | '));
  }
})();
