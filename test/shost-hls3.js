const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36';
(async () => {
  const s = fs.readFileSync('/root/.hermes/cache/scratch/shost-stream.html', 'utf8');
  const hits = [...s.matchAll(/.{0,80}(?:unduh|download|\.mp4|downloadUrl|save).{0,80}/gi)].map((m) => m[0].replace(/\s+/g, ' '));
  console.log('download mentions:', hits.length);
  console.log(hits.slice(0, 8).join('\n'));

  // CORS headers on playlist + segment
  const base = 'https://hls-01.overfetch.video/s/bbAFktYbhsCPmpNRmjmXGg/1798015862/i/oYmpLRD3W-vF2Ltfmqu/';
  for (const p of ['720p/index.m3u8', '720p/segment_00000.ts', '480p/segment_00000.ts']) {
    const r = await fetch(base + p, { headers: { 'user-agent': UA } });
    console.log(p, r.status, r.headers.get('content-type'), r.headers.get('content-length'), 'acao:', r.headers.get('access-control-allow-origin'), 'cors:', r.type);
    try { r.body.cancel(); } catch (e) {}
  }
})();
