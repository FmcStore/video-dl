const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  const t0 = Date.now();
  const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
  page.on('pageerror', (e) => log('PAGEERR', e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') log('CONSOLE-ERR', m.text().slice(0, 160)); });

  await page.goto('https://grab.marxg.us.ci/', { waitUntil: 'domcontentloaded' });
  log('loaded shell');
  await page.type('#url', 'https://detik.watch/f/7cxwmu2by6i');
  await page.click('#grab-btn');

  for (let i = 0; i < 12; i++) {
    await sleep(1000);
    const s = await page.evaluate(() => ({
      btn: document.querySelector('#grab-btn').textContent,
      disabled: document.querySelector('#grab-btn').disabled,
      statusHidden: document.querySelector('#status').hidden,
      statusText: document.querySelector('#status-text').textContent,
      cards: document.querySelectorAll('.card').length,
      err: document.querySelector('#error').hidden ? null : document.querySelector('#error-text').textContent,
    }));
    log(JSON.stringify(s));
    if (s.cards || s.err) break;
  }
  await browser.close();
})();
