'use strict';
/**
 * Server xizmatlari: zaxira nusxa (backup / tiklash), kesh-versiyalar, xavfsizlik sarlavhalari, so'rov chegarasi.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { COLS } = require('./store');

const BACKUP_V = 1;
const APP = 'glass-ideal-vitraj';
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

/* ---------------------------------------------------------------- zaxira nusxa */

/** Bazadagi hamma ma'lumot bitta JSON'da (yuklangan rasm fayllari kirmaydi — ular alohida jadvalda) */
function buildBackup(store) {
  const cols = {};
  for (const c of COLS) cols[c] = store.list(c);
  const counts = Object.fromEntries(COLS.map((c) => [c, cols[c].length]));
  return { app: APP, v: BACKUP_V, at: Date.now(), counts, cols };
}

function backupFile(store) {
  const data = buildBackup(store);
  const buf = zlib.gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 });
  const d = new Date(data.at + 5 * 3600e3).toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  return { buf, name: `ideal-vit-zaxira_${d}.json.gz`, counts: data.counts, at: data.at };
}

/** Yuklangan fayl (.json yoki .json.gz) → tekshirilgan zaxira obyekti */
function parseBackup(buf) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw bad("Fayl bo'sh");
  let text;
  try { text = (buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf).toString('utf8'); }
  catch { throw bad('Fayl ochilmadi (buzilgan .gz)'); }
  let d;
  try { d = JSON.parse(text); } catch { throw bad('Fayl JSON emas'); }
  if (!d || d.app !== APP || !d.cols || typeof d.cols !== 'object') throw bad('Bu Ideal Vit zaxira fayli emas');
  for (const c of COLS) {
    const arr = d.cols[c] || [];
    if (!Array.isArray(arr) || arr.some((x) => !x || typeof x !== 'object' || x.id === undefined || x.id === null)) throw bad(`Faylda «${c}» bo'limi buzilgan`);
  }
  if (!(d.cols.users || []).some((u) => u.role === 'admin')) throw bad("Faylda admin akkaunti yo'q — tiklanmaydi");
  if (!(d.cols.settings || []).some((s) => String(s.id) === 'main')) throw bad("Faylda sozlamalar yo'q — tiklanmaydi");
  return d;
}

/** Bazani zaxiradagi holatga qaytaradi. keep — joriy sozlamadan saqlab qolinadigan maydonlar (maxfiy kalit, Telegram ulanishi) */
async function restoreBackup(store, d, keep = {}) {
  const res = {};
  for (const c of COLS) {
    const next = (d.cols[c] || []).map((x) => ({ ...x, id: String(x.id) }));
    if (c === 'settings') for (const x of next) if (x.id === 'main') Object.assign(x, keep);
    const ids = new Set(next.map((x) => x.id));
    for (const old of store.list(c)) if (!ids.has(String(old.id))) await store.del(c, old.id);
    if (next.length) await store.putMany(c, next);
    res[c] = next.length;
  }
  await store.drain();
  return res;
}

/* ---------------------------------------------------------------- kesh: fayl versiyalari */

/**
 * index.html ichidagi /css/*.css va /js/*.js havolalariga ?v=<xesh> qo'shadi.
 * Fayl o'zgarsa xesh o'zgaradi → brauzer yangisini oladi; o'zgarmasa 1 yil keshda turadi.
 */
function versionedIndex(pub) {
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  return html.replace(/(href|src)="(\/(?:css|js)\/[\w.-]+\.(?:css|js))"/g, (m, attr, url) => {
    try {
      const h = crypto.createHash('sha1').update(fs.readFileSync(path.join(pub, url))).digest('hex').slice(0, 10);
      return `${attr}="${url}?v=${h}"`;
    } catch { return m; }
  });
}

/* ---------------------------------------------------------------- xavfsizlik */

function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()'
  });
  // X-Frame-Options qo'yilmaydi: Telegram (web.telegram.org) Mini App'ni iframe ichida ochadi
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
  next();
}

/** IP bo'yicha umumiy chegara (oyna ichida max ta so'rov) — botlar va haddan tashqari so'rovlardan oddiy himoya */
function apiLimiter({ max = 400, windowMs = 60e3 } = {}) {
  const hits = new Map();
  setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (t - v.t > windowMs) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const t = Date.now();
    let h = hits.get(req.ip);
    if (!h || t - h.t > windowMs) { h = { t, n: 0 }; hits.set(req.ip, h); }
    if (++h.n > max) {
      res.set('Retry-After', String(Math.ceil((h.t + windowMs - t) / 1000)));
      return res.status(429).json({ error: "Juda ko'p so'rov. Bir daqiqadan so'ng qayta urinib ko'ring." });
    }
    next();
  };
}

/** Sekin yoki xato bilan tugagan so'rovlarni logga yozadi */
function requestLog(req, res, next) {
  const t0 = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (res.statusCode >= 500 || ms > 3000) console.warn(`${req.method} ${req.originalUrl.split('?')[0]} → ${res.statusCode} (${Math.round(ms)} ms)`);
  });
  next();
}

module.exports = { buildBackup, backupFile, parseBackup, restoreBackup, versionedIndex, securityHeaders, apiLimiter, requestLog };
