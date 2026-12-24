const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('request', (r) => { if (r.url().includes('/api/')) console.log('REQ>', r.method(), r.url().slice(0, 80)); });
  page.on('response', (r) => { if (r.url().includes('/api/')) console.log('RES>', r.request().method(), r.status(), r.headers()['content-length']); });
  page.on('pageerror', (e) => console.log('PAGEERR>', e.message.slice(0, 200)));
  await page.goto('http://127.0.0.1:8096/?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc'), { waitUntil: 'networkidle2' });
  await sleep(6000);
  console.log('size=', await page.evaluate(() => document.querySelector('#file-size').textContent));
  console.log('manual=', await page.evaluate(async () => {
    try {
      const r = await fetch('/api/stream?id=nxkazqpddflc', { method: 'HEAD' });
      return r.status + ' len=' + r.headers.get('content-length');
    } catch (e) { return 'ERR ' + e.message; }
  }));
  await browser.close();
})();
