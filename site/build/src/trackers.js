/*!
 * bogemia.ua — analytics and marketing tags.
 * Same tags and the same load timing as the original Next.js layout:
 *   Meta Pixel            right away (next/script "afterInteractive")
 *   GTM, Streamtele, copy-source   after window load, when the browser is idle ("lazyOnload")
 *   Microsoft Clarity, TikTok Pixel 1.5 s after window load
 * The Bitrix24 site button (live chat) and its tracking were removed on purpose.
 */
(function (w, d) {
  'use strict';
  w.dataLayer = w.dataLayer || [];

  function addScript(src, onload) {
    var s = d.createElement('script');
    s.async = true;
    s.src = src;
    if (onload) s.onload = onload;
    d.head.appendChild(s);
  }
  function afterLoad(fn) {
    if (d.readyState === 'complete') fn();
    else w.addEventListener('load', fn, { once: true });
  }
  function idle(fn) {
    if ('requestIdleCallback' in w) w.requestIdleCallback(fn); else setTimeout(fn, 1);
  }

  // Meta Pixel
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
    t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(w, d, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  w.fbq('init', '2349532065512782');
  w.fbq('track', 'PageView');

  afterLoad(function () {
    idle(function () {
      // Google Tag Manager
      w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      addScript('https://www.googletagmanager.com/gtm.js?id=GTM-MFCKS6N7');
      // copy protection link
      addScript('assets/home/js/copy-source.js');
      // Streamtele call tracking (test + production scripts, as on the original site)
      var v = new Date().getTime();
      addScript('https://ct.streamtele.com/api/v1/testing.js?ver=' + v, function () {
        if (w.ct_test) w.ct_test.init('1a3fc23d1bbf8875bf410aa338813fde', 'https://ct.streamtele.com/');
      });
      addScript('https://ct.streamtele.com/api/v1/script.js?ver=' + v, function () {
        if (w.ct) w.ct.init('1a3fc23d1bbf8875bf410aa338813fde', 'https://ct.streamtele.com/');
      });
    });

    setTimeout(function () {
      // Microsoft Clarity
      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(w, d, 'clarity', 'script', 'tq03zr3s12');

      // TikTok Pixel
      !function (w, d, t) {
        w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
        ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
        ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
        for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
        ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; };
        ttq.load = function (e, n) {
          var r = 'https://analytics.tiktok.com/i18n/pixel/events.js', o = n && n.partner;
          ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r; ttq._t = ttq._t || {}; ttq._t[e] = +new Date; ttq._o = ttq._o || {}; ttq._o[e] = n || {};
          n = d.createElement('script'); n.type = 'text/javascript'; n.async = !0; n.src = r + '?sdkid=' + e + '&lib=' + t;
          e = d.getElementsByTagName('script')[0]; e.parentNode.insertBefore(n, e);
        };
        ttq.load('D7FJHOJC77U288BM9G80');
        ttq.page();
      }(w, d, 'ttq');
    }, 1500);
  });
})(window, document);
