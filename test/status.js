const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8096/', { waitUntil: 'networkidle2' });

  const snap = async (tag) => {
    const s = await page.evaluate(() => ({
      btn: document.querySelector('#grab-btn').textContent,
      btnDisabled: document.querySelector('#grab-btn').disabled,
      statusHidden: document.querySelector('#status').hidden,
      statusText: document.querySelector('#status-text').textContent,
      cards: document.querySelectorAll('.card').length,
      file: !!document.querySelector('#view .file'),
    }));
    console.log(tag, JSON.stringify(s));
  };

  await page.type('#url', 'https://detik.watch/f/7cxwmu2by6i');
  await page.click('#grab-btn');
  for (const t of [500, 1500, 3000, 6000]) { await sleep(t === 500 ? 500 : 1000); await snap('t' + t); }
  await page.waitForSelector('.card', { timeout: 30000 });
  await sleep(1500);
  await snap('after-cards');

  // now open one item from the grid
  const btns = await page.$$('.card-actions button');
  await btns[0].click();
  await sleep(6000);
  await snap('after-open');

  // submit the same link again (repeat load)
  await page.click('#grab-btn');
  await sleep(5000);
  await snap('after-resubmit');
  await browser.close();
})();
