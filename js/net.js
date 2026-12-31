// CircuitBreaker: playing with a friend over the internet, with a link and no account.
// Two phones meet on a free public message relay (MQTT over WebSocket). The link holds a random secret after the #, which
// browsers never send to a server. The room's address and the key both come from it, so the relay only sees scrambled bytes.
// Each phone keeps a list of its own moves and sends the whole list again every few seconds, so a lost message,
// a sleeping phone or a relay that goes away costs nothing: the other side just reads on from where it was.
'use strict';
const Net = {
  relays: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  room: null, tries: 0,
  hex: (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(''),
  async sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); },
  secret() { return this.hex(crypto.getRandomValues(new Uint8Array(10))); },
  link: (secret) => `${location.origin}${location.pathname}#r=${secret}`,
  asked() { const m = /^#r=([0-9a-f]{20})$/.exec(location.hash); return m ? m[1] : ''; },
  // A move that must stay hidden for now is sent as a seal, and opened later.
  async seal(live) { const salt = this.secret(); return { live, salt, c: this.hex(await this.sha(`${salt}|${live}`)) }; },
  async opens(c, { live, salt }) { return this.hex(await this.sha(`${salt}|${live}`)) === c; },

  async open(secret, me, onChange = () => {}) {
    this.close(); const mine = this.tries;
    const topic = 'cblamps/' + this.hex((await this.sha('room ' + secret)).slice(0, 12)), key = await crypto.subtle.importKey('raw', await this.sha('key ' + secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (mine !== this.tries) return null; // cancelled before there was a room to close
    const room = this.room = { secret, id: this.secret(), me, them: null, log: [], read: 0, got: [], waiting: null, seen: 0, up: 0, dead: false, socks: [], late: new Set(), x: null, heard: 0 };
    const lock = async (what) => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(what)))), all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return all;
    };
    // The goodbye is locked in advance: a page that is closing has no time to do it.
    const bye = await lock({ p: room.id, bye: true, log: [] }); room.bye = () => { for (const s of room.socks) if (s.ready) for (let i = 0; i < 3; i++) s.publish(topic, bye); };
    if (room.dead) return room; // cancelled while it was being locked
    const tell = async () => {
      if (room.dead) return; const all = await lock({ p: room.id, hi: room.me, log: room.log, x: room.x });
      for (const s of room.socks) if (s.ready) s.publish(topic, all);
    };
    const hear = async (bytes) => {
      let m; try { m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)))); } catch { return; }
      if (room.dead || !m || m.p === room.id || !Array.isArray(m.log) || room.them && room.them.id !== m.p) return; // a third phone is ignored
      if (m.bye) { if (room.them && !room.left) { room.left = true; onChange(); } return; }
      const fresh = !room.them; if (fresh) { room.them = { id: m.p, ...m.hi }; tell(); }
      const back = Date.now() - room.seen > 15000; room.seen = Date.now(); const more = m.log.length > room.got.length; if (more) room.got = m.log;
      if (Array.isArray(m.x) && m.x[0] > room.heard) { const old = fresh || !room.heard && m.x[0] > 1; room.heard = m.x[0]; if (!old && Number.isInteger(m.x[1]) && room.onCheer) room.onCheer(m.x[1]); }
      if (fresh || back || more) onChange(); feed();
    };
    const feed = () => { if (room.waiting && room.read < room.got.length) { const w = room.waiting; room.waiting = null; w(room.got[room.read++]); } };
    room.send = (e) => { room.log.push(e); tell(); };
    room.next = () => new Promise((r) => { room.waiting = r; feed(); }); // the friend's next move
    room.cheer = (k) => { room.x = [(room.x ? room.x[0] : 0) + 1, k]; tell(); }; // a quick word: it is not a move, so it is not in the list, and one that is lost is no harm
    room.quiet = () => !room.them || Date.now() - room.seen > 15000;
    const join = (url, n = 0) => {
      if (room.dead) return; const s = Mqtt(url, topic, hear, () => { room.up++; onChange(); tell(); }, () => { if (s.was) { room.up--; onChange(); } room.socks = room.socks.filter((x) => x !== s); const again = () => { clearTimeout(k); room.late.delete(again); join(url, s.was ? 0 : n + 1); }, k = setTimeout(again, Math.min(20000, 1500 * 2 ** (s.was ? 0 : n))); room.late.add(again); }); room.socks.push(s);
    };
    this.relays.forEach((u) => join(u)); room.beat = setInterval(() => { tell(); if (room.them) onChange(); }, 4000); room.wake = () => { if (!document.hidden) tell(); }; document.addEventListener('visibilitychange', room.wake);
    // The phone says when it loses the network and when it has it back: do not wait for the old lines to notice.
    room.off = () => onChange(); room.on = () => { for (const s of room.socks.slice()) s.drop(); for (const again of [...room.late]) again(); onChange(); }; addEventListener('offline', room.off); addEventListener('online', room.on);
    room.cut = () => navigator.onLine === false || room.up <= 0;
    return room;
  },
  close() { this.tries++; const r = this.room; if (!r) return; this.room = null; r.dead = true; if (r.them && !r.left && r.bye) r.bye(); clearInterval(r.beat); document.removeEventListener('visibilitychange', r.wake); removeEventListener('offline', r.off); removeEventListener('online', r.on); for (const s of r.socks) s.close(); }
};
addEventListener('pagehide', (e) => { if (!e.persisted) Net.close(); }); // closing the game says goodbye too
// The few parts of MQTT 3.1.1 this needs: connect, subscribe to one topic, publish, ping.
function Mqtt(url, topic, hear, onUp, onDown) {
  const enc = (s) => { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, body) => { const len = []; let n = body.length; do { let b = n % 128; n = n / 128 | 0; if (n) b |= 128; len.push(b); } while (n); return new Uint8Array([type, ...len, ...body]); };
  let ws, buf = new Uint8Array(0), ping, down = false; const me = { ready: false, was: false };
  const end = () => { if (down) return; down = true; me.ready = false; clearInterval(ping); onDown(); };
  me.publish = (t, bytes) => { try { ws.send(packet(0x30, [...enc(t), ...bytes])); } catch { /* closing */ } };
  me.close = () => { down = true; clearInterval(ping); try { ws.close(); } catch { /* not open */ } };
  me.drop = () => { try { ws.close(); } catch { /* not open */ } end(); };
  try { ws = new WebSocket(url, 'mqtt'); } catch { setTimeout(end, 0); return me; }
  ws.binaryType = 'arraybuffer'; ws.onclose = ws.onerror = end;
  ws.onopen = () => ws.send(packet(0x10, [...enc('MQTT'), 4, 2, 0, 60, ...enc('cb' + Math.random().toString(36).slice(2, 14))]));
  ws.onmessage = (e) => {
    const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
    for (;;) {
      let n = 0, k = 1, m = 1, b; do { if (k >= buf.length) return; b = buf[k++]; n += (b & 127) * m; m *= 128; } while (b & 128 && k < 5); if (n > 65536) return ws.close(); if (buf.length < k + n) return;
      const type = buf[0] >> 4, body = buf.slice(k, k + n); buf = buf.slice(k + n);
      if (type === 2) { if (body[1]) return ws.close(); ws.send(packet(0x82, [0, 1, ...enc(topic), 0])); ping = setInterval(() => { try { ws.send(packet(0xC0, [])); } catch { /* closing */ } }, 30000); }
      if (type === 9) { me.ready = me.was = true; onUp(); }
      if (type === 3) hear(body.slice(2 + (body[0] << 8 | body[1])));
    }
  };
  return me;
}
