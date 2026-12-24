// What happens in the UI when /api/stream genuinely fails? The video element
// must never be handed the error page.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:8096';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 110)); });

  // make every stream request fail, like a dead CDN
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url().includes('/api/stream')) {
      req.respond({ status: 502, contentType: 'text/plain', body: 'upstream menolak: 502' });
    } else req.continue();
  });

  await page.goto(BASE + '/?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc'), { waitUntil: 'networkidle2' });
  await page.waitForSelector('.stage-open');
  await page.click('.stage-open');
  await sleep(9000);

  const s = await page.evaluate(() => {
    const v = document.querySelector('#player');
    const b = document.querySelector('.stage-open');
    return { btn: b.textContent, hidden: b.hidden, disabled: b.disabled, ready: v.readyState, err: v.error ? v.error.code : null, src: v.currentSrc };
  });
  console.log('UI on total failure:', JSON.stringify(s));
  console.log('console:', errs.length ? JSON.stringify(errs.slice(0, 3)) : 'none');
  await browser.close();
})();
