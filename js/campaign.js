// CircuitBreaker: Campaign mode. A seeded, branching map of duels, elites, shops, rests and events that ends in a boss.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// The run lives in stats.run (saved with the rest of the stats), so closing the
// app keeps it. Older saves simply have no run. HP, items and run credits carry
// from node to node; a duel uses the normal match code with mode 'CAMPAIGN'.
const CAMPAIGN_VER = 1;
const CAMPAIGN_FLOORS = 8;        // floors 0..7; floor 7 is the boss
const CAMPAIGN_LANES = 4;
const CAMPAIGN_START_HP = 5;
const CAMPAIGN_MAX_HP_CAP = 7;
const CAMPAIGN_TRAY = 6;
const CAMPAIGN_WIN_BONUS = 200;   // paid with the run credits when the boss falls
const CAMPAIGN_DUEL_CR = 30;
const CAMPAIGN_ELITE_CR = 60;
const CAMPAIGN_SKIP_CR = 15;

// Text for players, in the current language (the local `t` in some functions below is a node type).
const tt = (en, ...vars) => t(en, ...vars);

const NODE_TYPES = {
  DUEL:  { icon: '⚔', label: 'DUEL',  desc: 'A rival at the table. Win for credits and a component.' },
  ELITE: { icon: '☠', label: 'ELITE', desc: 'A tougher rival on a harsh stage. Double credits.' },
  SHOP:  { icon: '¤', label: 'SHOP',  desc: 'Spend run credits on items and repairs.' },
  REST:  { icon: '✚', label: 'REST',  desc: 'Patch up (+2 HP) or reinforce (+1 max HP).' },
  EVENT: { icon: '?', label: 'EVENT', desc: 'Something waits in the dark. Choose carefully.' },
  BOSS:  { icon: '♛', label: 'BOSS',  desc: 'The house champion. Win to clear the run.' }
};
const FIGHT_TYPES = ['DUEL', 'ELITE', 'BOSS'];

const SHOP_PRICES = { SCANNER: 20, EJECT: 20, PATCH: 25, SPLICE: 25, GROUND: 25, DECOY: 30, SURGE: 35, SHUNT: 35, FUSE: 40 };
const SHOP_REPAIR_COST = 30;
const SHOP_REINFORCE_COST = 90;
const SHOP_MOD_COST = 80;

// Items unlock floor by floor, like the Solo ladder.
function campaignPool(floor) {
  if (floor <= 0) return SOLO_POOL_1;
  if (floor === 1) return SOLO_POOL_2;
  if (floor === 2) return SOLO_POOL_3;
  if (floor === 3) return SOLO_POOL_4;
  return ITEMS;
}

function campaignFight(floor, type, rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  if (type === 'BOSS') { const b = BOSSES[pick(BOSS_IDS)]; return { boss: b.id, oppId: b.oppId, stage: b.stage, hp: b.hp, twist: null }; }
  if (type === 'ELITE') {
    return floor < 4
      ? { oppId: pick(['VEX_GAMBLER', 'MIRA', 'KNOX']), stage: pick(['MIRAGE', 'FREQ']), hp: 4, twist: null }
      : { oppId: pick(['KNOX', 'VEX_CALC', 'ECHO']), stage: pick(['FREQ', 'ROBOT', 'CLUB']), hp: 5, twist: null };
  }
  if (floor < 2) return { oppId: 'VEX_CAUTIOUS', stage: 'STD', hp: 3, twist: null };
  if (floor < 4) return { oppId: pick(['VEX_CAUTIOUS', 'VEX_GAMBLER', 'MIRA']), stage: pick(['STD', 'MIRAGE']), hp: 4, twist: null };
  return { oppId: pick(['VEX_GAMBLER', 'MIRA', 'ECHO', 'VEX_CALC']), stage: pick(['MIRAGE', 'FREQ', 'ROBOT']), hp: 4, twist: null };
}

