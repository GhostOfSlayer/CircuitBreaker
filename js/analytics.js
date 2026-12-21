// CircuitBreaker: Privacy-friendly usage counts (GoatCounter). Nothing personal is sent.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// GoatCounter (https://www.goatcounter.com) counts page opens and named events without
// cookies, fingerprinting or personal data. A count is one image request to
// https://<ANALYTICS_CODE>.goatcounter.com/count carrying only the event name and the page
// title. It sends no referrer, no screen size, no ID and nothing from the save. The
// "once" flags live in their own localStorage key, outside the game save.
// To switch it off, set ANALYTICS_CODE to ''.
const ANALYTICS_CODE = 'circuitbreaker-game';
const ANALYTICS_ONCE_KEY = 'cb_analytics_once';

const Analytics = {
  // Pure so the tests can try every case. Never on file://, localhost or while offline,
  // and never when the browser says Do Not Track.
  allowed({ code = ANALYTICS_CODE, protocol, hostname, online, dnt } = {}) {
    if (!code || (protocol !== 'https:' && protocol !== 'http:')) return false;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname.endsWith('.test')) return false;
    if (online === false) return false;
    return !(dnt === '1' || dnt === 'yes');
  },
  url(name, { page = false, code = ANALYTICS_CODE } = {}) {
    const q = new URLSearchParams({ p: page ? '/' : `event-${name}`, t: page ? 'CIRCUIT BREAKER' : name });
    if (!page) q.set('e', 'true');
    return `https://${code}.goatcounter.com/count?${q}`;
  },
  // Fire and forget. Any failure is swallowed: analytics must never touch play.
  send(name, opts = {}) {
    try {
      const env = {
        protocol: location.protocol, hostname: location.hostname, online: navigator.onLine,
        dnt: navigator.doNotTrack || window.doNotTrack
      };
      if (!this.allowed(env)) return false;
      const img = new Image(1, 1);
      img.referrerPolicy = 'no-referrer';
      img.onerror = img.onload = () => { img.onerror = img.onload = null; };
      img.src = this.url(name, opts);
      return true;
    } catch { return false; }
  },
  // Sends `name` the first time `key` is seen on this device. The flag is set even if the
  // send was skipped (offline), so a "first" never fires late and twice.
  once(key, name = key) {
    try {
      const seen = JSON.parse(localStorage.getItem(ANALYTICS_ONCE_KEY) || '[]');
      if (seen.includes(key)) return false;
      seen.push(key);
      localStorage.setItem(ANALYTICS_ONCE_KEY, JSON.stringify(seen));
      return this.send(name);
    } catch { return false; }
  }
};

window.addEventListener('appinstalled', () => Analytics.send('install'));
Analytics.send('open', { page: true });
