const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  await page.goto('http://127.0.0.1:8096/', { waitUntil: 'networkidle2' });
  console.log(await page.evaluate(async () => {
    const out = {};
    out.scripts = [...document.scripts].map((s) => s.src);
    const r = await fetch('/api/resolve?url=' + encodeURIComponent('https://detik.watch/f/7cxwmu2by6i'));
    const d = await r.json();
    out.api = { status: r.status, ok: d.ok, kind: d.kind, items: d.items && d.items.length };
    return out;
  }));

  // type + submit manually and watch state
  await page.type('#url', 'https://detik.watch/f/7cxwmu2by6i');
  await page.click('#grab-btn');
  await sleep(9000);
  console.log(await page.evaluate(() => ({
    btn: document.querySelector('#grab-btn').textContent,
    status: document.querySelector('#status').hidden ? null : document.querySelector('#status-text').textContent,
    err: document.querySelector('#error').hidden ? null : document.querySelector('#error-text').textContent,
    cards: document.querySelectorAll('.card').length,
    viewHidden: document.querySelector('#view').hidden,
    viewStart: document.querySelector('#view').innerHTML.slice(0, 200),
  })));
  await browser.close();
})();
