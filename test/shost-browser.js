const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'http://127.0.0.1:8096';
const LINK = 'https://serverhoss.com/f/8sfh0vnsouq';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 100)); });
  page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message.slice(0, 100)));

  await page.goto(`${BASE}/?url=${encodeURIComponent(LINK)}`, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.waitForSelector('.card', { timeout: 30000 });
  await sleep(1500);
  const folder = await page.evaluate(() => ({
    cards: document.querySelectorAll('.card').length,
    title: document.querySelector('#folder-title')?.textContent,
    count: document.querySelector('#folder-count')?.textContent,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  console.log('folder:', JSON.stringify(folder));

  // open first item via the card button
  await page.click('.card .card-open');
  await page.waitForSelector('.stage-open', { timeout: 30000 });
  await sleep(800);
  const before = await page.evaluate(() => ({ btn: document.querySelector('.stage-open').textContent, title: document.querySelector('#file-title')?.textContent, hlsLoaded: !!window.Hls }));
  console.log('file view:', JSON.stringify(before));

  await page.click('.stage-open');
  await sleep(9000);
  const s = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return {
      ready: v.readyState, playing: !v.paused, t: Math.round(v.currentTime * 10) / 10,
      dur: Math.round(v.duration || 0), w: v.videoWidth, h: v.videoHeight,
      err: v.error ? v.error.code + '/' + v.error.message.slice(0, 50) : null,
      btn: document.querySelector('.stage-open').textContent, btnHidden: document.querySelector('.stage-open').hidden,
      hlsLoaded: !!window.Hls,
    };
  });
  console.log('after play:', JSON.stringify(s));

  await page.evaluate(() => { const v = document.querySelector('#player'); if (isFinite(v.duration)) v.currentTime = v.duration * 0.4; });
  await sleep(5000);
  const s2 = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return { ready: v.readyState, t: Math.round(v.currentTime), paused: v.paused, err: v.error ? v.error.code : null };
  });
  console.log('after seek:', JSON.stringify(s2));

  const res = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return v.readyState >= 3 && !v.error;
  });
  console.log('PLAYBACK:', res ? 'OK' : 'FAIL');
  console.log('console errors:', errs.length ? JSON.stringify(errs.slice(0, 5)) : 'none');
  await browser.close();
})();
