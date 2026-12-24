// Play through the public domain, exactly like a phone would.
const puppeteer = require('puppeteer-core');
const BASE = 'https://grab.marxg.us.ci';
const FILE = 'https://detik.watch/d/nxkazqpddflc';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const bad = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/stream') && r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 80));
  });

  await page.goto(BASE + '/?url=' + encodeURIComponent(FILE), { waitUntil: 'networkidle2', timeout: 45000 });
  await page.waitForSelector('.stage-open', { timeout: 30000 });
  await page.tap('.stage-open');
  await sleep(4000);

  const st = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return { ready: v.readyState, playing: !v.paused, t: Math.round(v.currentTime * 10) / 10, dur: Math.round(v.duration || 0), err: v.error ? v.error.code : null };
  });
  console.log('public mobile play:', JSON.stringify(st));

  await page.evaluate(() => { document.querySelector('#player').currentTime = 45; });
  await sleep(3000);
  const st2 = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return { ready: v.readyState, playing: !v.paused, t: Math.round(v.currentTime * 10) / 10, err: v.error ? v.error.code : null };
  });
  console.log('after seek:', JSON.stringify(st2));
  console.log('failed stream responses:', bad.length ? JSON.stringify(bad) : 'none');
  await browser.close();
})();
