// CircuitBreaker: everything around the table. Home, the night, the Daily, the lamps page, two players, dialogs.
'use strict';
const App = (() => {
  let screen = 'home', playing = '', run = null, handlers = null;
  const bank = () => store.get('bank', { coins: 0, own: [] }); // what you walked away with and have not spent, and what you bought
  const best = () => store.get('top', { pot: 0, won: false }), today = () => Run.dayKey(), dayLog = () => { const l = store.get('dday', {}); return l.day === today() ? l : { day: today(), score: null }; };
  const slot = (r) => r.arc ? 'siege' : r.day ? 'dailyrun' : 'night', keep = (r) => store.set(slot(r), r), saved = (k) => { const r = store.get(k); return r && r.v === 3 && r.step !== 'over' ? r : null; };
  // Days in a row with a scored Daily. It is alive while the last one was today or the day before.
  const before = (day) => { const [y, m, d] = day.split('-').map(Number); return Run.dayKey(new Date(y, m - 1, d - 1)); }, streak = () => { const s = store.get('streak'); return s && [today(), before(today())].includes(s.day) ? s.n : 0; };
  // What a lamp has told you so far, oldest first. `t` counts the nights in which it went out.
  const tales = (id) => { const p = Table.notes[id] || {}; return rivalById(id).tale.slice(0, p.t || (p.w ? 1 : 0)); };
  const lastTale = (id) => { const w = rivalById(id), t = Table.notes[id]?.t || 1; return w.tale[(t - 1) % w.tale.length]; };
  const starry = (n, high, after) => { const r = Run.luck(7); return Array.from({ length: n }, (_, i) => `<i style="left:${(r() * 100).toFixed(1)}%;top:${(r() * high).toFixed(1)}%;scale:${(0.4 + r() * 0.9).toFixed(2)};animation-delay:${(after + i * 0.06 * after).toFixed(2)}s"></i>`).join(''); };
  const learned = () => store.get('learned', false), num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, Lang.code === 'el' ? '.' : ',');
  const where = () => `${screen} ${playing}${run ? ` table ${run.at + 1}` : ''}`;
  const btn = (k, t, sub = '', cls = '') => `<button class="${cls}" data-do="${k}"><b>${T(t)}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;

  function show(name) {
    screen = name; for (const id of ['home', 'path', 'table']) $(id).hidden = id !== name; scrollTo(0, 0);
    if (name !== 'home' && !(history.state && history.state.in)) { try { history.pushState({ in: true }, ''); } catch { /* an embedded page without history */ } }
  }
  addEventListener('popstate', () => { if (screen === 'home') return; if (!online()) return goHome(false); try { history.pushState({ in: true }, ''); } catch { /* an embedded page without history */ } leave(); }); // the phone's back button; a night is saved after every move
  // Leaving ends a duel with a friend for both, so it asks first.
  const online = () => Boolean(Net.room && Net.room.playing && Table.duel.phase !== 'over');
  function leave() {
    if (!online()) return goHome();
    box(`<h2>${T(TEXT.goT)}</h2><p>${T(TEXT.goP)}</p><button class="main" data-do="close">${T(TEXT.goNo)}</button><button class="plain" data-do="home">${T(TEXT.goYes)}</button>`, null, { home: () => goHome() }, true);
  }
  // CAGE's key opens ARC's night.
  const keyed = () => best().won || Boolean(Table.notes.CAGE?.w), held = () => store.get('siegetop', { at: 0, city: 0 });
  function goHome(pop = true) { Table.close(); Net.close(); closeBox(); run = null; playing = ''; if (pop && history.state && history.state.in) { screen = 'home'; history.back(); } home(); }
  function box(html, go, more = {}, closable = false) { const b = $('box'); handlers = { go, ...more, closable }; b.innerHTML = html; if (!b.open) b.showModal(); b.scrollTop = 0; const f = b.querySelector('.main') || b.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  function closeBox() { handlers = null; if ($('box').open) $('box').close(); }
  $('box').addEventListener('cancel', (e) => { e.preventDefault(); if (handlers && handlers.closable) { if (handlers.back) handlers.back(); else closeBox(); } });
  // A second press of Esc or of the phone's back button closes a dialog without asking: one that must be answered comes back.
  $('box').addEventListener('close', () => { if (!handlers || $('box').open) return; if (!handlers.closable) $('box').showModal(); else if (handlers.back) handlers.back(); else handlers = null; });
  $('box').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || !handlers) return; const h = handlers, k = b.dataset; Sound.start(); Sound.tick();
    if ('go' in k) { closeBox(); h.go(); } else if (k.do === 'close') closeBox(); else if (h[k.do]) h[k.do](k.v, b);
  };
  const keysP = () => document.documentElement.classList.contains('keys') ? `<p>${T(TEXT.keysP)}</p>` : '';
  const homeBtn = () => `<button class="plain" data-do="home">${T(TEXT.home)}</button>`;

  function home() {
    show('home'); document.title = `CIRCUIT BREAKER v${APP_VERSION}`; const r = saved('night'), log = dayLog(), top = best(); if (r) Scene.soon(r.id);
    $('home').innerHTML = `<div class="hero${top.won ? ' stars' : ''}" aria-hidden="true">${Table.room('FLICK')}${top.won ? starry(45, 70, 0) : ''}<img class="l" src="${Table.art('VERA', top.won ? 'rest' : 'calm')}" alt=""><img class="r" src="${Table.art('AMPER', top.won ? 'rest' : 'calm')}" alt=""><img class="c" src="${Table.art('FLICK', 'sly')}" alt=""></div><h1>Circuit Breaker</h1><p class="pitch">${T(TEXT.tag)}</p>
      <nav>${!learned() && !r ? btn('night', TEXT.play, T(TEXT.playSub), 'main') : r ? btn('cont', TEXT.cont, T(TEXT.contSub, r.at + 1, num(Run.score(r))), 'main') + btn('night', TEXT.night) : btn('night', TEXT.night, T(TEXT.nightSub), 'main')}
      <div class="pair">${btn('online', TEXT.online, T(TEXT.onlineSub))}${btn('pvp', TEXT.pvp, T(TEXT.pvpSub))}${btn('daily', TEXT.daily, [log.score === null ? streak() > 1 ? '' : T(TEXT.dailySub) : T(TEXT.dailyDone, log.score), streak() > 1 ? T(TEXT.streak, streak()) : ''].filter(Boolean).join(' · '))}${btn('list', TEXT.list, T(TEXT.listSub))}</div>${learned() || bank().coins ? `<div class="${keyed() ? 'pair' : 'one'}">${btn('shop', TEXT.shop, T(TEXT.shopSub, num(bank().coins), top.pot && !keyed() ? num(top.pot) : ''))}${keyed() ? btn('arc', TEXT.arc, T(TEXT.arcSub, saved('siege') ? saved('siege').at + 1 : 0, held().at)) : ''}</div>` : ''}</nav>
      <div class="foot">${[['how', TEXT.how], ['settings', TEXT.set], ['lang', TEXT.other], ['feedback', TEXT.fb], ...(Keys.can() ? [['full', TEXT.full]] : []), ...(Install.installed() ? [] : [['install', TEXT.install]])].map(([k, t]) => `<button class="plain" data-do="${k}">${T(t)}</button>`).join('')}</div><p class="tiny">v${APP_VERSION} · ${T(TEXT.aiNote)}</p>`;
  }
  $('home').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; Sound.start(); Sound.tick();
    ({ night: () => saved('night') ? box(`<h2>${T(TEXT.eraseT)}</h2><p>${T(TEXT.eraseP)}</p><button class="main" data-go>${T(TEXT.erase)}</button><button class="plain" data-do="close">${T(TEXT.back)}</button>`, newNight, {}, true) : newNight(), cont: () => { playing = 'night'; run = saved('night'); step(); }, arc: siege, daily, pvp, online: () => host(), list, shop: () => shop(), feedback, install, full: () => Keys.full(), settings: () => Settings.open(),
      how: () => box(`<h2>${T(TEXT.how)}</h2><ul>${T(TEXT.howP)}</ul>${keysP()}<button class="main" data-do="close">${T(TEXT.ok)}</button>`, null, {}, true), lang: () => { Lang.set(Lang.code === 'el' ? 'en' : 'el'); home(); } })[b.dataset.do]();
  };
  $('leave').onclick = leave;
  // Pause: the table waits while a dialog is open. Settings here leave out what would reload the page or change language mid-sentence.
  function menu() {
    box(`<h2>${T(TEXT.paused)}</h2><button class="main" data-do="close">${T(TEXT.resume)}</button><nav><button data-do="how">${T(TEXT.how)}</button><button data-do="settings">${T(TEXT.set)}</button>${Keys.can() ? `<button data-do="full">${T(TEXT.full)}</button>` : ''}</nav>${homeBtn()}`, null, {
      how: () => box(`<h2>${T(TEXT.how)}</h2>${run && run.arc ? `<p>${T(TEXT.arcP)[1]}</p><p>${T(TEXT.wary)}</p><p>${Run.rival(run).name}: ${T(TEXT.reads[run.id])}</p>` : ''}<ul>${T(TEXT.howP)}</ul>${keysP()}<button class="main" data-do="back">${T(TEXT.back)}</button>`, null, { back: menu }, true),
      settings: () => Settings.open('', menu), full: () => Keys.full(), home: leave }, true);
  }
  $('menu').onclick = () => { Sound.start(); Sound.tick(); menu(); };

  // ---- the night and the Daily ----
  function newNight() {
    const start = (hard) => { run = Run.create({ hard, first: !learned(), own: bank().own }); playing = 'night'; keep(run); Analytics.send('night_start'); if (learned()) step(); else { Run.sit(run); keep(run); step(); } };
    if (!best().won) return start(0);
    box(`<h2>${T(TEXT.night)}</h2><nav>${btn('go', TEXT.normal, '', 'main').replace('data-do="go"', 'data-go')}${btn('hard', TEXT.hard, T(TEXT.hardSub))}</nav><button class="plain" data-do="close">${T(TEXT.back)}</button>`, () => start(0), { hard: () => { closeBox(); start(1); } }, true);
  }
  function daily() {
    const log = dayLog(); playing = 'daily'; run = saved('dailyrun'); if (run && run.day !== today()) run = null;
    if (!run) { run = Run.create({ day: today() }); run.practice = log.score !== null || Boolean(log.begun); if (!run.practice) { store.set('dday', { ...log, begun: true }); Analytics.send('daily_start'); } keep(run); }
    step();
  }
  function siege() {
    playing = 'arc'; run = saved('siege'); if (!run) { run = Run.create({ arc: true }); keep(run); Analytics.send('arc_start'); }
    step();
  }
  function step() {
    if (run.step === 'over') return over();
    if (run.step !== 'duel') return path();
    const r = run; show('table');
    Table.open({ duel: run.duel, who: Run.rival(run), lesson: !learned() && !run.day && run.at === 0, save: () => { if (run === r) keep(run); }, dark: run.arc ? 1 - run.city / Run.ARC.CITY : run.at / Run.plan(run).length * 0.8, done: () => {
      if (run !== r) return; const w = Run.rival(run); if (!run.day && !run.arc) store.set('learned', true); /* the Daily does not teach: the first night still must */ Table.close(); Run.settle(run); keep(run); if (!run.day && run.over !== 'lost' && (!run.arc || w.id === 'NYX')) { const p = Table.notes[w.id]; p.t = (p.t || 0) + 1; store.set('notes', Table.notes); }
      if (run.over === 'lost' && !run.day && !run.arc) Analytics.send(`night_end_${run.at + 1}`); if (w.boss && run.over !== 'lost') Analytics.once('boss_' + w.id.toLowerCase()); step();
    } });
  }
  const lit = (id) => Boolean(run.spared && run.spared.includes(id)); // you let this one stay lit
  const trail = () => `<ol class="trail">${Run.plan(run).map((p, i) => { const boss = p.pool.every((id) => rivalById(id).boss), id = run.beat[i]; return `<li class="${i === run.at ? 'now' : ''}${boss ? ' boss' : ''}">${id ? `<img src="${Table.art(id, lit(id) ? 'calm' : 'rest')}" alt="${id}">` : i + 1}</li>`; }).join('')}</ol>`;
  const kept = () => run.perks.length ? `<h3>${T(TEXT.kept)}</h3><ul class="notes">${run.perks.map((p) => `<li><b>${T(TEXT.perks[p][0])}</b> ${T(TEXT.perks[p][1])}</li>`).join('')}</ul>` : '';
  // The city: seven districts, lit or dark. Above a dark one there is a star.
  const cityRow = () => `<p class="city" role="img" aria-label="${T(TEXT.districts, run.city)}">${Array.from({ length: 7 }, (_, i) => `<i class="${i < run.city ? 'on' : ''}"></i>`).join('')}</p><p class="stat">${T(TEXT.arcLives, run.hp)} · ${T(TEXT.hold, run.hold, run.hold)}<br>${T(TEXT.districts, run.city)}</p>`;
  const arcCard = (p) => TEXT.arcCards[p] ? TEXT.arcCards[p].map((x) => T(x)) : [T(TEXT.aids[p][0]), T(TEXT.arcAid, T(TEXT.aids[p][1]))];
  const lately = () => `<div class="face gone${lit(run.beat.at(-1)) ? '' : ' rest'}" aria-hidden="true">${Table.room(run.beat.at(-1))}<img src="${Table.art(run.beat.at(-1), lit(run.beat.at(-1)) ? 'calm' : 'rest')}" alt=""></div>`; // the lamp you have just put out: only on wide screens
  function arcPath(bar) {
    const w = Run.rival(run), done = run.step === 'reward'; if (!done) Scene.load(w.id);
    $('path').innerHTML = done ? `${bar}${lately()}<h2>${T(TEXT.beatT, names(rivalById(run.beat.at(-1))))}</h2>${trail()}${cityRow()}<h3>${T(run.offer.includes('DARK') ? TEXT.arcLow : TEXT.arcTake)}</h3><div class="cards">${run.offer.map((p, i) => `<button class="card text" data-do="take" data-v="${i}"><b>${arcCard(p)[0]}</b><small>${arcCard(p)[1]}</small></button>`).join('')}</div>`
      : `${bar}<h2>${T(TEXT.tableT, run.at + 1, 7)}</h2>${trail()}${run.at ? cityRow() : T(TEXT.arcP).map((x) => `<p class="law">${x}</p>`).join('')}<div class="face siege${run.at ? '' : ' first'}${w.boss ? ' boss' : ''}">${Table.room(w.id)}<img src="${Table.art(w.id)}" alt=""><div><h1>${w.name}</h1><p>${T(w.tag)}</p></div></div><p class="law">${T(TEXT.reads[w.id])}</p>${run.at ? `<p class="law">${Table.watch(w)}</p>` : ''}<button class="main" data-do="sit">${T(TEXT.sit)}</button>`;
  }
  function arcOver() {
    const r = run, won = r.over === 'won', b = held(), w = Run.rival(r), gain = Run.score(r), money = bank(), extra = [won ? T(TEXT.arcWonP, r.city) : w.id === 'NYX' ? T(TEXT.arcNight) : T(TEXT.arcHeld, r.at)];
    if (won) { extra.push(quote(T(lastTale('NYX'))), T(TEXT.districts, r.city)); Analytics.send('arc_won'); } else extra.push(`${w.name}: ${T(TEXT.meant, w.sign, w.mean)}`); // GLINT too: you lost, but you learn why
    if (r.at > b.at || r.at === b.at && won && r.city > b.city) { store.set('siegetop', { at: r.at, city: won ? r.city : 0 }); if (r.at) extra.push(T(TEXT.newBest)); }
    if (gain) { money.coins += gain; store.set('bank', money); extra.push(T(TEXT.banked, num(money.coins))); }
    store.set('siege', null);
    box(`<h2>${won ? T(TEXT.arcWon) : T(TEXT.arcLost, names(w))}</h2>${extra.map((x) => `<p>${x}</p>`).join('')}<button class="main" data-go>${T(TEXT.again)}</button>${r.at ? `<button class="plain" data-do="share">${T(TEXT.share)}</button>` : ''}${homeBtn()}`, siege, { home: () => goHome(), share: (_, el) => share(T(TEXT.shareArc, r.at, r.city, won), 'https://ghostofslayer.github.io/CircuitBreaker/', el) });
  }
  function path() {
    show('path'); const n = Run.plan(run).length, now = num(Run.score(run)), bar = `<div class="top"><button class="plain" data-do="home">${T(TEXT.home)}</button></div>`;
    if (run.arc) return arcPath(bar);
    if (run.step === 'reward') {
      const w = names(rivalById(run.beat.at(-1)));
      $('path').innerHTML = `${bar}${lately()}<h2>${lit(run.beat.at(-1)) ? T(TEXT.sparedT, rivalById(run.beat.at(-1))) : T(TEXT.beatT, w)}</h2>${trail()}${run.day ? '' : `${run.at === 1 && (Table.notes.DIM?.t || 1) === 1 ? `<p>${T(TEXT.city)}</p>` : ''}<p class="tale">${quote(T(lastTale(run.beat.at(-1))))}</p>${run.beat.at(-1) === 'CAGE' && (Table.notes.CAGE?.t || 1) === 1 ? `<p>${T(TEXT.arcKey)}</p>` : ''}`}${run.day ? `<p>${T(TEXT.pick)}</p>` : `<div class="pot"><small>${T(TEXT.potNow)}</small><b>${now}</b></div>`}
        ${run.day ? '' : `<h3>${T(run.offer.length === 1 && lit(run.beat.at(-1)) ? TEXT.stayOne : TEXT.stay)}</h3>`}<div class="cards">${run.offer.filter(Boolean).map((p, i) => `<button class="card text" data-do="take" data-v="${i}"><b>${T(TEXT.perks[p][0])}</b><small>${T(TEXT.perks[p][1])}</small></button>`).join('')}</div>${run.day ? '' : `<p class="risk">${T(TEXT.staySub, num(Run.worth(run, run.at + 1)))}</p><button class="main" data-do="leave">${T(TEXT.leave, now)}<small>${T(TEXT.leaveSub)}</small></button>`}${kept()}`;
      return;
    }
    Scene.load(run.id); // the pictures of the next table come while you read
    const w = Run.rival(run), ev = Run.event(run), rare = TEXT.events[ev];
    $('path').innerHTML = `${bar}<h2>${T(TEXT.tableT, run.at + 1, n)}</h2>${trail()}<div class="face${w.boss ? ' boss' : ''}">${Table.room(w.id)}<img src="${Table.art(w.id)}" alt=""><div><h1>${w.name}</h1><p>${T(w.tag)}</p></div></div>${w.law ? `<p class="law">${T(w.law)}</p>` : run.signs && !run.at ? `<p class="law">${T(TEXT.newSigns)}</p>` : ''}${Table.watch(w) ? `<p class="law">${Table.watch(w)}</p>` : ''}${rare ? `<p class="rare"><b>${T(rare)[0]}</b> ${T(rare)[1]}</p>` : ''}${ev === 'DOUBLE' ? `<button data-do="bet">${T(TEXT.betYes)}</button>` : ''}<button class="main" data-do="sit">${T(ev === 'DOUBLE' ? TEXT.betNo : TEXT.sit)}</button>${kept()}`;
  }
  $('path').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset; Sound.start(); Sound.tick();
    if (k.do === 'home') return goHome(); if (k.do === 'ended') return ended(); if (k.do === 'sit' || k.do === 'bet') Run.sit(run, k.do === 'bet'); if (k.do === 'take') { Run.take(run, +k.v); Sound.use(); } if (k.do === 'leave') { Run.leave(run); Sound.end(true); Analytics.send('night_leave'); } keep(run); step();
  };
  // The last lamp is out: the city goes dark, and the stars come out. Everything won is already saved.
  let ended = () => {};
  function ending(go) {
    ended = go; show('path');
    $('path').innerHTML = `<div class="end stars"><img src="./assets/ui/end.webp?v=${APP_VERSION}" alt=""><h2>${T(TEXT.endT)}</h2><p class="tale">${quote(T(lastTale('ARC')))}</p>${T(TEXT.endP).map((x) => `<p>${x}</p>`).join('')}<button class="main" data-do="ended">${T(TEXT.endGo)}</button></div>`;
  }
  function over() {
    if (run.arc) return arcOver();
    const r = run, score = Run.score(r), b = best(); let title, extra = [];
    if (r.day) { title = T(TEXT.dailyT); if (r.practice) extra.push(T(TEXT.practice)); else { store.set('dday', { day: r.day, score, begun: true }); const s = store.get('streak'), n = s && s.day === before(r.day) ? s.n + 1 : 1; store.set('streak', { day: r.day, n }); if (n > 1) extra.push(T(TEXT.streak, n)); } }
    else {
      title = r.over === 'won' ? T(TEXT.won) : r.over === 'left' ? T(TEXT.left, num(score)) : T(TEXT.out, r.at + 1); if (r.over !== 'won') extra.push(T(TEXT.stillOn[r.over === 'left' || r.at < 2 ? 0 : r.at < 5 ? 1 : 2])); if (r.over === 'lost' && r.at) extra.push(T(TEXT.lostPot, num(Run.worth(r))));
      if (score > b.pot) extra.push(T(TEXT.newBest)); if (r.over === 'won') { Analytics.send('night_won'); if (!b.won) extra.push(T(TEXT.hardOn)); } store.set('top', { pot: Math.max(b.pot, score), won: b.won || r.over === 'won' });
    }
    if (r.over === 'lost') { const w = Run.rival(r); if (w.sign !== 'pair') extra.unshift(`${w.name}: ${T(TEXT.meant, w.sign, w.mean)}`); } // you lost, but you learn what you were looking at
    const gain = r.practice ? 0 : score, money = bank(); if (gain) { money.coins += gain; store.set('bank', money); extra.push(T(TEXT.banked, num(money.coins))); }
    store.set(slot(r), null); const marks = Run.plan(r).map((_, i) => i < r.at ? '💡' : '✖').join(''), text = r.day ? T(TEXT.shareDaily, r.day, score, marks) : T(TEXT.shareNight, num(score), r.over === 'won');
    // The Daily ends with a picture to send: who went out and who stayed lit, never why.
    const met = [...r.beat, ...(r.over === 'lost' ? [r.id] : [])], card = r.day && !r.practice ? Card.draw({ day: r.day, score, streak: streak(), lamps: Run.plan(r).map((_, i) => met[i] ? { id: met[i], off: i < r.at } : null) }).then(async (c) => { const f = await Card.file(c, r.day), i = $('card'); if (i) { i.src = c.toDataURL('image/jpeg', 0.8); i.hidden = false; } return f; }).catch(() => null) : null;
    const result = () => box(`<h2>${title}</h2>${card ? `<img id="card" alt="${T(TEXT.points, score)}" hidden>` : ''}${r.day ? `<p class="score${card ? ' small' : ''}">${T(TEXT.points, score)}</p>` : r.over !== 'won' ? '' : `<p class="score">${num(score)}</p>`}${extra.map((x) => `<p>${x}</p>`).join('')}<button class="main" data-go>${T(TEXT.again)}</button>${gain ? `<nav><button data-do="shop">${T(TEXT.shop)}</button></nav>` : ''}${r.practice || r.over === 'lost' && !r.day ? '' : `${card ? `<nav><button data-do="picture">${T(TEXT.cardSend)}</button></nav>` : ''}<button class="plain" data-do="share">${T(TEXT.share)}</button>`}${homeBtn()}`, () => r.day ? daily() : newNight(), { home: () => goHome(), shop: () => shop(), picture: async (_, el) => { const f = await card; if (!f) return share(text, 'https://ghostofslayer.github.io/CircuitBreaker/', el); if (await Card.send(f, `${text}\nhttps://ghostofslayer.github.io/CircuitBreaker/`) === 'saved') el.textContent = T(TEXT.cardSaved); }, share: (_, el) => share(text, 'https://ghostofslayer.github.io/CircuitBreaker/', el) });
    if (r.over === 'won' && !r.day) ending(result); else result();
  }
  async function share(text, url, el) {
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); el.textContent = T(TEXT.copied); } catch { /* the link is on screen */ }
  }

  // ---- the shop ----
  function shop() {
    const b = bank();
    box(`<h2>${T(TEXT.shop)}</h2><p>${T(TEXT.shopP)}</p><p class="score small">${T(TEXT.have, num(b.coins))}</p><div class="cards">${Object.entries(Run.SHOP).map(([id, price]) => { const own = b.own.includes(id); return `<button class="card text" data-do="buy" data-v="${id}" ${own || b.coins < price ? 'disabled' : ''}><b>${T(TEXT.perks[id][0])}<i>${own ? T(TEXT.owned) : num(price)}</i></b><small>${T(TEXT.perks[id][1])}</small></button>`; }).join('')}</div><button class="plain" data-do="back">${T(TEXT.home)}</button>`, null, {
      buy: (id) => { const now = bank(); if (now.own.includes(id) || now.coins < Run.SHOP[id]) return; now.coins -= Run.SHOP[id]; now.own.push(id); store.set('bank', now); Sound.use(); shop(); }, back: () => goHome() }, true);
  }

  // ---- single lamps ----
  const all = () => [...RIVALS, ...BOSSES, ...(Table.notes.NYX ? [GUEST] : [])];
  function list() {
    box(`<h2>${T(TEXT.list)}</h2><div class="cards">${all().map((w, i) => { const p = Table.notes[w.id], met = Boolean(p); return `<button class="card" data-do="pick" data-v="${i}" ${met && w !== GUEST ? '' : 'disabled'}><img src="${Table.art(w.id, met ? 'calm' : 'off')}" alt=""><span><b>${met ? w.name : '???'}</b><small>${met ? `${T(TEXT.record, p.w, p.l)} ${w.law && w !== GUEST ? T(w.law) : ''}${tales(w.id).map((x) => `<br><i>${quote(T(x))}</i>`).join('')}` : T(TEXT.locked)}</small></span></button>`; }).join('')}</div><button class="plain" data-do="back">${T(TEXT.back)}</button>`, null, { pick: (i) => { closeBox(); single(all()[i]); }, back: () => goHome() }, true);
  }
  function single(lamp) {
    const w = Run.dress(lamp, Run.deal(Math.random() * 2 ** 32 >>> 0));
    run = null; playing = 'duel ' + w.id; show('table');
    Table.open({ duel: Duel.create({ floor: w.floor, rule: w.rule }), who: w, done: ({ won }) => box(`<h2>${won ? T(TEXT.duelWon, names(w)) : T(TEXT.duelLost)}</h2><p>${w.sign === 'pair' ? '' : T(TEXT.meant, w.sign, w.mean)}</p><p class="pre">${Table.noteLine()}</p><button class="main" data-go>${T(TEXT.again)}</button><button class="plain" data-do="list">${T(TEXT.list)}</button>${homeBtn()}`, () => single(lamp), { list, home: () => goHome() }) });
  }
  function pvp() {
    run = null; playing = 'pvp'; show('table'); Analytics.send('duel_1v1');
    Table.open({ duel: Duel.create({ turn: 0 }), who: rivalById(['FLICK', 'VERA', 'GLINT'][Math.random() * 3 | 0]), pvp: true, done: ({ winner }) => box(`<h2>${T(TEXT.pWon, winner + 1)}</h2><button class="main" data-go>${T(TEXT.again)}</button>${homeBtn()}`, pvp, { home: () => goHome() }) });
  }

  // ---- a friend, online ----
  const lampPick = () => `<p>${T(TEXT.onLamp)}</p><div class="pickLamp">${RIVALS.map((w) => `<button data-do="lamp" data-v="${w.id}" aria-pressed="${store.get('mylamp', 'FLICK') === w.id}" aria-label="${w.name}"><img src="${Table.art(w.id)}" alt=""></button>`).join('')}</div>`;
  const lampSet = (id) => { store.set('mylamp', id); document.querySelectorAll('.pickLamp button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === id)); if (Net.room) Net.room.me.lamp = id; };
  function host() {
    const secret = Net.secret(), link = Net.link(secret); playing = 'online'; Analytics.send('online_host');
    box(`<h2>${T(TEXT.onT)}</h2><p>${T(TEXT.onP)}</p>${lampPick()}<button class="main" data-do="send">${T(TEXT.onSend)}</button><p class="link">${link}</p><p id="onState" role="status">${T(TEXT.onLink)}</p><button class="plain" data-do="stop">${T(TEXT.cancel)}</button><p class="tiny">${T(TEXT.onNote)}</p>`, null, { lamp: lampSet, send: (_, el) => share(T(TEXT.onT), link, el), stop: () => goHome() });
    meet(secret, 0);
  }
  function guest(secret) {
    playing = 'online'; box(`<h2>${T(TEXT.onJoinT)}</h2><ul>${T(TEXT.howP)}</ul>${lampPick()}<button class="main" data-do="join">${T(TEXT.onJoin)}</button><p id="onState" role="status"></p><button class="plain" data-do="stop">${T(TEXT.home)}</button><p class="tiny">${T(TEXT.onNote)}</p>`, null, { lamp: lampSet, join: (_, el) => { el.disabled = true; $('onState').textContent = T(TEXT.onLink); Analytics.send('online_join'); meet(secret, 1); }, stop: () => goHome() });
  }
  async function meet(secret, me) {
    const room = await Net.open(secret, { lamp: store.get('mylamp', 'FLICK'), v: APP_VERSION }, () => {
      const el = $('onState'); if (el && !room.them) el.textContent = T(room.up > 0 ? TEXT.onWait : TEXT.onLink);
      if (room.left) return gone(room);
      if (room.playing) { Table.message(T(room.quiet() ? TEXT.mQuiet : TEXT.mFriend)); Table.line(room.cut() ? T(TEXT.lineMine) : room.quiet() ? T(TEXT.lineTheirs) : ''); } else ready(room);
      if (room.them && !room.started) {
        room.started = true; if (room.them.v === APP_VERSION) begin(room, me); // two versions may have different rules
        else box(`<h2>${T(TEXT.onlineSub)}</h2><p>${T(TEXT.onOld)}</p><button class="main" data-go>${T(TEXT.home)}</button>`, () => goHome());
      }
    });
  }
  // After a duel: is the friend already waiting for the next one, and is the line up?
  function ready(room) { const el = $('onState'), more = document.querySelector('#box[open] [data-do=more]'); if (!room.began || !el || !more || room.left) return; const wants = room.got.slice(room.read).some((x) => x.t === 'G'); el.textContent = T(room.cut() ? TEXT.lineMine : room.quiet() ? TEXT.lineTheirs : more.disabled ? TEXT.rematchWait : wants ? TEXT.wantsMore : ['', '']); more.classList.toggle('guide', wants && !more.disabled); }
  // A duel that is already decided keeps its result; only the rematch goes.
  function gone(room) {
    if (!room.began || room.told || Net.room !== room || room.playing && Table.duel.phase === 'over') return;
    const more = document.querySelector('#box[open] [data-do=more]');
    if (more) { more.disabled = true; $('onState').textContent = T(TEXT.onLeft); return; }
    room.told = true; room.playing = false; Table.close(); box(`<h2>${T(TEXT.onLeft)}</h2><button class="main" data-go>${T(TEXT.home)}</button>`, () => goHome());
  }
  // The host's first word is the seed. Both phones then run the same duel; they take turns at hiding first.
  async function begin(room, me, round = 0) {
    room.began = true;
    if (me === 0 && !round) room.send({ t: 'S', seed: Math.random() * 2 ** 32 >>> 0 }); if (!round) room.seed = me ? (await room.next()).seed : room.log[0].seed;
    if (Net.room !== room) return; closeBox(); run = null; show('table'); room.playing = true; if (!round || Math.max(...room.score) > 1) room.score = [0, 0]; room.onCheer = (k) => Table.bubble(k);
    Table.open({ duel: Duel.create({ turn: round % 2, seed: room.seed + round * 7919 >>> 0 }), who: rivalById(room.them.lamp) || RIVALS[1], net: room, me, score: [room.score[me], room.score[1 - me]], done: ({ won, winner }) => {
      room.playing = false; room.score[winner]++; const set = Math.max(...room.score) > 1; box(`<h2>${T(set ? won ? TEXT.setWon : TEXT.setLost : won ? TEXT.onWon : TEXT.onLost)}</h2><p class="score small">${T(TEXT.scoreOf, room.score[me], room.score[1 - me])}</p><button class="main" data-do="more">${T(set ? TEXT.rematch : TEXT.nextDuel)}</button><p id="onState" role="status"></p><div class="cheers">${TEXT.cheers.map((x, i) => `<button data-do="cheer" data-v="${i}">${T(x)}</button>`).join('')}</div><p id="said" role="status"></p>${homeBtn()}`, null, { cheer: (k) => Table.cheer(+k), home: () => goHome(), more: async (_, el) => { el.disabled = true; $('onState').textContent = T(TEXT.rematchWait); room.send({ t: 'G' }); await room.next(); if (Net.room === room) begin(room, me, round + 1); } });
      if (room.left) gone(room); else ready(room);
    } });
  }

  // ---- feedback, install ----
  function feedback() {
    box(`<h2>${T(TEXT.fbT)}</h2><p>${T(TEXT.fbP)}</p><label for="fbText">${T(TEXT.fbLabel)}</label><textarea id="fbText" rows="4" maxlength="1000"></textarea><details><summary>${T(TEXT.fbSee)}</summary><pre id="fbData"></pre></details><p id="fbStatus" role="status"></p><button class="main" data-do="send">${T(TEXT.fbSend)}</button><button class="plain" data-do="close">${T(TEXT.close)}</button>`, null, {
      send: async (_, el) => { const v = $('fbText').value.trim(); if (v.length < 3) { $('fbStatus').textContent = T(TEXT.fbShort); return; } el.disabled = true; const r = await Feedback.send(v); if (!$('fbStatus')) return; el.disabled = false; $('fbStatus').textContent = T(r === 'sent' ? TEXT.fbSent : r === 'wait' ? TEXT.fbWait : TEXT.fbFail); if (r === 'sent') $('fbText').value = ''; }
    }, true); $('fbData').textContent = Feedback.details(); $('fbText').focus();
  }
  async function install() { if (await Install.ask()) return home(); box(`<h2>${T(TEXT.inT)}</h2><p>${T(TEXT[Install.steps(navigator.userAgent, navigator.maxTouchPoints)])}</p><button class="main" data-do="close">${T(TEXT.ok)}</button>`, null, {}, true); }

  function start() {
    Lang.init(); Prefs.init(); Sound.on = store.get('sound', true) !== false; if (history.state && history.state.in) history.replaceState(null, '');
    const secret = Net.asked(), mode = new URLSearchParams(location.search).get('mode'); if (secret || mode) history.replaceState(null, '', location.pathname);
    home(); new Image().src = './assets/ui/plaque.webp'; /* the plate behind every dialog and card: the first one must not wait for it */ if (secret) return guest(secret);
    let before = false; try { before = Object.keys(localStorage).some((k) => /^(circuit_breaker_save|panel-(done|book|best|run)$)/.test(k)); } catch { /* private mode */ }
    // What is new is told once, and only to someone who has played before. A new player has nothing to compare.
    const go = () => { if (mode === '1v1') pvp(); else if (mode === 'daily' && learned()) daily(); }, played = learned() || Boolean(store.get('notes')), fresh = !store.get('news20'); if (fresh) store.set('news20', true);
    if (before && !store.get('news19')) { store.set('news19', true); box(`<h2>${T(TEXT.news)}</h2><p>${T(TEXT.newsP)}</p><button class="main" data-do="close">${T(TEXT.ok)}</button>`, null, {}, true); } else if (fresh && played) box(`<h2>${T(TEXT.new20)}</h2><ul>${[...(matchMedia('(min-width:760px)').matches ? [T(TEXT.new20Pc)] : []), ...T(TEXT.new20P)].map((x) => `<li>${x}</li>`).join('')}</ul><p>${T(TEXT.new20Keep)}</p><button class="main" data-go>${T(TEXT.ok)}</button>`, go, { back: () => { closeBox(); go(); } }, true);
    else go();
  }
  addEventListener('hashchange', () => { const s = Net.asked(); if (s) { history.replaceState(null, '', location.pathname); goHome(false); guest(s); } });
  return { start, box, closeBox, goHome, where, get run() { return run; }, get screen() { return screen; } };
})();
App.start(); Keys.start();
