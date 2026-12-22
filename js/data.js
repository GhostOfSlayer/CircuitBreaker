// CircuitBreaker: Game data and rules constants: items, opponents, stages, Solo sectors, perks, lore, prefs/stats, RNG.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// HOT RAIL: the ARC RAIL is shared. Every BLANK fired charges it by 1 and whoever
// fills it to RAIL_MAX takes a JOLT (-1 HP, rail resets to 0) unless a FUSE is armed.
// Five items (SPLICE, SURGE, GROUND, SHUNT, FUSE) are built around that rule.
const ITEMS = ['SCANNER', 'EJECT', 'SPLICE', 'SURGE', 'GROUND', 'SHUNT', 'FUSE', 'PATCH', 'DECOY'];
const ITEM_WEIGHTS = { SCANNER: 1.15, EJECT: 1.10, SPLICE: 1.00, DECOY: 1.00, PATCH: 0.95, GROUND: 0.90, SURGE: 0.90, FUSE: 0.80, SHUNT: 0.80 };
const RAIL_MAX = 4;
const JOLT_DMG = 1;
const SURGE_COST = 2;
const SHUNT_GAIN = 2;
// A single shot never deals more than this (SURGE or the forced finale).
const MAX_SHOT_DMG = 2;
// Turn clock on the CLUB stage (seconds). Items add up to +1s each, +2s per turn.
const CLUB_CLOCK = 8;
const ITEM_CAT = {
  SCANNER: 'intel', DECOY: 'intel',
  EJECT: 'ctrl', SPLICE: 'ctrl', GROUND: 'ctrl',
  SURGE: 'off', SHUNT: 'off',
  PATCH: 'heal', FUSE: 'heal'
};
const ITEM_LBL = { SCANNER: 'SCAN', EJECT: 'EJECT', SPLICE: 'SPLICE', SURGE: 'SURGE', GROUND: 'GROUND', SHUNT: 'SHUNT', FUSE: 'FUSE', PATCH: 'CELL', DECOY: 'DECOY' };
const ITEM_SUB = { SCANNER: 'Peek', EJECT: 'Eject', SPLICE: 'Swap 2', SURGE: '2x DMG', GROUND: 'Rail 0', SHUNT: 'Rail +2', FUSE: 'Shield', PATCH: '+1 HP', DECOY: 'Trap' };
const ITEM_DESC = {
  SCANNER: 'SCAN — Peek next shell (trapped by enemy DECOY).',
  EJECT: 'EJECT — Rack out & reveal top shell (no rail charge).',
  SPLICE: 'SPLICE — Swap the next two shells in the chamber.',
  SURGE: `SURGE — Spend ${SURGE_COST} RAIL: the next LIVE fired (by anyone) deals 2 DMG.`,
  GROUND: 'GROUND — Drain the shared rail to 0 safely.',
  SHUNT: `SHUNT — Push +${SHUNT_GAIN} RAIL (stops at ${RAIL_MAX - 1}/${RAIL_MAX}, never jolts you). Hand them a hot rail.`,
  FUSE: 'FUSE — Your next JOLT is absorbed (stays armed until it burns).',
  PATCH: 'CELL — Restore +1 charge (max-1 cap solo; full in 1v1).',
  DECOY: 'DECOY — Corrupts next enemy scan (persists until triggered; lamp flickers amber).'
};

const OPPONENTS = {
  VEX_CAUTIOUS: { id: 'VEX_CAUTIOUS', name: 'VEX-9',  tag: 'CAUTIOUS', hp: 4, accent: '#54c6ff', blip: [420, 360], wave: 'triangle' },
  VEX_GAMBLER:  { id: 'VEX_GAMBLER',  name: 'VEX-9',  tag: 'GAMBLER',  hp: 4, accent: '#f5c35e', blip: [520, 700], wave: 'sawtooth' },
  VEX_CALC:     { id: 'VEX_CALC',     name: 'VEX-9',  tag: 'CALC',     hp: 5, accent: '#a8b8ff', blip: [740, 740], wave: 'square' },
  MIRA:         { id: 'MIRA',         name: 'MIRA-0', tag: 'SWAPPER',  hp: 4, accent: '#cf4fb5', blip: [620, 980], wave: 'sine' },
  KNOX:         { id: 'KNOX',         name: 'KNOX',   tag: 'ARMORED',  hp: 5, accent: '#ff5470', blip: [155, 96],  wave: 'sawtooth' },
  ECHO:         { id: 'ECHO',         name: 'ECHO',   tag: 'MIMIC',    hp: 4, accent: '#42e695', blip: [580, 440], wave: 'square' }
};

