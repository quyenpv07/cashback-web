/* Vendored from scrollcraft/builds/cashback-web/app.js. */
export function mountLanding(root) {
  'use strict';
  if (!root) return function noop() {};

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var act = root.querySelector('#lat-tem');
  if (!act) return function noop() {};
  var stage = act.querySelector('[data-sc-verify-state]');
  var flipEl = act.querySelector('[data-tag-flip]');
  var swingEl = act.querySelector('[data-tag-swing]');
  var priceEls = act.querySelectorAll('[data-tag-price], [data-tag-price-inline]');
  var cashEls = act.querySelectorAll('[data-tag-cashback]');
  var amountInput = root.querySelector('#order-amount');
  var readout = root.querySelector('#order-readout');

  function vnd(n) {
    var s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return s + 'đ';
  }
  function roundDownThousand(n) { return Math.floor(n / 1000) * 1000; }
  var COMMISSION = 0.08;   // DEFAULT_COMMISSION_RATE in shopee-provider.ts
  var SHARE = 0.70;        // CASHBACK_RATE in affiliate/cashback.ts

  function estimate(price) {
    var commission = roundDownThousand(price * COMMISSION);
    var cashback = roundDownThousand(commission * SHARE);
    return { commission: commission, cashback: cashback };
  }

  var price = 1000000;
  var lastPrice = -1;

  function paintPrice() {
    if (price === lastPrice) return;
    lastPrice = price;
    var e = estimate(price);
    priceEls.forEach(function (el) { el.textContent = vnd(price); });
    cashEls.forEach(function (el) { el.textContent = vnd(e.cashback); });
    if (readout) {
      readout.textContent = 'Hoa hồng ước tính ' + vnd(e.commission) + ' · Bạn được hoàn ' + vnd(e.cashback) + '.';
    }
  }

  if (amountInput) {
    amountInput.addEventListener('input', function () {
      price = Math.max(0, parseInt(amountInput.value, 10) || 0);
      paintPrice();
      publish();
    });
    price = parseInt(amountInput.value, 10) || price;
  }

  function easeInOut(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  function readP() {
    var v = parseFloat(getComputedStyle(act).getPropertyValue('--sc-p'));
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  }

  function paint() {
    var p = reduce ? 1 : readP();
    // Flip window: starts as the stage settles, completes before the exit slide.
    var f = easeInOut((p - 0.16) / 0.34);
    // Small overshoot settle, then the back face holds.
    var deg = f * 180 + (f > 0.98 ? 0 : 0);
    // String sway: damped sine over the flip, strongest mid-turn.
    var sway = reduce ? 0 : Math.sin(p * Math.PI * 5.2) * 4.2 * Math.sin(Math.min(1, p * 1.15) * Math.PI);
    if (flipEl) flipEl.style.setProperty('--tag-flip', f.toFixed(4));
    if (swingEl) swingEl.style.setProperty('--tag-swing', sway.toFixed(2) + 'deg');
    paintPrice();
    if (stage) {
      var side = f < 0.5 ? 'front' : 'back';
      var state = Math.round(deg) + '|' + side + '|' + vnd(price) + '|' + vnd(estimate(price).cashback);
      if (stage.getAttribute('data-sc-verify-state') !== state) {
        stage.setAttribute('data-sc-verify-state', state);
      }
      // A resolved hold is only claimed once the flip has fully settled on the back.
      stage.setAttribute('data-sc-verify-hold', (p >= 0.96 || reduce) ? 'true' : 'false');
      stage.setAttribute('data-sc-verify-hold-value', state);
    }
  }

  function publish() { paint(); }

  var disposed = false;
  var rafId = 0;
  var raf = function () {
    if (disposed) return;
    paint();
    rafId = requestAnimationFrame(raf);
  };
  rafId = requestAnimationFrame(raf);

  // ── Folio: current chapter in the fixed corner, and mark the TOC link ────
  var folioCur = root.querySelector('.folio__cur');
  var chapters = [].slice.call(root.querySelectorAll('[data-chapter]'));
  var tocLinks = [].slice.call(root.querySelectorAll('[data-folio], .toc a'));
  var titles = {
    'bia': 'Bìa',
    'nhan-ra': 'Chương một · Nhận ra',
    'hoa-hong': 'Chương hai · Phần bị bỏ lại',
    'lat-tem': 'Chương ba · Lật tem',
    'cach-tinh': 'Chương bốn · Cách tính',
    'nganh-hang': 'Chương năm · Ngành hàng',
    'bat-dau': 'Chương sáu · Bắt đầu'
  };
  var shorts = {
    'bia': 'Bìa',
    'nhan-ra': 'Ch.1 · Nhận ra',
    'hoa-hong': 'Ch.2 · Hoa hồng',
    'lat-tem': 'Ch.3 · Lật tem',
    'cach-tinh': 'Ch.4 · Cách tính',
    'nganh-hang': 'Ch.5 · Ngành hàng',
    'bat-dau': 'Ch.6 · Bắt đầu'
  };
  var narrowMQ = matchMedia('(max-width: 860px)');
  function applyTitle() {
    if (folioCur && current) folioCur.textContent = narrowMQ.matches ? (shorts[current] || current) : (titles[current] || 'Bìa');
  }
  if (narrowMQ.addEventListener) narrowMQ.addEventListener('change', applyTitle); else narrowMQ.addListener(applyTitle);
  var current = '';
  function updateFolio() {
    var mid = innerHeight * 0.42;
    var found = chapters[0];
    for (var i = 0; i < chapters.length; i++) {
      var r = chapters[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { found = chapters[i]; break; }
      if (r.top > mid) break;
      found = chapters[i];
    }
    var id = found.getAttribute('data-folio-id') || '';
    if (id === current) return;
    current = id;
    applyTitle();
    tocLinks.forEach(function (a) {
      var target = a.getAttribute('href') || '';
      if (target === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', updateFolio, { passive: true });
  addEventListener('resize', updateFolio, { passive: true });
  updateFolio();

  // Close the folio menu after choosing a chapter, and after leaving it.
  var menu = root.querySelector('.folio__menu');
  function onDocumentClick(e) {
    if (menu && menu.open && !menu.contains(e.target)) menu.open = false;
  }
  function onDocumentKeydown(e) {
    if (e.key === 'Escape' && menu && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  }
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.open = false; });
    });
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);
  }


  return function cleanup() {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    removeEventListener('scroll', updateFolio);
    removeEventListener('resize', updateFolio);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
  };
}
