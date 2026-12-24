const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();
  page.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 200)));
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  page.on('requestfailed', (r) => console.log('REQFAIL', r.url().slice(0, 120), r.failure()?.errorText));
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto('http://127.0.0.1:8096/?url=' + encodeURIComponent('https://detik.watch/f/7cxwmu2by6i'), { waitUntil: 'networkidle2' });
  await sleep(8000);
  console.log(await page.evaluate(() => ({
    err: document.querySelector('#error').hidden ? null : document.querySelector('#error-text').textContent,
    status: document.querySelector('#status').hidden ? null : document.querySelector('#status-text').textContent,
    viewHidden: document.querySelector('#view').hidden,
    viewHtml: document.querySelector('#view').innerHTML.slice(0, 300),
  })));
  await browser.close();
})();
