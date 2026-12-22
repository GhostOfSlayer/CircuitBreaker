// CircuitBreaker: the duel on screen. Duel (duel.js) owns the rules and the state; this file shows it,
// asks the player, and plays the discharge. Table.open() starts a duel and calls `done` when it is over.
'use strict';
const Table = (() => {
  const ALL = [0, 1, 2, 3], PCT = (x) => Math.round(100 * x);
  const was = []; // which way each lever was last drawn, so that only one that moved swings
  let d, o, who, me = 0, holder = 0, ui, book = store.get('book', {}), token = 0, skip = null;
  // ui.show holds what is on screen while the current runs, because d has already moved on.
  const fresh = () => ({ mode: 'wait', sel: -1, load: 1, secret: false, claim: -1, item: '', msg: '', say: '', face: 'calm', fire: -1, dealt: 0, show: null });
  const page = (id) => book[id] || (book[id] = { w: 0, l: 0, said: 0, honest: 0 });
  const saveBook = () => store.set('book', book);
  const say = (lines) => quote(T(lines[Math.random() * lines.length | 0]));
  const n = () => d.pvp ? (Lang.code === 'el' ? { nom: `Ο Παίκτης ${2 - me}`, low: `ο Παίκτης ${2 - me}`, acc: `τον Παίκτη ${2 - me}` } : { nom: `Player ${2 - me}`, low: `player ${2 - me}`, acc: `player ${2 - me}` }) : names(who);
  const up = (i) => { const m = ui.show ? ui.show.mask : d.mask; return Boolean((me ? 15 ^ m : m) >> i & 1); };
  const lesson = () => d.lesson;
  const guiding = () => lesson() === 1 && d.sends < 2;
  const art = (id, face) => `./assets/art/${id}${rivalById(id).boss ? '' : '-' + face}.webp?v=${APP_VERSION}`;

  // A pause the player can cut short with a tap. It resolves to false when this duel is no longer the one on screen.
  function pause(ms) {
    const t = token;
    return new Promise((r) => { const at = Date.now(), end = () => { clearTimeout(k); skip = null; r(t === token); }, k = setTimeout(end, ms); skip = () => { if (Date.now() - at > 220) end(); }; });
  }

  function open(opts) {
    token++; was.length = 0; preload(); o = opts; d = o.duel; who = o.who; me = holder = 0; ui = fresh(); Feedback.log.length = 0;
    ui.say = d.pvp ? '' : say(who.meet); Sound.start(); Sound.setHum(d.rail);
    go();
  }
  // The hot cables and the other poses must be ready before the first strike, or it would blink.
  const preload = () => [...ALL.map((i) => `./assets/ui/cables-${i + 1}.webp`), './assets/ui/btn-red.webp', './assets/ui/tag.webp'].forEach((src) => { new Image().src = src; });
  const save = () => { if (o.save) o.save(); };
  // Whose move is it? The only place that decides, so a saved duel can continue from any point.
  function go() {
    save();
    if (d.phase === 'over') return finish();
    if (d.pvp) { const h = d.phase === 'defend' ? 1 - d.turn : d.turn; if (h !== holder || !o.met) return handOver(h); me = h; }
    if (d.phase === 'defend') return d.sent.by === 1 || d.pvp ? askGuess() : rivalAnswer();
    if (d.turn === 0 || d.pvp) return choose();
    rivalTurn();
  }
  function handOver(h) {
    ui.mode = 'wait'; ui.show = { mask: d.mask, rail: d.rail, hp: d.hp.slice() }; const first = !o.met; o.met = true; ui.say = ui.msg = ''; me = holder; render(); // nothing of the last player's choice stays on screen
    App.box(`<h2>${T(TEXT.pass, h + 1)}</h2><p>${T(first ? TEXT.pvpIntro : TEXT.passP)}</p><button class="main" data-go>${T(TEXT.ready)}</button>`, () => { holder = me = h; ui.show = null; go(); });
  }

  // ---- your turn ----
  function choose() {
    Object.assign(ui, { mode: 'choose', sel: -1, secret: false, claim: -1, item: '', show: null, load: Math.min(2, d.rail) });
    if (lesson() === 1) { ui.mode = 'send'; ui.load = 1; ui.msg = T(TEXT.mPick1); return render(); }
    if (d.pvp) ui.say = '';
    if (!d.pvp && who.habit && !lesson()) { const f = Brain.favourite(d.habits, d.hot); if (f >= 0) ui.say = T(TEXT.sFav, f); }
    if (!d.pvp && !who.odds && !lesson() && !d.vow) { const r = Duel.repute(d); if (r && r !== o.repute) ui.say = T(r < 0 ? TEXT.sLiar : TEXT.sHonest); o.repute = r; } // says it once, when its opinion of you changes, and never over a warning
    ui.msg = d.rail >= Brain.MAX ? T(TEXT.mFull) : !Duel.turnable(d, me).length ? T(TEXT.mAllUp) : d.hot >= 0 ? T(TEXT.mBurnt, d.hot) : T(TEXT.mTurn, n());
    render();
  }
  const hitFor = (toOther) => Brain.resolve(Duel.view(d, me), ui.sel, ui.secret, -1, ui.load, Duel.table(d, me)).hitsOther === toOther;
  function sendDamage() { // [if it lands on them, if it comes back]
    const x = Duel.table(d, me), base = Math.max(0, ui.load - (ui.secret ? 1 : 0) + x.extra); return [Math.max(0, base + x.plus[ui.sel]), base];
  }
  function sendHint() {
    if (ui.sel < 0) return T(TEXT.mHide);
    const [a, b] = sendDamage();
    if (!hitFor(true)) return T(TEXT.mSelf, ui.sel, ui.secret, b);
    return a === b ? T(TEXT.mRisk, a, n()) : T(TEXT.mRisk2, a, b, n());
  }
  // The calculator says its real odds for the exact send you are holding, so you can compare before you fire.
  function sayOdds() {
    if (d.pvp || !who.odds || lesson() || ui.mode !== 'send') return;
    ui.say = ui.sel < 0 ? T(TEXT.sOdds0) : T(TEXT.sOdds, ui.sel, PCT(Brain.risk(d.mask, d.hot, d.rail, d.hp[0], d.hp[1], ui.load, ui.sel, ui.secret, Duel.table(d, 0))));
  }
  async function turnSwitch(i) {
    const turned = Duel.turn(d, i); save(); Sound.clunk(); Sound.setHum(d.rail);
    Object.assign(ui, { mode: 'wait', sel: -1, msg: T(TEXT.mTurned, turned, n()) }); render();
    if (await pause(900)) go();
  }
  function fire() {
    if (ui.sel < 0) return;
    Duel.send(d, { line: ui.sel, L: ui.load, secret: ui.secret, claim: ui.claim }); Sound.clunk(); Object.assign(ui, { sel: -1, secret: false, mode: 'wait' });
    go();
  }
  function rivalAnswer() { const flip = Duel.rivalAnswers(d, who); discharge(Duel.answer(d, flip)); }

  // ---- the rival's turn ----
  async function rivalTurn() {
    const strike = Duel.strike(d), before = { mask: d.mask, rail: d.rail, hp: d.hp.slice() }, vowed = d.vow;
    Object.assign(ui, { mode: 'wait', sel: -1, item: '', msg: T(lesson() === 1 ? TEXT.mHides : TEXT.mThinks, n()) });
    if (vowed && !strike) { ui.say = quote(T(who.warn[2])); ui.face = 'hurt'; }
    render(); if (!await pause(lesson() === 1 ? 1100 : 900)) return;
    const a = Duel.rivalActs(d, who); save();
    for (const c of a.used) {
      ui.show = { ...before }; ui.msg = T(TEXT.copied, c.id, n()); Sound.use(); render(); if (!await pause(1300)) return;
    }
    ui.show = null; Sound.setHum(d.rail);
    if (a.type === 'hold') {
      if (a.turned.length) Sound.clunk();
      ui.msg = a.turned.length ? T(TEXT.mRivalTurned, a.turned[0]) : T(TEXT.mWaits); ui.face = who.warn ? 'smirk' : 'calm'; ui.say = who.warn && !lesson() ? quote(T(who.warn[0])) : '';
      if (lesson()) d.vow = false;
      render(); if (await pause(1200)) go(); return;
    }
    const { claim, line, L } = d.sent;
    if (claim >= 0) { page(who.id).said++; if (claim === line) page(who.id).honest++; saveBook(); }
    ui.face = 'smirk'; Sound.tick();
    ui.say = lesson() === 1 ? T(TEXT.sWhere) : claim >= 0 ? T(TEXT.sClaim, claim) : a.strike ? quote(T(who.warn[1])) : who.odds ? T(TEXT.sOddsMine, PCT(Brain.found(15 ^ d.mask, d.hot, d.rail, d.hp[1], d.hp[0], L, Duel.table(d, 1)))) : '';
    go();
  }
  function askGuess() {
    Object.assign(ui, { mode: 'defend', sel: -1, item: '', show: null, face: d.pvp ? 'calm' : 'smirk', msg: guessHint(-1) });
    if (d.pvp) ui.say = d.sent.claim >= 0 ? T(TEXT.sPvp, d.sent.claim) : T(TEXT.sPvpNone);
    else if (!ui.say && d.sent.claim >= 0) ui.say = T(TEXT.sClaim, d.sent.claim); // a duel continued after a reload
    render();
  }
  // A line that already points at the rival can only hide a secret turn, so say what turning it really does.
  function guessHint(i) {
    const { L } = d.sent;
    if (lesson() === 1 && i < 0) return T(TEXT.mGuess1);
    if (i < 0) return T(TEXT.mHidden, L, n());
    if (i === d.hot) return T(TEXT.mIsBurnt, i);
    if (!up(i)) return T(TEXT.mIfHere, n());
    return L > 1 && lesson() !== 2 ? T(TEXT.mUpSecret, i, n()) : T(TEXT.mUp, i, n());
  }

  // ---- the discharge ----
  async function discharge(r) {
    save();
    const mine = r.by === me;
    const show = ui.show = { mask: r.afterFlip, rail: shownRail, hp: r.before, hot: shownHot, out: shownOut };
    Object.assign(ui, { mode: 'wait', sel: -1, item: '' });
    if (r.flip >= 0) Sound.clunk();
    ui.msg = mine ? (r.flip >= 0 ? T(TEXT.mGuesses, r.flip, n()) : T(TEXT.mGuessesNone, n())) : r.flip >= 0 ? T(TEXT.mYouGuess, r.flip) : T(TEXT.mYouNone);
    if (d.pvp) ui.say = '';
    render(); if (!await pause(900)) return;
    document.body.classList.add('hush'); Sound.setHum(1, false); ui.msg = T(TEXT.mRuns); render();
    const alive = await pause(guiding() ? 1200 : 900); document.body.classList.remove('hush'); if (!alive) return;
    if (r.secret) { show.mask = r.afterFlip ^ 1 << r.line; Sound.clunk(); ui.msg = T(TEXT.mWasSecret, r.line); render(); if (!await pause(1000)) return; }
    const onMe = r.who === me; show.hp = d.hp.slice(); show.rail = Math.max(0, show.rail - r.L); ui.fire = r.line; ui.dealt = r.dealt;
    if (r.dealt) Sound.hit(r.dealt, onMe); else Sound.blocked();
    if (!d.pvp) {
      ui.face = r.who === 1 ? 'hurt' : 'smirk'; // lines about being read or believed only fit when that is what happened
      const lied = !mine && r.claim >= 0 && r.claim !== r.line, told = !mine && (r.strike || r.claim === r.line);
      ui.say = r.who === 1 ? (r.dealt ? say(!mine && who.read || who.hurt) : '') : r.dealt ? say(lied && who.lied || told && who.told || who.smug) : '';
    }
    ui.msg = [T(TEXT.rWhere, r.line), T(mine ? r.found ? TEXT.rFound(0) : TEXT.rMissed : r.found ? TEXT.rYouFound : TEXT.rYouMissed), r.fused ? T(TEXT.rFuse) : onMe ? T(TEXT.rYouLose, r.dealt) : T(TEXT.rLoses, r.dealt, n()), r.healed ? T(TEXT.rHeal) : ''].filter(Boolean).join(' ');
    Feedback.move(ui.msg); render(); strikeFx(r, onMe);
    if (guiding() || lesson() === 1 && d.sends === 2) { ui.mode = 'next'; render(); const t = token; await new Promise((res) => { ui.next = res; }); if (t !== token) return; }
    else if (!await pause(2100)) return;
    document.body.classList.remove('hit'); ui.fire = -1; ui.show = null; ui.face = 'calm'; Sound.setHum(d.rail);
    if (d.pvp) holder = me; // whoever guessed keeps the phone: it is their turn now
    go();
  }
  function strikeFx(r, onMe) {
    const el = $('panel').children[r.line]; if (!el) return;
    const b = el.getBoundingClientRect(), x = b.left + b.width / 2, rail = $('cells').getBoundingClientRect(), scene = $('scene').getBoundingClientRect(), low = $('hp0').getBoundingClientRect();
    if (r.dealt) {
      const end = onMe ? [innerWidth / 2, low.bottom + 30] : [$('face').getBoundingClientRect().left + $('face').clientWidth / 2, scene.top + scene.height * 0.55];
      const pts = onMe ? [[rail.left + 20, rail.top + 8], [x, b.top + b.height / 2], [x, b.bottom], end] : [[rail.left + 20, rail.top + 8], [x, b.bottom], [x, b.top], end];
      if (!rail.width) pts.shift(); // the first lesson has no rail on screen
      Fx.bolt(pts, r.dealt + 1, 0.6); Fx.bolt(pts, r.dealt, 0.45); if (r.dealt > 1) setTimeout(() => Fx.bolt(pts, r.dealt, 0.35), 140);
      Fx.burst(...end, 10 + 8 * r.dealt); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 180);
      if (onMe) { document.body.classList.add('hit'); try { navigator.vibrate?.(40 + 50 * r.dealt); } catch { /* not allowed */ } }
    } else Fx.burst(x, b.top + b.height / 2, 16);
  }

  function finish() {
    ui.mode = 'over'; ui.show = null; Sound.setHum(1, false); const won = d.winner === (d.pvp ? me : 0);
    if (!d.pvp) { ui.face = won ? 'hurt' : 'smirk'; ui.say = say(won ? who.lose : who.win); if (!lesson() && !o.practice) { page(who.id)[won ? 'w' : 'l']++; saveBook(); } }
    render(); Sound.end(d.pvp || won); o.done({ won, winner: d.winner, line: ui.say, stats: d.stats });
  }

  // ---- drawing ----
  let shownRail = 1, shownHot = -1, shownOut = [-1, -1, -1];
  const canTap = (i) => ui.mode === 'turn' ? Duel.canTurn(d, me, i) : ui.mode === 'send' ? Duel.sendable(d, me).includes(i) : ui.mode === 'defend' ? Duel.canAnswer(d, i) && !(lesson() === 1 && up(i)) : false;
  function lineTag(i, hot, out) {
    if (out[0] === i) return T(TEXT.tDead); if (out[1] === i) return T(TEXT.tLock); if (out[2] === i) return T(TEXT.tCut);
    if (hot === i) return T(TEXT.tBurnt); if (d.ruled === i && ui.mode === 'defend') return T(TEXT.tNot); if (ui.sel === i && ui.secret) return T(TEXT.tSecret);
    return d.lines[i] ? T(TEXT.lines[d.lines[i]][0]) : '';
  }
  function render() {
    const s = ui.show, rail = s ? s.rail : d.rail, hp = s ? s.hp : d.hp, hot = s && s.hot !== undefined ? s.hot : d.hot, out = s && s.out ? s.out : [d.dead, d.lock, d.cut];
    if (!s) { shownRail = rail; shownHot = hot; shownOut = out; }
    const keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : '', defending = ui.mode === 'defend';
    $('panel').setAttribute('aria-label', T(TEXT.panel));
    $('panel').innerHTML = ALL.map((i) => {
      const sel = ui.sel === i, turned = sel && (defending || ui.secret), dir = up(i) !== turned; // the picked line is drawn the way it will point
      const swing = was[i] !== undefined && was[i] !== dir ? ' swing' : ''; was[i] = dir;
      const flow = sel || ui.fire === i, tag = lineTag(i, hot, out), off = out.includes(i), can = canTap(i);
      const dmg = sel && ui.mode === 'send' ? sendDamage()[hitFor(true) ? 0 : 1] : defending ? Duel.answerDamage(d) : 0;
      const badge = ui.fire === i ? `<span class="end">${ui.dealt ? '−' + ui.dealt : T(TEXT.stopped)}</span>` : sel && i !== hot && !(defending && up(i)) ? `<span class="end">${defending ? T(TEXT.maybe) + ' ' : ''}−${dmg}</span>` : '';
      return `<button class="line ${dir ? 'to-up' : 'to-dn'}${swing}${can ? ' can' : ''}${sel ? ' sel' : ''}${flow ? ' flow' : ''}${hot === i ? ' burnt' : ''}${off ? ' off' : ''}${ui.fire === i ? ' fire' : ''}${d.lines[i] ? ' special' : ''}${guiding() && ui.sel < 0 && can ? ' guide' : ''}" data-k="l${i}" data-i="${i}" ${can ? '' : 'disabled'} aria-pressed="${sel}" aria-label="${T(TEXT.lineAria, i, up(i), n())}${tag ? ', ' + tag : ''}"><span class="sw"></span><span class="lab">${lineName(i)}</span>${badge}${tag ? `<span class="tag">${tag}</span>` : ''}</button>`;
    }).join('');
    $('rail').hidden = lesson() === 1; $('railT').textContent = T(TEXT.rail); $('railN').textContent = `${rail}/5`;
    $('cells').innerHTML = [1, 2, 3, 4, 5].map((k) => `<i class="${k <= rail ? 'on' : ui.mode === 'turn' && k <= rail + Duel.gain(d) ? 'soon' : ''}"></i>`).join(''); $('cells').className = rail >= 5 ? 'full' : '';
    [0, 1].forEach((slot) => {
      const side = slot ? 1 - me : me, h = Math.max(0, hp[side]), extra = [d.fuse[side] ? T(TEXT.fuseOn) : '', d.surge[side] ? T(TEXT.surgeOn) : ''].filter(Boolean).join(' · ');
      $('hp' + slot).innerHTML = (slot ? '' : `<span>${d.pvp ? T(TEXT.p, me + 1) : T(TEXT.you)}</span>`) + Array.from({ length: d.max[side] }, (_, k) => `<i class="${k < h ? '' : 'off'}"></i>`).join('') + `<span>${lives(h)[Lang.code === 'el' ? 0 : 1]}${extra ? ' · ' + extra : ''}</span>`;
    });
    const face = d.pvp ? (me ? 'KNOX' : 'MIRA') : who.id;
    const src = art(face, ui.face); if ($('face').getAttribute('src') !== src) $('face').src = $('glow').src = src;
    const mood = ui.face === 'calm' ? 'idle' : ui.face; if ($('art').className !== `art ${mood}`) $('art').className = `art ${mood}`; // a change of pose plays its movement once
    const live = ui.fire >= 0 && ui.dealt && up(ui.fire) ? ui.fire : ''; if ($('cables').dataset.on !== String(live)) $('cables').dataset.on = live;
    $('name').textContent = d.pvp ? T(TEXT.p, 2 - me) : who.name; $('tag').textContent = d.pvp ? '' : T(who.tag);
    $('say').textContent = ui.say; $('msg').textContent = ui.msg; $('leave').textContent = '✕'; $('leave').setAttribute('aria-label', T(TEXT.home));
    $('sideUp').textContent = T(TEXT.up); $('sideDn').textContent = T(TEXT.down);
    const law = [who && who.law ? T(who.law) : '', d.twist ? `${T(TEXT.twists[d.twist][0])}: ${T(TEXT.twists[d.twist][1])}` : ''].filter(Boolean).join(' '); $('law').hidden = !law; $('law').textContent = law;
    const lit = ALL.filter(up).length; $('scene').style.setProperty('--lit', ui.fire >= 0 && ui.dealt ? 5 : lit); $('table').style.setProperty('--load', rail);
    controls(); bag(hp);
    if (keep) { const el = document.querySelector(`#table [data-k="${keep}"]`); if (el && !el.disabled) el.focus({ preventScroll: true }); }
  }
  function controls() {
    $('table').classList.toggle('busy', ui.mode === 'send' || Boolean(ui.item)); // small screens make room
    const c = $('controls'), press = (v) => `aria-pressed="${Boolean(v)}"`;
    if (ui.mode === 'choose' && ui.item) c.innerHTML = '';
    else if (ui.mode === 'choose') { const t = Duel.turnable(d, me).length; c.innerHTML = `<div class="row"><button data-k="turn" data-do="turn" ${t ? '' : 'disabled'}>${T(TEXT.bTurn)}<small>${T(TEXT.bTurnSub, Math.min(Duel.gain(d), Brain.MAX - d.rail))}</small></button><button class="hot" data-k="send" data-do="send">${T(TEXT.bSend)}</button></div>`; }
    else if (ui.mode === 'next') c.innerHTML = `<button class="main guide" data-k="next" data-do="next">${T(TEXT.next)}</button>`;
    else if (ui.mode === 'send' && lesson() === 1) c.innerHTML = `<button class="main${guiding() && ui.sel >= 0 ? ' guide' : ''}" data-k="fire" data-do="fire" ${ui.sel < 0 ? 'disabled' : ''}>${T(TEXT.bFire1)}</button>`;
    else if (ui.mode === 'turn') c.innerHTML = `<div class="row"><button data-k="back" data-do="back">${T(TEXT.back)}</button></div>`;
    else if (ui.mode === 'send') {
      const top = Math.min(3, d.rail);
      c.innerHTML = `<div class="row"><span>${T(TEXT.load)}</span>${[1, 2, 3].map((k) => `<button data-k="load${k}" data-load="${k}" ${press(ui.load === k)} ${k > top ? 'disabled' : ''}>${k}</button>`).join('')}</div>
      ${lesson() === 2 ? '' : `<div class="row"><span>${T(TEXT.secret)}</span><button data-k="secret" data-do="secret" ${press(ui.secret)} ${ui.load < 2 || ui.sel < 0 ? 'disabled' : ''}>${T(TEXT.bSecret)}</button></div>`}
      <div class="row"><span>${T(TEXT.tell)}</span><button class="wide" data-k="claim-1" data-claim="-1" ${press(ui.claim < 0)}>${T(TEXT.silent)}</button>${ALL.map((i) => `<button data-k="claim${i}" data-claim="${i}" ${press(ui.claim === i)} ${Duel.blocked(d, i) ? 'disabled' : ''}>${lineName(i)}</button>`).join('')}</div>
      <div class="row"><button data-k="back" data-do="back">${T(TEXT.back)}</button><button class="main two" data-k="fire" data-do="fire" ${ui.sel < 0 ? 'disabled' : ''}>${T(TEXT.bFire)}</button></div>`;
    } else if (ui.mode === 'defend') c.innerHTML = `<button class="main${guiding() && ui.sel >= 0 ? ' guide' : ''}" data-k="answer" data-do="answer" ${lesson() === 1 && ui.sel < 0 ? 'disabled' : ''}>${ui.sel < 0 ? T(lesson() === 1 ? TEXT.bPick : TEXT.bNone) : T(TEXT.bGuess, ui.sel)}</button>`;
    else c.innerHTML = '';
  }
  function bag() {
    const b = $('bag'), items = d.bag[me]; b.hidden = !items.length || !['choose', 'defend'].includes(ui.mode); if (b.hidden) { b.innerHTML = ''; return; }
    b.innerHTML = `<div class="row">${items.map((id, k) => `<button data-k="item${k}" data-item="${id}" aria-pressed="${ui.item === id}">${T(TEXT.items[id][0])}</button>`).join('')}</div>` +
      (ui.item ? `<p>${T(TEXT.items[ui.item][1])}</p><div class="row"><button data-k="noitem" data-do="noitem">${T(TEXT.cancel)}</button><button class="hot" data-k="use" data-do="use" ${Duel.canUse(d, me, ui.item) ? '' : 'disabled'}>${T(TEXT.use)}</button></div>` : '');
  }
  function useItem() {
    const r = Duel.use(d, me, ui.item); if (!r) return; ui.item = ''; Sound.use(); Sound.setHum(d.rail);
    if (r.id === 'BRIDGE') Sound.clunk();
    const msg = r.id === 'SCAN' ? T(TEXT.usedScan, r.line) : r.id === 'BRIDGE' ? T(TEXT.usedBridge, r.line) : r.id === 'CUT' ? T(TEXT.usedCut, r.line) : T(TEXT.used[r.id]);
    if (ui.mode === 'choose') { const s = ui.say; choose(); ui.say = s; } save(); ui.msg = msg; Feedback.move(msg); render();
  }

  $('panel').onclick = (e) => {
    const b = e.target.closest('.line'); if (!b || b.disabled) return; const i = +b.dataset.i;
    if (ui.mode === 'turn') return turnSwitch(i);
    Sound.tick(); ui.sel = ui.sel === i && ui.mode === 'defend' ? -1 : i;
    if (ui.mode === 'defend') ui.msg = guessHint(ui.sel); else { ui.msg = sendHint(); sayOdds(); }
    render();
  };
  $('you').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const k = b.dataset; Sound.tick();
    if (k.do === 'next') return ui.next();
    if (k.load) { ui.load = +k.load; if (ui.load < 2) ui.secret = false; ui.msg = sendHint(); sayOdds(); }
    else if (k.claim) ui.claim = +k.claim;
    else if (k.item) ui.item = ui.item === k.item ? '' : k.item;
    else if (k.do === 'noitem') ui.item = '';
    else if (k.do === 'use') return useItem();
    else if (k.do === 'back') return choose();
    else if (k.do === 'turn') { ui.mode = 'turn'; ui.item = ''; ui.msg = T(TEXT.mPickTurn, Math.min(Brain.MAX, d.rail + Duel.gain(d)), n()); }
    else if (k.do === 'send') { ui.mode = 'send'; ui.item = ''; ui.msg = sendHint(); sayOdds(); }
    else if (k.do === 'secret') { ui.secret = !ui.secret; ui.msg = sendHint(); sayOdds(); }
    else if (k.do === 'fire') return fire();
    else if (k.do === 'answer') { const flip = ui.sel; ui.sel = -1; return discharge(Duel.answer(d, flip)); }
    render();
  };
  $('table').addEventListener('click', (e) => { if (ui && ui.mode === 'wait' && skip && !e.target.closest('#leave')) skip(); });
  // Leaving stops every pending step of this duel. A saved duel continues later from where it was.
  function close() { token++; skip = null; Sound.setHum(1, false); document.body.classList.remove('hush', 'hit', 'flash'); }
  return { open, close, page, art, get duel() { return d; }, get mode() { return ui ? ui.mode : ''; }, reload() { book = store.get('book', {}); } };
})();