// Builds the map for a seed: 8 floors of 3-4 nodes on 4 lanes. Paths only go up
// one floor, to the same or a neighbouring lane, and never cross. Floor 0 is
// all duels, floor 6 all rests, floor 7 the boss; there is always a shop.
function genCampaignMap(seed) {
  const rng = makeRng(hashSeed(`cb-map:${seed}`));
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const last = CAMPAIGN_FLOORS - 1;
  const floors = [];
  for (let f = 0; f < CAMPAIGN_FLOORS; f++) {
    const lanes = f === last ? [1.5] : shuffle([0, 1, 2, 3]).slice(0, f === 0 || rng() < 0.5 ? 3 : 4).sort((a, b) => a - b);
    floors.push(lanes.map((lane) => ({ id: f === last ? 'BOSS' : `${f}-${lane}`, floor: f, lane, type: 'DUEL', next: [] })));
  }
  for (let f = 0; f < last - 1; f++) {
    const cur = floors[f], nxt = floors[f + 1];
    const edges = [];
    const byDist = (list, lane) => list.slice().sort((x, y) => Math.abs(x.lane - lane) - Math.abs(y.lane - lane) || x.lane - y.lane);
    const crosses = (a, b) => edges.some(([a2, b2]) => (a2.lane - a.lane) * (b2.lane - b.lane) < 0);
    const link = (a, b, force = false) => {
      if (a.next.includes(b.id) || (!force && crosses(a, b))) return false;
      a.next.push(b.id); edges.push([a, b]); return true;
    };
    for (const a of cur) {
      const near = byDist(nxt, a.lane);
      if (!link(a, near[0])) link(a, near.find((b) => link(a, b)) || near[0], true);
      if (near[1] && Math.abs(near[1].lane - a.lane) <= 1 && rng() < 0.55) link(a, near[1]);
    }
    for (const b of nxt) {
      if (edges.some(([, b2]) => b2 === b)) continue;
      const near = byDist(cur, b.lane);
      if (!near.some((a) => link(a, b))) link(near[0], b, true);
    }
  }
  floors[last - 1].forEach((n) => { n.next = ['BOSS']; });

  for (let f = 1; f < last - 1; f++) {
    for (const n of floors[f]) {
      const w = { DUEL: 46, EVENT: 22, ELITE: f >= 2 ? 14 : 0, SHOP: f >= 2 ? 10 : 0, REST: f >= 2 && f <= 4 ? 8 : 0 };
      let roll = rng() * Object.values(w).reduce((s, x) => s + x, 0);
      n.type = Object.keys(w).find((k) => (roll -= w[k]) < 0) || 'DUEL';
    }
  }
  floors[last - 1].forEach((n) => { n.type = 'REST'; });
  floors[last][0].type = 'BOSS';
  if (!floors.slice(2, last - 1).some((fl) => fl.some((n) => n.type === 'SHOP'))) {
    floors[3][Math.floor(rng() * floors[3].length)].type = 'SHOP';
  }
  for (const fl of floors) {
    for (const n of fl) {
      if (FIGHT_TYPES.includes(n.type)) Object.assign(n, campaignFight(n.floor, n.type, rng));
    }
  }
  varyOpeningRivals(floors, seed);
  return floors;
}

// The first two floors mix three gentle rivals instead of VEX-9 CAUTIOUS everywhere. Same HP
// and stage. It has its own random stream, so the rest of a seed's map is unchanged.
const OPENING_RIVALS = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'MIRA'];
function varyOpeningRivals(floors, seed) {
  const rng = makeRng(hashSeed(`cb-openers:${seed}`));
  for (const fl of floors.slice(0, 2)) {
    const order = OPENING_RIVALS.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    fl.filter((n) => n.type === 'DUEL').forEach((n, i) => { n.oppId = order[i % order.length]; });
  }
}

