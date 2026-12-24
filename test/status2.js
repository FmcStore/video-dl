const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  await page.goto('https://grab.marxg.us.ci/', { waitUntil: 'networkidle2' });
  await sleep(1500);

  // status must be invisible before any action
  const idle = await page.evaluate(() => {
    const s = document.querySelector('#status');
    return { hidden: s.hidden, display: getComputedStyle(s).display, text: s.textContent.trim() };
  });
  console.log('idle status:', JSON.stringify(idle));

  // cold load: clear server cache by using a fresh id, then watch the line tick
  await page.type('#url', 'https://detik.watch/d/0k2m95bhceih');
  await page.click('#grab-btn');
  const samples = [];
  for (let i = 0; i < 8; i++) {
    await sleep(400);
    samples.push(await page.evaluate(() => {
      const s = document.querySelector('#status');
      return (s.hidden ? 'hidden' : getComputedStyle(s).display + ':' + s.textContent.trim().replace(/\s+/g, ' '));
    }));
  }
  console.log('tick:', JSON.stringify(samples));
  await browser.close();
})();
