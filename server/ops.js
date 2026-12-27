'use strict';
/**
 * Server xizmatlari: kesh-versiyalar, xavfsizlik sarlavhalari, so'rov chegarasi.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* ---------------------------------------------------------------- kesh: fayl versiyalari */

/**
 * index.html ichidagi /css/*.css va /js/*.js havolalariga ?v=<xesh> qo'shadi.
 * Fayl o'zgarsa xesh o'zgaradi → brauzer yangisini oladi; o'zgarmasa 1 yil keshda turadi.
 */
function versionedIndex(pub) {
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  // SELF_SERVER — sahifani shu serverning o'zi berganini bildiradi (statik saytda bu belgi bo'lmaydi)
  return html.replace('<head>', '<head><script>window.SELF_SERVER=1</script>').replace(/(href|src)="(\/(?:css|js)\/[\w.-]+\.(?:css|js))"/g, (m, attr, url) => {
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
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=()'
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

module.exports = { versionedIndex, securityHeaders, apiLimiter, requestLog };
