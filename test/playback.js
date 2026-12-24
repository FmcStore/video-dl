// Reproduce playback failures: play, seek, and record every stream response.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8096';
const FILE = 'https://detik.watch/d/nxkazqpddflc';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  const streamReqs = [];
  page.on('response', async (r) => {
    if (!r.url().includes('/api/stream')) return;
    const h = r.headers();
    streamReqs.push({
      status: r.status(),
      reqRange: r.request().headers()['range'] || '-',
      ct: h['content-type'],
      len: h['content-length'],
      cr: h['content-range'],
    });
  });
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE>', m.text().slice(0, 120)); });

  await page.goto(BASE + '/?url=' + encodeURIComponent(FILE), { waitUntil: 'networkidle2' });
  await page.waitForSelector('#player', { timeout: 20000 });

  const state = () => page.evaluate(() => {
    const v = document.querySelector('#player');
    const e = v.error;
    return {
      readyState: v.readyState,
      networkState: v.networkState,
      duration: v.duration,
      currentTime: v.currentTime,
      paused: v.paused,
      err: e ? { code: e.code, msg: e.message } : null,
      btn: document.querySelector('.stage-open')?.textContent,
      btnHidden: document.querySelector('.stage-open')?.hidden,
    };
  });

  console.log('after load:', JSON.stringify(await state()));

  // click play
  const btn = await page.$('.stage-open:not([hidden])');
  if (btn) await btn.click(); else await page.evaluate(() => document.querySelector('#player').play().catch(() => {}));
  await sleep(3500);
  console.log('after play:', JSON.stringify(await state()));

  // seek forward hard (this is where range requests break)
  await page.evaluate(() => { const v = document.querySelector('#player'); v.currentTime = Math.max(1, v.duration * 0.6); });
  await sleep(3500);
  console.log('after seek:', JSON.stringify(await state()));

  await page.evaluate(() => { const v = document.querySelector('#player'); v.currentTime = Math.max(1, v.duration * 0.95); });
  await sleep(3000);
  console.log('after seek2:', JSON.stringify(await state()));

  await sleep(2000);
  console.log('\nstream requests (' + streamReqs.length + '):');
  for (const r of streamReqs) console.log(JSON.stringify(r));

  await browser.close();
})();
