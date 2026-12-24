// Verify UI: the stage button overlay must not swallow control clicks,
// and playback must survive seek + a forced stream failure.
const puppeteer = require('puppeteer-core');
const BASE = 'http://127.0.0.1:8096';
const FILE = 'https://detik.watch/d/nxkazqpddflc';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 100)); });

  await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await page.type('#url', FILE);
  await page.click('#grab-btn');
  await page.waitForSelector('#player', { timeout: 20000 });

  const st = () => page.evaluate(() => {
    const v = document.querySelector('#player');
    const b = document.querySelector('.stage-open');
    const r = v.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const mid = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
      ready: v.readyState,
      dur: v.duration && Math.round(v.duration),
      t: Math.round(v.currentTime * 10) / 10,
      paused: v.paused,
      err: v.error ? v.error.code : null,
      btnHidden: b.hidden,
      btnText: b.textContent,
      centreEl: mid ? mid.tagName + (mid.id ? '#' + mid.id : '') : null,
      btnSize: b.hidden ? null : [Math.round(br.width), Math.round(br.height)],
    };
  });

  console.log('idle:', JSON.stringify(await st()));
  await page.click('.stage-open');
  await sleep(2500);
  console.log('playing:', JSON.stringify(await st()));

  await page.evaluate(() => { document.querySelector('#player').currentTime = 40; });
  await sleep(2500);
  console.log('after seek 40s:', JSON.stringify(await st()));

  // kill the media element to trigger the retry path
  await page.evaluate(() => {
    const v = document.querySelector('#player');
    v.pause();
    v.src = '/api/stream?id=doesnotexist';
    v.load();
  });
  await sleep(1200);
  console.log('after forced fail:', JSON.stringify(await st()));
  await sleep(4000);
  console.log('after retry:', JSON.stringify(await st()));

  console.log('page errors:', errs.length ? JSON.stringify(errs) : 'none');
  await browser.close();
})();
