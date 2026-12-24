const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8096/', { waitUntil: 'networkidle2' });
  const out = await page.evaluate(async () => {
    const r1 = await fetch('/api/stream?id=nxkazqpddflc', { method: 'HEAD' });
    const r2 = await fetch('/api/stream?id=nxkazqpddflc', { headers: { range: 'bytes=0-0' } });
    const cr = r2.headers.get('content-range');
    if (r2.body) r2.body.cancel();
    return { headStatus: r1.status, headLen: r1.headers.get('content-length'), rangeStatus: r2.status, cr };
  });
  console.log(out);
  await browser.close();
})();