const STAGES = {
  STD:    { label: 'STD',     bpm: 84,  bass: 55, win1: '#cf4fb5', win2: '#54c6ff', desk: '#231b35' },
  ROBOT:  { label: 'ROBOT',   bpm: 112, bass: 69, win1: '#54c6ff', win2: '#a8b8ff', desk: '#1b2438' },
  FREQ:   { label: 'FREQ',    bpm: 96,  bass: 73, win1: '#d948b8', win2: '#f5c35e', desk: '#261a36' },
  CLUB:   { label: 'CLUB 8s', bpm: 124, bass: 82, win1: '#ff5470', win2: '#f5c35e', desk: '#2c172c' },
  MIRAGE: { label: 'MIRAGE',  bpm: 78,  bass: 62, win1: '#b5528d', win2: '#54c6ff', desk: '#201836' }
};

// Solo ladder. Early sectors are calm STD/MIRAGE tables with a reduced item
// pool; new items are introduced a few at a time (`newItems`), and the full
// pool, stage twists and the 8s CLUB clock arrive later in the run.
const SOLO_POOL_1 = ['SCANNER', 'EJECT', 'PATCH'];
const SOLO_POOL_2 = [...SOLO_POOL_1, 'GROUND', 'SPLICE'];
const SOLO_POOL_3 = [...SOLO_POOL_2, 'DECOY', 'SURGE'];
const SOLO_POOL_4 = [...SOLO_POOL_3, 'FUSE'];
const SOLO_SECTORS = [
  { sector: 1, stage: 'STD',    oppId: 'VEX_CAUTIOUS', hp: 4, twist: null, pool: SOLO_POOL_1, newItems: SOLO_POOL_1 },
  { sector: 2, stage: 'STD',    oppId: 'VEX_CAUTIOUS', hp: 4, twist: null, pool: SOLO_POOL_2, newItems: ['GROUND', 'SPLICE'] },
  { sector: 3, stage: 'MIRAGE', oppId: 'VEX_GAMBLER',  hp: 4, twist: null, pool: SOLO_POOL_3, newItems: ['DECOY', 'SURGE'] },
  { sector: 4, stage: 'STD',    oppId: 'MIRA',         hp: 4, twist: null, pool: SOLO_POOL_4, newItems: ['FUSE'] },
  { sector: 5, stage: 'FREQ',   oppId: 'VEX_GAMBLER',  hp: 4, twist: null, pool: null,        newItems: ['SHUNT'] },
  { sector: 6, stage: 'ROBOT',  oppId: 'ECHO',         hp: 4, twist: null, pool: null,        newItems: [] },
  { sector: 7, stage: 'MIRAGE', oppId: 'VEX_CALC',     hp: 5, twist: null, pool: null,        newItems: [] },
  { sector: 8, stage: 'CLUB',   oppId: 'KNOX',         hp: 5, twist: null, pool: null,        newItems: [] },
  { sector: 9, stage: 'CLUB',   oppId: 'VEX_CALC',     hp: 5, twist: 'BLIND_MANIFEST', pool: null, newItems: [] }
];
SOLO_SECTORS.forEach((s) => { s.label = `SEC ${s.sector}/${SOLO_SECTORS.length}`; });
const soloCfg = (s) => ({ mode: 'SOLO', stage: s.stage, oppId: s.oppId, hp: s.hp, sectorIndex: s.sector - 1, sectorTag: s.label, twist: s.twist, itemPool: s.pool, newItems: s.newItems });

// Supply Depot: one-time purchases paid from BANK CR. All perks apply to Campaign and
// Solo runs only, so Daily, Ironman, Free Duel and 1v1 stay as they were.
const PERKS = [
  { id: 'KIT_SCAN',  name: 'FIELD KIT',   cost: 150, desc: 'Start every run with a SCAN in your tray.' },
  { id: 'KIT_CELL',  name: 'MED KIT',     cost: 250, desc: 'Start every run with a CELL (+1 HP) in your tray.' },
  { id: 'INSURANCE', name: 'INSURANCE',   cost: 300, desc: 'Losing a run keeps all of its credits instead of half.' },
  { id: 'HAZARD',    name: 'HAZARD PAY',  cost: 450, desc: '+25% credits from every run you win.' }
];
const hasPerk = (id) => Array.isArray(stats.perks) && stats.perks.includes(id);
function buyPerk(id) {
  const p = PERKS.find((x) => x.id === id);
  if (!p || hasPerk(id) || stats.bank < p.cost) return false;
  stats.bank -= p.cost;
  stats.perks.push(id);
  saveStats();
  return true;
}

