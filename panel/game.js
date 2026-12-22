'use strict';
{
const $ = (id) => document.getElementById(id), NAMES = ['Α', 'Β', 'Γ', 'Δ'];
const store = { get(k) { try { return localStorage.getItem('panel-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('panel-' + k, v); } catch { /* private mode */ } } };
const log = { done: +store.get('done') || 0 };
// Each duel teaches one thing: 1 = hide and guess, 2 = load, switches and bluff, 3 = everything.
const LESSONS = () => ({
  1: ['Σε ποια γραμμή το έκρυψα;', [`Κρύβεις ρεύμα σε μία γραμμή και ${rival.low} μαντεύει ποια είναι.`, '<b>Αν κάνει λάθος, το τρώει αυτός.</b> Αν τη βρει, το τρως εσύ.', 'Μετά κρύβει εκείνος και μαντεύεις εσύ.']],
  2: ['Νέο: φορτίο και μπλόφα', ['Η ράγα μαζεύει φορτίο. Όσο στέλνεις, τόσες ζωές χάνονται.', `Αντί να στείλεις, μπορείς να γυρίσεις έναν διακόπτη προς ${rival.acc}. Έτσι μαντεύει πιο δύσκολα.`, `<b>Κάθε διακόπτης γεμίζει τη ράγα κατά ${Brain.HOLD}.</b> Το φορτίο όμως το βρίσκει πρώτα ${rival.low}.`, 'Μπορείς να του πεις ψέματα για το πού το έκρυψες.']],
  3: ['Νέο: κρυφή στροφή και βοήθειες', ['Μπορείς να γυρίσεις κρυφά τη γραμμή σου. Το χτύπημα βγαίνει 1 πιο αδύναμο, αλλά δεν το περιμένει.', 'Το κάνει κι εκείνος.', 'Έχεις τρεις βοήθειες, από μία φορά την καθεμιά.']]
});
let stage = Math.min(3, log.done + 1), rival = RIVALS[0];
// Per rival: wins, losses, how many times it named a line and how many of those were true.
let book; try { book = JSON.parse(store.get('book')) || {}; } catch { book = {}; }
const page = (r) => book[r.id] || (book[r.id] = { w: 0, l: 0, said: 0, honest: 0 });
const unlocked = (i) => i === 0 || page(RIVALS[i - 1]).w > 0;
const ART = '../assets/art/';
const the = (word, i) => `${word}${i === 0 ? 'ν' : ''} ${NAMES[i]}`; // «την Α» but «τη Β»
const lives = (n) => n === 1 ? '1 ζωή' : `${n} ζωές`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let G, muted = false;

// Sound: a hum that rises with the rail, a switch clunk, and the discharge.
let ac, hum, humGain;
function audioOn() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    hum = ac.createOscillator(); humGain = ac.createGain(); const f = ac.createBiquadFilter();
    hum.type = 'sawtooth'; hum.frequency.value = 50; f.type = 'lowpass'; f.frequency.value = 320; humGain.gain.value = 0;
    hum.connect(f).connect(humGain).connect(ac.destination); hum.start();
  } catch { ac = null; }
}
function setHum(on = true) {
  if (!ac) return;
  hum.frequency.setTargetAtTime(44 + G.rail * 11, ac.currentTime, 0.15);
  humGain.gain.setTargetAtTime(on && !muted ? 0.02 + G.rail * 0.014 : 0, ac.currentTime, on ? 0.2 : 0.02);
}
function noise(len, freq, vol) {
  if (!ac || muted) return;
  const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}

function start() {
  // mask is always the player's view: bit 1 = the line points at the rival.
  const hp = stage === 1 ? 3 : Brain.HP;
  G = { mask: stage === 1 ? 3 : 1 << (Math.random() * 4 | 0), hot: -1, rail: stage === 1 ? 1 : Brain.START.rail, max: hp, hp: [hp, hp], vow: false, turn: 0, sends: 0, seen: 0, mode: 'choose', sel: -1, load: 1, secret: false, claim: -1, sent: null, ruled: -1,
    fuse: false, items: { SCAN: 1, GROUND: 1, FUSE: 1 }, trust: [3, 2], who: stage === 2 ? { ...rival, skill: 0, need: 2, secret: 0, talk: 0.6 } : rival, msg: '', say: rival.meet, habits: [0, 0, 0, 0], face: 'calm', fire: -1 };
  choose(); audioOn(); setHum();
}
const up = (i) => Boolean(G.mask >> i & 1);
const mineTurnable = () => [0, 1, 2, 3].filter((i) => !up(i));

function choose() {
  G.mode = 'choose'; G.sel = -1; G.secret = false; G.claim = -1; G.load = Math.min(2, G.rail);
  if (stage === 1) { G.mode = 'send'; G.load = 1; G.msg = 'Σειρά σου. Διάλεξε πού θα κρύψεις το ρεύμα: στην Α ή στη Β;'; return render(); }
  if (rival.habit && stage === 3) { const f = Brain.favourite(G.habits, G.hot); if (f >= 0) G.say = `«Σου αρέσει η ${NAMES[f]}.»`; }
  G.msg = G.rail >= Brain.MAX ? 'Η ράγα γέμισε. Πρέπει να στείλεις.' : G.hot >= 0 ? `Η ${NAMES[G.hot]} μόλις κάηκε και δεν παίζεται τώρα. Στέλνεις, ή γυρνάς διακόπτη και γεμίζει η ράγα;` : `Σειρά σου. Στείλε ρεύμα, ή γύρνα έναν διακόπτη προς ${rival.acc} και γέμισε τη ράγα.`;
  render();
}
const canTap = (i) => G.mode === 'turn' ? !up(i) : G.mode === 'send' ? i !== G.hot && (stage > 1 || up(i)) : G.mode === 'defend' ? stage > 1 || !up(i) : false;
function render() {
  $('panel').innerHTML = NAMES.map((n, i) => {
    const sel = G.sel === i, defending = G.mode === 'defend', turned = sel && (defending || G.secret), dir = up(i) !== turned; // the picked line is drawn the way it will point
    const d = defending ? G.sent.L : G.load - (G.secret ? 1 : 0), flow = sel || G.fire === i;
    const badge = G.fire === i ? `<span class="end">${G.dealt ? '−' + G.dealt : 'Κόπηκε'}</span>` : sel && G.mode !== 'wait' && i !== G.hot && !(defending && up(i)) ? `<span class="end">${defending ? 'Ίσως ' : ''}−${d}</span>` : '';
    const tag = G.hot === i ? 'Κάηκε' : G.ruled === i ? 'Όχι εδώ' : sel && G.secret ? 'Κρυφά' : '';
    return `<button class="line ${dir ? 'to-up' : 'to-dn'} ${canTap(i) ? 'can' : ''} ${sel ? 'sel' : ''} ${flow ? 'flow' : ''} ${G.hot === i ? 'burnt' : ''} ${G.fire === i ? 'fire' : ''} ${guiding() && G.sel < 0 && canTap(i) ? 'guide' : ''}" data-i="${i}" ${canTap(i) ? '' : 'disabled'} aria-pressed="${sel}" aria-label="Γραμμή ${n}, δείχνει ${up(i) ? `${rival.acc}` : 'εσένα'}"><span class="wire up"></span><span class="wire dn"></span><span class="lever"></span><span class="lab">${n}</span>${badge}${tag ? `<span class="tag">${tag}</span>` : ''}</button>`;
  }).join('');
  $('rail').hidden = stage === 1;
  $('cells').innerHTML = [1, 2, 3, 4, 5].map((k) => `<i class="${k <= G.rail ? 'on' : G.mode === 'turn' && k <= G.rail + Brain.HOLD ? 'soon' : ''}"></i>`).join(''); $('cells').className = G.rail >= 5 ? 'full' : ''; $('railN').textContent = `${G.rail}/5`;
  [0, 1].forEach((s) => { const h = Math.max(0, G.hp[s]); $('hp' + s).innerHTML = (s ? '' : 'Εσύ ') + Array.from({ length: G.max }, (_, k) => `<i class="${k < h ? '' : 'off'}"></i>`).join('') + ` ${lives(h)}${!s && G.fuse ? ' · Ασφάλεια' : ''}`; });
  $('say').textContent = G.say; $('msg').textContent = G.msg; $('face').src = `${ART}${rival.id}-${G.face}.webp`; $('name').textContent = rival.name; $('tag').textContent = rival.tag;
  $('face').style.setProperty('--lit', 0.4 + 0.2 * [0, 1, 2, 3].filter(up).length);
  controls(); items();
}
// The first send and the first guess of the first duel are hand-held.
const guiding = () => stage === 1 && G.seen < 2;
function controls() {
  const c = $('controls'), press = (v) => `aria-pressed="${v}"`;
  if (G.mode === 'choose') c.innerHTML = `<div class="row"><button data-do="turn" ${G.rail >= 5 ? 'disabled' : ''}>Γύρνα διακόπτη<small>Ράγα +${Math.min(Brain.HOLD, Brain.MAX - G.rail)}</small></button><button data-do="send" style="background:var(--hot);color:#1c0500">Στείλε ρεύμα</button></div>`;
  else if (G.mode === 'next') c.innerHTML = '<button class="main guide" data-do="next">Συνέχεια</button>';
  else if (G.mode === 'send' && stage === 1) c.innerHTML = `<button class="main ${guiding() && G.sel >= 0 ? 'guide' : ''}" data-do="fire" ${G.sel < 0 ? 'disabled' : ''}>Στείλε το ρεύμα</button>`;
  else if (G.mode === 'turn') c.innerHTML = '<div class="row"><button data-do="choose">Πίσω</button></div>';
  else if (G.mode === 'send') {
    const L = Math.min(3, G.rail);
    c.innerHTML = `<div class="row"><span>Φορτίο</span>${[1, 2, 3].map((k) => `<button data-load="${k}" ${press(G.load === k)} ${k > L ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    ${stage < 3 ? '' : `<div class="row"><span>Κρυφά</span><button data-do="secret" ${press(G.secret)} ${G.load < 2 || G.sel < 0 ? 'disabled' : ''}>Γύρνα τη γραμμή (−1)</button></div>`}
    <div class="row"><span>Του λες</span><button data-claim="-1" ${press(G.claim < 0)}>Σιωπή</button>${NAMES.map((n, i) => `<button data-claim="${i}" ${press(G.claim === i)} ${i === G.hot ? 'disabled' : ''}>${n}</button>`).join('')}</div>
    <div class="row"><button data-do="choose">Πίσω</button><button class="main" style="flex:2" data-do="fire" ${G.sel < 0 ? 'disabled' : ''}>Στείλε</button></div>`;
  } else if (G.mode === 'defend') c.innerHTML = `<button class="main ${guiding() && G.sel >= 0 ? 'guide' : ''}" data-do="answer" ${stage === 1 && G.sel < 0 ? 'disabled' : ''}>${G.sel < 0 ? stage === 1 ? 'Διάλεξε γραμμή' : 'Μη γυρίσεις καμία' : `Γύρνα ${the('τη', G.sel)}`}</button>`;
  else c.innerHTML = '';
}
function items() {
  const can = { SCAN: G.mode === 'defend' && G.ruled < 0, GROUND: G.mode === 'choose' && G.rail > 1, FUSE: ['choose', 'defend'].includes(G.mode) && !G.fuse };
  const sub = { SCAN: 'Δείχνει μία γραμμή που δεν έχει ρεύμα', GROUND: 'Αδειάζει τη ράγα ως το 1', FUSE: 'Κόβει το επόμενο χτύπημα' }, label = { SCAN: 'Ανιχνευτής', GROUND: 'Γείωση', FUSE: 'Ασφάλεια' };
  $('items').hidden = stage < 3 || !['choose', 'defend'].includes(G.mode); $('items').innerHTML = Object.keys(sub).map((k) => `<button data-item="${k}" ${can[k] && G.items[k] ? '' : 'disabled'}>${label[k]}${G.items[k] ? '' : ' ✓'}<small>${sub[k]}</small></button>`).join('');
}
const percent = (x) => Math.round(100 * x) + '%';
// The calculator says its real odds for the exact send you are holding, so you can compare before you fire.
function sayOdds() {
  if (!rival.odds || stage < 3 || G.mode !== 'send') return;
  G.say = G.sel < 0 ? '«Σου λέω το ρίσκο.»' : `«Από ${the('τη', G.sel)}: ρίσκο ${percent(Brain.risk(G.mask, G.hot, G.rail, G.hp[0], G.hp[1], G.load, G.sel, G.secret))}.»`;
}
function sendHint() {
  if (G.sel < 0) return 'Διάλεξε πού θα κρύψεις το ρεύμα. Ο αντίπαλος δεν βλέπει.';
  const n = NAMES[G.sel], d = G.load - (G.secret ? 1 : 0);
  if (up(G.sel) !== G.secret) return `Αν δεν τη βρει, ${rival.low} χάνει ${lives(d)}. Αν τη βρει, τις χάνεις εσύ.`.replace('τις χάνεις', d === 1 ? 'τη χάνεις' : 'τις χάνεις');
  return `Προσοχή: η ${n} ${G.secret ? 'θα δείχνει' : 'δείχνει'} εσένα και θα χάσεις ${lives(d)}.`;
}

// A line that already points at the rival can only hide a secret turn, so say what turning it really does.
function defendHint() {
  const i = G.sel, L = G.sent.L;
  if (i < 0) return `Έκρυψε ${L}. Βρες τη γραμμή και γύρνα την προς ${rival.acc}.`;
  if (i === G.hot) return `Η ${NAMES[i]} κάηκε, το ρεύμα δεν περνά από εκεί τώρα.`;
  if (!up(i)) return `Αν το ρεύμα είναι εδώ, το τρώει ${rival.low}. Αν όχι, το τρως εσύ.`;
  return L > 1 && stage === 3 ? `Η ${NAMES[i]} δείχνει ήδη ${rival.acc}. Τη γυρνάς μόνο αν πιστεύεις ότι την έχει γυρίσει κρυφά.` : `Η ${NAMES[i]} δείχνει ήδη ${rival.acc}. Αν τη γυρίσεις, θα δείχνει εσένα.`;
}

function endTurn(hot) { G.hot = stage === 1 ? -1 : hot; if (stage === 1) { G.mask = 3; G.rail = 0; } G.turn = 1 - G.turn; G.rail = Math.min(Brain.MAX, G.rail + (hot < 0 ? Brain.HOLD : Brain.SENT)); G.sel = -1; G.ruled = -1; G.sent = null; setHum(); if (G.turn === 0) choose(); else rivalTurn(); }

async function rivalTurn() {
  const g = G; G.mode = 'wait'; G.msg = stage === 1 ? `Τώρα κρύβει ${rival.low}.` : `${rival.nom} σκέφτεται.`;
  const strike = G.vow && Brain.canStrike(15 ^ G.mask, G.hot, G.rail);
  if (G.vow && !strike) { G.say = `«${rival.warn[2]}»`; G.face = 'hurt'; }
  render(); await wait(1200); if (g !== G) return;
  const a = stage === 1 ? { type: 'send', L: 1, line: Math.random() < 0.5 ? 2 : 3, secret: false } : Brain.act(15 ^ G.mask, G.hot, G.rail, G.hp[1], G.hp[0], G.who, strike); G.vow = false;
  if (a.type === 'hold') {
    if (a.flip >= 0) { G.mask &= ~(1 << a.flip); noise(0.09, 900, 0.5); }
    G.msg = a.flip >= 0 ? `Γύρισε ${the('τη', a.flip)} προς εσένα. Η ράγα γεμίζει.` : 'Περιμένει και η ράγα γεμίζει.'; G.say = ''; G.face = 'calm';
    if (rival.warn && stage === 3) { G.vow = true; G.say = `«${rival.warn[0]}»`; G.face = 'smirk'; }
    render(); await wait(1200); if (g === G) endTurn(-1); return;
  }
  const c = stage === 1 ? -1 : Brain.call(a.line, G.hot, G.who, G.trust[0] / (G.trust[0] + G.trust[1]));
  if (c >= 0) { page(rival).said++; if (c === a.line) page(rival).honest++; store.set('book', JSON.stringify(book)); } G.sent = { ...a, by: 1, claim: c, strike }; G.mode = 'defend';
  G.say = c >= 0 ? `«Είναι ${the('στη', c)}.» Αλήθεια;` : stage === 1 ? '«Πού είναι;»' : strike ? `«${rival.warn[1]}»` : rival.odds ? `«Υπολογίζω ${percent(Brain.found(15 ^ G.mask, G.hot, G.rail, G.hp[1], G.hp[0], a.L))} να με βρεις.»` : '«…»'; G.face = 'smirk';
  G.msg = stage === 1 ? 'Μάντεψε: είναι στη Γ ή στη Δ; Αν τη βρεις, γυρίζει πάνω του.' : `Έκρυψε ${a.L}. Βρες τη γραμμή και γύρνα την προς ${rival.acc}.`; render();
}
async function fire(flip) {
  const g = G, s = G.sent, mine = s.by === 0; G.mode = 'wait'; G.sel = -1; G.ruled = -1;
  if (flip >= 0) { G.mask ^= 1 << flip; noise(0.09, 900, 0.5); }
  G.msg = mine ? (flip >= 0 ? `${rival.nom} μαντεύει ${the('τη', flip)} και τη γυρίζει.` : `${rival.nom} δεν γυρίζει καμία.`) : (flip >= 0 ? `Γύρισες ${the('τη', flip)}.` : 'Δεν γύρισες καμία.');
  render(); await wait(900); if (g !== G) return;
  document.body.classList.add('hush'); setHum(false); G.msg = 'Και το ρεύμα περνά από…'; render(); await wait(1000); if (g !== G) return;
  document.body.classList.remove('hush');
  if (s.secret) { G.mask ^= 1 << s.line; noise(0.09, 900, 0.5); G.msg = `Η ${NAMES[s.line]} είχε γυρίσει κρυφά!`; render(); await wait(1000); if (g !== G) return; }
  const d = s.L - (s.secret ? 1 : 0), who = up(s.line) ? 1 : 0; let dealt = d;
  if (who === 0 && G.fuse) { dealt = 0; G.fuse = false; }
  const found = flip === s.line, where = `Ήταν ${the('στη', s.line)}. `;
  G.dealt = dealt; G.hp[who] -= dealt; G.rail -= s.L; G.fire = s.line; noise(0.5, 3800, 0.7);
  if (who === 0 && dealt) { document.body.classList.add('hit'); try { navigator.vibrate?.(80); } catch { /* not allowed */ } }
  G.face = who === 1 ? 'hurt' : 'smirk'; // Lines about being read or believed only fit when that is what happened.
  const lied = !mine && s.claim >= 0 && s.claim !== s.line;
  const told = !mine && (s.strike || s.claim === s.line);
  G.say = who === 1 ? (!mine && rival.read) || rival.hurt : dealt ? (lied && rival.lied) || (told && rival.told) || rival.smug : '';
  G.msg = where + (mine ? found ? 'Τη βρήκε. ' : 'Δεν τη βρήκε. ' : found ? 'Τη βρήκες! ' : 'Δεν τη βρήκες. ') + (who === 1 ? `${rival.nom} χάνει ${lives(d)}.` : dealt ? `Χάνεις ${lives(d)}.` : 'Η ασφάλεια έκοψε το χτύπημα.');
  if (mine) G.habits[s.line]++;
  if (mine && s.claim >= 0) G.trust[s.claim === s.line ? 0 : 1]++;
  const slow = guiding(); G.seen++; if (slow) G.mode = 'next'; render();
  if (slow) await new Promise((r) => { G.go = r; }); else await wait(2300); if (g !== G) return;
  document.body.classList.remove('hit'); G.fire = -1;
  if (G.hp[0] <= 0 || G.hp[1] <= 0) return finish(G.hp[1] <= 0);
  G.face = 'calm'; endTurn(s.line);
}
function finish(won) {
  log.done = Math.max(log.done, stage); store.set('done', log.done);
  if (stage === 3) { page(rival)[won ? 'w' : 'l']++; store.set('book', JSON.stringify(book)); }
  G.say = won ? rival.lose : rival.win; G.face = won ? 'hurt' : 'smirk';
  setHum(false); G.mode = 'over'; render();
  const next = RIVALS[RIVALS.indexOf(rival) + 1];
  $('endT').textContent = won ? 'Κέρδισες' : 'Έχασες';
  $('endP').textContent = `«${G.say}» ` + (stage === 1 ? 'Αυτή είναι η βάση. Στην επόμενη μπαίνουν το φορτίο και η μπλόφα.' : stage === 2 ? 'Στην επόμενη μπαίνουν η κρυφή στροφή και οι βοήθειες.' : won && !next ? 'Τους νίκησες όλους.' : '');
  G.next = stage === 3 && won ? next : null;
  $('again').textContent = stage < 3 ? 'Επόμενη μονομαχία' : G.next ? `Επόμενη μονομαχία: ${next.name}, ${next.tag}` : 'Ξανά';
  $('same').hidden = stage === 3 && !G.next; $('list').hidden = stage < 3; $('end').showModal();
}
// The rivals list doubles as the notebook: it only shows what the player has heard so far.
function openList() {
  $('rivals').innerHTML = RIVALS.map((r, i) => {
    const p = page(r), open = unlocked(i);
    const heard = p.said ? `Σου είπε γραμμή ${p.said} ${p.said === 1 ? 'φορά' : 'φορές'}, αλήθεια οι ${p.honest}.` : p.w + p.l ? 'Δεν σου έχει πει ποτέ γραμμή.' : 'Δεν ξέρεις τίποτα ακόμα.';
    return `<button data-r="${i}" ${open ? '' : 'disabled'}><img src="${ART}faces/${r.id}-calm.webp" alt=""><span><b>${r.name}, ${r.tag}</b><small>${open ? `Νίκες ${p.w}, ήττες ${p.l}. ${heard}` : `Νίκησε πρώτα: ${RIVALS[i - 1].name}, ${RIVALS[i - 1].tag}`}</small></span></button>`;
  }).join('');
  $('pick').showModal();
}

$('panel').onclick = (e) => {
  const b = e.target.closest('.line'); if (!b || b.disabled) return; const i = +b.dataset.i;
  if (G.mode === 'turn') { G.mask |= 1 << i; noise(0.09, 900, 0.5); G.mode = 'wait'; G.msg = `Γύρισες ${the('τη', i)} προς ${rival.acc}. Η ράγα γεμίζει.`; render(); const g = G; setTimeout(() => { if (g === G) endTurn(-1); }, 700); return; }
  G.sel = G.sel === i && G.mode === 'defend' ? -1 : i; if (G.mode === 'defend') G.msg = defendHint(); if (G.mode === 'send') { G.msg = sendHint(); sayOdds(); } render();
};
$('you').onclick = (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.do === 'next') return G.go();
  if (d.load) { G.load = +d.load; if (G.load < 2) G.secret = false; G.msg = sendHint(); sayOdds(); }
  else if (d.claim) G.claim = +d.claim;
  else if (d.item) {
    G.items[d.item] = 0;
    if (d.item === 'FUSE') G.fuse = true;
    if (d.item === 'GROUND') { G.rail = 1; setHum(); return choose(); }
    if (d.item === 'SCAN') { const o = [0, 1, 2, 3].filter((i) => i !== G.sent.line && i !== G.hot), at = o.filter((i) => !up(i)), p = at.length ? at : o; G.ruled = p[Math.random() * p.length | 0]; }
  } else if (d.do === 'choose') return choose();
  else if (d.do === 'turn') {
    if (!mineTurnable().length) { G.msg = 'Όλες τον δείχνουν ήδη. Στείλε ρεύμα.'; } else { G.mode = 'turn'; G.msg = `Διάλεξε έναν διακόπτη που δείχνει εσένα. Η ράγα θα πάει στο ${Math.min(Brain.MAX, G.rail + Brain.HOLD)} και παίζει ${rival.low}.`; }
  } else if (d.do === 'send') { G.mode = 'send'; G.msg = sendHint(); sayOdds(); }
  else if (d.do === 'secret') { G.secret = !G.secret; G.msg = sendHint(); sayOdds(); }
  else if (d.do === 'fire') {
    G.sent = { by: 0, line: G.sel, L: G.load, secret: G.secret, claim: G.claim };
    if (stage === 1) return fire(G.seen === 0 ? 1 - G.sel : Math.random() < 0.5 ? 0 : 1); // the first guess is always wrong, so the player sees a hit
    return fire(Brain.defend(G.mask, G.hot, G.rail, G.hp[0], G.hp[1], G.load, G.claim, G.trust[0] / (G.trust[0] + G.trust[1]), G.who, G.habits));
  } else if (d.do === 'answer') return fire(G.sel);
  render();
};
$('mute').onclick = () => { muted = !muted; $('mute').setAttribute('aria-pressed', muted); $('mute').setAttribute('aria-label', muted ? 'Ήχος κλειστός' : 'Ήχος ανοιχτός'); setHum(!['over'].includes(G.mode)); };
function lesson() {
  $('introT').textContent = LESSONS()[stage][0]; $('introL').innerHTML = LESSONS()[stage][1].map((x) => `<li>${x}</li>`).join('');
  $('skip').hidden = stage === 3; $('first').hidden = stage === 1; $('intro').showModal(); $('go').focus();
}
$('go').onclick = () => { $('intro').close(); start(); };
$('skip').onclick = () => { log.done = 3; store.set('done', 3); stage = 3; $('intro').close(); lesson(); };
$('first').onclick = () => { stage = 1; rival = RIVALS[0]; $('intro').close(); lesson(); };
$('again').onclick = () => { $('end').close(); if (stage < 3) { stage++; lesson(); } else { if (G.next) rival = G.next; start(); } };
$('same').onclick = () => { $('end').close(); start(); };
$('list').onclick = () => { $('end').close(); openList(); };
$('rivals').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; rival = RIVALS[+b.dataset.r]; stage = 3; $('pick').close(); start(); };
$('lessons').onclick = () => { stage = 1; rival = RIVALS[0]; $('pick').close(); lesson(); };
['intro', 'end', 'pick'].forEach((id) => $(id).addEventListener('cancel', (e) => e.preventDefault()));
G = { mask: 3, hot: -1, rail: 1, max: 7, hp: [7, 7], seen: 0, mode: 'over', sel: -1, items: { SCAN: 1, GROUND: 1, FUSE: 1 }, say: '', msg: '', face: 'calm', fire: -1, ruled: -1 };
render();
if (log.done >= 3) openList(); else lesson();
}
