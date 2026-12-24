// Click-through + layout audit for the downloader UI (headless chrome).
const puppeteer = require('puppeteer-core');

const BASE = process.env.BASE || 'http://127.0.0.1:8096/';
const FOLDER = 'https://detik.watch/f/7cxwmu2by6i';
const FILE = 'https://detik.watch/d/nxkazqpddflc';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function audit(page, label) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const over = [];
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > doc.clientWidth + 2) {
        over.push(`${el.tagName}.${el.className || '-'} right=${Math.round(r.right)}`);
      }
    });
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      horizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
      overflowing: over.slice(0, 8),
      video: !!document.querySelector('#view video'),
      cards: document.querySelectorAll('.card').length,
      title: (document.querySelector('#view h2') || {}).textContent || null,
      fileSize: (document.querySelector('#file-size') || {}).textContent || null,
      folderCount: (document.querySelector('#folder-count') || {}).textContent || null,
    };
  });
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)));

  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  console.log('[idle]', JSON.stringify(await audit(page)));

  // --- submit the folder link through the real form ---
  await page.type('#url', FOLDER);
  await page.click('#grab-btn');
  await page.waitForSelector('.card', { timeout: 45000 });
  await sleep(3000);
  console.log('[folder]', JSON.stringify(await audit(page)));
  await page.screenshot({ path: 'shots/folder.png', fullPage: false });

  // --- open one file from the grid (Putar) ---
  const playBtns = await page.$$('.card-actions button');
  await playBtns[0].click();
  await page.waitForSelector('#view .file', { timeout: 45000 });
  await sleep(4000);
  console.log('[file]', JSON.stringify(await audit(page)));
  await page.screenshot({ path: 'shots/file.png', fullPage: false });

  // --- play: click the overlay, expect a video request ---
  const before = page.url();
  await page.click('.stage-open');
  await sleep(3500);
  const playing = await page.evaluate(() => {
    const v = document.querySelector('#player');
    return { src: !!v.src, readyState: v.readyState, w: v.videoWidth, h: v.videoHeight, res: document.querySelector('#file-res').textContent };
  });
  console.log('[play]', JSON.stringify(playing), 'urlChanged=', page.url() !== before);

  // --- mobile viewport pass ---
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(BASE + '?url=' + encodeURIComponent(FOLDER), { waitUntil: 'networkidle2' });
  await page.waitForSelector('.card', { timeout: 45000 });
  await sleep(2500);
  console.log('[folder mobile]', JSON.stringify(await audit(page)));
  await page.screenshot({ path: 'shots/folder-mobile.png', fullPage: false });

  // --- error state: junk id ---
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE + '?url=' + encodeURIComponent('https://detik.watch/d/zzzzzzzzzzzz'), { waitUntil: 'networkidle2' });
  await sleep(6000);
  const errState = await page.evaluate(() => ({
    visible: !document.querySelector('#error').hidden,
    text: document.querySelector('#error-text').textContent.slice(0, 120),
  }));
  console.log('[error]', JSON.stringify(errState));

  // --- keyboard: tab to input, enter submits ---
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  console.log('[focus first]', focused);

  console.log('[console errors]', JSON.stringify(errors.slice(0, 6)));
  await browser.close();
})();
