// CircuitBreaker: the rules of one duel. Plain data in, plain data out; nothing here touches the page.
//
// One lever. The hider puts current in it or leaves it dead, and says which, true or not. The other one answers:
// "I pull" or "You pull". If it was live, whoever pulled loses as many lives as the rail shows, and the rail falls back.
// If it was dead, the rail climbs by one, whoever pulled gets an aid, and whoever was read wrong loses a life: the one who
// said "You pull" for nothing, or the hider whose dead lever was pulled with "I pull". So leaving it dead is a risk too.
// Then the other side hides.
// When the player is ARC (light), its own light gives it away: it trembles when it lies and stays calm when it does not.
// Showing the opposite takes one hold; letting it be gives one back. Each rival reads that light in its own way (faith), and
// after a few live levers in a row it dares not pull, whatever ARC says, until it has met a dead one (wary).
// At every other table the lamps catch your habits (expects): when one is sure of you, whether it believes you or not, it remembers
// what you did with the lever the last times you were trusted just as much. The same each time, and it expects the same again, says so
// and acts on that instead of your word. So no fixed recipe works for a whole night, and whoever breaks the habit is one step ahead.
// Sides: 0 = the player (online: the host), 1 = the rival (online: the guest).
'use strict';
const Duel = (() => {
  const MAX = 5, BAG = 4, AIDS = ['TESTER', 'FUSE', 'SURGE', 'GROUND', 'CELL', 'MIRROR'], TWITCH = 0.85, FADE = 0.7, FIRM = 0.85, KEEP = 3, SHOWS = [0.76, 0.2]; // SHOWS: what everyone believes of ARC's calm and of its trembling light, before they learn more
  function create({ hp = [5, 5], turn = 1, floor = 1, rule = '', bag = [[], []], perks = [], light = null, seed = Math.random() * 2 ** 32 >>> 0 } = {}) {
    return { v: 2, hp: hp.slice(), max: hp.slice(), rail: floor, floor, rule, turn, phase: 'hide', lever: null, bag: bag.map((b) => b.slice(0, BAG)), fuse: [false, false], mirror: false, spare: perks.includes('SPARE'), over3: perks.includes('OVERLOAD'), bait: perks.includes('BAIT'), honor: perks.includes('HONOR'), dare: perks.includes('DARE'),
      last: '', row: 0, liar: rule === 'PAIR' ? seed >>> 7 & 1 : 0, seen: [0, 0], lies: [0, 0], put: [0, 0], lied: false, rounds: 0, winner: -1, seed, n: 0, ...(light ? { light: { hold: light.hold, max: light.hold, seen: (light.seen || [[0, 0], [0, 0]]).map((x) => x.slice()) } } : {}) };
  }
  // The duel's own dice, so that two phones with the same seed always draw the same aids.
  function dice(d) { let a = d.seed + Math.imul(++d.n, 0x6D2B79F5) | 0; a = Math.imul(a ^ a >>> 15, 1 | a); a = a + Math.imul(a ^ a >>> 7, 61 | a) ^ a; return ((a ^ a >>> 14) >>> 0) / 4294967296; }
  const actor = (d) => d.phase === 'hide' ? d.turn : 1 - d.turn; // whose decision it is
  // live = null when only the other phone knows (online). extra = how it is told: { sign, number } by a lamp, { look } by a friend, { light } by ARC, { felt } = the mood you were shown
  function hide(d, live, claim, extra = {}) { if (d.phase !== 'hide') return false; d.lever = { live, claim, ...extra }; d.phase = 'pull'; return true; }
  // ARC's light: 0 calm, 1 trembling.
  const natural = (live, claim) => +(live !== claim), canShow = (d, live, claim, look) => look === natural(live, claim) || d.light.hold > 0;
  function show(d, live, claim, look) { if (d.phase !== 'hide' || !canShow(d, live, claim, look)) return false; d.light.hold = look === natural(live, claim) ? Math.min(d.light.max, d.light.hold + 1) : d.light.hold - 1; return hide(d, live, claim, { light: look }); }
  const cut = (d) => d.rounds < (d.cut || 0); // a power cut: the danger does not rise in the first turns
  // A lamp down to its last life may ask for mercy, once.
  const begs = (d) => Boolean(d.mercy) && d.phase === 'hide' && d.hp[1] === 1 && d.rounds > 0;
  function mercy(d, yes) { if (!begs(d)) return false; d.mercy = false; if (yes) { d.phase = 'over'; d.winner = 0; d.spared = true; } return true; }
  function canUse(d, side, id) {
    if (d.phase === 'over' || actor(d) !== side || !d.bag[side].includes(id)) return false;
    return id === 'TESTER' ? d.phase === 'pull' : id === 'FUSE' ? !d.fuse[side] : id === 'SURGE' ? d.rail < MAX && !cut(d) : id === 'GROUND' ? d.rail > d.floor : id === 'CELL' ? d.hp[side] < d.max[side] : !d.mirror;
  }
  function use(d, side, id) {
    if (!canUse(d, side, id)) return false;
    d.bag[side].splice(d.bag[side].indexOf(id), 1);
    if (id === 'FUSE') d.fuse[side] = true; if (id === 'SURGE') d.rail = Math.min(MAX, d.rail + 2); if (id === 'GROUND') d.rail = d.floor; if (id === 'CELL') d.hp[side]++; if (id === 'MIRROR') d.mirror = true;
    return true;
  }
  // CAGE does not let the player answer "You pull" twice in a row.
  const canPush = (d, side) => !(d.rule === 'BARS' && side === 0 && d.last === 'push');
  function pull(d, self) { // self = the one who answers pulls
    const by = actor(d), who = self ? by : 1 - by, { live, claim, light, felt } = d.lever, rail = d.rail, lost = [0, 0], r = { by, hider: d.turn, who, live, claim, lie: live !== claim, rail, lost, fused: false, spared: false, wrong: false, caught: false, healed: false, aid: '', mirrored: d.mirror };
    if (by === 0) { d.last = self ? 'pull' : 'push'; d.row = self ? 0 : (d.row || 0) + 1; } // a duel saved before 19.3 has no row
    const hurt = (s, k) => { let n = Math.min(d.hp[s], k); if (s === 0 && d.spare && n >= d.hp[0]) { n = d.hp[0] - 1; d.spare = false; r.spared = true; } lost[s] = n; d.hp[s] -= n; };
    const trap = d.bait && d.turn === 0 && r.lie ? 2 : 0; // your lie was believed
    if (live) {
      for (const s of d.mirror ? [who, 1 - who] : [who]) {
        if (d.fuse[s]) { d.fuse[s] = false; r.fused = true; continue; }
        hurt(s, rail + (s === 1 && d.over3 && rail > 2 ? 1 : 0) + (s === 1 ? trap : 0));
      }
      d.rail = d.floor; if (d.rule === 'PAIR') { const swap = dice(d) < 0.5; if (swap) d.liar = 1 - d.liar; r.twitch = dice(d) < (swap ? TWITCH : 1 - TWITCH); } // they mostly tremble when they swap
    } else {
      d.rail = cut(d) ? rail : Math.min(MAX, rail + 1); const k = dice(d); if (self) { r.caught = true; hurt(1 - by, by === 0 && d.dare ? 2 : 1); } else { r.wrong = true; hurt(by, 1 + trap); }
      if (d.bag[who].length < BAG) { r.aid = AIDS[k * AIDS.length | 0]; d.bag[who].push(r.aid); }
    }
    if (d.honor && d.turn === 0 && !r.lie && self === live && d.hp[0] > 0 && d.hp[0] < d.max[0]) { d.hp[0] = d.max[0]; r.healed = true; } // you told the truth and were not believed
    if (d.turn === 0) { d.row0 = live ? (d.row0 || 0) + 1 : 0; d.lied = r.lie; d.word = word(d).map((x, i) => x * FADE + (i === +r.lie ? 1 : 0)); if (d.light) d.light.seen[light] = d.light.seen[light].map((x, i) => x * FADE + (i === +r.lie ? 1 : 0)); if (d.light) { d.light.last = light; d.light.was = [0, 1].map((k) => k === light ? +r.lie : (d.light.was || [-1, -1])[k]); } }
    if (d.turn === 0 && (felt === 0 || felt === 2)) { const old = d.did || [], same = old.filter((x) => x[0] === felt).slice(1 - KEEP); d.did = [...old.filter((x) => x[0] !== felt), ...same, [felt, +live]]; }
    d.seen[d.turn]++; if (r.lie) d.lies[d.turn]++; if (live) d.put[d.turn]++;
    d.mirror = false; d.lever = null; d.rounds++; d.turn = 1 - d.turn; d.phase = 'hide';
    if (d.hp[0] <= 0 || d.hp[1] <= 0) { d.phase = 'over'; d.winner = d.hp[0] > 0 ? 0 : d.hp[1] > 0 ? 1 : r.who === 0 ? 1 : 0; }
    return r;
  }

  // How much a rival believes you, 0 to 1. It starts from its character (who.trust) and moves with what your word was worth;
  // the last times weigh most. The player is shown the mood: 0 believes you, 1 is not sure, 2 does not believe you.
  const word = (d) => d.word || [d.seen[0] - d.lies[0], d.lies[0]]; // [truths, lies], fading. A duel saved before 19.6 has none
  function faith(d, who, look = d.lever ? d.lever.light : 0) {
    const how = d.light && who.arc ? who.arc[0] : '', sure = (yes) => yes ? 0.85 : 0.15;
    if (how === 'last') { const w = (d.light.was || [-1, -1])[look]; return w < 0 ? 0.5 : sure(!w); } // the light means what it meant last time
    if (how === 'count') return sure(look === d.seen[0] % 2); // believes the calm light one time, the trembling one the next
    if (how === 'twice' && look === d.light.last) return sure(false); // the same light twice in a row
    if (d.light && how !== 'word') { const [t, l] = d.light.seen[look], a = SHOWS[how === 'back' ? 1 - look : look] + (who.trust === 'learn' ? 0 : (who.trust - 0.5) * 0.2), k = who.trust === 'learn' ? 1 : 1.5; return clamp((a * k + t) / (k + t + l), 0.1, 0.9); }
    const [t, l] = word(d), a = who.trust === 'learn' ? 0.5 : who.trust, k = who.trust === 'learn' ? 1 : 1.5; return clamp((a * k + t) / (k + t + l), 0.1, 0.9);
  }
  const mood = (d, who, look) => { const f = faith(d, who, look); return f >= 0.67 ? 0 : f <= 0.33 ? 2 : 1; };
  const wary = (d, who) => Boolean(d.light && who.arc && who.arc[1] && (d.row0 || 0) >= who.arc[1]);
  // What a lamp that has caught your habit expects of the lever: { live, heard }, or null. heard = it happened at other tables, and the lamps talk.
  // who.habit = [how many times it takes, how surely it acts on it].
  function expects(d, who) {
    if (d.light || !who.habit) return null; const m = mood(d, who), n = who.habit[0], last = (d.did || []).filter((x) => x[0] === m).slice(-n);
    return last.length === n && last.every((x) => x[1] === last[0][1]) ? { live: Boolean(last[0][1]), heard: last.some((x) => x[2]) } : null;
  }
  // The luck of one decision of a rival (k = which). It depends only on the duel and the round, so everyone who plays the
  // same Daily the same way meets the same moves, and reloading the page changes nothing.
  function luck(d, k) { const x = { seed: (d.seed ^ Math.imul(d.rounds * 4 + k + 1, 0x9E3779B1)) >>> 0, n: 0 }; return () => dice(x); }

  // ---- how a rival plays (the fields are explained in rivals.js) ----
  const clamp = (x, a = 0.05, b = 0.95) => Math.max(a, Math.min(b, x));
  const fair = (rail) => 1.6 / (1.6 + rail); // how often a fair player puts current in: a full rail makes a dead lever tempting too
  function rivalHides(d, who, rnd = Math.random) {
    // Three times "You pull" in a row, and it stops putting current in for you.
    let live = rnd() < clamp((fair(d.rail) + who.hot) * (d.row >= 3 ? 0.3 : 1), 0.1, 0.85), claim, extra = {};
    // The first two times its sign is never wrong, and by the second it has shown: there is time to work it out.
    const sure = d.seen[1] < 2, hit = sure ? 1 : who.hit, slip = sure ? 0 : who.slip, due = d.seen[1] === 1 && !d.shown;
    if (due && who.mean === 'live' && who.sign !== 'pair') live = true;
    if (who.sign === 'copy') claim = (rnd() < hit) === (d.lied === (who.mean !== 'truth')) ? !live : live; // lies when your last word was a lie, or the other way round
    else if (who.sign === 'pair') claim = d.liar ? live : !live; // the left lamp speaks first; the right one always says the opposite
    else claim = (due && who.mean !== 'live' ? who.mean === 'lie' : rnd() < who.lie) ? !live : live;
    const cause = who.mean === 'truth' ? claim === live : who.mean === 'live' ? live : claim !== live, on = rnd() < (cause ? hit : slip); d.shown = d.shown || on;
    if (who.sign === 'number') extra.number = Math.min(99, 10 + (rnd() * 45 | 0) * 2 + (on ? 1 : 0)); else if (who.sign !== 'copy' && who.sign !== 'pair') extra.sign = on;
    hide(d, live, claim, extra);
  }
  function rivalAid(d, who, rnd = Math.random) { // one aid, or ''
    const b = d.bag[1], foe = d.hp[0], me = d.hp[1], can = (id) => canUse(d, 1, id), known = d.known;
    if (!b.length || rnd() > who.wit) return '';
    if (can('CELL')) return 'CELL';
    if (d.phase === 'pull') {
      if (known === undefined && can('TESTER') && (d.rail > 1 || foe <= d.rail)) return 'TESTER';
      if (known === true && can('SURGE') && foe > d.rail) return 'SURGE';
      if (known === undefined && can('FUSE') && d.rail > 1) return 'FUSE';
    } else if (can('FUSE') && d.rail > 2) return 'FUSE';
    if (known === undefined && can('GROUND') && (d.rail > 3 || me <= d.rail)) return 'GROUND';
    if (known === undefined && can('MIRROR') && me > foe && d.rail >= foe) return 'MIRROR';
    return '';
  }
  // true = the rival pulls. It weighs your word by how much it believes you, how often you put current in, and its own nerve.
  function rivalPulls(d, who, rnd = Math.random) {
    if (d.known !== undefined) return !d.known;
    if (wary(d, who)) return rnd() > FIRM; const e = expects(d, who); if (e) return rnd() < who.habit[1] ? !e.live : e.live;
    const c = d.lever.claim, p = clamp((d.put[0] + 2 * fair(d.rail)) / (d.seen[0] + 2)), l = 1 - faith(d, who);
    const live = c ? p * (1 - l) / (p * (1 - l) + (1 - p) * l) : p * l / (p * l + (1 - p) * (1 - l));
    const gain = (1 - live) * 3.2 - live * 2 * d.rail + who.nerve - (d.hp[1] <= d.rail ? 0.3 : 0);
    // What it showed you must hold: it does what a believed word asks for, and mostly the opposite of a doubted one.
    const pulls = 1 / (1 + Math.exp(-gain * who.wit * 1.6)), m = mood(d, who), goes = c ? 1 - pulls : pulls, follows = m === 0 ? Math.max(goes, FIRM) : m === 2 ? Math.min(goes, 1 - FIRM) : goes;
    return rnd() < (c ? 1 - follows : follows);
  }
  return { cut, begs, mercy, MAX, BAG, AIDS, TWITCH, create, actor, hide, natural, canShow, show, canUse, use, canPush, pull, dice, faith, mood, wary, expects, luck, rivalHides, rivalAid, rivalPulls };
})();
if (typeof module !== 'undefined') module.exports = Duel;
