// CircuitBreaker: the six rivals and the three bosses. How each one plays, how often it speaks and how often that is true.
//  skill  chance per decision of playing the solved best move instead of its own habit
//  need   how many usable lines must point at you before it likes to send
//  load   the most it sends by habit;  secret = chance of a secret turn on those sends
//  talk   chance of naming a line when it sends;  truth = chance that line is the real one ('mirror' = as honest as you)
//  warn   after every switch it announces a full, open send for its next turn: the warning, the send, and what it says
//         when the rail is too low or no usable line points at you. It never breaks this promise.
//  odds   says the chance that a send comes back to the sender: exact for yours, an estimate for its own.
//  habit  remembers which line you lean on;  rule = the boss rule in duel.js
// Every line of speech is [Greek, English]. read = you found its line, lied / told = its hit follows a false / true call.
// How honest a rival is never shows in the game: the rivals page only counts what the player has heard.
'use strict';
const RIVALS = [
  { id: 'VEX_CAUTIOUS', name: 'VEX-9', f: 0, tag: ['Προσεκτικός', 'Cautious'], skill: 0.1, need: 3, load: 2, secret: 0.1, talk: 0.4, truth: 1,
    meet: [['Αργά και σταθερά.', 'Slow and steady.'], ['Μέτρησα τις γραμμές δύο φορές.', 'I counted the lines twice.']],
    hurt: [['Καταγράφηκε.', 'Logged.'], ['Αυτό ήταν εκτός σχεδίου.', 'That was not in the plan.']],
    smug: [['Σταθερά.', 'Steady.']], told: [['Σου το είπα.', 'I told you.']],
    win: [['Το ρεύμα έμεινε εδώ.', 'The current stayed here.']], lose: [['Χρειάζομαι συντήρηση.', 'I need maintenance.']] },
  { id: 'VEX_GAMBLER', name: 'VEX-9', f: 0, tag: ['Τζογαδόρος', 'Gambler'], skill: 0.4, need: 1, load: 3, secret: 0.35, talk: 0.45, truth: 0.8,
    meet: [['Όλα ή τίποτα!', 'All or nothing!'], ['Έχω καλό προαίσθημα.', 'I have a good feeling.']],
    hurt: [['Χα! Άξιζε.', 'Ha! Worth it.'], ['Πάλι από την αρχή.', 'Roll it again.']],
    smug: [['Τζακ ποτ!', 'Jackpot!']], lied: [['Χα! Το έχαψες.', 'Ha! You bought it.']], told: [['Και σου το έδωσα στο πιάτο!', 'And I handed it to you!']],
    win: [['Τυχερά κυκλώματα.', 'Lucky circuits.']], lose: [['Ξαναμοίρασε!', 'Deal again!']] },
  { id: 'KNOX', name: 'KNOX', f: 0, tag: ['Βαρύς', 'Heavy'], skill: 0.9, need: 2, load: 3, secret: 0.3, talk: 0.25, truth: 1,
    warn: [['Το επόμενο θα πονέσει.', 'The next one will hurt.'], ['Τώρα.', 'Now.'], ['Μου το χάλασες.', 'You ruined it.']],
    meet: [['Προειδοποιώ και χτυπάω στα ίσια.', 'I warn, then I hit straight.']],
    hurt: [['Χμ.', 'Hm.'], ['Η πλάκα κράτησε. Σχεδόν.', 'Plate held. Mostly.']],
    smug: [['Πόνεσε;', 'Did it hurt?']], told: [['Στο είπα.', 'I said so.']],
    win: [['Τέλος.', 'Done.']], lose: [['Καλό χτύπημα.', 'Good hit.']] },
  { id: 'MIRA', name: 'MIRA-0', f: 1, tag: ['Ψεύτρα;', 'Liar?'], skill: 0.6, need: 2, load: 3, secret: 0.6, talk: 0.7, truth: 0.45,
    meet: [['Θα σου λέω πάντα την αλήθεια.', 'I will always tell you the truth.'], ['Κοίτα με στα μάτια.', 'Look me in the eye.']],
    hurt: [['Αυτό δεν το περίμενα.', 'I did not expect that.']], read: [['Ωραία, με διάβασες.', 'Nice, you read me.']],
    smug: [['Λάθος γραμμή.', 'Wrong line.']], lied: [['Με πίστεψες;', 'You believed me?']], told: [['Σου είπα αλήθεια. Κρίμα.', 'I told the truth. Pity.']],
    win: [['Μην το πάρεις προσωπικά.', 'Do not take it personally.']], lose: [['Τι κρίμα.', 'What a shame.']] },
  { id: 'ECHO', name: 'ECHO', f: 0, tag: ['Καθρέφτης', 'Mirror'], skill: 0.7, need: 2, load: 2, secret: 0.4, talk: 0.5, truth: 'mirror', habit: true,
    meet: [['Παίζω όπως εσύ. Και λέω ψέματα όσο εσύ.', 'I play like you. And I lie as much as you do.']],
    hurt: [['Αυτό δεν το έκανες πριν.', 'You did not do that before.']], smug: [['Το ήξερα.', 'I knew it.']], lied: [['Από σένα το έμαθα.', 'I learned that from you.']],
    win: [['Κέρδισες τον εαυτό σου. Σχεδόν.', 'You beat yourself. Almost.']], lose: [['Άλλαξες.', 'You changed.']] },
  { id: 'VEX_CALC', name: 'VEX-9', f: 0, tag: ['Υπολογιστής', 'Calculator'], skill: 1, need: 2, load: 2, secret: 0, talk: 0, truth: 0, odds: true,
    meet: [['Υπολογίζω.', 'Calculating.']], hurt: [['Απίθανο.', 'Improbable.']], smug: [['Αναμενόμενο.', 'Expected.']],
    win: [['Όπως το υπολόγισα.', 'As calculated.']], lose: [['Σφάλμα στον υπολογισμό.', 'Error in calculation.']] }
];
const BOSSES = [
  { id: 'WARDEN', name: 'WARDEN', f: 0, boss: true, rule: 'LOCK', tag: ['Δεσμοφύλακας', 'Boss'], skill: 0.5, need: 2, load: 2, secret: 0.2, talk: 0.3, truth: 1,
    law: ['Μετά από κάθε σειρά του κλειδώνει μία γραμμή που τον δείχνει.', 'After each of its turns it locks one line that points at it.'],
    meet: [['Από εδώ δεν περνά κανείς.', 'Nobody gets past me.']], hurt: [['Ράγισε. Δεν έσπασε.', 'Cracked. Not broken.']], smug: [['Πίσω στη θέση σου.', 'Back to your place.']], told: [['Σου είπα από πού.', 'I told you where.']],
    win: [['Κανείς δεν ανεβαίνει.', 'Nobody goes up.']], lose: [['Η σκάλα είναι δική σου.', 'The stairs are yours.']] },
  { id: 'MIMIC', name: 'MIMIC', f: 0, boss: true, rule: 'COPY', tag: ['Αντιγραφέας', 'Boss'], skill: 0.65, need: 2, load: 3, secret: 0.4, talk: 0.5, truth: 'mirror', habit: true,
    law: ['Ό,τι βοήθεια χρησιμοποιείς, τη χρησιμοποιεί κι αυτός στην επόμενη σειρά του.', 'Whatever aid you use, it uses too on its next turn.'],
    meet: [['Δείξε μου τι έχεις. Θα κρατήσω αντίγραφο.', 'Show me what you have. I will keep a copy.']], hurt: [['Αντίγραφο πόνου.', 'A copy of pain.']], smug: [['Δική σου κίνηση, με επιστροφή.', 'Your move, returned.']],
    win: [['Ήμουν εσύ, αλλά καλύτερος.', 'I was you, only better.']], lose: [['Το πρωτότυπο νικά το αντίγραφο.', 'The original beats the copy.']] },
  { id: 'OVERSEER', name: 'OVERSEER', f: 0, boss: true, rule: 'HOTRAIL', tag: ['Επόπτης', 'Boss'], skill: 0.8, need: 2, load: 3, secret: 0.3, talk: 0, truth: 0,
    law: ['Η ράγα ξεκινά γεμάτη και δεν πέφτει ποτέ κάτω από 3.', 'The rail starts full and never drops below 3.'],
    meet: [['Το κτίριο είμαι εγώ.', 'I am the building.']], hurt: [['Αποδεκτή απώλεια.', 'Acceptable loss.']], smug: [['Το ρεύμα είναι δικό μου.', 'The current is mine.']],
    win: [['Το κτίριο κερδίζει πάντα.', 'The building always wins.']], lose: [['Το κτίριο… σβήνει.', 'The building… goes dark.']] }
];
const rivalById = (id) => [...RIVALS, ...BOSSES].find((r) => r.id === id);
if (typeof module !== 'undefined') module.exports = { RIVALS, BOSSES, rivalById };
