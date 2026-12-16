'use strict';
/**
 * Bir nechta server birga ishlashi: ro'yxat (public/js/servers.js), "to'lib qoldim" himoyasi, bot webhook'ini ushlab turish.
 * Ma'lumotlar umumiy Supabase bazasida; serverlar o'rtasida moslash — store.js dagi begin()/sync().
 */
const fs = require('fs');
const path = require('path');

const clean = (u) => String(u || '').trim().replace(/\/+$/, '');

function readServers() {
  if (process.env.SERVERS) return process.env.SERVERS.split(',').map(clean).filter(Boolean);
  try {
    const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'servers.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return [...src.matchAll(/['"](https?:\/\/[^'"]+)['"]/g)].map((m) => clean(m[1]));
  } catch { return []; }
}

const list = readServers();
const self = clean(process.env.SELF_URL || process.env.RENDER_EXTERNAL_URL);
const idx = list.indexOf(self);
/** Ro'yxatda birinchi (yoki lokal) server — asosiy: bot webhook'i, dollar kursi va qarz eslatmalari shunda ishlaydi */
const primary = !self || !list.length || idx === 0;
const no = primary ? 1 : idx + 1;       // 0 — hali ro'yxatga qo'shilmagan server

/* ---- yuklama: bir vaqtda ishlanayotgan so'rovlar */
const MAX_ACTIVE = Number(process.env.MAX_ACTIVE) || 80;
let active = 0;
const isBusy = () => list.length > 1 && active >= MAX_ACTIVE;
function busyGuard(req, res, next) {
  if (isBusy()) return res.status(503).set('Retry-After', '5').json({ error: "Server hozir band. Birozdan so'ng qayta urinib ko'ring.", code: 'busy' });
  active++;
  let done = false;
  const end = () => { if (!done) { done = true; active--; } };
  res.on('finish', end);
  res.on('close', end);
  next();
}

/** Asosiy server 3 marta ketma-ket javob bermasa, bot shu serverga ulanadi; tiklansa — qaytariladi */
function watchPrimary(bot) {
  if (!bot.enabled) return;
  if (primary) {
    setInterval(() => bot.setHook().catch((e) => console.error('webhook:', e.message)), 30 * 60e3).unref();
    return;
  }
  if (idx < 1) return;
  const every = Number(process.env.WATCH_MS) || 60e3;
  let fails = 0, took = false, checking = false;
  setInterval(async () => {
    if (checking) return;
    checking = true;
    let ok = false;
    try { const r = await fetch(list[0] + '/healthz', { signal: AbortSignal.timeout(70e3) }); ok = r.ok && (await r.json()).ok === true; } catch { /* javob yo'q */ }
    try {
      if (ok) { fails = 0; if (took) { await bot.setHook(list[0]); took = false; console.log('Asosiy server tiklandi — bot unga qaytarildi'); } }
      else if (++fails >= 3 && !took) { await bot.setHook(self); took = true; console.log('Asosiy server ishlamayapti — bot shu serverga ulandi'); }
    } catch (e) { console.error('webhook:', e.message); }
    checking = false;
  }, every).unref();
}

module.exports = { list, self, no, primary, isBusy, busyGuard, watchPrimary, active: () => active };
