// CircuitBreaker: every word on screen, as [Greek, English]. Functions take what changes in the sentence.
// n = the rival's name with its Greek article: n.nom starts a sentence, n.low sits inside one, n.acc is the object.
'use strict';
const lives = (n) => [n === 1 ? '1 ζωή' : `${n} ζωές`, n === 1 ? '1 life' : `${n} lives`];
const the = (word, i) => `${word}${i === 0 ? 'ν' : ''} ${'ΑΒΓΔ'[i]}`; // «την Α» but «τη Β»
const ab = (i) => 'ABCD'[i];
const TEXT = {
  // home
  sub: ['Ο πίνακας', 'The Panel'],
  pitch: ['Κρύψε το ρεύμα. Πες ψέματα. Βρες το δικό του.', 'Hide the current. Lie about it. Find theirs.'],
  play: ['Παίξε', 'Play'], climb: ['Νέα διαδρομή', 'New climb'], climbSub: ['9 τραπέζια, 3 bosses, χτίζεις τον πίνακά σου', '9 tables, 3 bosses, build your own panel'],
  overT: ['Έχεις ανοιχτή διαδρομή', 'You have a climb in progress'], overP: (a) => [`Είσαι στο τραπέζι ${a} από 9. Αν ξεκινήσεις νέα, αυτή χάνεται.`, `You are at table ${a} of 9. Starting a new one erases it.`], overNew: ['Ξεκίνα νέα', 'Start a new one'],
  resume: ['Συνέχισε τη διαδρομή', 'Continue the climb'], at: (a, b) => [`Τραπέζι ${a} από ${b}`, `Table ${a} of ${b}`],
  learn: ['Σε 3 μικρές μονομαχίες τα ξέρεις όλα', 'Three short duels teach you everything'],
  daily: ['Σημερινό', 'Daily'], dailySub: ['4 τραπέζια, ίδια για όλους, μία προσπάθεια', '4 tables, the same for everyone, one try'], dailyDone: (s) => [`Σήμερα: ${s} πόντοι. Ξανά για εξάσκηση`, `Today: ${s} points. Replay for practice`],
  duel: ['Μονομαχία', 'Duel'], duelSub: ['Διάλεξε αντίπαλο', 'Pick a rival'], pvp: ['1 εναντίον 1', '1 v 1'], pvpSub: ['Δύο παίκτες, ένα κινητό', 'Two players, one phone'],
  lessons: ['Πώς παίζεται', 'How to play'], sound: ['Ήχος', 'Sound'], on: ['ναι', 'on'], off: ['όχι', 'off'], feedback: ['Σχόλια', 'Feedback'], install: ['Εγκατάσταση', 'Install'],
  best: (t, s) => [`Καλύτερη διαδρομή: τραπέζι ${t}, ${s} πόντοι`, `Best climb: table ${t}, ${s} points`], bestWon: (s) => [`Έφτασες στην κορυφή. Ρεκόρ: ${s} πόντοι`, `You reached the top. Record: ${s} points`],
  volt: ['Τάση', 'Voltage'], voltSub: [['Κανονικό', 'Normal'], ['Πιο έξυπνοι αντίπαλοι', 'Sharper rivals'], ['Και μία ζωή παραπάνω για αυτούς', 'And one more life for them'], ['Και λιγότερη επισκευή για σένα', 'And less repair for you']],
  changed: ['Το παιχνίδι άλλαξε. Η καραμπίνα έφυγε και τη θέση της πήρε ο ηλεκτρικός πίνακας. Η παλιά σου πρόοδος μένει αποθηκευμένη στη συσκευή, αλλά δεν χρησιμοποιείται εδώ.', 'The game has changed. The shotgun is gone and the electrical panel took its place. Your old progress stays saved on this device, but it is not used here.'],
  ok: ['Εντάξει', 'OK'], back: ['Πίσω', 'Back'], home: ['Αρχική', 'Home'], close: ['Κλείσιμο', 'Close'], go: ['Παίξε', 'Play'], next: ['Συνέχεια', 'Continue'],
  // the panel
  up: ['Πάνω: χτυπά τον αντίπαλο', 'Up: hits your rival'], down: ['Κάτω: χτυπά εσένα', 'Down: hits you'], rail: ['Ράγα', 'Rail'], you: ['Εσύ', 'You'], panel: ['Ηλεκτρικός πίνακας', 'Electrical panel'],
  lineAria: (i, up, n) => [`Γραμμή ${'ΑΒΓΔ'[i]}, δείχνει ${up ? n.acc : 'εσένα'}`, `Line ${ab(i)}, points at ${up ? n.acc : 'you'}`],
  tBurnt: ['Κάηκε', 'Burnt'], tLock: ['Κλειδωμένη', 'Locked'], tDead: ['Νεκρή', 'Dead'], tCut: ['Κομμένη', 'Cut'], tNot: ['Όχι εδώ', 'Not here'], tSecret: ['Κρυφά', 'Secretly'], maybe: ['Ίσως', 'Maybe'], stopped: ['Κόπηκε', 'Stopped'],
  // your turn
  bTurn: ['Γύρνα διακόπτη', 'Turn a switch'], bTurnSub: (k) => [`Ράγα +${k}`, `Rail +${k}`], bSend: ['Στείλε ρεύμα', 'Send current'], bFire: ['Στείλε', 'Send'], bFire1: ['Στείλε το ρεύμα', 'Send the current'],
  load: ['Φορτίο', 'Load'], secret: ['Κρυφά', 'Secret'], bSecret: ['Γύρνα τη γραμμή (−1)', 'Turn the line (−1)'], tell: ['Του λες', 'You say'], silent: ['Σιωπή', 'Nothing'],
  mPick1: ['Σειρά σου. Διάλεξε πού θα κρύψεις το ρεύμα: στην Α ή στη Β;', 'Your turn. Where will you hide the current: A or B?'],
  mFull: ['Η ράγα γέμισε. Πρέπει να στείλεις.', 'The rail is full. You have to send.'],
  mBurnt: (i) => [`Η ${'ΑΒΓΔ'[i]} μόλις κάηκε και δεν παίζεται τώρα. Στέλνεις, ή γυρνάς διακόπτη και γεμίζει η ράγα;`, `${ab(i)} just burnt out and cannot be used now. Send, or turn a switch and fill the rail?`],
  mTurn: (n) => [`Σειρά σου. Στείλε ρεύμα, ή γύρνα έναν διακόπτη προς ${n.acc} και γέμισε τη ράγα.`, `Your turn. Send current, or turn a switch toward ${n.acc} and fill the rail.`],
  mAllUp: ['Δεν έχεις διακόπτη να γυρίσεις. Στείλε ρεύμα.', 'You have no switch to turn. Send current.'],
  mPickTurn: (r, n) => [`Διάλεξε έναν διακόπτη που δείχνει εσένα. Η ράγα θα πάει στο ${r} και παίζει ${n.low}.`, `Pick a switch that points at you. The rail goes to ${r} and ${n.low} plays next.`],
  mTurned: (l, n) => [`Γύρισες ${l.map((i) => the('τη', i)).join(' και ')} προς ${n.acc}. Η ράγα γεμίζει.`, `You turned ${l.map(ab).join(' and ')} toward ${n.acc}. The rail fills.`],
  mHide: ['Διάλεξε πού θα κρύψεις το ρεύμα. Ο αντίπαλος δεν βλέπει.', 'Pick where to hide the current. Your rival cannot see.'],
  mRisk: (d, n) => [`Αν δεν τη βρει, ${n.low} χάνει ${lives(d)[0]}. Αν τη βρει, ${d === 1 ? 'τη' : 'τις'} χάνεις εσύ.`, `If it is not found, ${n.low} loses ${lives(d)[1]}. If it is, you lose ${d === 1 ? 'it' : 'them'}.`],
  mRisk2: (d, e, n) => [`Αν δεν τη βρει, ${n.low} χάνει ${lives(d)[0]}. Αν τη βρει, χάνεις ${lives(e)[0]}.`, `If it is not found, ${n.low} loses ${lives(d)[1]}. If it is, you lose ${lives(e)[1]}.`],
  mSelf: (i, s, d) => [`Προσοχή: η ${'ΑΒΓΔ'[i]} ${s ? 'θα δείχνει' : 'δείχνει'} εσένα και θα χάσεις ${lives(d)[0]}.`, `Careful: ${ab(i)} ${s ? 'will point' : 'points'} at you and you will lose ${lives(d)[1]}.`],
  // guessing
  mHidden: (L, n) => [`Έκρυψε ${L}. Βρες τη γραμμή και γύρνα την προς ${n.acc}.`, `${L} hidden. Find the line and turn it toward ${n.acc}.`],
  mGuess1: ['Μάντεψε: είναι στη Γ ή στη Δ; Αν τη βρεις, γυρίζει πάνω του.', 'Guess: is it in C or D? Find it and it goes back to him.'],
  mIfHere: (n) => [`Αν το ρεύμα είναι εδώ, το τρώει ${n.low}. Αν όχι, το τρως εσύ.`, `If the current is here, ${n.low} takes it. If not, you do.`],
  mIsBurnt: (i) => [`Η ${'ΑΒΓΔ'[i]} κάηκε, το ρεύμα δεν περνά από εκεί τώρα.`, `${ab(i)} is burnt out, the current does not run there now.`],
  mUpSecret: (i, n) => [`Η ${'ΑΒΓΔ'[i]} δείχνει ήδη ${n.acc}. Τη γυρνάς μόνο αν πιστεύεις ότι την έχει γυρίσει κρυφά.`, `${ab(i)} already points at ${n.acc}. Turn it only if you think it was turned secretly.`],
  mUp: (i, n) => [`Η ${'ΑΒΓΔ'[i]} δείχνει ήδη ${n.acc}. Αν τη γυρίσεις, θα δείχνει εσένα.`, `${ab(i)} already points at ${n.acc}. If you turn it, it will point at you.`],
  bPick: ['Διάλεξε γραμμή', 'Pick a line'], bNone: ['Μη γυρίσεις καμία', 'Turn nothing'], bGuess: (i) => [`Γύρνα ${the('τη', i)}`, `Turn ${ab(i)}`],
  // the rival's turn and the discharge
  mHides: (n) => [`Τώρα κρύβει ${n.low}.`, `Now ${n.low} hides it.`], mThinks: (n) => [`${n.nom} σκέφτεται.`, `${n.nom} is thinking.`],
  mRivalTurned: (i) => [`Γύρισε ${the('τη', i)} προς εσένα. Η ράγα γεμίζει.`, `${ab(i)} was turned toward you. The rail fills.`], mWaits: ['Περιμένει και η ράγα γεμίζει.', 'A wait. The rail fills.'],
  mGuesses: (i, n) => [`${n.nom} μαντεύει ${the('τη', i)} και τη γυρίζει.`, `${n.nom} guesses ${ab(i)} and turns it.`], mGuessesNone: (n) => [`${n.nom} δεν γυρίζει καμία.`, `${n.nom} turns nothing.`],
  mYouGuess: (i) => [`Γύρισες ${the('τη', i)}.`, `You turned ${ab(i)}.`], mYouNone: ['Δεν γύρισες καμία.', 'You turned nothing.'],
  mRuns: ['Και το ρεύμα περνά από…', 'And the current runs through…'], mWasSecret: (i) => [`Η ${'ΑΒΓΔ'[i]} είχε γυρίσει κρυφά!`, `${ab(i)} had been turned secretly!`],
  rWhere: (i) => [`Ήταν ${the('στη', i)}.`, `It was ${ab(i)}.`], rFound: (n) => ['Τη βρήκε.', 'Found.'], rMissed: ['Δεν τη βρήκε.', 'Not found.'], rYouFound: ['Τη βρήκες!', 'You found it!'], rYouMissed: ['Δεν τη βρήκες.', 'You missed it.'],
  rLoses: (d, n) => [`${n.nom} χάνει ${lives(d)[0]}.`, `${n.nom} loses ${lives(d)[1]}.`], rYouLose: (d) => [`Χάνεις ${lives(d)[0]}.`, `You lose ${lives(d)[1]}.`], rFuse: ['Η ασφάλεια έκοψε το χτύπημα.', 'The fuse stopped the hit.'], rHeal: ['Ρούφηξες 1 ζωή.', 'You drained 1 life.'],
  sWhere: ['«Πού είναι;»', '“Where is it?”'], sClaim: (i) => [`«Είναι ${the('στη', i)}.» Αλήθεια;`, `“It is in ${ab(i)}.” True?`], sFav: (i) => [`«Σου αρέσει η ${'ΑΒΓΔ'[i]}.»`, `“You like ${ab(i)}.”`],
  sLiar: ['«Λες συχνά ψέματα. Δεν σε πιστεύω.»', '“You lie a lot. I do not believe you.”'], sHonest: ['«Ως τώρα μου λες αλήθεια.»', '“So far you tell me the truth.”'],
  sOdds0: ['«Σου λέω το ρίσκο.»', '“I will tell you the risk.”'], sOdds: (i, p) => [`«Από ${the('τη', i)}: ρίσκο ${p}%.»`, `“From ${ab(i)}: ${p}% risk.”`], sOddsMine: (p) => [`«Υπολογίζω ${p}% να με βρεις.»`, `“I give you ${p}% to find me.”`],
  sPvp: (i) => [`Σου λέει: «Είναι ${the('στη', i)}.»`, `They say: “It is in ${ab(i)}.”`], sPvpNone: ['Δεν σου λέει τίποτα.', 'They say nothing.'],
  // aids
  bag: ['Βοήθειες', 'Aids'], use: ['Χρησιμοποίησε', 'Use it'], cancel: ['Άκυρο', 'Cancel'],
  items: {
    SCAN: [['Ανιχνευτής', 'Scanner'], ['Όταν μαντεύεις: δείχνει μία γραμμή που δεν έχει ρεύμα.', 'While guessing: shows one line without current.']],
    FUSE: [['Ασφάλεια', 'Fuse'], ['Κόβει το επόμενο χτύπημα που θα έτρωγες.', 'Stops the next hit you would take.']],
    GROUND: [['Γείωση', 'Ground'], ['Αδειάζει τη ράγα.', 'Empties the rail.']],
    BRIDGE: [['Γέφυρα', 'Bridge'], ['Γυρίζει έναν διακόπτη προς τον αντίπαλο χωρίς να χάσεις τη σειρά σου.', 'Turns one switch toward your rival without using your turn.']],
    CUT: [['Κόφτης', 'Cutter'], ['Βγάζει εκτός μία γραμμή που δείχνει εσένα, ως το τέλος της σειράς του αντιπάλου.', 'Takes out one line that points at you until your rival’s turn ends.']],
    CHARGE: [['Πυκνωτής', 'Capacitor'], ['+2 στη ράγα, τώρα.', '+2 on the rail, right now.']],
    SURGE: [['Υπέρταση', 'Surge'], ['Το επόμενο ρεύμα που στέλνεις χτυπά 1 παραπάνω. Όποιον κι αν βρει.', 'The next current you send hits for 1 more. Whoever it finds.']],
    CELL: [['Μπαταρία', 'Battery'], ['+2 ζωές.', '+2 lives.']],
    DECOY: [['Δόλωμα', 'Decoy'], ['Ο αντίπαλος θα πιστέψει σίγουρα τη γραμμή που θα του πεις.', 'Your rival is sure to believe the next line you name.']]
  },
  used: { FUSE: ['Η ασφάλεια μπήκε.', 'Fuse in place.'], GROUND: ['Η ράγα άδειασε.', 'The rail is empty.'], CHARGE: ['Η ράγα φορτίστηκε.', 'The rail is charged.'], SURGE: ['Το επόμενο χτύπημα θα είναι πιο δυνατό.', 'The next hit will be stronger.'], CELL: ['+2 ζωές.', '+2 lives.'], DECOY: ['Στείλε και πες μια ψεύτικη γραμμή. Θα την πιστέψει.', 'Send and name a false line. It will be believed.'] },
  usedScan: (i) => [`Το ρεύμα δεν είναι ${the('στη', i)}.`, `The current is not in ${ab(i)}.`], usedBridge: (i) => [`Η ${'ΑΒΓΔ'[i]} γύρισε. Παίζεις ακόμα εσύ.`, `${ab(i)} turned. It is still your turn.`], usedCut: (i) => [`Η ${'ΑΒΓΔ'[i]} βγήκε εκτός.`, `${ab(i)} is out.`],
  copied: (id, n) => [`${n.nom} αντιγράφει: ${TEXT.items[id][0][0]}.`, `${n.nom} copies: ${TEXT.items[id][0][1]}.`], fuseOn: ['Ασφάλεια', 'Fuse'], surgeOn: ['Υπέρταση', 'Surge'],
  // special lines
  lines: {
    PROOF: [['Άκαυτη', 'Fireproof'], ['Δεν καίγεται όταν στέλνεις από αυτήν.', 'Does not burn out when you send through it.']],
    HEAVY: [['Χοντρή', 'Heavy'], ['Τα χτυπήματά σου από εδώ κόβουν 1 ζωή παραπάνω.', 'Your hits through it take 1 more life.']],
    SHIELD: [['Μονωμένη', 'Insulated'], ['Όταν σε χτυπούν από εδώ, χάνεις 1 ζωή λιγότερη.', 'Hits on you through it take 1 life less.']],
    SPRING: [['Ελατήριο', 'Spring'], ['Αν ο αντίπαλος τη γυρίσει μαντεύοντας, μετά ξαναγυρίζει προς αυτόν.', 'If your rival turns it while guessing, it swings back afterwards.']],
    SIPHON: [['Σιφόνι', 'Siphon'], ['Κάθε χτύπημά σου από εδώ σου δίνει 1 ζωή.', 'Every hit you land through it gives you 1 life.']],
    RELAY: [['Ρελέ', 'Relay'], ['Όταν τη γυρνάς, γυρίζει μαζί και μία ακόμα γραμμή.', 'When you turn it, one more line turns with it.']]
  },
  twists: {
    HOT: [['Γεμάτη ράγα', 'Full rail'], ['Η ράγα ξεκινά στο 5.', 'The rail starts at 5.']], DEAD: [['Νεκρή γραμμή', 'Dead line'], ['Μία γραμμή δεν δουλεύει σε αυτό το τραπέζι.', 'One line does not work at this table.']],
    SLOW: [['Αργή ράγα', 'Slow rail'], ['Ο διακόπτης γεμίζει τη ράγα μόνο κατά 1.', 'A switch adds only 1 to the rail.']], OVER: [['Υπερφόρτωση', 'Overload'], ['Κάθε χτύπημα κόβει 1 ζωή παραπάνω.', 'Every hit takes 1 more life.']]
  },
  // the climb
  pathT: (a) => [`Τραπέζι ${a}`, `Table ${a}`], pathP: ['Διάλεξε με ποιον θα παίξεις.', 'Choose who you face.'], pathBoss: ['Στην πόρτα περιμένει boss.', 'A boss is waiting at the door.'], pathOne: ['Ο επόμενος αντίπαλος.', 'Your next rival.'], hasLives: (n) => [`${lives(n)[0]}`, `${lives(n)[1]}`],
  rewardT: (n) => [`Νίκησες ${n.acc}`, `You beat ${n.acc}`], rewardP: ['Διάλεξε ένα για τη συνέχεια.', 'Choose one to take with you.'], rLine: ['Ειδική γραμμή', 'Special line'], rSkip: ['Συνέχισε χωρίς ανταμοιβή', 'Go on without a reward'], rItems: ['Δύο βοήθειες', 'Two aids'], rHealT: ['Επισκευή', 'Repair'], rHealP: ['+4 ζωές τώρα.', '+4 lives now.'], rMaxT: ['Πιο γερό σώμα', 'Tougher body'], rMaxP: ['+1 μέγιστη ζωή και +2 ζωές τώρα.', '+1 maximum life and +2 lives now.'],
  bagFull: (k) => [`Χωράς ακόμα ${k}.`, `You have room for ${k}.`], slotT: (l) => [`Πού θα μπει: ${l};`, `Where does it go: ${l}?`], yourPanel: ['Ο πίνακάς σου', 'Your panel'], empty: ['Κενή', 'Empty'],
  // lessons
  lessonT: [['Σε ποια γραμμή το έκρυψα;', 'Which line did I hide it in?'], ['Νέο: φορτίο και μπλόφα', 'New: load and bluff'], ['Νέο: κρυφή στροφή και βοήθειες', 'New: secret turn and aids']],
  lessonL: (n) => [
    [[`Κρύβεις ρεύμα σε μία γραμμή και ${n.low} μαντεύει ποια είναι.`, `You hide current in one line and ${n.low} guesses which.`], ['<b>Αν κάνει λάθος, το τρώει αυτός.</b> Αν τη βρει, το τρως εσύ.', '<b>A wrong guess and he takes the hit.</b> A right one and you do.'], ['Μετά κρύβει εκείνος και μαντεύεις εσύ.', 'Then he hides and you guess.']],
    [['Η ράγα μαζεύει φορτίο. Όσο στέλνεις, τόσες ζωές χάνονται.', 'The rail stores load. As much as you send, that many lives are lost.'], [`Αντί να στείλεις, μπορείς να γυρίσεις έναν διακόπτη προς ${n.acc}. Έτσι μαντεύει πιο δύσκολα.`, `Instead of sending you can turn a switch toward ${n.acc}. That makes guessing harder.`], [`<b>Κάθε διακόπτης γεμίζει τη ράγα κατά 3.</b> Το φορτίο όμως το βρίσκει πρώτα ${n.low}.`, `<b>Every switch adds 3 to the rail.</b> But ${n.low} gets to use it first.`], ['Μπορείς να του πεις ψέματα για το πού το έκρυψες.', 'You may lie about where you hid it.']],
    [['Μπορείς να γυρίσεις κρυφά τη γραμμή σου. Το χτύπημα βγαίνει 1 πιο αδύναμο, αλλά δεν το περιμένει.', 'You can secretly turn your own line. The hit is 1 weaker, but nobody expects it.'], ['Το κάνει κι εκείνος.', 'He does it too.'], ['Έχεις τρεις βοήθειες, από μία φορά την καθεμιά.', 'You have three aids, one use each.']]
  ],
  know: ['Ξέρω τους κανόνες', 'I know the rules'], lessonEnd: [['Αυτή είναι η βάση. Στην επόμενη μπαίνουν το φορτίο και η μπλόφα.', 'That is the core. Next come load and bluff.'], ['Στην επόμενη μπαίνουν η κρυφή στροφή και οι βοήθειες.', 'Next come the secret turn and the aids.'], ['Τα ξέρεις όλα. Σε περιμένει η διαδρομή: 9 τραπέζια και 3 bosses.', 'You know it all. The climb awaits: 9 tables and 3 bosses.']],
  nextLesson: ['Επόμενη μονομαχία', 'Next duel'], toClimb: ['Ξεκίνα τη διαδρομή', 'Start the climb'],
  // endings
  won: ['Κέρδισες', 'You won'], lost: ['Έχασες', 'You lost'], again: ['Ξανά', 'Again'], nextRival: (n) => [`Επόμενος: ${n}`, `Next: ${n}`], list: ['Αντίπαλοι', 'Rivals'],
  runWon: ['Έφτασες στην κορυφή', 'You reached the top'], runLost: (a) => [`Σταμάτησες στο τραπέζι ${a}`, `Stopped at table ${a}`], dailyWon: ['Καθάρισες το σημερινό', 'Daily cleared'], points: (s) => [`${s} πόντοι`, `${s} points`], record: ['Νέο ρεκόρ!', 'New record!'], voltUp: (v) => [`Ξεκλείδωσες τάση ${v}.`, `Voltage ${v} unlocked.`], practice: ['Εξάσκηση: δεν μετράει για σήμερα.', 'Practice: does not count for today.'],
  statLine: (f, c) => [`Σε πίστεψαν λάθος ${f} ${f === 1 ? 'φορά' : 'φορές'}. Βρήκες το ρεύμα ${c} ${c === 1 ? 'φορά' : 'φορές'}.`, `Your lies worked ${f} ${f === 1 ? 'time' : 'times'}. You found the current ${c} ${c === 1 ? 'time' : 'times'}.`],
  share: ['Μοιράσου το', 'Share'], shared: ['Αντιγράφηκε.', 'Copied.'], shareDaily: (day, s, m) => [`CIRCUIT BREAKER, σημερινό ${day}\n${m} ${s} πόντοι`, `CIRCUIT BREAKER, daily ${day}\n${m} ${s} points`], shareRun: (a, s) => [`CIRCUIT BREAKER: έφτασα στο τραπέζι ${a} από 9 με ${s} πόντους`, `CIRCUIT BREAKER: I reached table ${a} of 9 with ${s} points`],
  // rivals page
  heard: (s, h) => [`Σου είπε γραμμή ${s} ${s === 1 ? 'φορά' : 'φορές'}, αλήθεια οι ${h}.`, `Named a line ${s} ${s === 1 ? 'time' : 'times'}, ${h} true.`], heardNone: ['Δεν σου έχει πει ποτέ γραμμή.', 'Has never named a line to you.'], unknown: ['Δεν ξέρεις τίποτα ακόμα.', 'You know nothing yet.'], record2: (w, l) => [`Νίκες ${w}, ήττες ${l}.`, `Won ${w}, lost ${l}.`], locked: (n) => [`Νίκησε πρώτα: ${n}`, `Beat first: ${n}`], lockedBoss: ['Νίκησέ τον πρώτα στη διαδρομή.', 'Beat it in the climb first.'],
  // 1 v 1
  p: (k) => [`Παίκτης ${k}`, `Player ${k}`], pass: (k) => [`Δώσε το κινητό στον Παίκτη ${k}`, `Hand the phone to Player ${k}`], passP: ['Ο άλλος να μην κοιτά την οθόνη.', 'The other player should look away.'], ready: ['Είμαι έτοιμος', 'I am ready'], pvpWon: (k) => [`Κέρδισε ο Παίκτης ${k}`, `Player ${k} wins`],
  pvpIntro: ['Παίζετε με τη σειρά στο ίδιο κινητό. Η οθόνη δείχνει πάντα αυτόν που το κρατά στο κάτω μέρος.', 'You take turns on one phone. The screen always shows whoever holds it at the bottom.'],
  // feedback and install
  fbT: ['Πες μας τη γνώμη σου', 'Tell us what you think'], fbP: ['Τι σου άρεσε; Τι σε μπέρδεψε; Μαζί στέλνονται μόνο έκδοση, τύπος συσκευής και τυχόν σφάλματα.', 'What did you like? What confused you? Only the version, device type and any errors go with it.'], fbSend: ['Στείλε', 'Send'], fbShort: ['Γράψε πρώτα ένα σύντομο σχόλιο.', 'Write a short comment first.'], fbSent: ['Στάλθηκε. Ευχαριστούμε!', 'Sent. Thank you!'], fbFail: ['Δεν στάλθηκε. Δοκίμασε ξανά όταν έχεις σύνδεση.', 'Could not send. Try again when you are online.'], fbWait: ['Μόλις έστειλες σχόλιο. Δοκίμασε σε λίγο.', 'You just sent one. Try again in a moment.'], fbLabel: ['Το σχόλιό σου', 'Your comment'],
  inT: ['Βάλ’ το στην αρχική οθόνη', 'Add it to your home screen'], inIos: ['Σε iPhone ή iPad: πάτα Κοινοποίηση και μετά Προσθήκη στην οθόνη Αφετηρίας.', 'On iPhone or iPad: tap Share, then Add to Home Screen.'], inAndroid: ['Σε Android: άνοιξε το μενού του browser (⋮) και πάτα Εγκατάσταση εφαρμογής.', 'On Android: open the browser menu (⋮) and tap Install app.'], inOther: ['Άνοιξε το μενού του browser και διάλεξε Εγκατάσταση. Αν δεν υπάρχει, άνοιξε το παιχνίδι με Chrome ή Edge.', 'Open the browser menu and choose Install. If it is not there, open the game in Chrome or Edge.'],
  credit: ['Οι ζωγραφιές έγιναν με AI.', 'The paintings are AI-generated.']
};