// Campaign MODS: permanent upgrades for one campaign run. Each one changes how one
// item (or the rail) works for the player, so items combine into builds:
// e.g. SHUNT + FEEDBACK, SURGE + CAPACITOR, SCAN + HUNTER, FUSE + HEAVY FUSE.
const MODS = {
  CAPACITOR:  { id: 'CAPACITOR',  name: 'CAPACITOR',  pairs: 'SURGE',   fam: 'off',   desc: `Your SURGE costs 1 RAIL instead of ${SURGE_COST}.` },
  FEEDBACK:   { id: 'FEEDBACK',   name: 'FEEDBACK',   pairs: 'SHUNT',   fam: 'off',   desc: 'When the rival takes a JOLT, it takes 1 extra damage.' },
  HUNTER:     { id: 'HUNTER',     name: 'HUNTER',     pairs: 'SCANNER', fam: 'intel', desc: 'Once per round, a SCAN that shows a real LIVE arms 2x damage on that shell.' },
  SPLICE_EYE: { id: 'SPLICE_EYE', name: 'SPLICE EYE', pairs: 'SPLICE',  fam: 'intel', desc: 'After your SPLICE you see the new top shell.' },
  TRAP_SPRING:{ id: 'TRAP_SPRING',name: 'TRAP SPRING',pairs: 'DECOY',   fam: 'intel', desc: 'When the rival is baited by your DECOY, it takes 1 damage.' },
  RECYCLER:   { id: 'RECYCLER',   name: 'RECYCLER',   pairs: 'EJECT',   fam: 'ctrl',  desc: 'Ejecting a LIVE shell gives you a random item.' },
  GROUND_ROD: { id: 'GROUND_ROD', name: 'GROUND ROD', pairs: 'GROUND',  fam: 'ctrl',  desc: 'A GROUND that drains 2+ charge also restores 1 HP.' },
  HEAVY_FUSE: { id: 'HEAVY_FUSE', name: 'HEAVY FUSE', pairs: 'FUSE',    fam: 'heal',  desc: 'When your FUSE absorbs a jolt, the rival takes 1 damage.' },
  OVERCHARGE: { id: 'OVERCHARGE', name: 'OVERCHARGE', pairs: 'PATCH',   fam: 'heal',  desc: 'Your CELL can heal up to full HP (no max-1 cap).' }
};
const MOD_IDS = Object.keys(MODS);

// Campaign bosses. Each keeps a rival's AI and portrait but plays by one rule of its own
// (applied in match.js / actions.js wherever G.boss is checked).
const BOSSES = {
  WARDEN:   { id: 'WARDEN',   name: 'WARDEN',   oppId: 'KNOX',     stage: 'STD',    hp: 6, rule: 'PLATED',
    short: 'PLATED: the first LIVE that hits it each round is blocked.',
    desc: 'The first LIVE shell that hits the Warden each round is blocked by its plate (0 damage). Strip the plate with a cheap shot, then hit for real.',
    intro: 'Plate up. Come and dent it.' },
  MIMIC:    { id: 'MIMIC',    name: 'MIMIC',    oppId: 'ECHO',     stage: 'MIRAGE', hp: 6, rule: 'MIRROR',
    short: 'MIRROR: copies every item you use.',
    desc: 'Every item you use, the Mimic copies into its own tray while it has room. Use items when its tray is full, or win with fewer of them.',
    intro: 'Show me your tools. I will keep a copy.' },
  OVERSEER: { id: 'OVERSEER', name: 'OVERSEER', oppId: 'VEX_CALC', stage: 'STD',    hp: 6, rule: 'HOT HOUSE',
    short: 'HOT HOUSE: every reload sets the rail to 2/4.',
    desc: 'Every time the chamber reloads, the rail is set to 2/4, so two blanks jolt someone. GROUND and FUSE matter more than ever.',
    intro: 'The house runs hot. Mind the rail.' }
};
const BOSS_IDS = Object.keys(BOSSES);
const BOSS_HOT_HOUSE_RAIL = 2;

const IRON_STAGES = [
  { idx: 0, stage: 'ROBOT',  oppId: 'VEX_CALC', hp: 5, label: 'IRON 1/4', twist: null, mercyNext: 1 },
  { idx: 1, stage: 'FREQ',   oppId: 'MIRA',     hp: 5, label: 'IRON 2/4', twist: null, mercyNext: 1 },
  { idx: 2, stage: 'CLUB',   oppId: 'KNOX',     hp: 5, label: 'IRON 3/4', twist: null, mercyNext: 2 },
  { idx: 3, stage: 'MIRAGE', oppId: 'ECHO',     hp: 5, label: 'IRON 4/4', twist: 'FORCED_OVERCLOCK', mercyNext: 0 }
];

