// usage: node shot.js <url> <outPrefix> [--block-3p]
const { chromium } = require('playwright-core');
const [url, out, flag] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
  const sizes = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 },
  ];
  for (const s of sizes) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: !!s.isMobile, deviceScaleFactor: 1, userAgent: s.isMobile ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    if (flag === '--block-3p') {
      await page.route('**/*', r => {
        const u = r.request().url();
        if (/bitrix24|googletagmanager|clarity|streamtele|tgtag|facebook|tiktok|doubleclick|google-analytics/.test(u)) return r.abort();
        return r.continue();
      });
    }
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);
    // scroll through to trigger lazy images
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 600) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(120); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}_${s.name}.png`, fullPage: true });
    console.log(s.name, 'height', h, 'errors', errors.length);
    errors.slice(0, 8).forEach(e => console.log('  ', e.slice(0, 200)));
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
