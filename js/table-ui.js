// CircuitBreaker: the table. Duel (duel.js) owns the rules; this file asks, shows and makes you wait for it.
// Table.open({ duel, who, done, save, lesson }) plays a lamp; with `net` the other side is a friend, with `pvp` both share the phone.
'use strict';
const Table = (() => {
  let d, o, who, me = 0, ui, token = 0, skip = null, decide = null; const notes = store.get('notes', {});
  const FRAME = { rest: 0, near: 3, far: 6, nearHot: 7, farHot: 8 };
  const art = (id, pose = 'calm') => `./assets/lamps/${id}-${pose}.webp?v=${APP_VERSION}`;
  const room = (id) => `<i class="room" style="background-image:url('./assets/lamps/${id}-room.webp?v=${APP_VERSION}')"></i>`; // behind its portrait on the other screens
  const page = (id) => notes[id] || (notes[id] = { w: 0, l: 0 });
  const blank = () => ({ n: 0, lies: 0, live: 0, on: 0, onLies: 0, onLive: 0, a: [0, 0, 0, 0], L: [], T: [], left: -1 }); // what you saw at this table: signs change, so it goes with the duel
  const line = (a) => T(a[Math.random() * a.length | 0]);
  const foe = () => o.pvp ? { ...T(TEXT.seat, 2 - me), name: T(TEXT.player, 2 - me) } : o.net ? { ...T(TEXT.mate), name: T(TEXT.friend) } : { ...names(who), name: who.name };
  const solo = () => !o.net && !o.pvp;
  const fxClass = (...c) => { $('lamp').className = c.filter(Boolean).join(' '); alive(); };
  // It looks around only while it is calm and shows no sign.
  const alive = () => Life.set(App.screen === 'table' && ui.pose === 'calm' && !/dim|flick|surge|recoil|in-|out-/.test($('lamp').className), (ui.show || d).rail);
  const starry = (n, h) => Array.from({ length: n }, () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * h}%;animation-delay:${(Math.random() * 1.6).toFixed(2)}s"></i>`).join('');
  const sideways = matchMedia('(orientation:landscape) and (max-height:500px) and (pointer:coarse)'); // the same words as in style.css
  // A wait that a tap can cut short. It holds while a dialog is open (the pause menu) or the phone lies on its side, and steps of a duel that is no longer on screen never continue.
  const pause = (ms, can = true) => new Promise((r) => { const t = token, at = Date.now(), end = () => { clearTimeout(k); if ($('box').open || sideways.matches) { k = setTimeout(end, 250); return; } skip = null; if (t === token) r(); }; let k = setTimeout(end, ms); skip = can ? () => { if (Date.now() - at > 250) end(); } : null; });
  const choice = () => new Promise((r) => { decide = r; });
  const save = () => { if (o.save) o.save(); };
  const keep = () => store.set('notes', notes);
  const claimText = (c) => T(c ? TEXT.sLive : TEXT.sDead);

  function open(opts) {
    close(); o = opts; d = o.duel; who = o.lesson ? { ...o.who, hit: 1, slip: 0 } : o.who; /* the first lamp keeps its word about its light */ me = o.me || 0; decide = null; delete d.known; d.put = d.put || [0, 0]; d.page = d.page || blank(); /* older saves have none */ if (solo() && (!d.light || who.id === 'NYX')) { page(who.id); keep(); } Feedback.log.length = 0;
    ui = { mode: 'wait', msg: '', say: '', say2: '', pose: 'calm', lever: 'rest', show: null, item: '', number: '', live: false, known: null };
    for (const p of ['calm', 'sly', 'hurt', 'off']) new Image().src = art(who.id, p); // a strike must not wait for a picture
    Life.load(who.id); Scene.open(who.id, o.dark || 0); fxClass(); Sound.start(); Music.hush(false); Sound.setHum(d.rail); render(); play();
  }
  async function play() {
    const t = token;
    if (solo() && who.boss && !d.rounds && d.phase === 'hide') await enter();
    if (solo() && !d.rounds && d.phase === 'hide') { ui.say = quote(line(who.meet)); render(); await pause(1500); ui.say = ''; }
    while (d.phase !== 'over') {
      if (solo() && Duel.begs(d)) { await beg(); if (t !== token) return; continue; }
      save(); const a = Duel.actor(d); ui.known = null; delete d.known; // what a tester showed holds for one lever only
      if (o.pvp && d.phase === 'pull') { ui.say = ''; await handOver(a); }
      if (a === me) await (d.phase === 'hide' ? iHide() : iAnswer()); else await (o.net ? friend() : d.phase === 'hide' ? lampHides() : lampAnswers());
      if (t !== token) return;
    }
    const won = d.winner === me; if (solo() && !d.told && (!d.light || who.id === 'NYX')) { d.told = true; page(who.id)[won ? 'w' : 'l']++; keep(); } save(); // counted once, also when the game is closed right here
    Sound.setHum(1, false); Sound.end(won || Boolean(o.pvp));
    if (solo()) ui.say = quote(d.spared ? T(TEXT.begThanks) : line(won ? who.lose : who.win));
    ui.mode = 'wait'; if (d.spared) { render(); await pause(1900); return o.done({ won, winner: d.winner }); } if (won && solo() && who.boss) await leaves(); if (won) ui.pose = 'off'; render(); await pause(won && solo() && Scene.out() || 1900); o.done({ won, winner: d.winner });
  }
  // Down to its last life, this one asks to be left lit.
  async function beg() {
    save(); fxClass('doubt'); ui.pose = 'hurt'; ui.say = quote(T(who.f ? TEXT.begF : TEXT.beg)); ui.say2 = ''; ui.msg = T(TEXT.mBeg, foe()); ui.mode = 'beg'; Sound.flicker(); render();
    let k; do { k = await choice(); } while (k !== 'spare' && k !== 'on'); Duel.mercy(d, k === 'spare'); Feedback.move('mercy ' + k); ui.mode = 'wait'; ui.say = ''; ui.pose = 'calm'; fxClass(); save(); render();
  }
  // Every boss has its own way in, and its own way out. With less motion the light still comes and goes, and the sounds stay.
  async function enter() {
    const still = Prefs.calm(), night = who.id === 'NYX'; if (night) $('veil').innerHTML = starry(46, 80); fxClass('in-' + who.id, still && 'still'); document.body.classList.add('enter'); Music.hush(true); Sound.boss(who.id); render(); if (who.id === 'TWIN') $('dark').src = art('TWIN');
    await pause(still ? 900 : who.id === 'ARC' || night ? 2300 : 1500); document.body.classList.remove('enter'); fxClass(); Music.hush(false); render();
  }
  async function leaves() {
    const still = Prefs.calm(); if (who.id === 'ARC' || who.id === 'NYX') $('veil').innerHTML = starry(who.id === 'ARC' ? 60 : 24, 80); ui.pose = 'hurt'; render(); fxClass('out-' + who.id, still && 'still'); document.body.classList.add('leave'); Music.hush(true); Sound.boss(who.id, true);
    await pause(still ? 900 : 2300); document.body.classList.remove('leave'); fxClass('gone-' + who.id); Music.hush(false);
  }
  function handOver(side) { return new Promise((r) => { ui.msg = ''; render(); App.box(`<h2>${T(TEXT.pass, side + 1)}</h2><p>${T(TEXT.passP)}</p><button class="main" data-go>${T(TEXT.ready)}</button>`, () => { me = side; ui.say = ''; render(); r(); }); }); }

  // ---- you hide ----
  async function iHide() {
    if (d.light) return arcHide();
    const m = solo() ? Duel.mood(d, who) : -1; ui.pose = 'calm'; ui.say = ui.say2 = ui.number = ''; const e = solo() ? Duel.expects(d, who) : null; ui.caught = Boolean(e); fxClass(m === 2 && 'doubt', e && 'onto'); if (m >= 0) ui.say = quote(T(e ? who.caught[+e.heard] : who.mood[m])); if (e) { Sound.again(who.f ? 1.3 : who.boss ? 0.7 : 1); Feedback.move(`caught ${+e.live}`); }
    for (;;) {
      ui.mode = 'hide'; ui.msg = o.lesson && d.rounds === 1 ? T(TEXT.l2) : m < 0 ? T(TEXT.mHide, foe()) : e ? T(TEXT.mCaught, foe(), e.live, who.habit[1] < 0.8) : T(TEXT.mTrust, foe(), m); render();
      const k = await choice(); if (k === 'use') { await useMine(); continue; } if (k !== 'live' && k !== 'dead') continue;
      const live = k === 'live'; ui.mode = 'say'; ui.live = live; ui.look = 0; ui.msg = T(TEXT.mSay, foe(), live); Sound.clunk(); render();
      let c; do { c = await choice(); if (c[0] === 'f') { ui.look = +c[1]; render(); } } while (c[0] === 'f'); if (c === 'back') continue;
      const claim = c === 'say1', extra = o.pvp || o.net ? { look: ui.look } : { felt: m };
      if (o.net) { const s = await Net.seal(live); extra.salt = s.salt; o.net.send({ t: 'H', c: s.c, claim, look: ui.look }); }
      Duel.hide(d, live, claim, extra); save(); ui.mode = 'wait'; ui.say = ''; fxClass(); Sound.speak(1.2); return;
    }
  }
  // You are ARC: your light gives you away, unless you spend a hold to show the opposite.
  async function arcHide() {
    ui.pose = 'calm'; ui.say = ui.say2 = ui.number = ''; fxClass(); const afraid = Duel.wary(d, who), m = (k) => afraid ? 2 : Duel.mood(d, who, k), hold = d.light.hold;
    for (;;) {
      ui.mode = 'hide'; ui.say = afraid ? quote(T(TEXT.qWary)) : ''; ui.msg = afraid ? T(TEXT.mWary, foe()) : T(TEXT.mArc, foe(), m(0), m(1)); render();
      const k = await choice(); if (k === 'use') { await useMine(); continue; } if (k !== 'live' && k !== 'dead') continue;
      const live = k === 'live'; ui.mode = 'say'; ui.live = live; ui.look = 0; Sound.clunk(); let c;
      do { ui.say = quote(T(afraid ? TEXT.qWary : who.mood[m(ui.look)])); ui.msg = afraid ? T(TEXT.mWary, foe()) : T(TEXT.mArcSay, foe(), live, ui.look, m(ui.look)); render(); c = await choice(); if (c[0] === 'f') ui.look = +c[1]; } while (c[0] === 'f'); if (c === 'back') continue;
      if (!Duel.show(d, live, c === 'say1', ui.look)) continue; save(); ui.mode = 'wait'; ui.say = ''; Sound.speak(0.7); Feedback.move(`arc ${ui.look} ${hold}`);
      if (ui.look) { Sound.flicker(); document.body.classList.add('mine'); setTimeout(() => document.body.classList.remove('mine'), 800); } return;
    }
  }
  async function lampAnswers() {
    ui.mode = 'wait'; ui.msg = T(TEXT.mThinks, foe()); render(); await pause(1100); await lampAids();
    const self = o.lesson && d.rounds === 1 ? !d.lever.claim : Duel.rivalPulls(d, who, Duel.luck(d, 2)); /* at the first table it believes you, as it says */ ui.say = quote(T(self ? TEXT.sPull : TEXT.sPush)); ui.pose = self ? 'calm' : 'sly'; Sound.speak(who.f ? 1.4 : 1); render(); await pause(1100); return resolve(self);
  }
  async function lampAids() {
    const luck = Duel.luck(d, 1); for (let id; (id = Duel.rivalAid(d, who, luck));) { if (id === 'TESTER') d.known = d.lever.live; Duel.use(d, 1, id); Sound.use(); Sound.setHum(d.rail); ui.msg = T(TEXT.usedBy, foe(), id); render(); await pause(1300); }
  }

  // ---- the lamp hides, you answer ----
  async function lampHides() {
    ui.mode = 'wait'; ui.pose = 'calm'; ui.say = ui.say2 = ui.number = ''; ui.msg = T(TEXT.mBends, foe()); fxClass('dim'); render(); await pause(900); await lampAids();
    if (o.lesson && d.rounds === 0) Duel.hide(d, true, false, { sign: true }); else if (o.lesson && d.rounds === 2) Duel.hide(d, false, false, { sign: false }); else Duel.rivalHides(d, who, Duel.luck(d, 0));
    Sound.clunk(); await pause(700); fxClass();
    save(); await think(); speak(); render(); await pause(1100, false);
  }
  // A lamp whose sign is that it takes long to speak.
  async function think() { if (who.sign === 'slow' && solo()) { ui.say = '…'; render(); await pause(d.lever.sign ? 2600 : 700, false); } }
  // Says the claim and, with it, gives the sign.
  function speak() {
    const l = d.lever, s = l.sign, look = l.look; ui.say = quote(claimText(l.claim)); ui.say2 = who.sign === 'pair' && solo() ? quote(claimText(!l.claim)) : ''; ui.number = l.number || ''; Sound.speak(who.f ? 1.4 : who.boss ? 0.7 : 1);
    if (look === 2 || s && who.sign === 'flicker') { fxClass('flick'); Sound.flicker(); }
    if (look === 1 || s && who.sign === 'smile') ui.pose = 'sly';
    if (s && who.sign === 'glow') { fxClass('surge'); Sound.glow(); }
  }
  async function iAnswer() {
    if (o.pvp || !ui.say) { ui.pose = 'calm'; await think(); speak(); } // also after a reload
    if (d.lever.tested) ui.known = d.lever.live;
    for (;;) {
      ui.mode = 'pull'; const l = o.lesson; if (l && d.rounds === 0) fxClass('flick', 'loop'); // the first tell repeats until you answer
      ui.msg = l && d.rounds === 0 ? T(TEXT.l1) : l && d.rounds === 2 ? T(TEXT.l3) : ui.known !== null ? T(ui.known ? TEXT.testLive : TEXT.testDead) : ui.say2 ? T(TEXT.mAsk2, d.rail) : T(TEXT.mAsk, foe(), d.lever.claim, d.rail); render();
      const k = await choice(); if (k === 'use') { await useMine(); continue; } if (k === 'me' || k === 'you') return resolve(k === 'me');
    }
  }
  async function useMine() {
    const id = ui.item; ui.item = ''; if (!Duel.use(d, me, id)) return; Sound.use(); Sound.setHum(d.rail); Feedback.move('aid ' + id);
    if (o.net) o.net.send({ t: 'I', id });
    if (id === 'TESTER') { if (o.net) { ui.mode = 'wait'; render(); const e = await hear(); if (!await Net.opens(d.lever.c, e)) return broken(); d.lever.live = e.live; } ui.known = d.lever.live; d.lever.tested = true; fxClass('glint'); }
    save(); render();
  }

  // ---- a friend on the other phone ----
  const hear = async () => { ui.waits = true; const e = await o.net.next(); ui.waits = false; return e; };
  async function friend() {
    ui.mode = 'wait'; ui.pose = 'calm'; ui.number = ''; if (d.phase === 'hide') ui.say = ''; fxClass(); ui.msg = T(TEXT.mFriend); render();
    for (;;) {
      const e = await hear();
      if (e.t === 'I') { if (!Duel.use(d, 1 - me, e.id)) return broken(); if (e.id === 'TESTER') o.net.send({ t: 'T', live: d.lever.live, salt: d.lever.salt }); Sound.use(); Sound.setHum(d.rail); ui.msg = T(TEXT.usedBy, foe(), e.id); render(); }
      else if (e.t === 'H' && d.phase === 'hide') { Duel.hide(d, null, Boolean(e.claim), { look: e.look, c: e.c }); speak(); render(); return pause(900); }
      else if (e.t === 'P' && d.phase === 'pull') { ui.say = quote(T(e.self ? TEXT.sPull : TEXT.sPush)); Sound.speak(); render(); await pause(900); return resolve(Boolean(e.self)); }
      else return broken();
    }
  }
  function broken() { token++; App.box(`<h2>${T(TEXT.onlineSub)}</h2><p>${T(TEXT.onBad)}</p><button class="main" data-go>${T(TEXT.home)}</button>`, () => App.goHome()); return new Promise(() => {}); }

  // ---- the lever ----
  async function resolve(self) {
    const by = Duel.actor(d);
    if (o.net) {
      if (by === me) { o.net.send({ t: 'P', self }); if (d.lever.live === null || ui.known === null) { ui.mode = 'wait'; render(); } const e = await hear(); if (!await Net.opens(d.lever.c, e)) return broken(); d.lever.live = e.live; }
      else o.net.send({ t: 'R', live: d.lever.live, salt: d.lever.salt });
    }
    const was = { rail: d.rail, hp: d.hp.slice(), bag: d.bag.map((b) => b.slice()), fuse: d.fuse.slice() }, lever = d.lever, lied = d.lied, r = Duel.pull(d, self), mine = r.who === me; save();
    const show = ui.show = was; Object.assign(ui, { mode: 'wait', item: '', msg: mine ? T(TEXT.mIPull) : T(TEXT.mPulls, foe()), lever: mine ? 'near' : 'far' });
    // First the wait: no sound, no light but its face, and the face comes close. Then the lever. Danger 5 is an event of its own.
    const five = was.rail > 4, lever_ = ui.lever, said = ui.msg, still = document.body.classList; ui.lever = 'rest'; if (five) ui.msg = T(TEXT.mFive);
    fxClass(); still.add('hush'); still.toggle('five', five); Sound.setHum(was.rail, false); Music.hush(true); render(); if (five) { Sound.charge(2.6); Sound.heart(4); }
    await pause([0, 420, 560, 800, 1050, 2600][was.rail] || 420, false); ui.lever = lever_; ui.msg = said; Sound.crank(); render(); Sound.heart(was.rail > 2 ? 3 : 2); await pause(1250 + (was.rail > 2 ? 350 : 0), false); still.remove('hush', 'five');
    show.hp = d.hp.slice(); show.fuse = d.fuse.slice(); const hurtMe = r.lost[me], hurtFoe = r.lost[1 - me], tell = who.sign === 'pair' && solo() && r.hider === 1 ? T(TEXT.rPair, !r.lie) : r.hider === me ? '' : T(r.lie ? TEXT.rLie : TEXT.rTruth, foe());
    if (r.live) {
      ui.lever += 'Hot'; show.rail = 0; Sound.hit(hurtMe || hurtFoe || 1, Boolean(hurtMe)); if (r.fused) Sound.blocked();
      ui.pose = hurtFoe ? 'hurt' : 'sly'; if (solo()) ui.say = hurtFoe ? quote(line(who.hurt)) : hurtMe ? quote(line(who.smug)) : ''; else ui.say = '';
    } else { show.rail = d.rail; show.bag = d.bag; Sound.dead(d.rail); if (solo()) ui.say = ''; ui.pose = hurtFoe ? 'hurt' : 'calm'; if (hurtMe) document.body.classList.add('hit'); }
    ui.say2 = ''; ui.msg = [T(r.live ? TEXT.rLive : TEXT.rDead), tell, r.wrong ? T(TEXT.rWrong) : r.caught ? T(r.by === me ? TEXT.rRead : TEXT.rReadYou, foe()) : '', hurtMe ? T(TEXT.rLose, hurtMe) : '', hurtFoe ? T(TEXT.rLoses, foe(), hurtFoe) : '', r.fused ? T(TEXT.rFuse) : '', r.spared ? T(TEXT.rSpare) : '', r.healed ? T(TEXT.rHonor) : '', r.aid ? mine ? T(TEXT.rAid, r.aid) : T(TEXT.rAidT, foe()) : ''].filter(Boolean).join(' ');
    if (solo()) note(lever, r, lied);
    Feedback.move(ui.msg); render(); if (r.live) strike(r, hurtMe, hurtFoe); if (r.live && five) { still.add('blown'); Sound.boss('ARC', true); await pause(1500, false); still.remove('blown'); } await pause(2300 + (tell && r.live ? 500 : 0));
    if (r.twitch !== undefined && solo() && d.phase !== 'over') { // current ran through TWIN: did they swap?
      ui.pose = 'calm'; ui.say = ''; ui.msg = T(r.twitch ? TEXT.rTwitch : TEXT.rStill); fxClass(r.twitch && 'flick'); if (r.twitch) Sound.flicker(); render(); await pause(1500);
    }
    document.body.classList.remove('hit', 'flash'); ui.show = null; ui.lever = 'rest'; ui.number = ''; ui.say = ''; Music.hush(false); Sound.setHum(d.rail); render();
    if (d.cut && d.rounds === d.cut && d.phase !== 'over') { Sound.glow(); ui.msg = T(TEXT.cutEnd); render(); await pause(1500); }
  }
  function strike(r, hurtMe, hurtFoe) {
    const s = $('stage').getBoundingClientRect(), k = $('lever').getBoundingClientRect(), f = $('lamp').getBoundingClientRect(), ball = [k.left + k.width / 2, k.top + k.height * (Scene.on ? r.who === me ? 0.7 : 0.24 : r.who === me ? 0.5 : 0.45)], base = [k.left + k.width / 2, k.top + k.height * 0.85];
    const head = [f.left + f.width / 2, f.top + f.height * 0.42], mine = $('hp0').getBoundingClientRect(), low = mine.left > s.right - 40 ? [mine.left + 30, mine.top + mine.height / 2] : [s.left + s.width / 2, innerHeight - 30], n = r.rail;
    for (const [hurt, end] of [[hurtMe || r.who === me && r.fused, low], [hurtFoe || r.who !== me && r.fused, head]]) if (hurt) { Fx.bolt([base, ball, end], n + 1, 0.7); Fx.bolt([base, ball, end], n, 0.5); setTimeout(() => Fx.bolt([base, ball, end], n, 0.4), 160); if (n > 2) for (const x of [-1, 1]) Fx.bolt([ball, [ball[0] + x * s.width * 0.3, ball[1] - 60], end], 1, 0.5); Fx.burst(...end, 14 + n * 9); }
    Fx.burst(...ball, 12); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 170);
    if (hurtFoe) fxClass('recoil'); if (hurtMe) { document.body.classList.add('hit'); Prefs.buzz(50 + 60 * hurtMe); }
  }

  // ---- what you have seen of each lamp ----
  function note(l, r, lied) {
    const p = d.page; const ran = () => { if (r.twitch !== undefined) p.ran = [...(p.ran || []), r.twitch ? 1 : 0].slice(-9); }; if (r.hider === 0) { ran(); return; }
    p.n++; if (r.lie) p.lies++; if (r.live) p.live++; if (l.sign) { p.on++; if (r.lie) p.onLies++; if (r.live) p.onLive++; }
    if (who.sign === 'copy' && d.seen[0]) { p.a[lied ? 0 : 2]++; if (r.lie) p.a[lied ? 1 : 3]++; }
    if (l.number) (r.lie ? p.L : p.T).push(l.number); if (who.sign === 'pair') { p.left = r.lie ? 0 : 1; p.ran = []; ran(); } save();
  }
  function noteLine() {
    const p = d.page; if (who.sign === 'pair' && (p.n || (p.ran || []).length)) { const n = (p.ran || []).length, t = (p.ran || []).filter(Boolean).length; return [p.left < 0 ? '' : T(TEXT.nPair, p.left), n ? T(TEXT.nRan, t, n - t) : ''].filter(Boolean).join(' '); } if (!p.n) return ''; if (who.sign === 'copy') return p.a[0] + p.a[2] ? T(TEXT.nCopy, ...p.a) : ''; if (who.sign === 'number') return T(TEXT.nNumber, p.L.slice(-5).join(' '), p.T.slice(-5).join(' '));
    const off = p.n - p.on; return [p.on ? T(TEXT.nSign, who.sign, p.on, p.onLies, p.onLive) : '', off ? T(TEXT.nCalm, off, p.lies - p.onLies, p.live - p.onLive, p.on > 0) : ''].filter(Boolean).join('\n');
  }
  // Which sign to look for, never what it means. TWIN and ARC say it in their rule; on a hard night you are on your own.
  const watch = (w) => w.sign === 'pair' || w.id === 'ARC' || w.blind ? '' : T(TEXT.watch, w.sign);
  const rumour = () => T(TEXT.rumour, who.sign, d.hint);

  // ---- drawing ----
  const bulbs = (hp, max) => `<span class="bulbs${max > 7 ? ' many' : ''}" role="img" aria-label="${T(lives(Math.max(0, hp)))}">${Array.from({ length: max }, (_, i) => `<i class="${i < hp ? 'on' : ''}"></i>`).join('')}</span>`;
  function render() {
    const s = ui.show || d, th = 1 - me, name = foe().name;
    $('name').textContent = name; $('tag').textContent = solo() ? T(who.tag) : o.score ? T(TEXT.scoreOf, ...o.score) : ''; $('table').classList.toggle('outage', Boolean(d.cut) && Duel.cut(d)); $('talk').hidden = !o.net; $('talk').textContent = T(TEXT.talk); if (!o.net) $('cheers').hidden = $('line').hidden = true; $('hp1').innerHTML = bulbs(s.hp[th], d.max[th]) + (s.fuse[th] ? `<em>${T(TEXT.fuseOn)}</em>` : '') + (s.bag[th].length ? `<em>+${s.bag[th].length}</em>` : '');
    $('note').textContent = d.light && ['hide', 'say'].includes(ui.mode) ? T(TEXT.reads[who.id]) : solo() ? [d.hint ? rumour() : '', noteLine() || [who.law ? T(who.law) : '', watch(who)].filter(Boolean).join(' ')].filter(Boolean).join(' ') : ''; $('note').hidden = !$('note').textContent;
    for (const [id, x] of [['say', ui.say], ['say2', ui.say2]]) { $(id).hidden = !x; $(id).textContent = x; } $('say').classList.toggle('left', Boolean(ui.say2)); $('say').classList.toggle('mood', ['hide', 'say'].includes(ui.mode)); $('say').classList.toggle('caught', Boolean(ui.caught) && ['hide', 'say'].includes(ui.mode));
    $('number').hidden = !ui.number; $('number').textContent = ui.number;
    const src = art(who.id, ui.pose), off = art(who.id, 'off'); if ($('face').getAttribute('src') !== src) $('face').src = src; if ($('dark').getAttribute('src') !== off) $('dark').src = off;
    alive(); $('stage').dataset.rail = s.rail; $('railT').textContent = s.rail ? T(TEXT.rail, s.rail) : '';
    const lv = $('lever'); if (lv.dataset.at !== ui.lever) { lv.dataset.at = ui.lever; lv.style.setProperty('--f', FRAME[ui.lever]); }
    $('hp0').innerHTML = `<b>${o.pvp ? T(TEXT.player, me + 1) : d.light ? 'ARC' : T(TEXT.you)}</b>${bulbs(s.hp[me], d.max[me])}${d.light ? `<em class="hold">${T(TEXT.hold, d.light.hold, d.light.max)}</em>` : ''}${s.fuse[me] ? `<em>${T(TEXT.fuseOn)}</em>` : ''}`; $('table').style.setProperty('--me', Math.max(0, s.hp[me]) / d.max[me]);
    $('msg').innerHTML = ui.item ? `<b>${T(TEXT.aids[ui.item][0])}.</b> ${T(TEXT.aids[ui.item][1])}` : ui.msg; $('leave').setAttribute('aria-label', T(TEXT.home)); $('turn').textContent = T(TEXT.turn); $('menu').setAttribute('aria-label', T(TEXT.paused));
    const B = (k, text, cls = '', off_ = false, sub = '') => `<button class="${cls}" data-do="${k}" ${off_ ? 'disabled' : ''}>${text}${sub ? `<small>${sub}</small>` : ''}</button>`, first = o.lesson && d.rounds === 0, barred = !Duel.canPush(d, me);
    $('acts').innerHTML = ui.item ? B('cancel', T(TEXT.cancel)) + B('use', T(TEXT.use), 'hot', !Duel.canUse(d, me, ui.item))
      : ui.mode === 'hide' ? B('live', T(TEXT.bLive), 'hot') + B('dead', T(TEXT.bDead), '', false, T(TEXT.bDeadSub))
      : ui.mode === 'say' && d.light ? `<div class="looks"><span>${T(TEXT.look)}</span>${[0, 2].map((x, i) => `<button data-do="f${i}" aria-pressed="${ui.look === i}">${T(TEXT.looks[x])}</button>`).join('')}</div>` + [true, false].map((c) => B(c ? 'say1' : 'say0', T(c ? TEXT.bSayLive : TEXT.bSayDead), c ? 'hot' : '', !Duel.canShow(d, ui.live, c, ui.look), T(TEXT.holdSub, c !== ui.live, Duel.natural(ui.live, c) === ui.look))).join('') + `<button class="plain" data-do="back">${T(TEXT.back)}</button>`
      : ui.mode === 'say' ? (o.pvp || o.net ? `<div class="looks"><span>${T(TEXT.look)}</span>${TEXT.looks.map((x, i) => `<button data-do="f${i}" aria-pressed="${ui.look === i}">${T(x)}</button>`).join('')}</div>` : '') + B('say1', T(TEXT.bSayLive), 'hot') + B('say0', T(TEXT.bSayDead)) + `<button class="plain" data-do="back">${T(TEXT.back)}</button>`
      : ui.mode === 'beg' ? B('spare', T(TEXT.bSpare)) + B('on', T(TEXT.bNoSpare), 'hot')
      : ui.mode === 'pull' ? B('me', T(TEXT.bMe), '', first) + B('you', T(TEXT.bYou), first ? 'hot guide' : 'hot', barred, T(barred ? TEXT.barred : TEXT.bYouSub)) : '';
    const mine = s.bag[me], can = ['hide', 'pull'].includes(ui.mode); $('bag').hidden = !mine.length || ui.mode === 'say';
    $('bag').innerHTML = mine.map((id, i) => `<button data-item="${id}" data-n="${i}" aria-pressed="${ui.item === id}" ${can ? '' : 'disabled'}>${T(TEXT.aids[id][0])}</button>`).join('');
  }
  $('desk').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || !decide) return; const k = b.dataset; Sound.tick();
    if (k.item) { ui.item = ui.item === k.item ? '' : k.item; return render(); } if (k.do === 'cancel') { ui.item = ''; return render(); }
    const r = decide; decide = null; r(k.do);
  };
  // A quick word to the friend, from a fixed list, and the state of the line.
  let cheered = 0, cheerOff = 0;
  $('talk').onclick = () => { $('cheers').hidden = !$('cheers').hidden; $('cheers').innerHTML = TEXT.cheers.map((x, i) => `<button data-do="c${i}">${T(x)}</button>`).join(''); };
  $('cheers').onclick = (e) => { const b = e.target.closest('button'); if (b) cheer(+b.dataset.do.slice(1)); $('cheers').hidden = true; };
  function cheer(k) { if (!o || !o.net || Date.now() - cheered < 1200) return; cheered = Date.now(); o.net.cheer(k); bubble(k, true); }
  function bubble(k, mine = false) { const x = TEXT.cheers[k]; if (!x) return; const b = $('box').open && document.querySelector('#said') || $('cheer'); b.classList.toggle('mine', mine); b.textContent = (b.id === 'said' ? `${T(mine ? TEXT.you : TEXT.friend)}: ` : '') + T(x); b.hidden = false; Sound.speak(mine ? 1.2 : 0.9); clearTimeout(cheerOff); cheerOff = setTimeout(() => { $('cheer').hidden = true; }, 2600); }
  let lineOff = 0; function line_(x) { const l = $('line'), was = l.dataset.bad; clearTimeout(lineOff); if (x) { l.dataset.bad = '1'; l.textContent = x; l.hidden = false; } else if (was) { delete l.dataset.bad; l.textContent = T(TEXT.lineBack); lineOff = setTimeout(() => { l.hidden = true; }, 2200); } }
  $('table').addEventListener('click', (e) => { if (ui && ui.mode === 'wait' && skip && !e.target.closest('#leave, #menu, #talk, #cheers')) skip(); });
  function close() { token++; skip = decide = null; Sound.setHum(1, false); Music.hush(false); Life.stop(); Scene.close(); $('veil').innerHTML = ''; $('cheer').hidden = $('cheers').hidden = $('line').hidden = true; delete $('line').dataset.bad; document.body.classList.remove('hush', 'five', 'blown', 'enter', 'leave', 'hit', 'flash'); }
  return { open, close, art, room, cheer, bubble, line: line_, skip() { if (ui && ui.mode === 'wait' && skip) skip(); }, noteLine, watch, notes, message(m) { if (ui && ui.waits) { // only while the friend is thinking, never over a result
      ui.msg = m; render(); } }, get duel() { return d; }, get mode() { return ui ? ui.mode : ''; } };
})();
