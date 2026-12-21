// Test harness: loads the real game (index.html + css/ + js/) in headless
// Chromium and exposes the game's top-level names to tests. No game file is
// modified; the hook below is added to the page as one extra script, in memory,
// when index.html is served.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://circuitbreaker.test';

// The game is split into classic scripts (js/*.js) that share one top-level
// scope. The hook runs as one more classic script after them (just before
// </body>), so it can see every top-level `let`/`const`/`function`.
const BODY_END = '</body>';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };

const HOOK = `<script>
'use strict';
(() => {
  // ---- injected by tests/harness.mjs (not part of the shipped game) ----
  const __realFire = fire;
  const __hook = {
    holdAiFire: false,
    aiShots: [],
    get G() { return G; },
    get phase() { return phase; },
    set phase(v) { phase = v; },
    get stats() { return stats; },
    get turnMax() { return turnMax; },
    get prefs() { return prefs; },
    get tasks() { return tasks; },
    consts: { ITEMS, ITEM_WEIGHTS, RAIL_MAX, JOLT_DMG, SURGE_COST, SHUNT_GAIN, MAX_SHOT_DMG, CLUB_CLOCK, OPPONENTS, STAGES, SOLO_SECTORS, PERKS },
    rivalPose, rivalFx, drawFace, arenaZoom,
    dailyInfo, startMatch, dealRound, beginTurn, aiTurn, useItem, rollItem, rerollChamber,
    chargeRail, getAiOdds, syncIntelOnReveal,
    passTurnAndReload, makeRng, soloCfg, buyPerk, hasPerk, endMatch, launchSoloNow,
    Tutorial, Campaign, genCampaignMap, campaignPool, campaignBossOf, campaignModOffers, saveStats, BOSSES, BOSS_HOT_HOUSE_RAIL, MODS, MOD_IDS, hasMod, surgeCost, render, CHARACTERS, CHARACTER_ORDER, rivalAimLine, rivalRead, maybeRivalRead, settleRivalRead, aiReadsYouAsSelfShooter, charIntro, showRivalAim, recordResult,
    campaignConsts: { CAMPAIGN_FLOORS, CAMPAIGN_LANES, CAMPAIGN_START_HP, CAMPAIGN_MAX_HP_CAP, CAMPAIGN_TRAY, CAMPAIGN_WIN_BONUS, CAMPAIGN_DUEL_CR, CAMPAIGN_ELITE_CR, CAMPAIGN_SKIP_CR, CAMPAIGN_EVENTS, NODE_TYPES, SHOP_PRICES },
    fire: (t, fromAI) => fire(t, fromAI),
    // Advance the game's task queue in simulated time, in the same order the
    // real requestAnimationFrame loop would run it.
    step() {
      const live = tasks.filter((t) => t.ep === runEpoch);
      if (!live.length) { tasks = []; return false; }
      const dt = Math.min(...live.map((t) => t.left));
      const ready = [], pending = [];
      for (const t of live) { t.left -= dt; (t.left <= 1e-9 ? ready : pending).push(t); }
      tasks = pending;
      for (const t of ready) if (t.ep === runEpoch) t.fn();
      return true;
    },
    flush(until = null, max = 2000) {
      for (let i = 0; i < max; i++) {
        if (until && until()) return true;
        if (!__hook.step()) return until ? Boolean(until()) : true;
      }
      throw new Error('flush(): task queue did not settle');
    }
  };
  fire = function (target, fromAI = false) {
    if (fromAI && __hook.holdAiFire) { __hook.aiShots.push(target); return; }
    return __realFire(target, fromAI);
  };
  window.__CB__ = __hook;
})();
</script>
`;

let htmlCache = null;
async function instrumentedHtml() {
  if (htmlCache) return htmlCache;
  const src = await readFile(path.join(ROOT, 'index.html'), 'utf8');
  const at = src.lastIndexOf(BODY_END);
  if (at === -1) throw new Error('harness: could not find </body> in index.html');
  htmlCache = src.slice(0, at) + HOOK + src.slice(at);
  return htmlCache;
}

export async function launch() {
  const browser = await chromium.launch(
    process.env.CB_CHROMIUM_PATH ? { executablePath: process.env.CB_CHROMIUM_PATH } : {}
  );
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: await instrumentedHtml() });
    }
    const file = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname)));
    const type = TYPES[path.extname(file)];
    if (type && file.startsWith(ROOT + path.sep)) {
      try { return route.fulfill({ status: 200, contentType: type, body: await readFile(file) }); } catch {}
    }
    return route.fulfill({ status: 404, body: '' });
  });
  // Freeze the real-time game loop: tests drive the task queue with flush().
  await context.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
    localStorage.clear();
  });
  return { browser, context };
}

