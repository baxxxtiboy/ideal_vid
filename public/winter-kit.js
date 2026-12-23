/* winter-kit.js — qor effekti + dark mode + til (uz/ru/en). Bitta fayl, kutubxonasiz.
   Ulash: <script>window.WK_I18N={ru:{"Asl matn":"Перевод"},en:{"Asl matn":"Translation"}}</script>
          <script src="winter-kit.js" defer></script>
   Sozlash (script tegida): data-lang="off" — sayt o'z tarjimasiga ega bo'lsa;
   data-bottom="70px" — panelni pastki menyudan yuqoriga ko'tarish; data-top="10px" — panelni tepaga qo'yish;
   data-right="10px" — panelni o'ngga qo'yish; data-pile=".card,header" — qor shu elementlar ustida yig'iladi. */
(function () {
  if (window.__wk) return; window.__wk = 1;
  var me = document.currentScript || document.querySelector('script[src*="winter-kit"]');
  var opt = (me && me.dataset) || {};
  var LS = window.localStorage, get = function (k, d) { try { return LS.getItem('wk_' + k) || d; } catch (e) { return d; } };
  var set = function (k, v) { try { LS.setItem('wk_' + k, v); } catch (e) {} };
  var root = document.documentElement;

  /* ---------- uslub ---------- */
  var css = document.createElement('style');
  css.textContent =
    'html.wk-dark{filter:invert(.92) hue-rotate(180deg);background:#fff}' +
    'html.wk-dark img,html.wk-dark video,html.wk-dark canvas,html.wk-dark iframe,html.wk-dark svg image,html.wk-dark [data-wk-keep],html.wk-dark .wk-bar{filter:invert(1) hue-rotate(180deg)}' +
    '#wk-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000}' +
    '.wk-bar{position:fixed;left:10px;bottom:10px;z-index:2147483001;display:flex;gap:2px;padding:3px;border-radius:999px;' +
    'background:rgba(20,24,33,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.16);font:600 12px/1 system-ui,sans-serif}' +
    '.wk-bar button{all:unset;cursor:pointer;min-width:28px;height:28px;padding:0 5px;font-size:12px;border-radius:999px;color:#fff;text-align:center;box-sizing:border-box;display:flex;align-items:center;justify-content:center}' +
    '.wk-bar button:hover{background:rgba(255,255,255,.14)}.wk-bar button:focus-visible{outline:2px solid #8ab4ff}' +
    '.wk-bar button[aria-pressed="false"]{opacity:.5}.wk-bar .wk-ico{font-size:16px}' +
    '.wk-menu{position:absolute;left:0;top:calc(100% + 8px);display:none;flex-direction:column;gap:10px;min-width:220px;padding:12px;border-radius:16px;background:rgba(20,24,33,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 30px rgba(0,0,0,.4);color:#fff;font:500 13px/1.2 system-ui,sans-serif}' +
    '.wk-bar.wk-up .wk-menu{top:auto;bottom:calc(100% + 8px)}.wk-bar.wk-open .wk-menu{display:flex}' +
    '.wk-row{display:flex;align-items:center;justify-content:space-between;gap:10px}.wk-row input{flex:1;accent-color:#9fd0ff}' +
    '.wk-menu button{background:rgba(255,255,255,.12);padding:0 12px!important}' +
    '';
  document.head.appendChild(css);

  /* ---------- dark mode ---------- */
  // Sayt allaqachon qorong'i bo'lsa, tugma uni yorug' qiladi (bir xil invert).
  function bgDark() {
    var c = getComputedStyle(document.body).backgroundColor.match(/\d+/g);
    if (!c || (c[3] !== undefined && +c[3] === 0)) c = getComputedStyle(root).backgroundColor.match(/\d+/g);
    if (!c || (c[3] !== undefined && +c[3] === 0)) return false;
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) < 110;
  }
  var nativeDark;
  function applyTheme(flip) { root.classList.toggle('wk-dark', flip); }

  /* ---------- qor ---------- */
  var cv, ctx, flakes = [], raf = 0, W = 0, H = 0;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() { var r = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
  function flake(top) { return { x: Math.random() * W, y: top ? -10 : Math.random() * H, r: 1 + Math.random() * 2.6, s: (.4 + Math.random() * 1.1) * (reduce ? .45 : 1), d: Math.random() * 6.28, o: .45 + Math.random() * .5 }; }
  var frame = 0, SPD = Math.min(3, Math.max(.3, +get('spd', '1') || 1)), hold = null, balls = [];
  /* yig'ilish: data-pile elementlarining tepasiga tushgan parcha shu yerda qoladi (har 3px ustun uchun balandlik) */
  var PILE = opt.pile, COL = 3, MAXH = 6, piles = new WeakMap(), targets = [];
  function scan() { // ko'rinib turgan va ustini boshqa narsa yopmagan elementlar
    targets = [];
    var els = document.querySelectorAll(PILE);
    for (var i = 0; i < els.length && targets.length < 60; i++) {
      var el = els[i], b = el.getBoundingClientRect();
      if (b.width < 24 || b.top < 2 || b.top > H - 4) continue;
      var hit = document.elementsFromPoint(b.left + b.width / 2, b.top + 2).filter(function (e) { return e !== cv; })[0];
      if (!hit || (hit !== el && !el.contains(hit))) continue;
      if (!piles.has(el)) piles.set(el, { h: new Float32Array(Math.ceil(b.width / COL) + 1), rad: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 });
      targets.push(el);
    }
  }
  function land(f, py) {
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i], b = el._wkB; if (!b || f.x < b.left || f.x > b.right) continue;
      var p = piles.get(el), c = Math.floor((f.x - b.left) / COL), top = b.top - (p.h[c] || 0);
      if (py < top && f.y >= top) {
        var edge = Math.min(f.x - b.left, b.right - f.x), cap = Math.min(MAXH, edge < p.rad ? MAXH * edge / p.rad : MAXH); // burchak yumaloq — chetda kam
        for (var k = -4; k <= 4; k++) { var j = c + k; if (j >= 0 && j < p.h.length) p.h[j] = Math.min(cap, p.h[j] + f.r * .6 * Math.exp(-k * k / 6)); }
        return true;
      }
    }
    return false;
  }
  function drawPiles() {
    ctx.globalAlpha = .95;
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i], b = el._wkB = el.getBoundingClientRect(), p = piles.get(el); if (!p) continue;
      ctx.beginPath(); ctx.moveTo(b.left, b.top + 1);
      for (var c = 0; c < p.h.length; c++) ctx.lineTo(Math.min(b.left + c * COL, b.right), b.top + 1 - p.h[c]);
      ctx.lineTo(b.right, b.top + 1); ctx.closePath(); ctx.fill();
    }
  }
  function paintColor() { ctx.fillStyle = (bgDark() !== root.classList.contains('wk-dark')) ? '#fff' : '#9fb6d6'; }
  function tick() {
    if (++frame % 120 === 0) paintColor(); // sayt o'z temasini almashtirsa, qor rangi ham moslashadi
    ctx.clearRect(0, 0, W, H);
    if (PILE) { if (frame % 30 === 1) scan(); drawPiles(); }
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], py = f.y; f.d += .01 * SPD; f.y += f.s * SPD; f.x += Math.sin(f.d) * .45 * Math.min(SPD, 2);
      if (f.y > H + 5 || (PILE && f.o > .6 && land(f, py))) { flakes[i] = flake(true); continue; } // ba'zilari tushib qoladi, qolgani o'tib ketadi
      ctx.globalAlpha = f.o; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    if (hold) { if (hold.long || hold.hist.length > 1) hold.a += hold.long ? 4 : 2; gather(hold); drawBall(hold); } // parchalar kam — ushlab turilsa qor o'zi ham yopishadi
    for (var q = balls.length - 1; q >= 0; q--) { // otilgan qorbo'lalar: og'irlik kuchi bilan uchib, ekrandan chiqib ketadi
      var b = balls[q]; b.vy += .5; b.vx *= .995; b.x += b.vx; b.y += b.vy;
      if (b.y - b.r > H || b.x + b.r < 0 || b.x - b.r > W) balls.splice(q, 1); else drawBall(b);
    }
    raf = requestAnimationFrame(tick);
  }
  /* qorbo'la: barmoq yonidagi parchalar va yig'ilgan qor unga yopishadi */
  function gather(b) {
    var reach = b.r + 12, pull = reach + 150;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], dx = f.x - b.x, dy = f.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < reach * reach) { b.a += f.r * f.r * 5; flakes[i] = flake(true); }
      else if (d2 < pull * pull) { f.x -= dx * .08; f.y -= dy * .08; } // yaqindagi parchalar barmoqqa tortiladi
    }
    for (var t = 0; t < targets.length; t++) {
      var el = targets[t], bb = el._wkB, p = piles.get(el); if (!bb || !p || Math.abs(b.y - bb.top) > b.r + 28) continue;
      var c0 = Math.max(0, Math.floor((b.x - b.r - bb.left) / COL)), c1 = Math.min(p.h.length - 1, Math.floor((b.x + b.r - bb.left) / COL));
      for (var c = c0; c <= c1; c++) { b.a += p.h[c] * COL * .7; p.h[c] = 0; }
    }
    b.r = Math.sqrt(b.a); // chegara yo'q — ushlab turgancha kattalashadi
  }
  function drawBall(b) {
    var g = ctx.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, b.r * .1, b.x, b.y, b.r);
    g.addColorStop(0, '#fff'); g.addColorStop(.7, '#e8f0fa'); g.addColorStop(1, '#b9cbe0');
    var keep = ctx.fillStyle; ctx.globalAlpha = 1; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill(); ctx.fillStyle = keep;
  }
  function trail(b, e) { b.x = e.clientX; b.y = e.clientY; b.hist.push([b.x, b.y, e.timeStamp]); if (b.hist.length > 6) b.hist.shift(); }
  function onPile(x, y) { // nuqta biror element ustidagi qor qatlamidami
    for (var t = 0; t < targets.length; t++) {
      var bb = targets[t]._wkB, p = piles.get(targets[t]);
      if (!bb || !p || x < bb.left || x > bb.right || y < bb.top - 40 || y > bb.top + 28) continue;
      for (var c = 0; c < p.h.length; c++) if (p.h[c] > .3) return true; // shu element ustida ozgina bo'lsa ham qor bor
    }
    return false;
  }
  function bindPlay() {
    var moved = false, wait = 0, pend = null;
    function grab(e, x, y, r, long) {
      hold = { x: x, y: y, a: r * r, r: r, vx: 0, vy: 0, hist: [], sx: x, sy: y, touch: e.pointerType !== 'mouse', long: long };
      hold.hist.push([x, y, e.timeStamp]); moved = long;
      if (long) { root.style.userSelect = root.style.webkitUserSelect = 'none'; if (navigator.vibrate) try { navigator.vibrate(15); } catch (x) {} }
    }
    document.addEventListener('pointerdown', function (e) {
      if (!raf || !e.isPrimary || e.button > 0 || e.target.closest('.wk-bar')) return;
      if (onPile(e.clientX, e.clientY)) { grab(e, e.clientX, e.clientY, 10, false); if (e.pointerType === 'mouse') e.preventDefault(); return; }
      // qor yo'q joyda: barmoqni bosib tursangiz, tushayotgan qor unga yopishadi
      if (e.target.closest('input,textarea,select,[contenteditable]')) return; // matn maydonida bosib turish — matn uchun
      pend = { x: e.clientX, y: e.clientY }; clearTimeout(wait);
      wait = setTimeout(function () { if (pend) { grab(e, pend.x, pend.y, 6, true); pend = null; } }, 350);
    }, true);
    var stop = function (e) { if (hold && moved && e.cancelable) e.preventDefault(); };
    document.addEventListener('touchmove', stop, { passive: false, capture: true });
    document.addEventListener('contextmenu', function (e) { if (hold) e.preventDefault(); }, true);
    document.addEventListener('pointermove', function (e) {
      if (!e.isPrimary) return;
      if (pend && Math.abs(e.clientX - pend.x) + Math.abs(e.clientY - pend.y) > 10) { pend = null; clearTimeout(wait); }
      if (!hold) return;
      if (!moved && hold.touch) { // qor ustida: tepaga-pastga — sahifa suriladi, yonga — qorbo'la
        var dx = Math.abs(e.clientX - hold.sx), dy = Math.abs(e.clientY - hold.sy);
        if (dx + dy < 10) return;
        if (dy > dx) { hold = null; return; }
      }
      trail(hold, e); moved = true;
    }, true);
    function drop(e) {
      if (!e.isPrimary) return;
      pend = null; clearTimeout(wait);
      if (!hold) return;
      var h = hold.hist, a = h[0], z = h[h.length - 1], dt = Math.max(16, z[2] - a[2]);
      hold.vx = (z[0] - a[0]) / dt * 16; hold.vy = (z[1] - a[1]) / dt * 16; // silkitish tezligi bilan otiladi
      if (moved) balls.push(hold);
      if (hold.long) root.style.userSelect = root.style.webkitUserSelect = '';
      if (moved) { // qorbo'ladan keyingi "click" kartochka yoki tugmani ochmasin
        var eat = function (c) { c.stopPropagation(); c.preventDefault(); };
        addEventListener('click', eat, { capture: true, once: true }); setTimeout(function () { removeEventListener('click', eat, true); }, 400);
      }
      hold = null;
    }
    document.addEventListener('pointerup', drop, true); document.addEventListener('pointercancel', drop, true);
  }
  function snow(on) {
    if (on && !cv) {
      cv = document.createElement('canvas'); cv.id = 'wk-snow'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv); ctx = cv.getContext('2d'); resize(); addEventListener('resize', resize);
      var n = Math.round(Math.min(90, W * H / 14000) * (reduce ? .5 : 1)); // harakat kamaytirilgan bo'lsa: kamroq va sekinroq
      for (var i = 0; i < n; i++) flakes.push(flake(false));
      bindPlay();
    }
    if (!cv) return;
    cv.style.display = on ? '' : 'none';
    if (!on) { piles = new WeakMap(); targets = []; }
    cancelAnimationFrame(raf); raf = 0;
    if (on) { paintColor(); tick(); }
  }
  document.addEventListener('visibilitychange', function () { if (get('snow', '1') === '1') { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) snow(true); } });

  /* ---------- til ---------- */
  var DICT = window.WK_I18N || {}, LANGS = ['uz', 'ru', 'en'];
  var orig = new WeakMap(), shown = new WeakMap(), lang = 'uz';
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  function tr(s) {
    if (lang === 'uz' || !s) return s;
    var d = DICT[lang] || {}, t = s.trim();
    if (!t) return s;
    var v = d[t.replace(/\s+/g, ' ')];
    if (v != null) return s.replace(t, v);
    var r = d._r; // shablonlar: ["^(\\d+) kishiga kichik$", "мал для $1 чел."]
    if (r) for (var i = 0; i < r.length; i++) { var re = r[i][2] || (r[i][2] = new RegExp(r[i][0])); if (re.test(t)) { s = s.replace(t, t.replace(re, r[i][1])); break; } }
    var w = d._w; // shablondan keyin ham: "Старт 3 000 so'm" -> "Старт 3 000 сум" // matn ichidagi so'zlar: "420 000 so'm" -> "420 000 сум"
    if (w) for (var k in w) if (s.indexOf(k) > -1) s = s.split(k).join(w[k]);
    return s;
  }
  function doText(n) {
    var cur = n.nodeValue;
    if (shown.get(n) !== cur) orig.set(n, cur); // yangi matn — asl deb saqlaymiz
    var out = tr(orig.get(n)); if (out !== cur) n.nodeValue = out; shown.set(n, out);
  }
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i]; if (!el.hasAttribute(a)) continue;
      var k = 'wkO' + a.replace('-', ''), cur = el.getAttribute(a);
      if (el.dataset[k + 'S'] !== cur) el.dataset[k] = cur;
      var out = tr(el.dataset[k]); if (out !== cur) el.setAttribute(a, out); el.dataset[k + 'S'] = out;
    }
  }
  function walk(node) {
    if (node.nodeType === 3) { if (node.parentNode && !SKIP[node.parentNode.nodeName]) doText(node); return; }
    if (node.nodeType !== 1 || SKIP[node.nodeName] || node.classList.contains('wk-bar')) return;
    doEl(node);
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  function setLang(l) {
    lang = l; set('lang', l); root.lang = l;
    walk(document.body);
    if (window.WK_onLang) try { WK_onLang(l); } catch (e) {}
  }
  var obs = new MutationObserver(function (ms) {
    if (lang === 'uz') return;
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
  });

  /* ---------- panel ---------- */
  function btn(label, title, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; return b; }
  function start() {
    nativeDark = bgDark();
    var bar = document.createElement('div'); bar.className = 'wk-bar'; bar.setAttribute('role', 'toolbar');
    var flip = !nativeDark && opt.theme !== 'off' && get('flip', '0') === '1'; applyTheme(flip); // o'zi qorong'i saytga tugma kerak emas
    var tb = btn('', 'Dark mode', function () { flip = !flip; set('flip', flip ? '1' : '0'); applyTheme(flip); paint(); if (cv && raf) snow(true); });
    var sOn = get('snow', '1') === '1';
    var T = {
      uz: { m: 'Qor sozlamalari', snow: 'Qor', on: 'Yoqiq', off: "O'chiq", spd: 'Tezlik' },
      ru: { m: 'Настройки снега', snow: 'Снег', on: 'Вкл', off: 'Выкл', spd: 'Скорость' },
      en: { m: 'Snow settings', snow: 'Snow', on: 'On', off: 'Off', spd: 'Speed' }
    };
    var t = function (k) { return (T[lang] || T.uz)[k]; };
    function setSnow(v) { sOn = v; set('snow', v ? '1' : '0'); sb.setAttribute('aria-pressed', v); snow(v); if (!v) hold = null; }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') bar.classList.remove('wk-open'); });
    var menu = document.createElement('div'); menu.className = 'wk-menu'; menu.setAttribute('role', 'dialog');
    function fill() { // har ochilganda — joriy til va holat bilan
      menu.setAttribute('aria-label', t('m'));
      menu.innerHTML = '<div class="wk-row"><span></span><button type="button" class="wk-s"></button></div>' +
        '<div class="wk-row"><span></span><input type="range" min="0.3" max="3" step="0.1"><b></b></div>';
      var sp = menu.querySelectorAll('span'), sw = menu.querySelector('.wk-s'), rg = menu.querySelector('input'), val = menu.querySelector('b');
      sp[0].textContent = t('snow'); sw.textContent = sOn ? t('on') : t('off'); sw.setAttribute('aria-pressed', sOn);
      sw.onclick = function () { setSnow(!sOn); fill(); };
      sp[1].textContent = t('spd'); rg.value = SPD; rg.setAttribute('aria-label', t('spd')); val.textContent = SPD.toFixed(1) + '×';
      rg.oninput = function () { SPD = +rg.value; set('spd', SPD); val.textContent = SPD.toFixed(1) + '×'; };
    }
    var held = false, timer = 0;
    function openMenu() { fill(); bar.classList.add('wk-open'); }
    var sb = btn('❄', 'Qor — bosib turing: sozlamalar', function (e) { e.stopPropagation(); if (held) { held = false; return; } setSnow(!sOn); });
    sb.addEventListener('pointerdown', function () { held = false; clearTimeout(timer); timer = setTimeout(function () { held = true; openMenu(); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { sb.addEventListener(n, function () { clearTimeout(timer); }); });
    sb.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(); var f = menu.querySelector('button'); if (f) f.focus(); } }); // klaviatura uchun
    sb.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); held = true; openMenu(); }); // o'ng tugma / telefonda uzoq bosish
    sb.setAttribute('aria-pressed', sOn); sb.setAttribute('aria-haspopup', 'dialog'); sb.classList.add('wk-ico'); tb.classList.add('wk-ico');
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () { bar.classList.remove('wk-open'); });
    bar.appendChild(menu);
    function paint() { tb.textContent = (nativeDark !== flip) ? '☀' : '🌙'; }
    paint(); bar.appendChild(sb); if (!nativeDark && opt.theme !== 'off') bar.appendChild(tb); // data-theme="off": saytning o'z dark mode'i bor
    if (opt.lang !== 'off' && (DICT.ru || DICT.en)) {
      var lb = btn('', 'Til / Язык / Language', function () { setLang(LANGS[(LANGS.indexOf(lang) + 1) % 3]); lb.textContent = lang.toUpperCase(); });
      bar.appendChild(lb);
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      var l = get('lang', 'uz'); lb.textContent = l.toUpperCase(); if (l !== 'uz') setLang(l);
    }
    if (opt.bottom) bar.style.bottom = opt.bottom; // pastki menyusi bor saytlar uchun
    if (!opt.top) bar.classList.add('wk-up'); // panel pastda — menyu tepaga ochiladi
    if (opt.top) { bar.style.top = opt.top; bar.style.bottom = 'auto'; } // pastda joystik bo'lsa
    if (opt.right) { bar.style.right = opt.right; bar.style.left = 'auto'; }
    document.body.appendChild(bar);
    snow(sOn);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.WK = { setLang: function (l) { setLang(l); }, get lang() { return lang; } };
})();
