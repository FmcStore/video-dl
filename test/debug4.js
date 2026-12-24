const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('console', (m) => console.log('C>', m.type(), m.text().slice(0, 160)));
  page.on('requestfailed', (r) => console.log('FAIL>', r.method(), r.url().slice(0, 90), r.failure()?.errorText));
  page.on('response', (r) => { if (r.url().includes('/api/stream')) console.log('RES>', r.request().method(), r.status(), r.url().slice(0, 70)); });
  await page.goto('http://127.0.0.1:8096/?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc'), { waitUntil: 'networkidle2' });
  for (let i = 0; i < 4; i++) {
    await sleep(2000);
    const s = await page.evaluate(() => ({
      size: document.querySelector('#file-size')?.textContent,
      res: document.querySelector('#file-res')?.textContent,
      host: document.querySelector('#file-host')?.textContent,
    }));
    console.log('T' + (i * 2 + 2) + 's', JSON.stringify(s));
  }
  await browser.close();
})();
