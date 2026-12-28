'use strict';
/* ===== Ishga tushirish, tab navigatsiya ===== */
const CTABS = [['shop', 'Sotuv', 'store'], ['cart', 'Savat', 'shopping-cart'], ['debt', 'Qarzdorlik', 'wallet'], ['profile', 'Profil', 'user']];
let bgTimer = null;

G.logout = (silent) => {
  G.token = null; G.me = null; G.cart = {};
  try { localStorage.removeItem('giv_token'); } catch { /* */ }
  clearInterval(bgTimer);
  $$('.sheet-back').forEach((s) => s.remove()); document.body.classList.remove('noscroll');
  if (!silent) toast('Chiqdingiz', 'info');
  G.enterGuest();
};

/** Kirgandan keyin: mahsulotlar va savatni yuklab, kerakli ekranni chizadi */
G.enter = async () => {
  if (G.me.role === 'admin') { G.atab = 'today'; return renderAdmin(); }
  await G.loadProducts();
  G.loadCart();
  G.loadFav();
  G.mergeGuest();
  G.tab = G.afterAuth || 'shop'; G.afterAuth = null;
  renderClient();
  // Ulashilgan havola: /?p=ID — kirgandan keyin shu mahsulot ochiladi
  const pid = new URLSearchParams(location.search).get('p');
  if (pid) {
    try { history.replaceState(null, '', location.pathname); } catch { /* */ }
    if (G.pmap[pid]) setTimeout(() => openProduct(pid), 350); else toast('Bu mahsulot hozir katalogda yo\'q', 'info');
  }
  // Telegram xabaridagi tugma: /?o=ID — shu buyurtma ochiladi
  const oid = new URLSearchParams(location.search).get('o');
  if (oid) {
    try { history.replaceState(null, '', location.pathname); } catch { /* */ }
    api('/orders').then((r) => { const o = r.orders.find((x) => x.id === oid); if (o) openOrder(o); }).catch(() => {});
  }
};

/** Mehmon: ro'yxatsiz katalog va savat; to'lash, qarz, profil uchun kirish so'raladi */
G.enterGuest = async () => {
  G.me = null; G.token = null;
  await G.loadProducts();
  G.loadCart(); G.loadFav();
  G.tab = 'shop';
  renderClient();
  const q = new URLSearchParams(location.search);
  if (q.get('o')) return G.needAuth('profile', 'login'); // buyurtma havolasi: kirgandan keyin ochiladi
  const pid = q.get('p');
  if (pid) {
    try { history.replaceState(null, '', location.pathname); } catch { /* */ }
    if (G.pmap[pid]) setTimeout(() => openProduct(pid), 350);
  }
};
G.needAuth = (tab, mode = 'reg') => {
  $$('.sheet-back').forEach((s) => s.remove()); document.body.classList.remove('noscroll');
  G.afterAuth = tab; renderAuth(mode);
};

function tabbarHtml(tabs, cur, wide) {
  return `<nav class="tabbar ${wide ? 'wide' : ''}"><div class="tabbar-in">${tabs.map(([id, label, icon]) => `<button class="tab ${cur === id ? 'on' : ''}" data-t="${id}" aria-label="${label}">${ic(icon)}<span>${label}</span>${id === 'cart' ? '<i class="bdg" id="cart-bdg" hidden></i>' : ''}${id === 'today' ? '<i class="bdg" id="tab-today-bdg" hidden></i>' : ''}</button>`).join('')}</div></nav>`;
}

/* ---------- Mijoz ---------- */
function renderClient() {
  const app = $('#app');
  app.className = '';
  app.innerHTML = `<div class="shell">${brandHtml()}<main id="view"></main></div>${tabbarHtml(CTABS, G.tab)}`;
  $('.tabbar', app).onclick = (e) => { const b = e.target.closest('.tab'); if (b) G.go(b.dataset.t); };
  updateBadge();
  G.go(G.tab, true);
}

G.go = (t, first) => {
  if (G.me && G.me.role === 'admin') return adminGo(t);
  if (!G.me && (t === 'debt' || t === 'profile')) return G.needAuth(t);
  G.tab = t;
  $$('.tabbar .tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  if (!first) window.scrollTo({ top: 0 });
  HARAKAT.bolim($('#view'));
  ({ shop: viewShop, cart: viewCart, debt: viewDebt, profile: viewProfile })[t]();
};

/* ---------- Admin ---------- */
function renderAdmin() {
  const app = $('#app');
  app.className = 'wide';
  app.innerHTML = `<div class="shell">${brandHtml('ADMIN')}<main id="view"></main></div>${tabbarHtml(AT, G.atab, true)}`;
  $('.tabbar', app).onclick = (e) => { const b = e.target.closest('.tab'); if (b) adminGo(b.dataset.t); };
  adminGo(G.atab, true);
  clearInterval(bgTimer);
  bgTimer = setInterval(() => { if (G.atab === 'today' && !document.hidden && sheetCount === 0) aToday('bg'); }, 25000);
}
function adminGo(t, first) {
  G.atab = t;
  $$('.tabbar .tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  if (!first) window.scrollTo({ top: 0 });
  HARAKAT.bolim($('#view'));
  todaySig = '';
  G.adminViews[t]();
}

/* ---------- Boshlash ---------- */
async function boot() {
  const t0 = Date.now();
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { try { tg.ready(); tg.expand(); tg.setHeaderColor('#07070a'); tg.setBackgroundColor('#07070a'); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch { /* */ } }
  const hide = async () => {
    await wait(Math.max(0, 2300 - (Date.now() - t0)));
    const sp = $('#splash'); sp.classList.add('out'); setTimeout(() => sp.remove(), 700);
  };
  try {
    G.cfg = await api('/config');
    try { G.token = localStorage.getItem('giv_token'); } catch { /* */ }
    if (G.token) {
      try { G.me = (await api('/me')).user; await G.enter(); }
      catch (e) { G.token = null; G.me = null; if (e.status && e.status !== 401 && e.status !== 403) throw e; await G.enterGuest(); }
    } else await G.enterGuest();
  } catch (e) {
    $('#app').innerHTML = `<div class="auth"><div class="empty">${ic('circle-alert')}<h3>Server bilan aloqa yo'q</h3><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Qayta urinish</button></div></div>`;
  }
  await hide();
}
boot();
