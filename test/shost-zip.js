// Zip two HLS items from the folder; verify archive holds playable mp4s.
const BASE = process.env.BASE || 'http://127.0.0.1:8096';
const LINK = 'https://serverhoss.com/f/8sfh0vnsouq';
(async () => {
  const j = await (await fetch(`${BASE}/api/resolve?url=${encodeURIComponent(LINK)}`)).json();
  const ids = j.items.slice(0, 2).map((i) => i.id).join(',');
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/zip?ids=${ids}&host=${encodeURIComponent(j.host)}`);
  console.log('zip', r.status, r.headers.get('content-type'), r.headers.get('content-disposition'));
  const buf = Buffer.from(await r.arrayBuffer());
  require('fs').writeFileSync('/root/.hermes/cache/scratch/shost.zip', buf);
  console.log('bytes', buf.length, 'in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
})();
