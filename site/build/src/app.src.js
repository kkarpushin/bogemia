/*!
 * bogemia.ua — home page behaviour (vanilla JS, no framework).
 * Ported from the original Next.js components so the static page behaves the same.
 * The Bitrix24 chat widget is intentionally not included.
 */
(function () {
  'use strict';

  var API_BASE = 'https://back.bogemia.ua/wp-json/bogemia/v1';
  var CONTACTS = {
    phone: '+380 67 652 53 00',
    email: 'info@bogemia.ua',
    facebook: 'https://www.facebook.com/bogemia.ua',
    instagram: 'https://www.instagram.com/bogemia.ua?igsh=NzhzNWZ3a3JxeHBm&utm_source=qr',
    tiktok: 'https://www.tiktok.com/@bogemia.ua',
    youtube: 'https://www.youtube.com/@bogemiaa'
  };
  var ROUTES = {
    catalog: '/catalog', blog: '/blogs', offers: '/offers', contacts: '/contacts', about: '/about',
    ourHistory: '/our-history', paymentAndDelivery: '/payment-and-delivery', producers: '/producers',
    favourites: '/favourites', order: '/order', search: '/search', products: '/products',
    requestParts: '/request-parts', additionalEquipment: '/additional-equipment'
  };
  var VIMEO = { desktop: '1145556595', mobile: '1145556663' };
  var ICONS = /*__ICONS__*/{};

  // ------------------------------------------------------------------ utils
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function h(markup) {
    var t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstElementChild;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name, cls, pathCls) {
    var svg = ICONS[name] || '';
    if (cls) svg = svg.replace('<svg ', '<svg class="' + cls + '" ');
    if (pathCls) svg = svg.replace(/ data-path/g, ' class="' + pathCls + '"');
    return svg.replace(/ data-path/g, '');
  }
  function swapClasses(el, remove, add) {
    remove.forEach(function (c) { el.classList.remove(c); });
    add.forEach(function (c) { el.classList.add(c); });
  }
  function push(event, data) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event };
    for (var k in data) o[k] = data[k];
    window.dataLayer.push(o);
  }
  function fbTrack(name, params, opts) {
    if (typeof window.fbq !== 'function') return;
    try { window.fbq('track', name, params || {}, opts); } catch (e) { /* ignore */ }
  }
  var media = {
    desktop: window.matchMedia('(min-width: 1024px)'),
    tablet: window.matchMedia('(min-width: 768px)')
  };
  function breakpoint() { return media.desktop.matches ? 'desktop' : media.tablet.matches ? 'tablet' : 'mobile'; }
  function onBreakpointChange(fn) {
    media.desktop.addEventListener('change', fn);
    media.tablet.addEventListener('change', fn);
  }
  var scrollLocks = 0;
  function lockScroll(on) {
    scrollLocks = Math.max(0, scrollLocks + (on ? 1 : -1));
    document.documentElement.style.overflowY = scrollLocks ? 'hidden' : 'auto';
  }
  function formatPhoneDisplay(p) { // 68643: "+38 067 65 25 300"
    var t = p.replace(/[^\d]/g, '').slice(0, 12), out = '';
    if (!t) return '';
    if (t.length >= 2) out += '+' + t.substring(0, 2);
    out += t.length >= 5 ? ' ' + t.substring(2, 5) : t.substring(2);
    out += t.length >= 7 ? ' ' + t.substring(5, 7) : t.substring(5);
    out += t.length >= 9 ? ' ' + t.substring(7, 9) : t.substring(7);
    out += t.length >= 12 ? ' ' + t.substring(9, 12) : t.substring(9);
    return out;
  }
  var TEL = 'tel:' + CONTACTS.phone.replace(/\s/g, '');

  // ------------------------------------------------------- tracking params
  // 53497 + 3990: keep UTM / gclid / GA ids in sessionStorage for the checkout and lead forms
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  function readJSON(storage, key) {
    try { return JSON.parse(storage.getItem(key) || '{}') || {}; } catch (e) { return {}; }
  }
  function getUtm() { return readJSON(sessionStorage, 'utm_params'); }
  function saveTrackingParams() {
    var q = new URLSearchParams(location.search), utm = {};
    UTM_KEYS.forEach(function (k) { if (q.get(k)) utm[k] = q.get(k); });
    if (Object.keys(utm).length) {
      var merged = Object.assign(getUtm(), utm);
      sessionStorage.setItem('utm_params', JSON.stringify(merged));
    }
    function cookie(name) {
      var c = document.cookie.split('; ').find(function (x) { return x.indexOf(name + '=') === 0; });
      return c ? c.split('=').slice(1).join('=') : undefined;
    }
    var ga = cookie('_ga'), gaParts = ga && ga.split('.');
    var gaSessCookie = document.cookie.split('; ').find(function (x) { return x.indexOf('_ga_') === 0; });
    var gaSess = gaSessCookie && gaSessCookie.split('=').slice(1).join('=').match(/^GS\d+\.\d+\.(\d+)/);
    var params = Object.assign(readJSON(sessionStorage, 'checkout_tracking_params'), getUtm());
    if (q.get('gclid')) params.gclid = q.get('gclid');
    if (gaParts && gaParts.length >= 4) params.ga_client_id = gaParts[2] + '.' + gaParts[3];
    if (gaSess) params.ga_session_id = gaSess[1];
    sessionStorage.setItem('checkout_tracking_params', JSON.stringify(params));
  }

  // ----------------------------------------------------------- lead submit
  // 79352: POST /contact with Meta CAPI ids; de-duplicates identical submits for 5 s
  var recentLeads = {};
  function readCookie(name) {
    var c = document.cookie.split(';').map(function (x) { return x.trim(); })
      .find(function (x) { return x.indexOf(name + '=') === 0; });
    return c ? decodeURIComponent(c.slice(name.length + 1)) : '';
  }
  function uuid() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  }
  function sendLead(data) {
    var key = JSON.stringify({ name: data.name.trim(), phone: data.phone.trim(), page: data.page, city: data.city || '' });
    var now = Date.now();
    if (recentLeads[key] && now - recentLeads[key] < 5000) return Promise.resolve(false);
    var fbclid = new URLSearchParams(location.search).get('fbclid') || '';
    var meta = {
      meta_event_id: uuid(),
      meta_event_source_url: location.href,
      meta_fbp: readCookie('_fbp'),
      meta_fbc: readCookie('_fbc') || (fbclid ? 'fb.1.' + Date.now() + '.' + fbclid : '')
    };
    var payload = Object.assign({}, data, meta);
    return fetch(API_BASE + '/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      recentLeads[key] = Date.now();
      return meta.meta_event_id;
    }).catch(function (e) {
      console.error('Error sending data:', e);
      return false;
    });
  }
  function trackLead(formLocation, eventId) { // 6432: Mi + J4
    var d = { form_location: formLocation, page: location.pathname };
    push('order-consultation', d);
    push('form_submit', Object.assign({ form_type: 'lead' }, d));
    setTimeout(function () { fbTrack('Lead', {}, { eventID: eventId }); }, 500);
  }

  // ------------------------------------------------------------ form field
  var LABEL_ACTIVE = ['-translate-y-[18px]', 'bg-c-white', 'text-sm', 'leading-5', 'text-c-gray', 'lg:-translate-y-[20px]', 'lg:text-sm'];
  var LABEL_IDLE = ['text-base', 'leading-6', 'text-c-black', 'lg:text-xl'];
  function maskPhone(value) { // 9712
    var t = value.replace(/\D/g, '');
    if (t.length > 12) t = t.slice(0, 12);
    if (t.indexOf('380') !== 0) t = '380' + t.slice(3);
    return t.replace(/^(\d{0,3})(\d{0,2})(\d{0,3})(\d{0,2})(\d{0,2})$/, function (m, a, b, c, d, e) {
      return '+' + a + (b ? ' (' + b : '') + (c ? ') ' + c : '') + (d ? '-' + d : '') + (e ? '-' + e : '');
    });
  }
  function validate(field, input) {
    var v = input.value;
    if (field === 'name') {
      if (!v) return "Поле Ім'я є обов'язковим";
      if (v.length > 50) return "Ім'я не може перевищувати 50 символів";
    }
    if (field === 'phone') {
      if (!v) return "Поле Телефон є обов'язковим";
      if (v.length < 19) return 'Телефон повинен містити мінімум 12 цифр';
      if (v.length > 19) return 'Телефон не може перевищувати 19 символів';
    }
    if (field === 'city' && !v) return "Поле Місто є обов'язковим";
    return '';
  }
  function wireField(input, field, opts) {
    var wrap = input.parentElement;
    var label = wrap.querySelector('label');
    var touched = false;
    function setActive(on) {
      if (on) swapClasses(label, LABEL_IDLE, LABEL_ACTIVE);
      else swapClasses(label, LABEL_ACTIVE, LABEL_IDLE);
    }
    function showError(msg) {
      var p = wrap.querySelector('[data-error]');
      if (msg && !p) {
        p = h('<p data-error class="ml-4 text-sm leading-5 text-c-red"></p>');
        wrap.appendChild(p);
      }
      if (p) { if (msg) p.textContent = msg; else p.remove(); }
      label.classList.toggle('text-c-red', !!msg);
      input.classList.toggle('hover:border-c-red', !!msg);
      input.classList.toggle('border-c-red', !!msg && document.activeElement === input);
    }
    input.addEventListener('focus', function () { setActive(true); input.classList.add('border-c-black'); });
    input.addEventListener('blur', function () {
      setActive(input.value !== '');
      input.classList.remove('border-c-black', 'border-c-red');
      touched = true;
      showError(validate(field, input));
    });
    if (field === 'phone') {
      input.addEventListener('input', function () {
        if (input.value) setActive(true);
        input.value = maskPhone(input.value);
        if (opts && opts.onChange) opts.onChange();
      });
    } else {
      input.addEventListener('input', function () {
        if (touched) showError(validate(field, input));
        if (opts && opts.onChange) opts.onChange();
      });
    }
    return {
      check: function () { var e = validate(field, input); showError(e); return !e; },
      value: function () { return input.value; }
    };
  }
  // Generic form wiring used by the page block and the modals
  function wireLeadForm(form, cfg) {
    var fields = {};
    var submit = form.querySelector('button[type=submit]');
    function refresh() {
      submit.disabled = cfg.required.some(function (f) { return !form.elements[f].value; });
    }
    cfg.fields.forEach(function (f) {
      fields[f] = wireField(form.elements[f], f, { onChange: refresh });
    });
    refresh();
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : submit.click(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = cfg.fields.map(function (f) { return fields[f].check(); }).every(Boolean);
      if (!ok) return;
      if (cfg.beforeSend && !cfg.beforeSend()) return;
      submit.disabled = true;
      var data = { name: fields.name.value(), phone: fields.phone.value(), page: location.pathname + ' - ' + cfg.pageLabel, utm: getUtm() };
      if (fields.city) data.city = fields.city.value();
      sendLead(data).then(function (eventId) {
        if (!eventId) { submit.disabled = false; return; }
        trackLead(cfg.formLocation, eventId);
        cfg.onSuccess();
      });
    });
  }

  // ------------------------------------------------------------- dropdowns
  // Data for the "Каталог" mega menu (layout chunk, array P)
  var D = 'boilery-drazice';
  var CATALOG_MENU = [
    { title: 'Бойлери', items: [
      { title: 'Електричні', link: '/' + D + '/boilery-elektrychni' }, { title: 'Комбіновані', link: '/' + D + '/boilery-kombinovani' },
      { title: 'Непрямого нагріву', link: '/' + D + '/boilery-nepriamoho-nahrivu' }, { title: 'Для теплових насосів', link: '/' + D + '/boilery-dlia-teplovykh-nasosiv' },
      { title: 'Для сонячних систем', link: '/' + D + '/boilery-dlia-soniachnykh-system' },
      { title: 'Для теплових насосів та сонячних систем', link: '/' + D + '/boilery-dlia-teplovykh-nasosiv-ta-soniachnykh-system' },
      { title: 'Електричні ТЕНи', link: '/electric-tens' },
      { title: 'Запасні частини', link: ROUTES.requestParts + '?producer=DRAZICE', marginTop: true },
      { title: 'Додаткове обладнання', link: ROUTES.additionalEquipment + '?producer=DRAZICE' }] },
    { title: 'Бойлери', items: [
      { title: 'Електричні', link: '/boylery-ferroli/boilery-ferroli' }, { title: 'Комбіновані', link: '/boylery-ferroli/boilery-kombinovani-ferroli' },
      { title: 'Запасні частини', link: ROUTES.requestParts + '?producer=FERROLI', marginTop: true }] },
    { title: 'Котли твердопаливні', items: [
      { title: 'Піролізні', link: '/kotly-tverdopalyvni-atmos/pirolizni-kotly' }, { title: 'Комбіновані', link: '/kotly-tverdopalyvni-atmos/kombinovani-kotly' },
      { title: 'На пелети', link: '/kotly-tverdopalyvni-atmos/peletni-kotly' },
      { title: 'Додаткове обладнання', link: ROUTES.additionalEquipment + '?producer=ATMOS', marginTop: true },
      { title: 'Запасні частини', link: ROUTES.requestParts + '?producer=ATMOS' }] },
    { title: 'Котли твердопаливні', items: [
      { title: 'Піролізні', link: '/kotly-tverdopalyvni-attack/pirolizni' }, { title: 'Комбіновані', link: '/kotly-tverdopalyvni-attack/kombinovani' },
      { title: 'Класичні', link: '/kotly-tverdopalyvni-attack/klasychni-kotly' },
      { title: 'Додаткове обладнання', link: ROUTES.additionalEquipment + '?producer=ATTACK', marginTop: true },
      { title: 'Запасні частини', link: ROUTES.requestParts + '?producer=ATTACK' }] },
    { title: 'Котли газові', items: [
      { title: 'З електророзпалом', link: '/kotly-chavunni-hazovi/kotly-z-elektrorozpalom' },
      { title: 'З пʼєзорозпалом', link: '/kotly-chavunni-hazovi/kotly-z-piezorozpalom' },
      { title: 'Додаткове обладнання', link: ROUTES.additionalEquipment + '?producer=ATTACK', marginTop: true }] },
    { title: 'Котли конденсаційні турбовані', items: [
      { title: 'Однофункційні', link: '/kotly-kondensatsiyni-turbovani-ferroli/ferroli-odnofunktsiini' },
      { title: 'Двофункційні', link: '/kotly-kondensatsiyni-turbovani-ferroli/ferroli-dvofunktsiini' },
      { title: 'Запасні частини', link: ROUTES.requestParts + '?producer=FERROLI', marginTop: true }] },
    { title: 'Акумулюючі баки', items: [
      { title: 'Без внутрішнього резервуару', link: '/akumulyuyuchi-baky/bez-vnutrishnoho-rezervuaru' },
      { title: 'З внутрішнім резервуаром', link: '/akumulyuyuchi-baky/z-vnutrishnim-rezervuarom' },
      { title: 'Додаткове обладнання', link: ROUTES.additionalEquipment + '?producer=DRAZICE', marginTop: true }] },
    null, // Радіатори алюмінієві: plain link, no submenu
    { title: 'Електричні ТЕНи', items: [
      { title: 'Фланцевий сухий ТЕН', link: '/electric-tens/flantsevyi-sukhyi-ten' },
      { title: 'Фланцевий мокрий ТЕН', link: '/electric-tens/flantsevyi-mokryi-ten' },
      { title: 'Різьбовий мокрий ТЕН', link: '/electric-tens/rizbovyi-mokryi-ten' }] },
    { title: 'Запчастини', items: [
      { title: 'Запчастини Drazice', link: ROUTES.requestParts + '?producer=DRAZICE' },
      { title: 'Запчастини Atmos', link: ROUTES.requestParts + '?producer=ATMOS' },
      { title: 'Запчастини Ferroli', link: ROUTES.requestParts + '?producer=FERROLI' },
      { title: 'Запчастини Attack', link: ROUTES.requestParts + '?producer=ATTACK' }] }
  ];

  function initDropdowns() {
    var all = $$('[data-js=dropdown]');
    all.forEach(function (li) {
      var panel = $('[data-js=dropdown-panel]', li);
      var trigger = li.firstElementChild; // <a> (catalog) or <button> (nav)
      var chevron = li.dataset.menu === 'catalog' ? $('.size-5', trigger) : $('svg', trigger);
      var open = false;
      var mega = li.dataset.menu === 'catalog' ? initMega(panel) : null;
      function set(on) {
        if (on === open) return;
        open = on;
        if (on) swapClasses(panel, ['pointer-events-none', 'opacity-0'], ['pointer-events-auto', 'opacity-100']);
        else swapClasses(panel, ['pointer-events-auto', 'opacity-100'], ['pointer-events-none', 'opacity-0']);
        if (chevron) {
          if (li.dataset.menu !== 'catalog') chevron.classList.add('transition-all', 'duration-200');
          chevron.classList.toggle('rotate-180', on);
        }
        if (!on && mega) mega.reset();
      }
      li.addEventListener('mouseenter', function () { set(true); });
      li.addEventListener('mouseleave', function () { set(false); });
      if (trigger.tagName === 'BUTTON') trigger.addEventListener('click', function () { set(!open); });
      document.addEventListener('mousedown', function (e) { if (open && !li.contains(e.target)) set(false); });
    });
  }

  function initMega(panel) {
    var firstCol = $('.flex.flex-col.gap-2', panel);
    var row = firstCol.parentElement;
    var triggers = $$(':scope > a > button', firstCol);
    var itemsWithSub = $$(':scope > a', firstCol);
    var second = null;
    var activeIdx = -1;
    function arrowOf(btn) { return $('svg', btn); }
    function reset() {
      activeIdx = -1;
      if (second) { second.remove(); second = null; }
      triggers.forEach(function (b) {
        b.classList.remove('opacity-40'); b.classList.add('opacity-100');
        var a = arrowOf(b); if (a) { a.classList.add('-rotate-90', 'transition-all', 'duration-200'); a.classList.remove('rotate-90'); }
      });
    }
    itemsWithSub.forEach(function (a, idx) {
      var b = $(':scope > button', a);
      if (!b) return;
      var data = CATALOG_MENU[idx];
      b.addEventListener('mouseenter', function () {
        if (!data || activeIdx === idx) return;
        activeIdx = idx;
        triggers.forEach(function (o) {
          var on = o === b;
          o.classList.toggle('opacity-40', !on); o.classList.toggle('opacity-100', on);
          var ar = arrowOf(o); if (ar) { ar.classList.toggle('rotate-90', on); ar.classList.toggle('-rotate-90', !on); }
        });
        if (second) second.remove();
        second = h('<div class="flex flex-col items-start gap-2 border-l border-c-pale40 pl-6"></div>');
        data.items.forEach(function (it) {
          second.appendChild(h('<div class="flex' + (it.marginTop ? ' mt-6' : '') + '"><a href="' + esc(it.link) +
            '" class="whitespace-nowrap px-1 uppercase transition-colors duration-200 hover:text-c-yellow">' + esc(it.title) + '</a></div>'));
        });
        row.appendChild(second);
      });
    });
    reset();
    return { reset: reset };
  }

  // ------------------------------------------------------------------ modal
  // Modal box classes (7631). The original combines the base with a per-modal class through
  // tailwind-merge, so conflicting base classes are dropped; these are the merged results.
  var MODAL_BASE = 'relative z-[10] min-h-[200px] w-full max-w-[684px] rounded-[4px] bg-c-pale px-4 pt-3 lg:px-5 lg:pt-5';
  var MODAL_BOX = {
    consultation: 'relative z-[10] min-h-[200px] w-full rounded-[4px] bg-c-pale px-4 pt-3 lg:px-5 lg:pt-5 max-w-[800px]',
    thanks: MODAL_BASE + ' md:max-lg:max-w-[400px]',
    twoMins: 'relative z-[10] min-h-[200px] w-full rounded-[4px] bg-c-pale max-w-[1200px] lg:max-w-[1200px] p-0 md:p-0 lg:p-0'
  };
  var currentModal = null;
  function closeModal() {
    if (!currentModal) return;
    currentModal.remove();
    currentModal = null;
    lockScroll(false);
  }
  function openModal(kind) {
    closeModal();
    var inner = MODALS[kind]();
    var box = MODAL_BOX[kind] || MODAL_BASE;
    var el = h('<div class="fixed left-0 top-0 z-[8] h-screen w-screen" role="dialog" aria-modal="true">' +
      '<div data-close class="absolute left-0 top-0 z-[9] h-screen w-screen bg-c-black40"></div>' +
      '<div class="absolute left-0 top-0 flex h-screen w-screen items-center justify-center overflow-y-auto px-4">' +
      '<div data-box class="' + box + '">' +
      '<button data-close aria-label="Закрити" class="absolute right-4 top-3 z-[11] transition-all duration-200 hover:opacity-70 lg:right-5 lg:top-5">' + icon('close') + '</button>' +
      '</div></div></div>');
    $('[data-box]', el).appendChild(inner);
    $$('[data-close]', el).forEach(function (b) { b.addEventListener('click', closeModal); });
    document.body.appendChild(el);
    currentModal = el;
    lockScroll(true);
    if (inner._onMount) inner._onMount();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); closeSearch(); } });

  var BTN = 'group flex items-center justify-center gap-1 rounded-[200px] border text-sm font-medium leading-[20px] outline-0 transition-all duration-200 active:outline-0 disabled:cursor-not-allowed disabled:opacity-40 lg:text-base lg:leading-[24px] px-5 py-[11px] lg:px-6 uppercase';
  var BTN_BLACK = 'sm-shadow border-c-black bg-c-black text-c-white hover:border-c-yellow hover:text-c-yellow hover:shadow-none active:shadow-none disabled:hover:border-c-black disabled:hover:text-c-white';
  var ICON_BLACK = 'duration-200 transition-all group-hover:fill-c-yellow fill-c-white group-active:fill-c-yellow group-disabled:fill-c-white';
  var HOURS = '<p class="mb-[3px] flex items-center justify-end gap-2 lg:mb-0"><span>Понеділок – пʼятниця</span> <span class="font-normal">8:00 – 20:00</span></p>' +
    '<p class="flex items-center justify-end gap-2"><span>Субота – неділя</span> <span class="font-normal">10:00 – 17:00</span></p>';
  var uid = 0;
  function textField(id, label, max, isName) {
    return '<div class="relative w-full"><label class="bg-c-inherit pointer-events-none absolute left-4 top-[12px] rounded-[8px] px-1 text-base font-normal leading-6 text-c-black transition-all duration-200' +
      (isName ? ' lg:top-[10px]' : '') + ' lg:text-xl" for="' + id + '">' + label + '</label>' +
      '<input id="' + id + '" name="' + id.split('-')[0] + '" type="' + (id.indexOf('phone') === 0 ? 'tel' : 'text') + '" autocomplete="on" maxlength="' + max +
      '" class="w-full rounded-[200px] border border-c-black30 bg-c-white py-[11px] pl-[20px] pr-4 text-xl leading-6 text-c-black transition-all duration-200 placeholder:text-c-black hover:border-c-black" placeholder=""></div>';
  }
  // cart / heart icons are not in the icon set: reuse the ones rendered in the header
  function headerIcon(kind, cls, pathCls) {
    var src = $('[data-js=' + kind + '] svg');
    if (!src) return '';
    var c = src.cloneNode(true);
    c.setAttribute('class', cls);
    $$('path', c).forEach(function (p) { p.setAttribute('class', pathCls); });
    return c.outerHTML;
  }
  function emptyState(kind, title, text, titleCls, textCls) {
    return h('<div class="flex flex-col items-center pb-12 pt-10 md:pb-[56px] lg:pb-[88px] lg:pt-[64px]">' +
      headerIcon(kind, 'mb-4 h-6 w-6 opacity-20 lg:mb-2 lg:h-12 lg:w-12', 'stroke-c-black') +
      '<p class="mb-3 text-center text-2xl font-medium leading-[28px] lg:mb-6 lg:text-4xl lg:leading-[43px] lg:tracking-[-0.02em]' + (titleCls ? ' ' + titleCls : '') + '">' + title + '</p>' +
      '<p class="mx-auto mb-6 text-center text-base font-medium leading-[19px] text-c-black60 lg:mb-10 ' + (textCls || 'max-w-[374px]') + '">' + text + '</p>' +
      '<a href="' + ROUTES.catalog + '" class="w-full md:max-w-[174px]"><button type="button" class="' + BTN + ' ' + BTN_BLACK + ' w-full"><span>До каталогу</span>' +
      icon('arrowRight', '', ICON_BLACK) + '</button></a></div>');
  }
  var MODALS = {
    cart: function () {
      return emptyState('cart', 'У корзині немає товарів',
        '<span>Список товарів у замовленні поки що порожній.</span><br><span class="inline-block lg:max-w-[260px]">Щоб оформити замовлення, виберіть бажаний товар з каталогу.</span>');
    },
    favourites: function () {
      return emptyState('favourites', 'Список вибраних товарів порожній',
        'Переглядайте каталог товарів та зберігайте ті,<br class="hidden lg:inline">які вас зацікавили, <br class="md:hidden lg:inline"> натиснувши на сердечко біля товару.',
        'max-w-[360px] lg:max-w-[unset]', 'max-w-[323px] md:max-w-[304px] lg:max-w-[374px]');
    },
    thanks: function () {
      return h('<div class="flex flex-col items-center pb-12 pt-10 md:pb-[56px] lg:pb-[88px] lg:pt-[64px]">' +
        icon('check', 'mb-4 h-6 w-6 lg:mb-2 lg:h-12 lg:w-12', 'fill-c-black') +
        '<p class="mb-3 text-center text-2xl font-medium leading-[28px] lg:mb-6 lg:text-4xl lg:leading-[43px] lg:tracking-[-0.02em]">Дякуємо за заявку!</p>' +
        '<p class="mx-auto mb-6 max-w-[320px] text-center text-base font-medium leading-[19px] text-c-black60 md:max-w-[280px] lg:mb-4 lg:max-w-[350px]">Наш спеціаліст звʼяжеться з вами найближчим часом в межах робочого часу:</p>' +
        '<div class="mx-auto text-right text-base font-medium leading-[19px]">' + HOURS + '</div></div>');
    },
    // footer "консультація" (65853): name + phone + reCAPTCHA v2
    consultation: function () {
      var n = ++uid;
      var el = h('<div><div class="yellow-radial-gradient absolute left-1/2 top-1/2 aspect-square w-[358px] -translate-x-1/2 -translate-y-1/2 opacity-60 lg:w-[549px]"></div>' +
        '<div class="relative z-[3] flex flex-col items-center pb-12 pt-[28px] font-medium lg:pb-[88px] lg:pt-[64px]">' +
        '<p class="mb-3 max-w-[180px] text-center text-2xl leading-[28px] tracking-[-0.02em] lg:mb-12 lg:max-w-[400px] lg:text-5xl lg:leading-[57px]">Залишити заявку для консультації</p>' +
        '<p class="mx-auto mb-4 max-w-[323px] text-center text-base font-medium leading-[19px] text-c-black80 md:max-w-[unset]">Внесіть свої дані – і з вами звʼяжеться наш спеціаліст</p>' +
        '<form class="mx-auto max-w-[612px]" novalidate><div class="lg:md-[10px] mb-4 flex w-full flex-col gap-2 md:flex-row">' +
        textField('name-m' + n, "Ім'я", 50, true) + textField('phone-m' + n, 'Телефон', 19) + '</div>' +
        '<div class="mb-4 flex flex-col items-center lg:mb-[10px]"><div data-captcha></div><p data-captcha-error hidden class="text-sm leading-5 text-c-red">Будь ласка, підтвердіть, що Ви не робот</p></div>' +
        '<div class="flex w-full justify-center"><button type="submit" disabled class="' + BTN + ' ' + BTN_BLACK + ' w-full mb-4 whitespace-nowrap md:max-w-[175px] lg:mb-10 lg:max-w-[unset]"><span>Надіслати заявку</span></button></div>' +
        '<p class="mx-auto mb-4 text-center text-base font-medium leading-[19px] text-c-black60">Або телефонуйте</p>' +
        '<a href="' + TEL + '" class="flex justify-center text-center text-xl leading-6 tracking-[-0.02em] transition-opacity duration-200 hover:opacity-70 lg:text-5xl lg:leading-[57px]">' + formatPhoneDisplay(CONTACTS.phone) + '</a>' +
        '</form></div></div>');
      var form = $('form', el), widgetId = null;
      el._onMount = function () {
        loadRecaptcha(function () {
          widgetId = window.grecaptcha.render($('[data-captcha]', el), { sitekey: '6LdjuI0qAAAAABZUCYwmB0xoZUmp3apK9s7Ve-lK' });
        });
      };
      wireLeadForm(form, {
        fields: ['name', 'phone'], required: ['name', 'phone'], pageLabel: 'Consultation modal', formLocation: 'consultation_modal',
        beforeSend: function () {
          var ok = widgetId !== null && window.grecaptcha && window.grecaptcha.getResponse(widgetId);
          $('[data-captcha-error]', el).hidden = !!ok;
          return !!ok;
        },
        onSuccess: function () { openModal('thanks'); }
      });
      return el;
    },
    // 2-minute popup (11994 + modal B)
    twoMins: function () {
      var n = ++uid;
      var img = consultImages ? consultImages.cloneNode(true) : document.createElement('div');
      $$('img', img).forEach(function (i, k) { if (k === 1) i.classList.add('aspect-[358/200]', 'md:aspect-auto'); i.loading = 'eager'; });
      var el = h('<div class="grid grid-cols-1 md:grid-cols-2 md:gap-5 lg:gap-10"><div class="relative flex items-center justify-center overflow-hidden font-medium">' +
        '<form class="relative z-[2] flex flex-col items-center px-5 py-6 pr-5 md:pl-0 lg:py-[54px] lg:pr-10" novalidate>' +
        '<p class="mb-3 max-w-[220px] text-center text-xl leading-6 lg:mb-6 lg:max-w-[400px] lg:text-[36px] lg:leading-[43px] lg:tracking-[-0.02em]">Потрібна допомога?</p>' +
        '<p class="mb-5 text-center text-sm leading-[16px] text-c-black80 md:max-w-[280px] lg:max-w-[320px] lg:text-base lg:leading-[19px]">Залиште контакти - і наші спеціалісти сконтактуються з вами для консультації.</p>' +
        '<div class="mb-3 flex w-full flex-col gap-2 lg:flex-row">' + textField('name-t' + n, "Ім'я", 50, true) + textField('phone-t' + n, 'Телефон', 19) + '</div>' +
        '<div class="mb-3 w-full lg:mb-6"><button type="submit" disabled class="' + BTN + ' ' + BTN_BLACK + ' w-full"><span>Замовити консультацію</span></button></div>' +
        '<p class="mb-3 text-center text-base leading-[19px] text-c-black80 lg:mb-6">або</p>' +
        '<a href="' + TEL + '" class="mb-2 flex justify-center text-center text-2xl leading-[34px] transition-opacity duration-200 hover:opacity-70 lg:mb-3 lg:text-[36px] lg:leading-[43px] lg:tracking-[-0.02em]">' + formatPhoneDisplay(CONTACTS.phone) + '</a>' +
        '<div class="mx-auto text-right text-base font-medium leading-[19px] text-c-black80">' + HOURS + '</div></form></div></div>');
      el.insertBefore(img, el.firstChild);
      wireLeadForm($('form', el), {
        fields: ['name', 'phone'], required: ['name', 'phone'], pageLabel: 'Consultation 2 mins modal', formLocation: 'consultation_2mins_modal',
        onSuccess: function () { openModal('thanks'); }
      });
      return el;
    }
  };
  var recaptchaQueue = null;
  function loadRecaptcha(cb) {
    if (window.grecaptcha && window.grecaptcha.render) return cb();
    if (recaptchaQueue) return recaptchaQueue.push(cb);
    recaptchaQueue = [cb];
    window.__bogemiaRecaptcha = function () { recaptchaQueue.forEach(function (f) { f(); }); recaptchaQueue = []; };
    var s = document.createElement('script');
    s.src = 'https://www.google.com/recaptcha/api.js?onload=__bogemiaRecaptcha&render=explicit&hl=uk';
    s.async = true;
    document.head.appendChild(s);
  }
  function initTimedPopup() { // 11994: once per browser, after 2 minutes
    if (localStorage.getItem('isShowedTimePopup') === 'true') return;
    setTimeout(function () { // warm the cache so the popup does not open with an empty photo
      if (consultImages) $$('img', consultImages).forEach(function (i) { i.loading = 'eager'; });
    }, 110000);
    setTimeout(function () {
      if (localStorage.getItem('isShowedTimePopup') === 'true') return;
      openModal('twoMins');
      localStorage.setItem('isShowedTimePopup', 'true');
    }, 120000);
  }

  // ------------------------------------------------- cart / favourites icons
  var BTN_WHITE_ROUND = ['sm-shadow', 'border-c-white', 'bg-c-white', 'hover:border-c-yellow', 'hover:bg-c-yellow', 'hover:shadow-none', 'active:border-c-black', 'active:shadow-none', 'active:bg-c-white', 'disabled:opacity-40', 'disabled:shadow-none', 'disabled:hover:border-c-white', 'disabled:hover:bg-c-white', 'disabled:hover:shadow-none'];
  var BTN_YELLOW_ROUND = ['sm-shadow', 'border-c-yellow', 'bg-c-yellow', 'hover:border-c-white', 'hover:bg-c-white', 'hover:shadow-none', 'active:border-c-black', 'active:bg-c-yellow', 'active:shadow-none', 'disabled:opacity-60', 'disabled:hover:border-c-yellow', 'disabled:hover:bg-c-yellow', 'disabled:hover:shadow-none'];
  function cartCount() {
    try { return (JSON.parse(localStorage.getItem('cartItems') || '[]') || []).reduce(function (s, i) { return s + (Number(i.quantity) || 0); }, 0); } catch (e) { return 0; }
  }
  function favouritesCount() {
    try { return (JSON.parse(localStorage.getItem('favourites') || '[]') || []).filter(function (i) { return i.favourite; }).length; } catch (e) { return 0; }
  }
  function decorateCounter(btn, count) {
    if (!btn || !count) return;
    swapClasses(btn, BTN_WHITE_ROUND, BTN_YELLOW_ROUND);
    btn.classList.remove('no-shadow-mobile', 'max-lg:border-none', 'max-lg:bg-[unset]');
    btn.parentElement.appendChild(h('<span class="pointer-events-none absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-c-black text-xs leading-3 text-c-yellow">' + count + '</span>'));
  }
  function initHeaderActions() {
    var cart = $('[data-js=cart]'), fav = $('[data-js=favourites]');
    var cc = cartCount(), fc = favouritesCount();
    decorateCounter(cart, cc);
    decorateCounter(fav, fc);
    // the cart drawer lives in the full shop; with items in the cart we go to the order page
    if (cart) cart.addEventListener('click', function () { closeBurger(); if (cartCount()) location.href = ROUTES.order; else openModal('cart'); });
    if (fav) fav.addEventListener('click', function () { closeBurger(); if (favouritesCount()) location.href = ROUTES.favourites; else openModal('favourites'); });
    $$('[data-js=consult-modal]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openModal('consultation'); });
    });
  }

  // ----------------------------------------------------------------- search
  var searchEl = null;
  function closeSearch() {
    if (!searchEl) return;
    searchEl.remove(); searchEl = null; lockScroll(false);
  }
  function openSearch() {
    closeBurger();
    if (searchEl) return;
    searchEl = h('<div class="fixed left-0 top-0 z-[4] h-screen w-screen">' +
      '<div data-close class="absolute left-0 top-0 z-[4] h-full w-full bg-c-black60"></div>' +
      '<div class="absolute left-0 top-[160px] z-[5] w-full lg:top-[22px] lg:max-w-[750px] xl:max-w-[955px]">' +
      '<div class="mx-4 flex flex-col gap-[1px] lg:ml-[65px] lg:mr-0 xl:ml-[81px] min-[1920px]:ml-[167px]">' +
      '<div data-focus class="sm-shadow flex items-center rounded-[200px] bg-c-white py-3"><div class="flex flex-grow items-center">' +
      icon('search', 'ml-3 aspect-square w-6', 'fill-c-black') +
      '<input type="text" aria-label="Пошук" placeholder="Який товар вас цікавить?" class="ml-[7px] flex-grow leading-[19px] lg:ml-[10px] lg:text-c-black" style="background:none">' +
      '<button class="group mr-3" type="button" data-close aria-label="Закрити пошук">' + icon('close', '', 'anim fill-c-black group-hover:fill-c-black60') + '</button>' +
      '</div></div><div data-results hidden class="overflow-hidden rounded-[24px] bg-c-white px-3 shadow-sm lg:px-0"></div></div></div></div>');
    var input = $('input', searchEl), results = $('[data-results]', searchEl), timer = null, seq = 0;
    $$('[data-close]', searchEl).forEach(function (b) { b.addEventListener('click', closeSearch); });
    $('[data-focus]', searchEl).addEventListener('click', function () { input.focus(); });
    function render(q, items, loading) {
      results.hidden = !q;
      if (!q) return;
      if (loading) { results.innerHTML = '<p class="py-[15px] text-center leading-[19px] md:text-left lg:px-6">Шукаємо продукти на складі...</p>'; return; }
      if (!items.length) { results.innerHTML = '<p class="py-[15px] text-center leading-[19px] md:text-left lg:px-6">За вашим запитом немає результатів... <br class="md:hidden"> Спробуйте ще.</p>'; return; }
      var listId = 'search-popup:' + q.trim().toLowerCase(), listName = 'Пошук: ' + q;
      var products = items.filter(function (i) { return i.type === 'product'; });
      trackViewItemList(listId, listName, products);
      var html = '<div class="pb-8 pt-[3px] lg:pb-3 lg:pt-0"><div class="mb-3 flex flex-col">';
      items.forEach(function (e, idx) {
        var href = e.type === 'product' ? ROUTES.products + '/' + e.slug : '/' + e.category_slug + '/' + e.subcategory_slug + '/models/' + e.slug;
        html += '<a data-idx="' + idx + '" href="' + esc(href) + '" class="border-b-pale anim flex items-center justify-between gap-2 border-b py-3 lg:px-6 lg:hover:bg-c-pale' + (idx === items.length - 1 ? ' border-b-0' : '') + '">' +
          '<p class="text-sm leading-[17px] lg:text-base">' + esc(e.name) + '</p><div class="flex items-center gap-1 lg:gap-3">' +
          '<p class="rounded-[16px] bg-c-yellow px-2 pb-1 text-sm leading-[17px] text-c-black50">' + (e.type === 'product' ? 'товар' : 'серія товарів') + '</p>' +
          icon('arrowRight', '', 'fill-c-black') + '</div></a>';
      });
      html += '</div><div class="flex justify-center"><a class="w-full md:w-[unset]" href="' + ROUTES.search + '?query=' + encodeURIComponent(q) + '">' +
        '<button type="button" class="' + BTN + ' ' + BTN_BLACK + ' w-full md:w-[unset]"><span>Більше результатів</span>' + icon('arrowRight', '', ICON_BLACK) + '</button></a></div></div>';
      results.innerHTML = html;
      $$('a[data-idx]', results).forEach(function (a) {
        a.addEventListener('click', function () {
          var e = items[+a.dataset.idx];
          if (e.type === 'product') {
            var item = gaItem(e, { index: products.indexOf(e) + 1, listId: listId, listName: listName });
            if (item) ecommerce('select_item', { currency: 'UAH', value: round2(item.price * item.quantity), item_list_id: listId, item_list_name: listName, items: [item] });
          }
        });
      });
    }
    input.addEventListener('input', function () {
      var q = input.value;
      clearTimeout(timer);
      if (!q) { render('', []); return; }
      render(q, [], true);
      timer = setTimeout(function () {
        var my = ++seq;
        var enc = encodeURIComponent(q);
        Promise.all([
          fetch(API_BASE + '/search-cutted?search=' + enc + '&per_page=6').then(function (r) { return r.json(); }),
          fetch(API_BASE + '/search-sub-cutted?search=' + enc + '&per_page=6').then(function (r) { return r.json(); })
        ]).then(function (res) {
          if (my !== seq || !searchEl) return;
          var p = (res[0].products || []).map(function (e) { return Object.assign({}, e, { type: 'product' }); });
          var m = (res[1].categories || []).map(function (e) { return Object.assign({}, e, { type: 'model' }); });
          var out = p.slice(0, 3).concat(m.slice(0, 3));
          out = out.concat(p.slice(3).concat(m.slice(3)).slice(0, 6 - out.length));
          render(q, out, false);
        }).catch(function () { if (my === seq && searchEl) render(q, [], false); });
      }, 300);
    });
    document.body.appendChild(searchEl);
    lockScroll(true);
    input.focus();
  }

  // ------------------------------------------------------- ecommerce events
  function round2(n) { return Math.round(100 * n) / 100; }
  function gaItem(p, extra) { // 87752.t1
    var id = String(p.code_item || '').trim();
    var price = Number(p.sale_price || p.regular_price || p.price);
    if (!id || !isFinite(price) || price < 0) return null;
    var brand = (p.brand || p.manufacturer || (p.acf_fields && typeof p.acf_fields.manufacturer === 'string' ? p.acf_fields.manufacturer : '') || '').trim();
    var cats = [p.parent_category, p.category_name, p.subcategory_name, p.series_name, p.category]
      .map(function (c) { return c == null ? '' : String(c).trim(); }).filter(Boolean)
      .filter(function (c, i, a) { return a.indexOf(c) === i; }).slice(0, 5);
    var item = { item_id: id, item_name: p.name };
    if (brand) item.item_brand = brand;
    ['item_category', 'item_category2', 'item_category3', 'item_category4', 'item_category5'].forEach(function (k, i) { if (cats[i]) item[k] = cats[i]; });
    item.price = round2(price); item.quantity = 1;
    if (extra.index) item.index = extra.index;
    if (extra.listId) item.item_list_id = extra.listId;
    if (extra.listName) item.item_list_name = extra.listName;
    return item;
  }
  function ecommerce(event, payload) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    var o = { event: event, ecommerce: payload };
    for (var k in payload) o[k] = payload[k];
    window.dataLayer.push(o);
  }
  var seenLists = {};
  function trackViewItemList(listId, listName, products) { // 54932
    if (!products.length || seenLists[listId]) return;
    var items = products.slice(0, 20).map(function (p, i) { return gaItem(p, { index: i + 1, listId: listId, listName: listName }); }).filter(Boolean);
    if (!items.length) return;
    seenLists[listId] = true;
    ecommerce('view_item_list', { currency: 'UAH', value: round2(items.reduce(function (s, i) { return s + i.price * i.quantity; }, 0)), item_list_id: listId, item_list_name: listName, items: items });
  }

  // ----------------------------------------------------------------- burger
  var burgerEl = null, burgerBtn = null;
  function closeBurger() {
    if (!burgerEl) return;
    burgerEl.remove(); burgerEl = null; lockScroll(false);
    if (burgerBtn) burgerBtn.innerHTML = icon('burger', '', 'duration-200 transition-all w-[22px] lg:w-[24px] aspect-square fill-c-black');
  }
  function accordion(text, items) {
    var li = h('<li class="no-scroll flex w-full flex-col overflow-y-hidden"><button type="button" class="flex w-full justify-between font-medium uppercase"><span>' + text + '</span>' +
      icon('chevron', '-mr-[6px] h-[22px] w-[22px] -rotate-90 transition-all duration-200') + '</button>' +
      '<ul class="flex h-0 flex-col gap-2 pt-0 transition-all duration-200">' + items.map(function (i) {
        return '<li><a href="' + esc(i.link) + '"><button type="button" class="whitespace-nowrap font-medium uppercase text-c-gray">' + esc(i.title) + '</button></a></li>';
      }).join('') + '</ul></li>');
    return li;
  }
  function openBurger() {
    if (burgerEl) return;
    var heart = $('[data-js=favourites] svg'), cartSvg = $('[data-js=cart] svg');
    var fc = favouritesCount(), cc = cartCount();
    var OUTLINED = 'button-outlined-shadow button-after relative bg-inherit active:border active:border-c-black60 active:shadow-none disabled:opacity-60 disabled:hover:border-inherit disabled:hover:shadow-none';
    var YELLOW = 'sm-shadow border-c-yellow bg-c-yellow text-c-black hover:border-c-white hover:bg-c-white hover:shadow-none active:border-c-black active:shadow-none disabled:opacity-60 disabled:hover:border-c-yellow disabled:hover:bg-c-yellow disabled:hover:shadow-none';
    function smallIcon(svg, extra) { // 6916: the cart icon is stroked, so its fill is cleared
      if (!svg) return '';
      var c = svg.cloneNode(true);
      c.setAttribute('class', 'h-[14px] w-[14px]' + (extra ? ' ' + extra : ''));
      $$('path', c).forEach(function (p) { p.setAttribute('class', 'duration-200 transition-all fill-c-black'); });
      return c.outerHTML;
    }
    function badge(n) { return n ? '<span class="pointer-events-none absolute right-5 top-[-8px] flex h-4 w-4 items-center justify-center rounded-full bg-c-black text-xs leading-3 text-c-yellow">' + n + '</span>' : ''; }
    var socials = [['facebook', CONTACTS.facebook], ['instagram', CONTACTS.instagram], ['tiktok', CONTACTS.tiktok], ['viber', 'viber://chat/?number=' + CONTACTS.phone.replace(/\s/g, '').split('+')[1]], ['youtube', CONTACTS.youtube]];
    var footerIcons = footerSocialIcons();
    burgerEl = h('<div class="fixed left-0 top-[77px] z-[4] w-screen lg:hidden" style="height:calc(100vh - 77px)">' +
      '<div data-close class="absolute left-0 top-0 z-[5] h-screen w-screen bg-c-black60"></div>' +
      '<div class="absolute left-0 top-0 h-screen w-screen overflow-y-auto"><div class="relative z-[6] w-full bg-c-pale pb-12 pt-8">' +
      '<div class="flex w-full grid-cols-2 flex-col md:mx-auto md:grid md:max-w-[592px] md:gap-6">' +
      '<div class="ml-[20px] md:ml-0"><nav class="mx-auto mb-6 max-w-[248px]"><ul data-nav class="flex flex-col gap-4"></ul></nav></div>' +
      '<div class="flex flex-col"><div class="mx-auto mb-6 flex w-full max-w-[228px] flex-col gap-2 md:mb-12">' +
      '<div class="relative">' + (fc
        ? '<a href="' + ROUTES.favourites + '"><button type="button" class="' + BTN + ' ' + YELLOW + ' w-full">' + smallIcon(heart) + '<span>Вибрані товари</span></button></a>'
        : '<button type="button" disabled class="' + BTN + ' ' + OUTLINED + ' w-full">' + smallIcon(heart) + '<span>Вибрані товари</span></button>') + badge(fc) + '</div>' +
      '<div class="relative"><button type="button" data-cart ' + (cc ? '' : 'disabled ') + 'class="' + BTN + ' ' + (cc ? YELLOW : OUTLINED) + ' w-full">' + smallIcon(cartSvg, '[&_path]:fill-none') + '<span>Корзина</span></button>' + badge(cc) + '</div>' +
      '</div><hr class="mb-6 h-[2px] w-full bg-c-white md:hidden md:h-0">' +
      '<div class="mx-auto flex max-w-[284px] flex-col gap-[18px] font-medium md:ml-[30px]">' +
      '<a class="flex items-center gap-2 justify-center text-base md:ml-0" href="' + TEL + '">' + icon('phone', '', 'fill-c-black') + '<span>' + formatPhoneDisplay(CONTACTS.phone) + '</span></a>' +
      '<a class="flex items-center gap-2 justify-center text-base uppercase md:ml-0" href="mailto:' + CONTACTS.email + '">' + icon('email', '', 'fill-c-black') + '<span>' + CONTACTS.email + '</span></a>' +
      '<div class="flex items-center gap-4">' + socials.map(function (s) {
        return '<a class="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-c-white transition-opacity duration-200 hover:opacity-70" href="' + esc(s[1]) + '" target="_blank" rel="noopener" aria-label="' + s[0] + '">' + (footerIcons[s[0]] || '') + '</a>';
      }).join('') + '</div></div></div></div></div></div></div>');
    var nav = $('[data-nav]', burgerEl);
    var CATS = [['Бойлери', '/boilery-drazice'], ['Котли твердопаливні', '/kotly-tverdopalyvni-atmos'], ['Котли газові', '/kotly-chavunni-hazovi'],
      ['Котли конденсаційні турбовані', '/kotly-kondensatsiyni-turbovani-ferroli'], ['Акумулюючі баки', '/akumulyuyuchi-baky'],
      ['Радіатори алюмінієві', '/products/aliuminiievyi-radiator-ferroli-proteo-hp-600-na-10-sektsii'], ['Електричні ТЕНи', '/electric-tens'], ['Запчастини', '/zapchastyny-dlia-tovariv']];
    var PRODUCERS = [['Усі виробники', '/producers'], ['drazice', '/producers/drazice'], ['atmos', '/producers/atmos'], ['ferroli', '/producers/ferroli'], ['attack', '/producers/attack']];
    function toItems(a) { return a.map(function (x) { return { title: x[0], link: x[1] }; }); }
    function link(text, href) { return h('<li><a href="' + href + '"><button type="button" class="font-medium uppercase">' + text + '</button></a></li>'); }
    var acc = [accordion('категорії товарів', toItems(CATS)), accordion('Виробники', toItems(PRODUCERS)), accordion('Про нас', toItems([['Про компанію', ROUTES.about], ['Наша історія', ROUTES.ourHistory]]))];
    [acc[0], acc[1], link('спеціальні пропозиції', ROUTES.offers), link('блог', ROUTES.blog), link('оплата та доставка', ROUTES.paymentAndDelivery), acc[2], link('контакти', ROUTES.contacts)]
      .forEach(function (n) { nav.appendChild(n); });
    acc.forEach(function (li) {
      var b = li.firstElementChild, ul = li.lastElementChild, chev = $('svg', b);
      b.addEventListener('click', function () {
        var willOpen = ul.classList.contains('h-0');
        acc.forEach(function (o) {
          swapClasses(o.lastElementChild, ['h-[max-content]', 'pt-4'], ['h-0', 'pt-0']);
          $('svg', o.firstElementChild).classList.remove('-rotate-180');
        });
        if (willOpen) { swapClasses(ul, ['h-0', 'pt-0'], ['h-[max-content]', 'pt-4']); chev.classList.add('-rotate-180'); }
      });
    });
    $$('[data-close]', burgerEl).forEach(function (b) { b.addEventListener('click', closeBurger); });
    var cartBtn = $('[data-cart]', burgerEl);
    cartBtn.addEventListener('click', function () { closeBurger(); if (cartCount()) location.href = ROUTES.order; else openModal('cart'); });
    document.body.appendChild(burgerEl);
    lockScroll(true);
    burgerBtn.innerHTML = icon('burgerClose', '', 'duration-200 transition-all w-[22px] lg:w-[24px] aspect-square fill-c-black');
  }
  function footerSocialIcons() {
    var map = {};
    $$('footer a[href]').forEach(function (a) {
      var href = a.getAttribute('href'), svg = $('svg', a);
      if (!svg) return;
      var key = /facebook\.com/.test(href) ? 'facebook' : /instagram\.com/.test(href) ? 'instagram' : /tiktok\.com/.test(href) ? 'tiktok'
        : /youtube\.com/.test(href) ? 'youtube' : /^viber:/.test(href) ? 'viber' : null;
      if (key && !map[key]) {
        var c = svg.cloneNode(true);
        c.setAttribute('class', 'w-[22px] h-[22px]');
        map[key] = c.outerHTML;
      }
    });
    return map;
  }
  function initBurger() {
    burgerBtn = $('[data-js=burger]');
    if (!burgerBtn) return;
    burgerBtn.setAttribute('aria-label', 'Меню');
    burgerBtn.addEventListener('click', function () { burgerEl ? closeBurger() : openBurger(); });
    media.desktop.addEventListener('change', function () { if (media.desktop.matches) closeBurger(); });
  }

  // ---------------------------------------------------------------- sliders
  function initSwipers() {
    if (typeof window.Swiper !== 'function') return;
    // top image slider (2851)
    var pag = $('.home-image-slider-pagination');
    if (pag) {
      var el = $('.swiper', pag.closest('section'));
      var single = $$('.swiper-slide', el).length < 2;
      new window.Swiper(el, {
        slidesPerView: 1, loop: !single, speed: 700,
        autoplay: single ? false : { delay: 5000, disableOnInteraction: false },
        pagination: { clickable: true, el: pag },
        navigation: { nextEl: '.home-image-slider-arrow-right', prevEl: '.home-image-slider-arrow-left' }
      });
    }
    // blog slider (96770)
    var bpag = $('.blogs-pagination');
    if (bpag) {
      var bel = $('.swiper', bpag.closest('section'));
      var n = $$('.swiper-slide', bel).length;
      new window.Swiper(bel, {
        slidesPerView: 'auto', spaceBetween: 16, loop: true,
        breakpoints: { 320: { slidesPerView: n > 1 ? 2 : 1 }, 1024: { slidesPerView: 1, spaceBetween: 0 } },
        autoplay: { delay: 3500, disableOnInteraction: true },
        pagination: { clickable: true, el: bpag },
        navigation: { nextEl: '.blogs-arrow-right', prevEl: '.blogs-arrow-left' }
      });
    }
  }

  // ------------------------------------------------- producers carousel (57976)
  function initProducers() {
    var pagination = $('.custom-slider-pagination');
    if (!pagination) return;
    var root = pagination.closest('.relative.mx-auto');
    var cols = $$('[style*="translateY"]', root); // [main, mirrorLeft, farLeft, farRight] in DOM order
    if (cols.length !== 4) return;
    var tabs = $$('button.anim', root).filter(function (b) { return /^(Drazice|Atmos|Ferroli|Attack)$/.test(b.textContent.trim()); });
    var COUNT = 4;
    var index = 1, animating = false, paused = false, timer = null;
    // pagination bullets (the SSR markup may be empty)
    if (!pagination.children.length) {
      for (var i = 1; i <= COUNT; i++) pagination.appendChild(h('<button type="button" aria-label="Слайд ' + i + '"></button>'));
    }
    var bullets = $$('button', pagination);
    var mainCards = Array.prototype.slice.call(cols[0].children, 1, COUNT + 1);
    function small() { var b = breakpoint(); return b === 'mobile' || b === 'tablet'; }
    function apply() {
      var s = small(), H = s ? 298.8 : 392.5;
      cols[0].style.transform = 'translateY(-' + (index * H + (s ? 42 : 28) * index) + 'px)';
      cols[1].style.transform = 'translateY(' + (index * H + (s ? 42 : 90) * index) + 'px)';
      cols[2].style.transform = 'translateY(-' + (392.5 * index + 90 * index) + 'px)';
      cols[3].style.transform = 'translateY(' + (392.5 * index + 90 * index) + 'px)';
      tabs.forEach(function (t, k) { t.classList.toggle('underline', index === k + 1); });
      bullets.forEach(function (b, k) { b.classList.toggle('active', index === k + 1); });
      mainCards.forEach(function (c, k) {
        var on = index === k + 1;
        c.classList.toggle('relative', !on); c.classList.toggle('z-[4]', !on);
        c.classList.toggle('opacity-40', !on); c.classList.toggle('lg:opacity-100', !on);
      });
    }
    function setTransition(on) { cols.forEach(function (c) { c.style.transition = on ? 'transform 0.5s ease-in-out' : 'none'; }); }
    function go(target) {
      if (animating) return;
      animating = true;
      index = target;
      setTransition(true);
      apply();
      setTimeout(function () {
        if (index === COUNT + 1 || index === 0) { // jump from the cloned slide to the real one
          setTransition(false);
          index = index === 0 ? COUNT : 1;
          apply();
          requestAnimationFrame(function () { requestAnimationFrame(function () { setTransition(true); animating = false; schedule(); }); });
        } else { animating = false; schedule(); }
      }, 500);
    }
    function schedule() {
      clearTimeout(timer);
      if (paused) return;
      timer = setTimeout(function () { go(index + 1); }, breakpoint() === 'mobile' ? 2500 : 5000);
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { go(k + 1); }); });
    bullets.forEach(function (b, k) { b.addEventListener('click', function () { go(k + 1); }); });
    // vertical swipe on desktop (react-swipeable with trackMouse); a manual swipe stops autoplay
    var swipeArea = cols[0].parentElement, start = null;
    function down(x, y) { start = { x: x, y: y }; }
    function up(x, y) {
      if (!start) return;
      var dx = x - start.x, dy = y - start.y; start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10 || breakpoint() !== 'desktop') return;
      paused = true; clearTimeout(timer);
      if (Math.abs(dy) > Math.abs(dx)) go(dy < 0 ? index + 1 : index - 1);
    }
    swipeArea.addEventListener('mousedown', function (e) { down(e.clientX, e.clientY); });
    document.addEventListener('mouseup', function (e) { up(e.clientX, e.clientY); });
    swipeArea.addEventListener('touchstart', function (e) { down(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    swipeArea.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; up(t.clientX, t.clientY); }, { passive: true });
    onBreakpointChange(function () { setTransition(false); apply(); });
    apply();
    schedule();
  }

  // ------------------------------------------------------- video block (32944)
  function initVideo() {
    var box = $('.hero-height');
    if (!box) return;
    var slide = $('.swiper-slide', box), placeholder = slide && slide.firstElementChild;
    var muteBtn = $('button[aria-label]', box);
    var muted = true, players = [], iframe = null, mode = null;
    function size() {
      if (!iframe) return;
      if (mode === 'desktop') {
        var w = window.innerWidth, hgt = window.innerHeight;
        iframe.style.width = '177.78vh';
        iframe.style.height = w > 1000 && hgt < 800 ? '' : '56.25vw';
      } else { iframe.style.width = '64.17vh'; iframe.style.height = '155.83vw'; }
    }
    function mount() {
      var want = breakpoint() === 'desktop' ? 'desktop' : 'mobile';
      if (want === mode) return;
      mode = want;
      if (iframe) iframe.remove();
      players = [];
      iframe = h('<iframe class="absolute left-1/2 top-1/2 z-[1] min-h-full min-w-full -translate-x-1/2 -translate-y-1/2" frameborder="0"' +
        ' allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" title="Bogemia video"' +
        ' src="https://player.vimeo.com/video/' + VIMEO[want] + '?badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1&muted=1&loop=1&background=1&dnt=1"></iframe>');
      slide.insertBefore(iframe, placeholder.nextSibling);
      size();
      loadVimeo(function () {
        var p = new window.Vimeo.Player(iframe);
        players.push(p);
        p.on('playing', function () { if (placeholder) placeholder.style.display = 'none'; });
        if (!muted) p.setMuted(false).catch(function () {});
      });
    }
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); mount(); onBreakpointChange(mount); window.addEventListener('resize', size); }
    }, { rootMargin: '300px 0px' });
    io.observe(box.closest('section'));
    if (muteBtn) {
      muteBtn.addEventListener('click', function () {
        muted = !muted;
        players.forEach(function (p) { p.setMuted(muted).catch(function () {}); });
        muteBtn.setAttribute('aria-label', muted ? 'Увімкнути звук' : 'Вимкнути звук');
        muteBtn.innerHTML = icon(muted ? 'mutedIcon' : 'soundIcon', 'h-5 w-5 lg:h-6 lg:w-6');
      });
    }
  }
  var vimeoQueue = null;
  function loadVimeo(cb) {
    if (window.Vimeo && window.Vimeo.Player) return cb();
    if (vimeoQueue) return vimeoQueue.push(cb);
    vimeoQueue = [cb];
    var s = document.createElement('script');
    s.src = 'https://player.vimeo.com/api/player.js';
    s.async = true;
    s.onload = function () { vimeoQueue.forEach(function (f) { f(); }); vimeoQueue = []; };
    document.head.appendChild(s);
  }

  // ------------------------------------------------------- page-level bits
  function initCategoryCards() {
    $$('[data-js=category-card]').forEach(function (card) {
      card.setAttribute('role', 'link');
      card.addEventListener('click', function (e) {
        if (e.target.closest('a')) return; // chips are real links
        location.href = card.dataset.href;
      });
    });
  }
  var consultImages = null; // reused by the 2-minute popup
  function initConsultBlock() { // 27115
    var form = $('[data-js=consult-form]');
    if (!form) return;
    consultImages = form.closest('section').firstElementChild;
    wireLeadForm(form, {
      fields: ['name', 'phone'], required: ['name', 'phone'], pageLabel: 'Consultation block', formLocation: 'consultation_block',
      onSuccess: function () {
        var gradient = form.parentElement.querySelector('.yellow-radial-gradient');
        if (gradient) gradient.classList.add('bottom-[-80%]', 'md:bottom-[-30%]', 'lg:bottom-[-50%]');
        form.replaceWith(h('<div class="relative z-[2] mt-5 flex flex-col items-center justify-center lg:mt-0">' +
          icon('check', 'mb-2', 'fill-c-black') +
          '<p class="mb-3 max-w-[220px] text-center text-xl leading-6 lg:mb-6 lg:max-w-[400px] lg:text-[36px] lg:leading-[43px] lg:tracking-[-0.02em]">Дякуємо за заявку!</p>' +
          '<p class="mb-4 max-w-[344px] text-center text-sm leading-[16px] text-c-black80 lg:text-base lg:leading-[19px]">Наш спеціаліст звʼяжеться з вами найближчим часом в межах робочого часу:</p>' +
          '<div class="mx-auto text-right text-base font-medium leading-[19px] text-c-black80">' + HOURS + '</div></div>'));
      }
    });
  }
  function initSeoText() { // 50070
    $$('button').forEach(function (b) {
      if (b.textContent.trim() !== 'Показати більше') return;
      var wrap = b.previousElementSibling, box = wrap && wrap.firstElementChild, fade = wrap && wrap.lastElementChild;
      if (!box || !fade) return;
      var open = false;
      b.addEventListener('click', function () {
        open = !open;
        box.classList.toggle('max-h-[unset]', open);
        box.classList.toggle('max-h-[314px]', !open);
        fade.classList.toggle('seo-gradient', !open);
        fade.classList.toggle('pointer-events-auto', !open);
        b.querySelector('span').textContent = open ? 'Показати менше' : 'Показати більше';
      });
    });
  }
  function initScrollTop() { // 29510
    var b = $('[data-js=scroll-top]');
    if (!b) return;
    function update() {
      var on = window.scrollY > 200;
      b.classList.toggle('translate-y-0', on);
      b.classList.toggle('translate-y-[120px]', !on);
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
    b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
  function initClickTracking() { // 31512 (without the Bitrix24 chat branch)
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var href = a.href;
      if (href.indexOf('tel:') === 0) { push('click_phone', { phone: href.replace('tel:', '') }); return; }
      if (href.indexOf('viber://') === 0) { push('click_messenger', { messenger: 'viber', href: href }); return; }
      if (/t\.me\/|telegram\.me\//.test(href)) { push('click_messenger', { messenger: 'telegram', href: href }); return; }
      if (/instagram\.com/.test(href)) { push('click_social', { social_network: 'instagram', href: href }); return; }
      if (/facebook\.com/.test(href)) { push('click_social', { social_network: 'facebook', href: href }); return; }
      if (/youtube\.com|youtu\.be/.test(href)) push('click_social', { social_network: 'youtube', href: href });
    });
  }

  function init() {
    saveTrackingParams();
    initDropdowns();
    initHeaderActions();
    initBurger();
    $$('[data-js=search-open]').forEach(function (b) { b.setAttribute('aria-label', 'Пошук'); b.addEventListener('click', openSearch); });
    initSwipers();
    initProducers();
    initVideo();
    initCategoryCards();
    initConsultBlock();
    initSeoText();
    initScrollTop();
    initClickTracking();
    initTimedPopup();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
