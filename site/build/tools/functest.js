// Functional checks for the static home page. API calls are intercepted (no real leads are sent).
const { chromium } = require('playwright-core');
const url = process.argv[2];
const results = [];
function check(name, ok, info) { results.push({ name, ok: !!ok, info }); }

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });

  // ---------------- desktop
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
  let leadPayload = null;
  const external = new Set();
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('/wp-json/bogemia/v1/contact')) { leadPayload = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }); }
    if (u.includes('/search-cutted')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ products: [{ id: 1, name: 'Бойлер Drazice OKCE 100', slug: 'boiler-okce-100', code_item: '110920801', regular_price: '12000', manufacturer: 'DRAZICE', category_name: 'Бойлери' }, { id: 2, name: 'Бойлер Drazice OKCE 125', slug: 'boiler-okce-125', code_item: '110930801', regular_price: '13000' }] }) });
    if (u.includes('/search-sub-cutted')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ categories: [{ name: 'Серія OKCE', slug: 'okce', category_slug: 'boilery-drazice', subcategory_slug: 'boilery-elektrychni' }] }) });
    if (!u.startsWith(url)) { external.add(new URL(u).host); if (/googletagmanager|facebook|clarity|tiktok|streamtele|vimeo|recaptcha|gstatic/.test(u)) return r.abort(); }
    return r.continue();
  });
  await page.clock.install();
  await page.goto(url, { waitUntil: 'load' });
  // smooth scrolling + a fake clock make Playwright clicks land mid-scroll
  await page.evaluate(() => document.documentElement.classList.remove('scroll-smooth'));
  await page.clock.runFor(2500);

  // sliders
  const sw = await page.evaluate(() => Array.from(document.querySelectorAll('.swiper')).map(s => ({ init: s.classList.contains('swiper-initialized'), slides: s.querySelectorAll('.swiper-slide').length })));
  check('Swiper: hero + blog initialised', sw.filter(s => s.init).length >= 2, JSON.stringify(sw));
  const bullets = await page.evaluate(() => [document.querySelectorAll('.home-image-slider-pagination .swiper-pagination-bullet').length, document.querySelectorAll('.blogs-pagination .swiper-pagination-bullet').length]);
  check('Swiper pagination bullets (hero 6, blog 18)', bullets[0] === 6 && bullets[1] === 18, bullets.join('/'));

  // catalog mega menu
  await page.hover('[data-menu=catalog] > a');
  await page.clock.runFor(300);
  const catOpen = await page.$eval('[data-menu=catalog] [data-js=dropdown-panel]', e => e.classList.contains('opacity-100'));
  check('Catalog menu opens on hover', catOpen);
  await page.hover('[data-menu=catalog] [data-js=dropdown-panel] a:nth-child(1) > button');
  const sub = await page.$$eval('[data-menu=catalog] .border-l a', as => as.map(a => a.getAttribute('href')));
  check('Catalog submenu (Бойлери Drazice) shows 9 links', sub.length === 9, sub.slice(0, 3).join(', '));
  await page.mouse.move(700, 600);
  await page.clock.runFor(300);
  const catClosed = await page.$eval('[data-menu=catalog] [data-js=dropdown-panel]', e => e.classList.contains('opacity-0'));
  check('Catalog menu closes on mouse leave', catClosed);

  // nav dropdown
  const navLis = await page.$$('nav [data-js=dropdown]');
  await navLis[1].hover();
  const prodOpen = await navLis[1].$eval('[data-js=dropdown-panel]', e => e.classList.contains('opacity-100'));
  check('Nav "Виробники" dropdown opens', prodOpen);
  await page.mouse.move(700, 600);

  // search
  await page.click('[data-js=search-open] >> nth=0');
  await page.fill('input[aria-label="Пошук"]', 'okce');
  await page.clock.runFor(400);
  await page.waitForSelector('[data-results] a[data-idx]', { timeout: 3000 }).catch(() => {});
  const res = await page.$$eval('[data-results] a[data-idx]', as => as.map(a => a.getAttribute('href')));
  check('Search shows products + series', res.length === 3, res.join(' | '));
  const vil = await page.evaluate(() => (window.dataLayer || []).filter(e => e.event === 'view_item_list').length);
  check('Search pushes view_item_list', vil === 1);
  await page.keyboard.press('Escape');
  check('Search closes on Escape', !(await page.$('input[aria-label="Пошук"]')));

  // cart / favourites empty modals
  await page.click('[data-js=cart]');
  check('Empty cart modal', (await page.textContent('[role=dialog]')).includes('У корзині немає товарів'));
  await page.click('[role=dialog] button[aria-label="Закрити"]');
  await page.click('[data-js=favourites]');
  check('Empty favourites modal', (await page.textContent('[role=dialog]')).includes('Список вибраних товарів порожній'));
  await page.mouse.click(8, 450);
  check('Modal closes on backdrop click', !(await page.$('[role=dialog]')));

  // footer consultation modal
  await page.click('[data-js=consult-modal]');
  check('Footer "консультація" opens modal', (await page.textContent('[role=dialog]')).includes('Залишити заявку для консультації'));
  await page.keyboard.press('Escape');

  // producers carousel
  const before = await page.$eval('.custom-slider-pagination', p => p.closest('.relative.mx-auto').querySelector('[style*=translateY]').style.transform);
  await page.click('button.anim:text-is("Attack")');
  await page.clock.runFor(600);
  const after = await page.$eval('.custom-slider-pagination', p => p.closest('.relative.mx-auto').querySelector('[style*=translateY]').style.transform);
  check('Producers tab click moves carousel', before !== after && after === 'translateY(-1682px)', before + ' -> ' + after);

  // SEO text
  const seoBtn = page.locator('button:has-text("Показати більше")');
  await seoBtn.click();
  check('SEO text expands', await page.locator('button:has-text("Показати менше")').count() === 1);

  // consultation block form
  const form = page.locator('[data-js=consult-form]');
  check('Submit disabled when empty', await form.locator('button[type=submit]').isDisabled());
  await form.locator('#name').fill('Тест');
  await form.locator('#phone').pressSequentially('0671234567');
  const masked = await form.locator('#phone').inputValue();
  check('Phone mask', masked === '+380 (67) 123-45-67', masked);
  await form.locator('#phone').fill('');
  await form.locator('#phone').pressSequentially('67123');
  await form.locator('#name').click();
  const err = await form.locator('[data-error]').allTextContents();
  check('Phone validation message', err.some(t => t.includes('мінімум 12 цифр')), err.join(' | '));
  // video
  await page.evaluate(() => document.querySelector('.hero-height').scrollIntoView());
  await page.clock.runFor(500);
  const ifr = await page.$eval('.hero-height', b => (b.querySelector('iframe') || {}).src || '');
  check('Vimeo iframe lazy-mounted (desktop id)', ifr.includes('1145556595'), ifr.slice(0, 60));

  // category card click
  const href = await page.$eval('[data-js=category-card]', c => c.dataset.href);
  check('Category card has URL', href === '/boilery-drazice', href);

  // 2-minute popup
  await page.clock.runFor(120000);
  check('2-minute consultation popup', (await page.textContent('[role=dialog]').catch(() => '')).includes('Потрібна допомога?'));

  check('Bitrix24 not requested', ![...external].some(h => /bitrix/.test(h)), [...external].join(', '));
  check('No JS errors (desktop)', errors.length === 0, errors.join(' || '));
  await ctx.close();

  // ---------------- lead submission (real timers)
  const fctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const fp = await fctx.newPage();
  let lead = null;
  await fp.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('/wp-json/bogemia/v1/contact')) { lead = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }); }
    return u.startsWith(url) ? r.continue() : r.abort();
  });
  await fp.goto(url + '?utm_source=test&utm_medium=cpc', { waitUntil: 'load' });
  const f2 = fp.locator('[data-js=consult-form]');
  await f2.locator('#name').fill('Тест');
  await f2.locator('#phone').pressSequentially('0671234567');
  await f2.locator('button[type=submit]').click();
  await fp.waitForSelector('text=Дякуємо за заявку!', { timeout: 5000 }).catch(() => {});
  check('Lead POSTed with page, UTM and Meta ids', lead && lead.name === 'Тест' && lead.phone === '+380 (67) 123-45-67' && lead.page === '/ - Consultation block' && lead.utm.utm_source === 'test' && !!lead.meta_event_id, JSON.stringify(lead));
  check('Thank-you state shown', await fp.locator('text=Дякуємо за заявку!').count() > 0);
  const dl = await fp.evaluate(() => (window.dataLayer || []).filter(e => e.event === 'order-consultation' || e.event === 'form_submit').map(e => e.event + ':' + e.form_location));
  check('dataLayer: order-consultation + form_submit', dl.length === 2, dl.join(','));
  await fctx.close();

  // ---------------- mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  const merr = [];
  mp.on('pageerror', e => merr.push(e.message));
  await mp.route('**/*', r => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await mp.goto(url, { waitUntil: 'load' });
  await mp.click('[data-js=burger]');
  check('Burger menu opens', await mp.locator('[data-nav] >> text=спеціальні пропозиції').isVisible());
  await mp.click('[data-nav] button:has-text("категорії товарів")');
  await mp.waitForTimeout(300);
  check('Burger accordion expands', await mp.locator('[data-nav] a[href="/kotly-chavunni-hazovi"] button').isVisible());
  await mp.click('[data-js=burger]');
  check('Burger closes', await mp.locator('[data-nav]').count() === 0);
  await mp.evaluate(() => document.querySelector('.hero-height').scrollIntoView());
  await mp.waitForTimeout(1500);
  const mifr = await mp.$eval('.hero-height', b => (b.querySelector('iframe') || {}).src || '');
  check('Vimeo mobile video id', mifr.includes('1145556663'));
  check('No JS errors (mobile)', merr.length === 0, merr.join(' || '));
  await m.close();
  await browser.close();

  let failed = 0;
  for (const r of results) { if (!r.ok) failed++; console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.info ? '  [' + r.info + ']' : '')); }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