const LORE = [
  { id: 1, title: 'LOG 01 · NEON DOCK', req: 'DEFAULT', text: 'Violet neon pools across wet steel. VEX-9 keeps score in brass casings.' },
  { id: 2, title: 'LOG 02 · FIRST SHUNT', req: 'WIN 1 DUEL', text: 'A blank against your own jaw buys one more heartbeat in the rain.' },
  { id: 3, title: 'LOG 03 · POLARITY', req: 'USE SCAN/SPLICE', text: 'Magnetic spin never lies—until an operator splices the order.' },
  { id: 4, title: 'LOG 04 · CHROME DEN', req: 'CLEAR SECTOR 3', text: 'Below the dock, gamblers wire overclock coils into stubby receivers.' },
  { id: 5, title: 'LOG 05 · BLACK ICE', req: 'CLEAR SECTOR 6', text: 'No dust drifts in Black Ice. Only cold math and the shot clock.' },
  { id: 6, title: 'LOG 06 · DECOY', req: 'BAIT A SCAN', text: 'Inverted echoes shatter scanner confidence until the trigger drops.' },
  { id: 7, title: 'LOG 07 · IRONMAN', req: 'CLEAR IRONMAN', text: 'Four tables on one scarred chassis. Even KNOX yields the bench.' },
  { id: 8, title: 'LOG 08 · DAILY SEED', req: 'FINISH DAILY', text: 'Same doomed seed on every terminal in the district.' }
];

const defaultReducedMotion = (() => {
  try { return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch { return false; }
})();
const DEFAULT_HABITS = { selfBlank: 0, oppShot: 0, scanUsed: 0, flipUsed: 0, decoyUsed: 0 };
// Phones and tablets start on TAP (holding is easy to miss on touch); mouse players start on HOLD.
const defaultTrigger = (() => {
  try { return window.matchMedia('(pointer: coarse)').matches ? 'tap' : 'hold'; }
  catch { return 'hold'; }
})();
// Settings → Text Size: the multiplier the stylesheet applies to every font size (--ts).
const TEXT_SIZES = { n: { label: 'Normal', scale: 1 }, l: { label: 'Large', scale: 1.15 }, xl: { label: 'Extra large', scale: 1.3 } };
const makeDefaultPrefs = () => ({
  ver: SCHEMA_VER, master: 0.85, music: 0.65, sfx: 0.85, amb: 0.25,
  mute: false, fast: false, haptics: true, reducedMotion: defaultReducedMotion, hand: 'R', trigger: defaultTrigger, textSize: 'n'
});
const makeDefaultStats = () => ({
  ver: SCHEMA_VER, bank: 0, wins: 0, iron: 0, bluffs: 0, lore: [1], mem: {},
  habits: Object.assign({}, DEFAULT_HABITS), lastDailyPaid: '', tutorialDone: false, perks: []
});
let prefs = readStore('cb13_prefs', makeDefaultPrefs());
let stats = readStore('cb13_stats', makeDefaultStats());
if (!Array.isArray(stats.lore) || !stats.lore.length) stats.lore = [1];
stats.habits = Object.assign({}, DEFAULT_HABITS, (stats.habits && typeof stats.habits === 'object') ? stats.habits : {});
if (!stats.mem || typeof stats.mem !== 'object') stats.mem = {};
// Saves from before the Supply Depot have no perks list; bank must stay a number.
stats.perks = Array.isArray(stats.perks) ? stats.perks.filter((id) => PERKS.some((p) => p.id === id)) : [];
if (typeof stats.bank !== 'number' || !Number.isFinite(stats.bank)) stats.bank = Number(stats.bank) || 0;
// Win/loss record against each rival and boss (RIVALS dossier). Older saves have none.
if (!stats.record || typeof stats.record !== 'object' || Array.isArray(stats.record)) stats.record = {};
// Saves from before this flag existed: anyone who has finished a duel has seen the game.
// (Read from the raw save, because readStore() has already filled in the default.)
(() => {
  const saved = (window.CBStorage.read(null) || {}).cb13_stats;
  if (!saved || typeof saved.tutorialDone === 'boolean') return;
  stats.tutorialDone = stats.wins > 0 || Object.keys(stats.mem).length > 0;
})();

const savePrefs = () => { prefs.ver = SCHEMA_VER; writeStore('cb13_prefs', prefs); };
// The trigger choice is written down on the first visit, so it never changes by itself later.
// Anyone who already has a save but no stored choice has been playing on HOLD and stays there.
(() => {
  const saved = window.CBStorage.read(null) || {};
  if (saved.cb13_prefs && saved.cb13_prefs.trigger) return;
  if (saved.cb13_prefs || saved.cb13_stats) prefs.trigger = 'hold';
  savePrefs();
})();
const saveStats = () => { stats.ver = SCHEMA_VER; writeStore('cb13_stats', stats); };
const unlockLore = (id) => { if (!stats.lore.includes(id)) { stats.lore.push(id); saveStats(); } };
const vibrate = (p) => { try { if (prefs.haptics && navigator.vibrate) navigator.vibrate(p); } catch {} };

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
