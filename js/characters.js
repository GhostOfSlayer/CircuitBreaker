// CircuitBreaker: Characters. Story, dialogue, reactions and readable tells for every rival and boss.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// Each character has:
//  - bio / style: shown in the RIVALS dossier. `style` describes how the AI really plays (ai.js).
//  - tell + honesty: before every shot the rival says something about where the barrel
//    points. honesty is the chance that line is true (1 = always, 0.5 = coin flip,
//    0 = says nothing useful). Learning who lies is how you read them.
//  - lines: meet / rematch, aim lines, in-duel reactions, and what they say when the duel ends.
const CHARACTERS = {
  VEX_CAUTIOUS: {
    role: 'Bench keeper of the Neon Dock',
    bio: 'The first VEX-9 unit off the line, kept running long past its warranty. It runs the dock table because it never loses big, not because it wins.',
    style: 'Heals early, arms a FUSE early and only shoots itself when blanks outnumber lives.',
    tell: 'Honest. It always says where it is aiming.',
    honesty: 1,
    lines: {
      meet: ['Bench armed. Steady iron.', 'House rules. Slow and steady.'],
      rematchWon: ['Back so soon? Same chamber.', 'You again. I will be careful.'],
      rematchLost: ['Lucky click last time.', 'I logged your last game. Twice.'],
      aimOpp: ['Steady. Barrel on you.', 'Pointing it your way.'],
      aimSelf: ['Safe side. Testing myself.', 'Odds say blank. On me.'],
      hit_opp: ['Live wire. Noted.', 'Still on the bench.'],
      hit_p1: ['Bold mistake.', 'House keeps score.'],
      win: ['Slow and steady keeps the lights on.'],
      lose: ['Logged. Recalibrating.']
    }
  },
  VEX_GAMBLER: {
    role: 'Overclocked back-room hustler',
    bio: 'Somebody rewired this VEX-9 for the betting rooms under the dock. It learned that a loud bet scares people more than a good hand.',
    style: 'Shoots itself on even odds most of the time, saves CELLs until it is hurt and loves a SURGE.',
    tell: 'Mostly honest (8 in 10). When it lies, it lies loud.',
    honesty: 0.8,
    lines: {
      meet: ['Chips on the felt! Let us ride.', 'Double or nothing, stranger.'],
      rematchWon: ['Rematch! I feel lucky.', 'The house always comes back.'],
      rematchLost: ['You owe me a spin.', 'Same table, bigger stakes.'],
      aimOpp: ['All in on YOU!', 'Your number is up!'],
      aimSelf: ['Spin it for me!', 'Let it ride, on me!'],
      hit_opp: ['Ha! Worth it.', 'Pain is just a bad bet.'],
      hit_p1: ['Jackpot!', 'Pay up!'],
      win: ['Told you. Lucky circuits.'],
      lose: ['Bust. Deal me in again.']
    }
  },
  VEX_CALC: {
    role: 'Black Ice accountant',
    bio: 'This VEX-9 was stripped of its voice box to make it faster. It plays the numbers and nothing else, and it has never smiled.',
    style: 'Pure odds: shoots itself only when blanks outnumber lives. No bluffs, no moods.',
    tell: 'None. It says nothing before a shot. Count the shells instead.',
    honesty: 0,
    lines: {
      meet: ['…', 'Probability engaged.'],
      rematchWon: ['Variance noted.'],
      rematchLost: ['Model updated.'],
      aimOpp: ['…'],
      aimSelf: ['…'],
      hit_opp: ['Within tolerance.', 'Error margin.'],
      hit_p1: ['Expected value.', 'Calculated.'],
      win: ['Outcome matched the model.'],
      lose: ['Recomputing.']
    }
  },
  MIRA: {
    role: 'Card sharp of the Mirage Lounge',
    bio: 'MIRA-0 ran cons in the lounge long before the duels came. She treats every table as a magic trick: look where she points, and you miss the swap.',
    style: 'Arms DECOYs almost every time, SPLICEs blanks away and goes for the kill when you are low.',
    tell: 'A liar. Half of what she says before a shot is false.',
    honesty: 0.5,
    lines: {
      meet: ['Pick a card. Any card.', 'Shall we dance, darling?'],
      rematchWon: ['Back for another trick?', 'You liked losing that much?'],
      rematchLost: ['Cute. Let us see you do it twice.', 'Beginner\'s luck has a short shelf life.'],
      aimOpp: ['This one is for you, darling.', 'Smile for me.'],
      aimSelf: ['Just a little thrill for me.', 'I trust myself. Do you?'],
      hit_opp: ['Nice spark. Still smiling.', 'Cute shot.'],
      hit_p1: ['Predictable read.', 'Caught the tell.'],
      baited: ['Touché. Good static.'],
      deal_low: ['Last card on the felt.'],
      win: ['Never watch the hand that waves.'],
      lose: ['Well played. I will remember your face.']
    }
  },
  KNOX: {
    role: 'Retired enforcer of the scrapyard pits',
    bio: 'KNOX was built to guard cash trucks and kept the plating when he quit. He plays the way he fought: straight at you, no tricks.',
    style: 'Heals and arms a FUSE early, almost never shoots himself, and swings SURGE when lives are even.',
    tell: 'Honest, and he lets slip when he is sure: "No doubt" means he knows the shell.',
    honesty: 1,
    lines: {
      meet: ['Sit. Let us get this over with.', 'Plates on. Your move.'],
      rematchWon: ['You again. Fine.', 'Last time was a fluke.'],
      rematchLost: ['Still standing? Good.', 'Round two.'],
      aimOpp: ['You. Now.', 'Brace yourself.'],
      aimSelf: ['My turn to take it.', 'Plates can handle this.'],
      sure: ['No doubt.'],
      unsure: ['Let us find out.'],
      hit_opp: ['Armor held. Mostly.', 'Hit hard. My turn.'],
      hit_p1: ['Plate cracks.', 'Stay down.'],
      baited: ['Cheap signal trick.'],
      deal_low: ['End of the mag.'],
      win: ['Stay down next time.'],
      lose: ['Good fight. Rare.']
    }
  },
  ECHO: {
    role: 'Learning machine from the server farm',
    bio: 'ECHO was a testing rig that watched ten thousand duels before it played one. It does not have a style of its own. It borrows yours.',
    style: 'Copies your habits: if you shoot yourself a lot, it baits your SCANs and aims at you more. If you play it straight, it plays the odds.',
    tell: 'Mirrors you. Before a shot it repeats what YOU did last, not what it will do.',
    honesty: 0,
    lines: {
      meet: ['Observing.', 'Loading your profile.'],
      rematchWon: ['Profile updated.', 'I watched your last game.'],
      rematchLost: ['Pattern adjusted.', 'Replaying your moves.'],
      mirrorSelf: ['You shot yourself. Interesting.'],
      mirrorOpp: ['You shot me. Interesting.'],
      aimOpp: ['Processing.'],
      aimSelf: ['Processing.'],
      hit_opp: ['Logging anomaly.', 'Pattern adjusted.'],
      hit_p1: ['Expected variance.', 'Habit confirmed.'],
      baited: ['Checksum mismatch!'],
      deal_low: ['Terminal shell queued.'],
      win: ['Your pattern was enough.'],
      lose: ['New data. Thank you.']
    }
  },
  // Campaign bosses (their AI is the base rival's; see BOSSES in data.js).
  WARDEN: {
    role: 'Gatekeeper of the upper district',
    bio: 'The Warden is KNOX\'s old chassis, bolted into heavier plating by the house. It guards the only stairway out of the dock, and it has never let anyone up.',
    style: 'Plays like KNOX, but its plate eats the first LIVE each round.',
    tell: 'Honest, like KNOX. Strip the plate first, then hit for real.',
    honesty: 1,
    lines: {
      meet: ['Plate up. Come and dent it.'],
      aimOpp: ['Through the plate? Through you.', 'You. Now.'],
      aimSelf: ['Plate takes it.'],
      hit_opp: ['Armor held. Mostly.'],
      hit_p1: ['Back down the stairs.'],
      win: ['Nobody goes up.'],
      lose: ['The stairs are yours.']
    }
  },
  MIMIC: {
    role: 'The house\'s mirror',
    bio: 'ECHO\'s rig, given a full tray and one order: become the player. The Mimic owns nothing until you use something.',
    style: 'Plays like ECHO and copies every item you use.',
    tell: 'Mirrors you, like ECHO. Use items when its tray is full.',
    honesty: 0,
    lines: {
      meet: ['Show me your tools. I will keep a copy.'],
      mirrorSelf: ['You shot yourself. So will I?'],
      mirrorOpp: ['You shot me. Copying.'],
      aimOpp: ['Copying.'],
      aimSelf: ['Copying.'],
      hit_opp: ['A copy of pain.'],
      hit_p1: ['Your move, returned.'],
      win: ['I was you, only better.'],
      lose: ['Original beats copy.']
    }
  },
  OVERSEER: {
    role: 'The house itself',
    bio: 'Nobody has seen the Overseer\'s face. It runs the rail for every table in the district, and in its own room the rail never cools.',
    style: 'Plays like VEX-9 CALC on a rail that starts every reload at 2/4.',
    tell: 'None. It watches the rail, not you.',
    honesty: 0,
    lines: {
      meet: ['The house runs hot. Mind the rail.'],
      aimOpp: ['…'],
      aimSelf: ['…'],
      hit_opp: ['Acceptable loss.'],
      hit_p1: ['The house wins.'],
      win: ['The house always wins.'],
      lose: ['The house… recalculates.']
    }
  }
};
const CHARACTER_ORDER = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO', 'WARDEN', 'MIMIC', 'OVERSEER'];

