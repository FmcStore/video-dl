const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'http://127.0.0.1:8096';
const id = process.argv[2] || 'tthfhuhkvmp1';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  page.on('console', (m) => console.log('C>', m.type(), m.text().slice(0, 120)));
  page.on('pageerror', (e) => console.log('PAGEERR>', e.message.slice(0, 150)));
  page.on('response', (r) => { if (r.url().includes('/api/stream')) console.log('RES>', r.status(), r.headers()['content-type'], r.headers()['content-length'], r.url().slice(-30)); });

  await page.goto(`${BASE}/?url=${encodeURIComponent('https://detik.watch/d/' + id)}`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.stage-open');
  await page.click('.stage-open');
  for (let i = 0; i < 6; i++) {
    await sleep(1000);
    const s = await page.evaluate(() => {
      const v = document.querySelector('#player');
      return { ready: v.readyState, ns: v.networkState, paused: v.paused, t: v.currentTime, src: (v.currentSrc || '').slice(-16), err: v.error ? v.error.code : null, btn: document.querySelector('.stage-open').textContent, btnHidden: document.querySelector('.stage-open').hidden };
    });
    console.log(i + 's', JSON.stringify(s));
  }
  await browser.close();
})();
