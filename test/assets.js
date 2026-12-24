const crypto = require('crypto');
const files = ['/', '/app.js', '/style.css', '/health'];
(async () => {
  for (const f of files) {
    const r = await fetch('https://grab.marxg.us.ci' + f);
    const buf = Buffer.from(await r.arrayBuffer());
    console.log(
      f.padEnd(12), r.status,
      String(buf.length).padStart(7), 'b',
      'sha=' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10),
      'ct=' + (r.headers.get('content-type') || '-'),
      'cf-cache=' + (r.headers.get('cf-cache-status') || '-')
    );
  }
  const local = await fetch('http://127.0.0.1:8096/app.js');
  const lb = Buffer.from(await local.arrayBuffer());
  console.log('LOCAL app.js', String(lb.length).padStart(7), 'b sha=' + crypto.createHash('sha1').update(lb).digest('hex').slice(0, 10));
})();