// Small text events. Each option's apply(run, rng) changes the run and returns
// the outcome text. HP never drops below 1 outside a duel.
const CAMPAIGN_EVENTS = [
  {
    id: 'SCRAPPER', title: 'SCRAP DEALER',
    text: 'A hunched dealer offers a FUSE and a SURGE, wired together. The price is your own charge.',
    options: [
      { label: 'PAY 1 HP', sub: 'Lose 1 HP · gain FUSE + SURGE', ok: (r) => r.hp > 1,
        apply: (r) => { r.hp -= 1; const got = campaignAddItems(r, ['FUSE', 'SURGE']); return t('It stings. You pocket {0}.', got || t('nothing (tray full)')); } },
      { label: 'WALK AWAY', sub: 'Nothing happens', apply: () => 'You leave the dealer muttering in the rain.' }
    ]
  },
  {
    id: 'LOCKER', title: 'HUMMING LOCKER',
    text: 'A service locker buzzes with stray current. Something is inside, if you dare reach in.',
    options: [
      { label: 'REACH IN', sub: '60%: a random item · 40%: JOLT (-1 HP)',
        apply: (r, rng) => {
          if (rng() < 0.6) { const it = ITEMS[Math.floor(rng() * ITEMS.length)]; const got = campaignAddItems(r, [it]); return got ? t('You pull out a {0}.', got) : 'An item, but your tray is full.'; }
          r.hp = Math.max(1, r.hp - 1); return 'JOLT! The locker bites back (-1 HP).';
        } },
      { label: 'LEAVE IT', sub: 'Nothing happens', apply: () => 'Some doors are better left shut.' }
    ]
  },
  {
    id: 'BET', title: 'BACK-ROOM BET',
    text: 'Two operators flip a casing for credits. "Call it, stranger. 30 CR a toss."',
    options: [
      { label: 'BET 30 CR', sub: '50%: win 30 CR · 50%: lose 30 CR', ok: (r) => r.cr >= 30,
        apply: (r, rng) => { if (rng() < 0.5) { r.cr += 30; return 'LIVE side up. +30 CR.'; } r.cr -= 30; return 'BLANK side up. -30 CR.'; } },
      { label: 'PASS', sub: 'Nothing happens', apply: () => 'You keep your credits and your pride.' }
    ]
  },
  {
    id: 'MEDIC', title: 'MEDIC DRONE',
    text: 'A battered medic drone blinks at you. Its screen reads: FULL REPAIR · 35 CR.',
    options: [
      { label: 'PAY 35 CR', sub: 'Restore all HP', ok: (r) => r.cr >= 35 && r.hp < r.maxHp,
        apply: (r) => { r.cr -= 35; r.hp = r.maxHp; return 'Warm light. You are back to full charge.'; } },
      { label: 'IGNORE IT', sub: 'Nothing happens', apply: () => 'The drone drifts off into the fog.' }
    ]
  },
  {
    id: 'TUNER', title: 'RAIL TUNER',
    text: 'A tuner offers to reinforce your chassis. It hurts now, but you will hold more charge.',
    options: [
      { label: 'REINFORCE', sub: '+1 max HP · take 1 damage now', ok: (r) => r.hp > 1 && r.maxHp < CAMPAIGN_MAX_HP_CAP,
        apply: (r) => { r.maxHp += 1; r.hp -= 1; return t('Max HP is now {0}.', r.maxHp); } },
      { label: 'DECLINE', sub: 'Nothing happens', apply: () => 'You keep your chassis as it is.' }
    ]
  },
  {
    id: 'TINKERER', title: 'BACK-ALLEY TINKERER',
    text: 'A tinkerer with soldering burns offers to rewire one of your tools. "Fifty credits. No refunds."',
    options: [
      { label: 'PAY 50 CR', sub: 'Gain a random MOD', ok: (r) => r.cr >= 50 && campaignModOffers(r, ITEMS, 1, () => 0).length > 0,
        apply: (r, rng) => { const [m] = campaignModOffers(r, ITEMS, 1, rng); r.cr -= 50; (r.mods = r.mods || []).push(m); return t('Installed {0}: {1}', MODS[m].name, t(MODS[m].desc)); } },
      { label: 'NO THANKS', sub: 'Nothing happens', apply: () => 'The tinkerer shrugs and goes back to work.' }
    ]
  },
  {
    id: 'INFORMANT', title: 'INFORMANT',
    text: 'A nervous informant wants out of the district. They offer what they have left.',
    options: [
      { label: 'TAKE 25 CR', sub: '+25 run credits', apply: (r) => { r.cr += 25; return '+25 CR. The informant vanishes.'; } },
      { label: 'TAKE A SCAN', sub: 'A SCAN for your tray', apply: (r) => { const got = campaignAddItems(r, ['SCANNER']); return got ? 'A SCAN, still warm.' : 'Your tray is full.'; } }
    ]
  }
];

// Adds items to the run tray up to its size; returns the labels that fit.
// Up to `count` mods the run does not own yet, preferring ones whose item is in `pool`.
function campaignModOffers(run, pool, count, rng) {
  const owned = run.mods || [];
  const fresh = MOD_IDS.filter((m) => !owned.includes(m));
  const fit = fresh.filter((m) => pool.includes(MODS[m].pairs));
  const rest = fresh.filter((m) => !fit.includes(m));
  const out = [];
  for (const list of [fit.slice(), rest.slice()]) {
    while (out.length < count && list.length) out.push(list.splice(Math.floor(rng() * list.length), 1)[0]);
  }
  return out;
}

// The boss on a map node. Runs saved before bosses had rules only stored the rival.
function campaignBossOf(n) {
  if (n.boss && BOSSES[n.boss]) return BOSSES[n.boss];
  return BOSSES[{ KNOX: 'WARDEN', VEX_CALC: 'OVERSEER', ECHO: 'MIMIC' }[n.oppId]] || BOSSES.WARDEN;
}

// What a map node calls a rival: its name, plus its play style when rivals share a
// name (the three VEX-9 units), so CAUTIOUS, GAMBLER and CALC can be told apart.
function campaignRivalLabel(oppId) {
  const o = OPPONENTS[oppId];
  if (!o) return { name: '?', sub: '', accent: '' };
  const shared = Object.values(OPPONENTS).some((x) => x !== o && x.name === o.name);
  return { name: o.name, sub: shared ? o.tag : '', accent: o.accent || '' };
}
// Boss badge art on the map. The head crop reads well for most bosses, but MIMIC's crop
// is the seam between its two mirrored masks, so its badge uses the full painting
// (framed on both heads by .boss-mimic in style.css).
const BOSS_MAP_ART = { MIMIC: 'MIMIC' };
function campaignBossMapArt(id) { return BOSS_MAP_ART[id] || artKey(id, 'idle', true); }

