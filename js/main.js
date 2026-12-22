// CircuitBreaker: everything around the duel. Home, the climb, the Daily, the rivals page, 1 v 1, lessons, dialogs.
'use strict';
const App = (() => {
  const LESSON_BAG = ['SCAN', 'GROUND', 'FUSE'];
  let screen = 'home', playing = '', run = null, boxHandlers = null;
  const lessonsDone = () => store.get('done', 0) >= 3;
  const best = () => store.get('best', { at: 0, score: 0, won: false, volt: 0 });
  const today = () => Run.dayKey();
  const dailyLog = () => { const l = store.get('day', {}); return l.day === today() ? l : { day: today(), score: null }; };
  const slot = (r) => r.day ? 'daily' : 'run';
  const keep = (r) => store.set(slot(r), r);
  const savedRun = () => { const r = store.get('run'); return r && r.v === 1 && r.step !== 'over' ? r : null; };
  const savedDaily = () => { const r = store.get('daily'); return r && r.v === 1 && r.day === today() && r.step !== 'over' ? r : null; };
  const pic = (r, face = 'calm') => `./assets/art/faces/${r.id}${r.boss ? '' : '-' + face}.webp?v=${APP_VERSION}`;
  const where = () => `${screen} ${playing}${run ? ` table ${run.at + 1}` : ''}`;

  function show(name) {
    screen = name; for (const id of ['home', 'path', 'table']) $(id).hidden = id !== name; scrollTo(0, 0);
    if (name !== 'home' && !(history.state && history.state.in)) { try { history.pushState({ in: true }, ''); } catch { /* an embedded page without history */ } }
  }
  // The phone's back button closes a dialog that can be closed, then goes home. Runs are saved after every move.
  addEventListener('popstate', () => { if (screen !== 'home') goHome(false); });
  function goHome(pop = true) {
    Table.close(); closeBox(); run = null; playing = '';
    if (pop && history.state && history.state.in) { screen = 'home'; history.back(); }
    home();
  }

  // One dialog for everything. `go` runs when a [data-go] button is pressed; other buttons call handlers by name.
  function box(html, go, handlers = {}, closable = false) {
    const b = $('box'); boxHandlers = { go, ...handlers, closable }; b.innerHTML = html; if (!b.open) b.showModal(); b.scrollTop = 0; const f = b.querySelector('.main') || b.querySelector('button'); if (f) f.focus();
  }
  function closeBox() { boxHandlers = null; if ($('box').open) $('box').close(); }
  $('box').addEventListener('cancel', (e) => { e.preventDefault(); if (boxHandlers && boxHandlers.closable) closeBox(); });
  $('box').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || !boxHandlers) return; const h = boxHandlers, k = b.dataset;
    if ('go' in k) { closeBox(); h.go(); } else if (k.do === 'close') closeBox(); else if (h[k.do]) h[k.do](k.v, b);
  };

  // ---- home ----
  function home() {
    show('home'); const r = savedRun(), b = best(), log = dailyLog(), ready = lessonsDone(), dr = savedDaily();
    const btn = (id, t, sub, cls = '') => `<button data-do="${id}" class="${cls}"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    const main = !ready ? btn('learn', T(TEXT.play), T(TEXT.learn), 'main') : r ? btn('resume', T(TEXT.resume), T(TEXT.at, r.at + 1, 9), 'main') : btn('climb', T(TEXT.climb), T(TEXT.climbSub), 'main');
    $('home').innerHTML = `<div class="hero" aria-hidden="true"><img src="${Table.art('ECHO', 'calm')}" class="l" alt=""><img src="${Table.art('MIRA', 'smirk')}" class="r" alt=""><img src="${Table.art('KNOX', 'calm')}" class="c" alt=""><img src="${Table.art('KNOX', 'calm')}" class="c w" alt=""><i id="wires"></i></div>
      <div class="switches" aria-hidden="true">${[1, 0, 1, 0].map((u) => `<span class="line ${u ? 'to-up' : 'to-dn'}"><span class="sw"></span></span>`).join('')}</div>
      <h1>Circuit Breaker</h1><p class="sub">${T(TEXT.sub)}</p><p class="pitch">${T(TEXT.pitch)}</p>
      <nav>${main}${ready && r ? btn('climb', T(TEXT.climb), T(TEXT.climbSub)) : ''}${btn('daily', T(TEXT.daily), dr ? T(TEXT.at, dr.at + 1, 4) : log.score !== null ? T(TEXT.dailyDone, log.score) : T(TEXT.dailySub))}
      <div class="pair">${btn('duel', T(TEXT.duel), T(TEXT.duelSub))}${btn('pvp', T(TEXT.pvp), T(TEXT.pvpSub))}</div></nav>
      ${b.score ? `<p class="best">${b.won ? T(TEXT.bestWon, b.score) : T(TEXT.best, b.at, b.score)}</p>` : ''}
      <p class="foot"><button class="plain" data-do="lessons">${T(TEXT.lessons)}</button><button class="plain" data-do="sound" aria-pressed="${Sound.on}">${T(TEXT.sound)}: ${T(Sound.on ? TEXT.on : TEXT.off)}</button><button class="plain" data-do="lang" lang="${Lang.code === 'el' ? 'en' : 'el'}">${Lang.code === 'el' ? 'English' : 'Ελληνικά'}</button><button class="plain" data-do="feedback">${T(TEXT.feedback)}</button>${Install.installed() ? '' : `<button class="plain" data-do="install">${T(TEXT.install)}</button>`}</p>
      <p class="tiny">v${APP_VERSION} · ${T(TEXT.credit)}</p>`;
  }
  $('home').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    ({
      learn: () => lesson(1), lessons: () => lesson(1), climb: () => newClimb(), resume, daily, pvp, duel: openList, feedback, install,
      sound: () => { Sound.on = !Sound.on; Sound.start(); Sound.set(Sound.on); store.set('sound', Sound.on); home(); $('home').querySelector('[data-do=sound]').focus(); },
      lang: () => { Lang.set(Lang.code === 'el' ? 'en' : 'el'); home(); $('home').querySelector('[data-do=lang]').focus(); }
    })[b.dataset.do]?.();
  };
  $('leave').onclick = () => goHome();

  // ---- lessons ----
  function lesson(k) {
    const r = RIVALS[0]; playing = `lesson ${k}`; run = null;
    box(`<h2>${T(TEXT.lessonT[k - 1])}</h2><ul>${TEXT.lessonL(names(r))[k - 1].map((x) => `<li>${T(x)}</li>`).join('')}</ul><button class="main" data-go>${T(TEXT.go)}</button><button class="plain" data-do="skip">${T(lessonsDone() ? TEXT.close : TEXT.know)}</button>`, () => {
      const hp = k === 1 ? [3, 3] : [5, 5]; show('table');
      Table.open({ duel: Duel.create({ lesson: k < 3 ? k : 0, hp, bag: [k === 3 ? LESSON_BAG : [], []] }), practice: true,
        who: k === 2 ? { ...r, skill: 0, need: 2, secret: 0, talk: 0.6 } : r,
        done: ({ won, line }) => {
          store.set('done', Math.max(store.get('done', 0), k)); if (k === 3) Analytics.once('lessons_done');
          box(`<h2>${T(won ? TEXT.won : TEXT.lost)}</h2><p>${line} ${T(TEXT.lessonEnd[k - 1])}</p><button class="main" data-go>${T(k < 3 ? TEXT.nextLesson : TEXT.toClimb)}</button><button class="plain" data-do="same">${T(TEXT.again)}</button><button class="plain" data-do="home">${T(TEXT.home)}</button>`,
            () => k < 3 ? lesson(k + 1) : newClimb(), { same: () => { closeBox(); lesson(k); }, home: () => goHome() });
        } });
    }, { skip: () => { if (!lessonsDone()) { store.set('done', 3); goHome(); } else if (screen === 'home') closeBox(); else goHome(); } });
  }

  // ---- the climb and the Daily ----
  function resume() { run = savedRun(); playing = 'climb'; stepRun(); }
  function newClimb(sure) {
    const open = savedRun();
    if (open && sure !== true) return box(`<h2>${T(TEXT.overT)}</h2><p>${T(TEXT.overP, open.at + 1)}</p><button class="main" data-go>${T(TEXT.resume)}</button><button class="plain" data-do="fresh">${T(TEXT.overNew)}</button><button class="plain" data-do="back">${T(TEXT.back)}</button>`,
      resume, { fresh: () => { closeBox(); newClimb(true); }, back: () => screen === 'home' ? closeBox() : goHome() }, screen === 'home');
    const top = best().volt, start = (volt) => { run = Run.create({ volt }); playing = 'climb'; keep(run); Analytics.send('climb_start'); stepRun(); };
    if (!best().won) return start(0);
    let v = Math.min(3, top);
    const draw = () => box(`<h2>${T(TEXT.volt)} ${v}</h2><p>${T(TEXT.voltSub[v])}</p><div class="row">${[0, 1, 2, 3].map((k) => `<button data-do="v" data-v="${k}" aria-pressed="${k === v}" ${k > top ? 'disabled' : ''}>${k}</button>`).join('')}</div><button class="main" data-go>${T(TEXT.go)}</button><button class="plain" data-do="close">${T(TEXT.back)}</button>`, () => start(v), { v: (k) => { v = +k; draw(); } }, true);
    draw();
  }
  function daily() {
    const log = dailyLog(); playing = 'daily'; run = savedDaily();
    if (!run) { run = Run.create({ day: today() }); run.practice = log.score !== null || Boolean(log.begun); if (!run.practice) { store.set('day', { ...log, begun: true }); Analytics.send('daily_start'); } keep(run); }
    stepRun();
  }
  function stepRun() {
    if (run.step === 'duel') {
      show('table');
      return Table.open({ duel: run.duel, who: Run.rival(run), save: () => { if (run) keep(run); }, done: ({ line, stats }) => { const r = run; setTimeout(() => { if (run === r) ended(line, stats); }, 900); } });
    }
    if (run.step === 'reward') return reward();
    if (run.step === 'over') return over('', null);
    path();
  }
  function ended(line, stats) {
    const at = run.at, r = Run.rival(run); Run.settle(run); keep(run); Table.close();
    if (run.over) { if (!run.day) Analytics.send(run.over === 'won' ? 'climb_won' : `climb_end_${at + 1}`); return over(line, stats); }
    if (r.boss) Analytics.once('boss_' + r.id.toLowerCase());
    reward();
  }
  const hpBar = () => `<p class="hp"><span>${T(TEXT.you)}</span>${Array.from({ length: run.max }, (_, k) => `<i class="${k < run.hp ? '' : 'off'}"></i>`).join('')}<span>${T(TEXT.hasLives, run.hp)}</span></p>`;
  const trail = () => `<ol class="trail">${Run.plan(run).map((p, i) => `<li class="${i < run.at ? 'did' : i === run.at ? 'now' : ''}${p.pool ? '' : ' boss'}">${i < run.beat.length ? `<img src="${pic(rivalById(run.beat[i]))}" alt="${rivalById(run.beat[i]).name}">` : p.pool ? i + 1 : '!'}</li>`).join('')}</ol>`;
  const board = (pickSlot) => `<div class="board">${[0, 1, 2, 3].map((i) => { const l = run.lines[i], s = `<b>${lineName(i)}</b><small>${l ? T(TEXT.lines[l][0]) : T(TEXT.empty)}</small>`; return pickSlot ? `<button data-slot="${i}" ${l ? 'disabled' : ''}>${s}</button>` : `<span class="${l ? 'on' : ''}">${s}</span>`; }).join('')}</div>`;
  const kit = () => `<h3>${T(TEXT.yourPanel)}</h3>${board()}<ul class="notes">${run.lines.filter(Boolean).map((l) => `<li><b>${T(TEXT.lines[l][0])}</b> ${T(TEXT.lines[l][1])}</li>`).join('')}</ul><h3>${T(TEXT.bag)} ${run.bag.length}/${Run.BAG}</h3><ul class="notes">${run.bag.map((id) => `<li><b>${T(TEXT.items[id][0])}</b> ${T(TEXT.items[id][1])}</li>`).join('')}</ul>`;
  const bar = () => `<div class="top"><button class="plain" data-home>${T(TEXT.home)}</button></div>`;

  function path() {
    show('path'); const opts = run.paths;
    $('path').innerHTML = `${bar()}<h2>${T(TEXT.pathT, run.at + 1)}</h2>${trail()}${hpBar()}<p>${T(rivalById(opts[0].id).boss ? TEXT.pathBoss : opts.length > 1 ? TEXT.pathP : TEXT.pathOne)}</p>
      <div class="cards">${opts.map((p, i) => { const r = rivalById(p.id); return `<button class="card${r.boss ? ' boss' : ''}" data-path="${i}"><img src="${pic(r)}" alt=""><span><b>${fullName(r)}</b><small>${T(TEXT.hasLives, p.hp)}</small>${r.law ? `<small class="hotT">${T(r.law)}</small>` : ''}${p.twist ? `<small class="hotT">${T(TEXT.twists[p.twist][0])}: ${T(TEXT.twists[p.twist][1])}</small>` : ''}</span></button>`; }).join('')}</div>${kit()}`;
  }
  function reward(slotFor = -1) {
    show('path'); const who = names(rivalById(run.beat.at(-1))), room = Run.BAG - run.bag.length;
    const stuck = run.offer.every((o) => o.kind === 'items' ? !room : o.kind === 'heal' && run.hp >= run.max); // climbs saved before 18.0.1
    const card = (o, i) => {
      const [t, k, p, off] = o.kind === 'line' ? [T(TEXT.lines[o.id][0]), T(TEXT.rLine), T(TEXT.lines[o.id][1])] : o.kind === 'items' ? [o.ids.map((x) => T(TEXT.items[x][0])).join(' + '), T(TEXT.rItems), o.ids.filter((x, j, a) => a.indexOf(x) === j).map((x) => T(TEXT.items[x][1])).join(' ') + (room < 2 ? ' ' + T(TEXT.bagFull, room) : ''), !room] : o.kind === 'heal' ? [T(TEXT.rHealT), '', T(TEXT.rHealP), run.hp >= run.max] : [T(TEXT.rMaxT), '', T(TEXT.rMaxP)];
      return `<button class="card text" data-take="${i}" ${off ? 'disabled' : ''}><span>${k ? `<small class="hotT">${k}</small>` : ''}<b>${t}</b><small>${p}</small></span></button>`;
    };
    $('path').innerHTML = `${bar()}<h2>${T(TEXT.rewardT, who)}</h2>${trail()}${hpBar()}` + (slotFor >= 0
      ? `<p>${T(TEXT.slotT, T(TEXT.lines[run.offer[slotFor].id][0]))}</p>${board(true)}<button class="plain" data-back>${T(TEXT.back)}</button>`
      : `<p>${T(TEXT.rewardP)}</p><div class="cards">${run.offer.map(card).join('')}</div>${stuck ? `<button class="main" data-skip>${T(TEXT.rSkip)}</button>` : ''}${kit()}`);
    $('path').dataset.slotFor = slotFor;
  }
  $('path').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const k = b.dataset; Sound.start(); Sound.tick();
    if ('home' in k) return goHome();
    if (k.path) { Run.sit(run, +k.path); keep(run); return stepRun(); }
    if ('back' in k) return reward();
    const took = (i, s) => { Run.take(run, i, s); keep(run); Sound.use(); path(); };
    if ('skip' in k) return took(-1);
    if (k.take) return run.offer[+k.take].kind === 'line' ? reward(+k.take) : took(+k.take);
    if (k.slot) { Sound.clunk(); took(+$('path').dataset.slotFor, +k.slot); }
  };
  function over(line, stats) {
    const won = run.over === 'won', b = best(), r = run; let extra = '';
    if (r.day) {
      if (r.practice) extra = T(TEXT.practice); else store.set('day', { day: r.day, score: r.score, begun: true });
    } else if (!r.counted) {
      const volt = won && r.volt >= b.volt && b.volt < 3 ? r.volt + 1 : b.volt, record = r.score > b.score;
      store.set('best', { at: Math.max(b.at, Math.min(9, r.at + 1)), score: Math.max(b.score, r.score), won: b.won || won, volt });
      extra = [record && b.score ? T(TEXT.record) : '', volt > b.volt ? T(TEXT.voltUp, volt) : ''].filter(Boolean).join(' '); r.counted = true;
    }
    store.set(slot(r), null); // a finished run is never continued
    const marks = Run.plan(r).map((_, i) => i < r.beat.length ? '⚡' : '✖').join(''), text = r.day ? T(TEXT.shareDaily, r.day, r.score, marks) : T(TEXT.shareRun, Math.min(9, r.at + 1), r.score);
    box(`<h2>${T(won ? r.day ? TEXT.dailyWon : TEXT.runWon : TEXT.runLost, r.at + 1)}</h2><p class="score">${T(TEXT.points, r.score)}</p>${line ? `<p>${line}</p>` : ''}${stats && stats.fooled + stats.caught ? `<p>${T(TEXT.statLine, stats.fooled, stats.caught)}</p>` : ''}${extra ? `<p><b>${extra}</b></p>` : ''}
      <button class="main" data-go>${T(TEXT.again)}</button><button class="plain" data-do="share">${T(TEXT.share)}</button><button class="plain" data-do="home">${T(TEXT.home)}</button>`,
      () => r.day ? daily() : newClimb(), { home: () => goHome(), share: (_, el) => share(text, el) });
  }
  async function share(text, el) {
    const url = 'https://ghostofslayer.github.io/CircuitBreaker/';
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); el.textContent = T(TEXT.shared); } catch { /* nothing to copy with */ }
  }

  // ---- one duel, 1 v 1 ----
  // The rivals page doubles as the notebook: it only shows what the player has heard so far.
  const everyone = () => [...RIVALS, ...BOSSES];
  const unlocked = (i) => { const r = everyone()[i]; return r.boss ? Table.page(r.id).w > 0 : i === 0 || Table.page(r.id).w > 0 || Table.page(RIVALS[i - 1].id).w > 0; };
  function openList() {
    box(`<h2>${T(TEXT.list)}</h2><div class="cards">${everyone().map((r, i) => {
      const p = Table.page(r.id), ok = unlocked(i), heard = p.said ? T(TEXT.heard, p.said, p.honest) : p.w + p.l ? T(TEXT.heardNone) : T(TEXT.unknown);
      return `<button class="card" data-do="pick" data-v="${i}" ${ok ? '' : 'disabled'}><img src="${pic(r)}" alt=""><span><b>${fullName(r)}</b><small>${ok ? `${T(TEXT.record2, p.w, p.l)} ${heard}` : r.boss ? T(TEXT.lockedBoss) : T(TEXT.locked, fullName(RIVALS[i - 1]))}</small></span></button>`;
    }).join('')}</div><button class="plain" data-do="back">${T(TEXT.back)}</button>`, null, { pick: (v) => { closeBox(); single(+v); }, back: () => screen === 'home' ? closeBox() : goHome() }, screen === 'home');
  }
  function single(i) {
    const r = everyone()[i]; run = null; playing = 'duel ' + r.id; show('table');
    Table.open({ duel: Duel.create({ bag: [LESSON_BAG, []], rule: r.rule }), who: r, done: ({ won, line, stats }) => {
      const nx = won && RIVALS[i + 1];
      box(`<h2>${T(won ? TEXT.won : TEXT.lost)}</h2><p>${line}</p><p>${T(TEXT.statLine, stats.fooled, stats.caught)}</p><button class="main" data-go>${nx ? T(TEXT.nextRival, fullName(nx)) : T(TEXT.again)}</button>${nx ? `<button class="plain" data-do="same">${T(TEXT.again)}</button>` : ''}<button class="plain" data-do="list">${T(TEXT.list)}</button><button class="plain" data-do="home">${T(TEXT.home)}</button>`,
        () => single(nx ? i + 1 : i), { same: () => { closeBox(); single(i); }, list: openList, home: () => goHome() });
    } });
  }
  function pvp() {
    run = null; playing = '1v1'; show('table'); Analytics.send('duel_1v1');
    const kit = Duel.ITEMS.filter((x) => x !== 'DECOY').sort(() => Math.random() - 0.5).slice(0, 3); // the same three aids for both
    Table.open({ duel: Duel.create({ pvp: true, bag: [kit, kit] }), who: null, done: ({ winner, stats }) => box(`<h2>${T(TEXT.pvpWon, winner + 1)}</h2><button class="main" data-go>${T(TEXT.again)}</button><button class="plain" data-do="home">${T(TEXT.home)}</button>`, pvp, { home: () => goHome() }) });
  }

  // ---- feedback, install, first words to players of the old game ----
  function feedback() {
    box(`<h2>${T(TEXT.fbT)}</h2><p>${T(TEXT.fbP)}</p><label for="fbText">${T(TEXT.fbLabel)}</label><textarea id="fbText" rows="4" maxlength="1000"></textarea><p id="fbStatus" role="status"></p><button class="main" data-do="send">${T(TEXT.fbSend)}</button><button class="plain" data-do="close">${T(TEXT.close)}</button>`, null, {
      send: async (_, el) => { const v = $('fbText').value.trim(); if (v.length < 3) { $('fbStatus').textContent = T(TEXT.fbShort); return; } el.disabled = true; const r = await Feedback.send(v); if (!$('fbStatus')) return; el.disabled = false; $('fbStatus').textContent = T(r === 'sent' ? TEXT.fbSent : r === 'wait' ? TEXT.fbWait : TEXT.fbFail); if (r === 'sent') $('fbText').value = ''; }
    }, true); $('fbText').focus();
  }
  async function install() { if (await Install.ask()) return home(); box(`<h2>${T(TEXT.inT)}</h2><p>${T(TEXT[Install.steps(navigator.userAgent, navigator.maxTouchPoints)])}</p><button class="main" data-do="close">${T(TEXT.ok)}</button>`, null, {}, true); }
  function oldPlayer() {
    try { if (store.get('told') || !Object.keys(localStorage).some((k) => k.startsWith('circuit_breaker_save'))) return; } catch { return; }
    store.set('told', true); box(`<h2>${T(TEXT.sub)}</h2><p>${T(TEXT.changed)}</p><button class="main" data-do="close">${T(TEXT.ok)}</button>`, null, {}, true);
  }

  function start() {
    Lang.init(); Sound.on = store.get('sound', true) !== false;
    if (history.state && history.state.in) history.replaceState(null, '');
    home(); oldPlayer();
    const mode = new URLSearchParams(location.search).get('mode'); // home screen shortcuts, also the ones the old game made
    if (mode) { history.replaceState(null, '', location.pathname); if (mode === '1v1') pvp(); else if (mode === 'daily' && lessonsDone()) daily(); else if (mode === 'climb' && lessonsDone()) { if (savedRun()) resume(); else newClimb(); } }
  }
  return { start, box, closeBox, goHome, where, get run() { return run; }, get screen() { return screen; } };
})();
App.start();