export async function openGame(context) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => Boolean(window.__CB__));
  page.errors = errors;
  return page;
}

// Browser-side helper, installed on window by setup(): starts a solo match on the
// plain STD stage (no stage twists) and lets the opening deal finish.
export async function installHelpers(page) {
  await page.evaluate(() => {
    const cb = window.__CB__;
    window.T = {
      cb,
      start(oppId = 'VEX_CAUTIOUS', extra = {}) {
        cb.stats.habits = { selfBlank: 0, oppShot: 0, scanUsed: 0, flipUsed: 0, decoyUsed: 0 };
        cb.startMatch({ mode: 'SOLO', stage: 'STD', oppId, ...extra });
        cb.flush(() => cb.phase === 'TURN' || cb.phase === 'RESOLVING');
        document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
        return cb.G;
      },
      // Puts the match into a fully specified state for the given side's turn.
      // intel defaults to the exact public count (what an open manifest shows).
      setup({ turn = 'P1', chamber, p1Items = [], p2Items = [], p1Hp, p2Hp, rail = 0, intel, aiRng = 0.5, matchSelfBlank = 0, p1Fuse = false, p2Fuse = false } = {}) {
        const G = cb.G;
        G.aiRng = () => aiRng; // pins the rival's coin flips (decoy odds, GAMBLER)
        G.matchHabits = { selfBlank: matchSelfBlank, oppShot: 0 };
        cb.tasks.length = 0;
        G.turn = turn;
        if (chamber) G.chamber = chamber.slice();
        const live = G.chamber.filter((s) => s === 'LIVE').length;
        G.aiIntel = intel ? { ...intel } : { minLive: live, maxLive: live };
        G.aiPreFlip = null; G.invertedTop = false; G.overclock = false;
        G.decoyForP1 = false; G.decoyForP2 = false; G.p1Baited = false; G.p2Baited = false;
        G.p1.items = p1Items.map((type) => ({ type, locked: false }));
        G.p2.items = p2Items.map((type) => ({ type, locked: false }));
        for (const s of [G.p1, G.p2]) { s.jammed = false; s.lastJammed = false; s.fuse = false; }
        if (p1Hp !== undefined) G.p1.hp = p1Hp;
        if (p2Hp !== undefined) G.p2.hp = p2Hp;
        G.rail = rail;
        G.p1.fuse = p1Fuse; G.p2.fuse = p2Fuse;
        G.scannedThisTurn = false;
        G.rivalRead = null; G.readThisLoad = false;
        cb.phase = turn === 'P1' ? 'TURN' : 'RESOLVING';
        document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
        return G;
      },
      // Runs the rival's turn up to the moment it pulls the trigger.
      aiDecide() {
        cb.aiShots.length = 0;
        cb.holdAiFire = true;
        try {
          cb.aiTurn();
          cb.flush(() => cb.aiShots.length > 0);
        } finally { cb.holdAiFire = false; }
        return cb.aiShots[0] ?? null;
      },
      types(side) { return cb.G[side].items.map((x) => x.type); },
      // Resolves one shot from the current shooter and waits until it lands.
      shoot(target, fromAI = false) {
        const before = cb.G.chamber.length;
        const shell = cb.G.chamber[0];
        cb.fire(target, fromAI);
        cb.flush(() => cb.G.chamber.length < before);
        return shell;
      }
    };
  });
}

// Registers node:test hooks so every test gets a freshly loaded game page.
// Returns `game(fn, arg)`, which runs fn inside the page with the helper object T.
export function useGame({ before, after, beforeEach, afterEach }) {
  let browser, context, page;
  before(async () => { ({ browser, context } = await launch()); });
  after(async () => { await browser?.close(); });
  beforeEach(async () => { page = await openGame(context); await installHelpers(page); });
  afterEach(async () => {
    const errs = page.errors;
    await page.close();
    if (errs.length) throw new Error('page errors: ' + errs.map((e) => e.message).join('; '));
  });
  return (fn, arg) => page.evaluate(
    // eslint-disable-next-line no-new-func
    ([src, a]) => new Function('T', 'arg', `return (${src})(T, arg);`)(window.T, a),
    [fn.toString(), arg]
  );
}