function campaignAddItems(run, types) {
  const got = [];
  for (const t of types) {
    if (run.items.length >= CAMPAIGN_TRAY) break;
    run.items.push(t); got.push(ITEM_LBL[t]);
  }
  return got.join(' + ');
}

function validCampaignRun(r) {
  if (!r || typeof r !== 'object' || r.v !== CAMPAIGN_VER) return false;
  if (!Array.isArray(r.map) || r.map.length !== CAMPAIGN_FLOORS || !r.map.every((fl) => Array.isArray(fl) && fl.length)) return false;
  if (![r.hp, r.maxHp, r.cr].every((x) => typeof x === 'number' && Number.isFinite(x))) return false;
  if (!Array.isArray(r.items) || !Array.isArray(r.visited) || !Array.isArray(r.seen)) return false;
  if (r.mods !== undefined && !Array.isArray(r.mods)) return false;
  const ids = new Set(r.map.flat().map((n) => n.id));
  return (r.at === null || ids.has(r.at)) && (r.pending === null || ids.has(r.pending));
}
if (stats.run !== undefined && !validCampaignRun(stats.run)) delete stats.run;
// Runs saved before mods existed simply have none.
if (stats.run) stats.run.mods = (stats.run.mods || []).filter((m) => MODS[m]);

const Campaign = {
  get run() { return stats.run || null; },
  nodes() { return this.run ? this.run.map.flat() : []; },
  node(id) { return this.nodes().find((n) => n.id === id) || null; },
  floorOf() { const r = this.run; if (!r) return 0; const at = r.at && this.node(r.at); return at ? at.floor + 1 : 0; },
  available() {
    const r = this.run;
    if (!r) return [];
    if (r.pending) return [this.node(r.pending)];
    const at = r.at && this.node(r.at);
    return at ? at.next.map((id) => this.node(id)).filter(Boolean) : r.map[0].slice();
  },
  rng(tag) { return makeRng(hashSeed(`cb-run:${this.run.seed}:${tag}`)); },
  save() { saveStats(); },

  // Starts a new run (replacing any saved one) and shows the map.
  start(seed = null) {
    const s = seed === null ? (Math.floor(Math.random() * 0xffffffff) >>> 0) : (seed >>> 0);
    const items = [];
    if (hasPerk('KIT_SCAN')) items.push('SCANNER');
    if (hasPerk('KIT_CELL')) items.push('PATCH');
    stats.run = {
      v: CAMPAIGN_VER, seed: s, map: genCampaignMap(s), at: null, visited: [], pending: null,
      hp: CAMPAIGN_START_HP, maxHp: CAMPAIGN_START_HP, items, mods: [], cr: 0, seen: [], events: [], shop: null,
      tally: { rounds: 0, hits: 0, ejected: 0, bluffs: 0, turningPoint: TP_DEFAULT, tpPriority: 0 }
    };
    matchLog.length = 0;
    this.save();
    this.openMap();
  },
  // Home button: continue the saved run, or start one.
  launch() {
    if (this.run) this.openMap(); else this.start();
  },
  openMap() {
    resetMatchState();
    phase = 'MAP';
    showScreen('mapScreen');
    Audio.play('HOME');
    this.renderMap();
  },
  abandon() {
    const r = this.run;
    if (!r) return;
    const paid = hasPerk('INSURANCE') ? r.cr : Math.floor(r.cr * 0.5);
    stats.bank += paid;
    delete stats.run;
    this.save();
    goHome();
  },

  enter(id) {
    const r = this.run;
    const n = this.node(id);
    if (!r || !n || !this.available().some((x) => x.id === id)) return false;
    Audio.sfx('card');
    Analytics.send(`campaign-floor-${n.floor + 1}`);
    if (n.type === 'BOSS') { this.openBossIntro(n); return true; }
    if (FIGHT_TYPES.includes(n.type)) { this.startFight(n); return true; }
    if (n.type === 'SHOP') this.openShop(n);
    else if (n.type === 'REST') this.openRest(n);
    else this.openEvent(n);
    return true;
  },
  complete(id) {
    const r = this.run;
    r.at = id; r.visited.push(id); r.pending = null; r.shop = null;
    this.save();
  },

  startFight(n) {
    const r = this.run;
    r.pending = n.id;
    const pool = campaignPool(n.floor);
    const newItems = pool.filter((k) => !r.seen.includes(k));
    r.seen = [...r.seen, ...newItems];
    this.save();
    const t = NODE_TYPES[n.type];
    const boss = n.type === 'BOSS' ? campaignBossOf(n) : null;
    const cfg = {
      mode: 'CAMPAIGN', stage: boss ? boss.stage : n.stage, oppId: boss ? boss.oppId : n.oppId, hp: boss ? boss.hp : n.hp, p1MaxHp: r.maxHp,
      sectorIndex: n.floor, sectorTag: `FLOOR ${n.floor + 1}/${CAMPAIGN_FLOORS}${n.type === 'DUEL' ? '' : ' · ' + t.label}`,
      twist: boss ? null : (n.twist || null), itemPool: pool === ITEMS ? null : pool, newItems, campaignNode: n.id, boss: boss ? boss.id : null,
      mods: r.mods.slice()
    };
    const carry = Object.assign({ p1Hp: r.hp, p1Items: r.items.map((type) => ({ type })), runCr: r.cr }, r.tally);
    startMatch(cfg, false, carry);
  },
  // The boss shows its rule before you sit down, so you can plan around it.
  openBossIntro(n) {
    const b = campaignBossOf(n);
    const r = this.run;
    showChoice({
      title: `BOSS · ${b.name}`,
      text: `${artFaceHTML(artKey(b.id), '', 'boss-art')}<b>${escapeHtml(t(b.rule))}</b> — ${escapeHtml(t(b.desc))}<br><br>${t('{0} HP · You: HP {1}/{2} · tray {3}/{4}.', b.hp, r.hp, r.maxHp, r.items.length, CAMPAIGN_TRAY)}`,
      options: [
        { label: 'SIT DOWN', sub: 'Start the boss duel', kind: 'rose', fn: () => { closeModal('choiceModal'); this.startFight(n); } },
        { label: 'NOT YET', kind: 'cyan', dismiss: true, fn: () => closeModal('choiceModal') }
      ]
    });
  },
  isBossFight() { return Boolean(G && G.mode === 'CAMPAIGN' && G.campaignNode === 'BOSS'); },

  // Called by endMatch() when the player wins a duel or elite (not the boss).
  duelWon() {
    const r = this.run;
    const n = this.node(G.campaignNode);
    if (!r || !n) { goHome(); return; }
    const elite = n.type === 'ELITE';
    const gain = elite ? CAMPAIGN_ELITE_CR : CAMPAIGN_DUEL_CR;
    stats.mem[G.oppDef.id] = 'win';
    recordResult(true);
    const lastWord = rivalLastWord(true);
    r.cr = G.runCr + gain;
    r.hp = Math.max(1, Math.min(r.maxHp, G.p1.hp + 1));
    r.items = G.p1.items.map((x) => x.type).slice(0, CAMPAIGN_TRAY);
    r.tally = { rounds: G.rounds, hits: G.hits, ejected: G.ejected, bluffs: G.bluffs, turningPoint: G.turningPoint, tpPriority: G.tpPriority };
    this.complete(n.id);
    Audio.sfx('win');
    this.openMap();
    this.offerReward(n, gain, lastWord);
  },

  // 3 distinct items from the floor's pool. With mods, one slot goes to an item a mod
  // upgrades, so builds come together.
  rewardChoices(n) {
    const rng = this.rng(`reward:${n.id}`);
    const pool = campaignPool(n.floor).slice();
    const out = [];
    const paired = pool.filter((k) => this.run.mods.some((m) => MODS[m].pairs === k));
    if (paired.length) { const k = paired[Math.floor(rng() * paired.length)]; out.push(k); pool.splice(pool.indexOf(k), 1); }
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  },
  modChoices(n) { return campaignModOffers(this.run, campaignPool(n.floor), 3, this.rng(`mod:${n.id}`)); },
  offerMod(n) {
    const r = this.run;
    const offers = this.modChoices(n);
    const done = () => { closeModal('choiceModal'); this.renderMap(); };
    if (!offers.length) { done(); return; }
    showChoice({
      title: 'MOD BAY',
      text: 'The elite dropped its rig. Install one MOD for the rest of this run. Each one upgrades an item.',
      options: [
        ...offers.map((m) => ({ label: `${MODS[m].name} · ${ITEM_LBL[MODS[m].pairs]}`, sub: MODS[m].desc, icon: itemSVG(MODS[m].pairs),
          fn: () => { r.mods.push(m); this.save(); Audio.sfx('item_steal'); done(); } })),
        { label: 'LEAVE IT', kind: 'cyan', fn: done }
      ]
    });
  },
  offerReward(n, gain, lastWord = '') {
    const r = this.run;
    const full = r.items.length >= CAMPAIGN_TRAY;
    const done = () => { if (n.type === 'ELITE') { this.offerMod(n); return; } closeModal('choiceModal'); this.renderMap(); };
    showChoice({
      title: n.type === 'ELITE' ? 'ELITE DOWN' : 'RIVAL DOWN',
      text: `${lastWord ? `<i>${escapeHtml(lastWord)}</i><br>` : ''}${t('+{0} CR · +1 HP. Take one component for your tray', gain)}${full ? ' ' + t('(tray full: take the credits)') : ''}.${n.type === 'ELITE' ? ' ' + t('A MOD comes next.') : ''}`,
      options: [
        ...this.rewardChoices(n).map((k) => ({
          label: ITEM_LBL[k], sub: ITEM_DESC[k], icon: itemSVG(k), disabled: full,
          fn: () => { campaignAddItems(r, [k]); this.save(); done(); }
        })),
        { label: t('SKIP · +{0} CR', CAMPAIGN_SKIP_CR), sub: 'Take credits instead', fn: () => { r.cr += CAMPAIGN_SKIP_CR; this.save(); done(); } }
      ]
    });
  },

  shopStock(n) {
    const rng = this.rng(`shop:${n.id}`);
    const pool = campaignPool(n.floor).slice();
    const out = [];
    while (out.length < 4 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  },
  openShop(n) {
    const r = this.run;
    if (!r.shop || r.shop.id !== n.id) { r.shop = { id: n.id, bought: [] }; this.save(); }
    const bought = r.shop.bought;
    const full = r.items.length >= CAMPAIGN_TRAY;
    const buy = (key, cost, fn) => { if (r.cr < cost || bought.includes(key)) return; r.cr -= cost; bought.push(key); fn(); this.save(); Audio.sfx('item_steal'); this.renderMap(); this.openShop(n); };
    const opts = this.shopStock(n).map((k, i) => {
      const key = `i${i}`, cost = SHOP_PRICES[k];
      return { label: `${ITEM_LBL[k]} · ${cost} CR`, sub: bought.includes(key) ? 'SOLD' : ITEM_DESC[k], icon: itemSVG(k),
        disabled: bought.includes(key) || full || r.cr < cost, fn: () => buy(key, cost, () => campaignAddItems(r, [k])) };
    });
    const [mod] = campaignModOffers(r, campaignPool(n.floor), 1, this.rng(`shop-mod:${n.id}`));
    if (mod || bought.includes('mod')) {
      const m = mod ? MODS[mod] : null;
      opts.push({ label: m ? `MOD ${m.name} · ${SHOP_MOD_COST} CR` : t('MOD · SOLD'), sub: bought.includes('mod') || !m ? 'SOLD' : m.desc, icon: m ? itemSVG(m.pairs) : '',
        disabled: bought.includes('mod') || !m || r.cr < SHOP_MOD_COST, fn: () => buy('mod', SHOP_MOD_COST, () => { r.mods.push(mod); }) });
    }
    opts.push({ label: t('REPAIR · {0} CR', SHOP_REPAIR_COST), sub: bought.includes('repair') ? 'SOLD' : '+1 HP',
      disabled: bought.includes('repair') || r.hp >= r.maxHp || r.cr < SHOP_REPAIR_COST, fn: () => buy('repair', SHOP_REPAIR_COST, () => { r.hp = Math.min(r.maxHp, r.hp + 1); }) });
    opts.push({ label: t('REINFORCE · {0} CR', SHOP_REINFORCE_COST), sub: bought.includes('reinforce') ? 'SOLD' : '+1 max HP and +1 HP',
      disabled: bought.includes('reinforce') || r.maxHp >= CAMPAIGN_MAX_HP_CAP || r.cr < SHOP_REINFORCE_COST, fn: () => buy('reinforce', SHOP_REINFORCE_COST, () => { r.maxHp += 1; r.hp += 1; }) });
    opts.push({ label: 'LEAVE SHOP', kind: 'cyan', fn: () => { closeModal('choiceModal'); this.complete(n.id); this.renderMap(); } });
    showChoice({ title: 'BLACK MARKET', text: t('You have <b>{0} CR</b> · HP {1}/{2} · tray {3}/{4}. Credits you spend are not banked at the end.', r.cr, r.hp, r.maxHp, r.items.length, CAMPAIGN_TRAY), options: opts });
  },

  openRest(n) {
    const r = this.run;
    const finish = (msg) => { this.complete(n.id); this.renderMap(); this.showResult('SAFEHOUSE', msg); };
    showChoice({
      title: 'SAFEHOUSE',
      text: t('A quiet room above the dock. HP {0}/{1}.', r.hp, r.maxHp),
      options: [
        { label: 'PATCH UP', sub: '+2 HP', disabled: r.hp >= r.maxHp, fn: () => { r.hp = Math.min(r.maxHp, r.hp + 2); finish(t('HP {0}/{1}.', r.hp, r.maxHp)); } },
        { label: 'REINFORCE', sub: '+1 max HP (no heal)', disabled: r.maxHp >= CAMPAIGN_MAX_HP_CAP, fn: () => { r.maxHp += 1; finish(t('Max HP is now {0}.', r.maxHp)); } },
        { label: 'MOVE ON', sub: 'Skip the rest', kind: 'cyan', fn: () => finish('You push on.') }
      ]
    });
  },

  eventFor(n) {
    const r = this.run;
    const known = r.events.find((e) => e.node === n.id);
    if (known) return CAMPAIGN_EVENTS.find((e) => e.id === known.id) || CAMPAIGN_EVENTS[0];
    const used = r.events.map((e) => e.id);
    const fresh = CAMPAIGN_EVENTS.filter((e) => !used.includes(e.id));
    const list = fresh.length ? fresh : CAMPAIGN_EVENTS;
    const ev = list[Math.floor(this.rng(`event:${n.id}`)() * list.length)];
    r.events.push({ node: n.id, id: ev.id });
    this.save();
    return ev;
  },
  openEvent(n) {
    const r = this.run;
    const ev = this.eventFor(n);
    showChoice({
      title: ev.title, text: ev.text,
      options: ev.options.map((o, i) => ({
        label: o.label, sub: o.sub, disabled: o.ok ? !o.ok(r) : false, kind: i === ev.options.length - 1 ? 'cyan' : '',
        fn: () => {
          const msg = o.apply(r, this.rng(`event-roll:${n.id}`));
          r.hp = Math.max(1, Math.min(r.maxHp, r.hp));
          this.complete(n.id); this.renderMap(); this.showResult(ev.title, msg);
        }
      }))
    });
  },
  showResult(title, msg) {
    showChoice({ title, text: msg, options: [{ label: 'CONTINUE', kind: 'cyan', dismiss: true, fn: () => closeModal('choiceModal') }] });
  },

  renderMap() {
    const r = this.run;
    if (!r) return;
    $('mapFloor').textContent = `FLOOR ${Math.min(CAMPAIGN_FLOORS, this.floorOf() + 1)}/${CAMPAIGN_FLOORS}`;
    $('mapCr').textContent = `${r.cr} CR`;
    $('mapHp').innerHTML = Array.from({ length: r.maxHp }, (_, i) => `<span class="bat ${i < r.hp ? (r.hp <= 1 ? 'p1-low' : 'p1-on') : ''}">${i < r.hp ? '⚡' : ''}</span>`).join('');
    $('mapTray').innerHTML = Array.from({ length: CAMPAIGN_TRAY }, (_, i) => {
      const k = r.items[i];
      return k ? `<span class="map-item cat-${ITEM_CAT[k]}" title="${escapeHtml(ITEM_DESC[k])}">${itemSVG(k)}<b>${ITEM_LBL[k]}</b></span>` : '<span class="map-item empty">–</span>';
    }).join('');

    $('mapMods').innerHTML = r.mods.length
      ? r.mods.map((m) => `<button type="button" class="map-mod cat-${MODS[m].fam}" data-mod="${m}" title="${escapeHtml(MODS[m].desc)}">${itemSVG(MODS[m].pairs)}${MODS[m].name}</button>`).join('')
      : '<span class="map-mods-empty">MODS: none yet · win an ELITE or visit a SHOP</span>';
    $('mapMods').querySelectorAll('.map-mod').forEach((b) => b.addEventListener('click', () => {
      const m = MODS[b.dataset.mod];
      this.showResult(`MOD · ${m.name}`, `${escapeHtml(t(m.desc))}<br><br>${t('Upgrades <b>{0}</b>: {1}', ITEM_LBL[m.pairs], escapeHtml(t(ITEM_DESC[m.pairs])))}`);
    }));
    const avail = new Set(this.available().map((n) => n.id));
    const pathEdges = new Set(r.visited.slice(1).map((id, i) => `${r.visited[i]}>${id}`));
    const X = (n) => (n.lane + 0.5) / CAMPAIGN_LANES * 100;
    const Y = (n) => (CAMPAIGN_FLOORS - 1 - n.floor + 0.5) / CAMPAIGN_FLOORS * 100;
    let lines = '';
    for (const a of this.nodes()) {
      for (const id of a.next) {
        const b = this.node(id);
        const cls = pathEdges.has(`${a.id}>${b.id}`) ? 'taken' : ((a.id === r.at && avail.has(b.id)) ? 'open' : '');
        lines += `<line class="${cls}" x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}" />`;
      }
    }
    const nodesHtml = this.nodes().map((n) => {
      const t = NODE_TYPES[n.type];
      const state = r.visited.includes(n.id) ? 'done' : (avail.has(n.id) ? 'open' : 'locked');
      const fight = FIGHT_TYPES.includes(n.type);
      const boss = n.type === 'BOSS' ? campaignBossOf(n) : null;
      const rival = fight ? campaignRivalLabel(n.oppId) : null;
      const who = boss ? boss.name : (rival ? rival.name : t.label);
      const whoFull = rival && rival.sub ? `${rival.name} ${rival.sub}` : who;
      const aria = `${tt(t.label)}${fight ? ' ' + tt('vs') + ' ' + whoFull : ''}, ${tt('floor')} ${n.floor + 1}${state === 'open' ? ', ' + tt('available') : (state === 'done' ? ', ' + tt('cleared') : '')}`;
      const title = boss ? tt(boss.short) : (fight ? `${whoFull} · ${tt(t.desc)}` : tt(t.desc));
      const ico = `<span class="mn-ico">${t.icon}</span>`;
      const face = boss ? artFaceHTML(campaignBossMapArt(boss.id), ico, 'mn-art') : ico;
      const sub = rival && rival.sub ? `<small class="mn-sub" style="color:${rival.accent}">${rival.sub}</small>` : '';
      const cls = `map-node t-${n.type.toLowerCase()}${boss ? ' boss-' + boss.id.toLowerCase() : ''}${sub ? ' has-sub' : ''} ${state}${n.id === r.at ? ' here' : ''}`;
      return `<button type="button" class="${cls}" data-node="${n.id}" style="left:${X(n)}%;top:${Y(n)}%" ${state === 'open' ? '' : 'disabled'} aria-label="${aria}" title="${escapeHtml(title)}">${face}<span class="mn-lbl">${boss || fight ? who : tt(who)}</span>${sub}</button>`;
    }).join('');
    const hadFocus = $('mapBoard').contains(document.activeElement);
    $('mapBoard').classList.toggle('still', Boolean(prefs.reducedMotion));
    $('mapBoard').innerHTML = `<svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodesHtml}`;
    $('mapBoard').querySelectorAll('.map-node.open').forEach((b) => b.addEventListener('click', () => this.enter(b.dataset.node)));
    const boss = campaignBossOf(r.map[CAMPAIGN_FLOORS - 1][0]);
    // The boss, and whoever sits at the nodes you can pick next.
    preloadArt([boss.id, ...this.available().filter((x) => FIGHT_TYPES.includes(x.type)).map((x) => x.oppId)]);
    $('mapHint').textContent = r.pending ? t('Your last duel was interrupted. Tap it to sit back down.') : `${t('Boss')}: ${boss.name} · ${t(boss.short)}`;
    const first = $('mapBoard').querySelector('.map-node.open');
    if (hadFocus && first && !isOverlayBlocking()) first.focus({ preventScroll: true });
    if (first && first.scrollIntoView) { try { first.scrollIntoView({ block: 'center' }); } catch {} }
  }
};

// Generic choice dialog used by rewards, shops, rests and events.
// Escape runs the option marked `dismiss`. Choices without one (rewards, shop, events, rest)
// ignore it, so a key press can never throw a reward away.
let choiceDismiss = null;
function showChoice({ title, text, options }) {
  choiceDismiss = (options.find((o) => o.dismiss) || {}).fn || null;
  $('choiceTitle').textContent = title;
  $('choiceText').innerHTML = text;
  const box = $('choiceOpts');
  box.innerHTML = options.map((o, i) => `<button type="button" class="choice-opt${o.kind ? ' ' + o.kind : ''}" data-i="${i}" ${o.disabled ? 'disabled' : ''}>${o.icon ? `<span class="co-ico">${o.icon}</span>` : ''}<span class="co-txt"><b>${o.label}</b>${o.sub ? `<small>${escapeHtml(o.sub)}</small>` : ''}</span></button>`).join('');
  box.querySelectorAll('.choice-opt').forEach((b) => b.addEventListener('click', () => { const o = options[Number(b.dataset.i)]; if (o && !o.disabled) o.fn(); }));
  if (!$('choiceModal').classList.contains('open')) openModal('choiceModal');
  else { const f = getFocusable($('choiceModal')); if (f.length) f[0].focus(); }
}

function refreshCampaignCard() {
  const r = Campaign.run;
  $('campaignDesc').textContent = r
    ? `Floor ${Math.min(CAMPAIGN_FLOORS, Campaign.floorOf() + 1)}/${CAMPAIGN_FLOORS} · HP ${r.hp}/${r.maxHp} · ${r.cr} CR`
    : 'Branching map · Elites, shops, events · Boss';
  $('campaignPill').textContent = r ? 'CONTINUE' : 'START';
}

$('btnCampaign').addEventListener('click', () => {
  Audio.unlock();
  Analytics.send('play');
  if (!Tutorial.firstRun('CAMPAIGN')) Campaign.launch();
});
$('btnMapMenu').addEventListener('click', () => {
  showChoice({
    title: 'CAMPAIGN',
    text: `Seed ${Campaign.run ? Campaign.run.seed.toString(16).toUpperCase() : '—'}. Your run is saved after every node.`,
    options: [
      { label: 'BACK TO MAP', kind: 'cyan', dismiss: true, fn: () => closeModal('choiceModal') },
      { label: 'EXIT TO MENU', sub: 'The run stays saved', fn: () => goHome() },
      { label: 'ABANDON RUN', sub: 'Ends the run · banks half the run credits', kind: 'rose', fn: () => {
        showChoice({ title: 'ABANDON RUN?', text: 'This ends the run for good.', options: [
          { label: 'YES, ABANDON', kind: 'rose', fn: () => Campaign.abandon() },
          { label: 'KEEP PLAYING', kind: 'cyan', dismiss: true, fn: () => closeModal('choiceModal') }
        ] });
      } }
    ]
  });
});
