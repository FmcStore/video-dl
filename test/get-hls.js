const fs = require('fs');
(async () => {
  for (const url of [
    'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js',
    'https://unpkg.com/hls.js@1.5.17/dist/hls.min.js',
  ]) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
      const b = Buffer.from(await r.arrayBuffer());
      console.log(url, r.status, b.length, r.headers.get('content-type'));
      if (r.status === 200) {
        fs.mkdirSync('public/vendor', { recursive: true });
        fs.writeFileSync('public/vendor/hls.min.js', b);
        console.log('saved public/vendor/hls.min.js');
        break;
      }
    } catch (e) { console.log(url, 'ERR', e.message); }
  }
})();