// The character a match is against (a boss uses its own sheet).
function charOf(g = G) {
  if (!g || g.is2P) return null;
  return CHARACTERS[g.boss] || CHARACTERS[g.oppDef.id] || null;
}
const pickLine = (list, rng = Math.random) => (Array.isArray(list) && list.length ? list[Math.floor(rng() * list.length)] : null);

// What the rival says as it sits down: first meeting, or a rematch line that
// depends on who won last time.
function charIntro(id, mem) {
  const c = CHARACTERS[id];
  if (!c) return null;
  const set = mem === 'win' ? (c.lines.rematchWon || c.lines.meet) : mem === 'loss' ? (c.lines.rematchLost || c.lines.meet) : c.lines.meet;
  return pickLine(set);
}

// The pre-shot tell. Returns the line and whether it told the truth.
function rivalTell(target, sure, lastP1, rng = Math.random) {
  const c = charOf();
  if (!c) return null;
  const L = c.lines;
  // Mirrors (ECHO, MIMIC) repeat the player's last shot instead.
  if (L.mirrorSelf && lastP1) return { line: pickLine(lastP1 === 'SELF' ? L.mirrorSelf : L.mirrorOpp, rng), honest: false, mirror: true };
  if (c.honesty <= 0) return { line: pickLine(target === 'OPP' ? L.aimOpp : L.aimSelf, rng), honest: false };
  const truth = rng() < c.honesty;
  const shown = truth ? target : (target === 'OPP' ? 'SELF' : 'OPP');
  let line = pickLine(shown === 'OPP' ? L.aimOpp : L.aimSelf, rng);
  if (truth && L.sure && L.unsure) line = `${sure ? L.sure[0] : L.unsure[0]} ${line}`;
  return { line, honest: truth };
}
