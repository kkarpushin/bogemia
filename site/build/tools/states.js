// Screenshots of interactive states (API calls intercepted with fake data, trackers aborted).
const { chromium } = require('playwright-core');
const url = process.argv[2], out = process.argv[3];
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  async function mk(vp) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await page.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('/search-cutted')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ products: [{ id: 1, name: 'Бойлер Drazice OKCE 100', slug: 'a', code_item: '1', regular_price: '12000' }, { id: 2, name: 'Бойлер Drazice OKCE 125', slug: 'b', code_item: '2', regular_price: '13000' }] }) });
      if (u.includes('/search-sub-cutted')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ categories: [{ name: 'Серія OKCE', slug: 'okce', category_slug: 'boilery-drazice', subcategory_slug: 'x' }] }) });
      if (!u.startsWith(url) && /googletagmanager|facebook|clarity|tiktok|streamtele|vimeo|recaptcha|gstatic/.test(u)) return r.abort();
      return r.continue();
    });
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.documentElement.classList.remove('scroll-smooth'));
    await page.waitForTimeout(800);
    return { ctx, page };
  }
  let { ctx, page } = await mk({ width: 1440, height: 900 });
  await page.hover('[data-menu=catalog] > a'); await page.waitForTimeout(400);
  await page.hover('[data-menu=catalog] [data-js=dropdown-panel] a:nth-child(2) > button'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/d_mega.png' });
  await page.mouse.move(700, 700); await page.waitForTimeout(400);
  await page.click('[data-js=search-open] >> nth=0'); await page.fill('input[aria-label="Пошук"]', 'okce'); await page.waitForTimeout(900);
  await page.screenshot({ path: out + '/d_search.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('[data-js=cart]'); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/d_cart_empty.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-js=consult-modal]').click()); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/d_consult_modal.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__bogemiaOpenModal && window.__bogemiaOpenModal('twoMins'));
  await ctx.close();
  ({ ctx, page } = await mk({ width: 390, height: 844 }));
  await page.click('[data-js=burger]'); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/m_burger.png' });
  await ctx.close();
  // 2-minute popup: fast-forward with a fake clock
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); page = await ctx.newPage();
  await page.route('**/*', r => (!r.request().url().startsWith(url) && /googletagmanager|facebook|clarity|tiktok|streamtele|vimeo|recaptcha|gstatic/.test(r.request().url())) ? r.abort() : r.continue());
  await page.clock.install(); await page.goto(url, { waitUntil: 'load' });
  await page.clock.runFor(125000);
  await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-box] img')).every(i => i.complete), null, { timeout: 10000 });
  await page.screenshot({ path: out + '/d_twomins.png' });
  await ctx.close();
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); page = await ctx.newPage();
  await page.route('**/*', r => (!r.request().url().startsWith(url) && /googletagmanager|facebook|clarity|tiktok|streamtele|vimeo|recaptcha|gstatic/.test(r.request().url())) ? r.abort() : r.continue());
  await page.clock.install(); await page.goto(url, { waitUntil: 'load' });
  await page.clock.runFor(125000);
  await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-box] img')).every(i => i.complete), null, { timeout: 10000 });
  await page.screenshot({ path: out + '/m_twomins.png' });
  await browser.close();
  console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
