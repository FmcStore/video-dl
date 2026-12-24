const puppeteer = require('puppeteer-core');
const BASE = 'http://127.0.0.1:8096';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(BASE + '/?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc'), { waitUntil: 'networkidle2' });
  await page.waitForSelector('.stage-open');
  await sleep(1500);
  const m = await page.evaluate(() => {
    const stage = document.querySelector('.file-stage');
    const btn = document.querySelector('.stage-open');
    const v = document.querySelector('#player');
    const cs = getComputedStyle(stage);
    return {
      stage: Math.round(stage.getBoundingClientRect().width) + 'x' + Math.round(stage.getBoundingClientRect().height),
      btn: Math.round(btn.getBoundingClientRect().width) + 'x' + Math.round(btn.getBoundingClientRect().height),
      video: Math.round(v.getBoundingClientRect().height),
      aspect: cs.aspectRatio, maxH: cs.maxHeight, minH: cs.minHeight, display: cs.display,
      videoH: v.videoHeight, videoW: v.videoWidth, readyState: v.readyState,
    };
  });
  console.log(JSON.stringify(m, null, 1));
  await browser.close();
})();
