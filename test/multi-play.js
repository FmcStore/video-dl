// Play several different items (small + 170MB) via the real browser and log any failure.
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://grab.marxg.us.ci';
const IDS = (process.env.IDS || '0k2m95bhceih,tthfhuhkvmp1,1yi4m61xeh2k').split(',');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  const bad = [];
  page.on('response', (r) => { if (r.url().includes('/api/stream') && r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 60)); });

  for (const id of IDS) {
    await page.goto(`${BASE}/?url=${encodeURIComponent('https://detik.watch/d/' + id)}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('.stage-open', { timeout: 30000 });
    await page.click('.stage-open');
    await sleep(6000);
    const s = await page.evaluate(() => {
      const v = document.querySelector('#player');
      return { ready: v.readyState, playing: !v.paused, t: Math.round(v.currentTime * 10) / 10, dur: Math.round(v.duration || 0), err: v.error ? v.error.code + '/' + v.error.message.slice(0, 40) : null, btn: document.querySelector('.stage-open').textContent };
    });
    console.log(id, JSON.stringify(s));
    // seek into the middle
    await page.evaluate(() => { const v = document.querySelector('#player'); if (isFinite(v.duration)) v.currentTime = v.duration * 0.5; });
    await sleep(4000);
    const s2 = await page.evaluate(() => {
      const v = document.querySelector('#player');
      return { ready: v.readyState, t: Math.round(v.currentTime), err: v.error ? v.error.code : null };
    });
    console.log(id, 'seek ->', JSON.stringify(s2));
  }
  console.log('failed stream responses:', bad.length ? JSON.stringify(bad.slice(0, 5)) : 'none');
  await browser.close();
})();
