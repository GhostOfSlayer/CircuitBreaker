// CircuitBreaker: the lamps you play against. Every line of speech is [Greek, English].
//  lie    how often it lies about the lever;  hot = how much more (or less) often than fair it puts current in
//  sign   what gives it away. The player is never told, only shown what happened:
//         'flicker' its light trembles, 'smile' it grins, 'glow' it glows, 'slow' it takes long to speak
//         'number' the number it shows is odd;  'copy' it answers your own last word
//         'pair' two lamps that contradict each other: one always lies, and they may swap when current runs
//  mean   when that happens: 'lie' when it lies, 'truth' when it tells the truth, 'live' when there is current.
//         'copy' lies after a lie of yours ('lie') or after a truth ('truth').
//         These are the signs of a first night; run.js deals new ones for every other night.
//  hit    chance that the sign shows when it should;  slip = chance that it shows when it should not
//  trust  how much it believes you, or 'learn' = it counts your lies;  nerve = how eager it is to pull;  wit = how well it uses all that
'use strict';
const RIVALS = [
  { id: 'DIM', name: 'DIM', f: 0, tag: ['20 Watt, φοβάται', '20 watts, afraid'], lie: 0.5, hot: 0, sign: 'flicker', mean: 'lie', hit: 0.95, slip: 0.04, trust: 0.7, nerve: -0.5, wit: 0.5,
    meet: [['Ε… γεια. Να καθίσω εδώ;', 'Um… hi. May I sit here?']], hurt: [['Άουτς!', 'Ouch!'], ['Μυρίζω καμένο.', 'I smell burning.']], smug: [['Συγγνώμη!', 'Sorry!'], ['Δεν το ήθελα!', 'I did not mean to!']], win: [['Κέρδισα; Αλήθεια;', 'I won? Really?']], lose: [['Το ήξερα ότι θα καώ.', 'I knew I would burn out.']] },
  { id: 'FLICK', name: 'FLICK', f: 0, tag: ['60 Watt, τζογαδόρος', '60 watts, gambler'], lie: 0.5, hot: 0.12, sign: 'smile', mean: 'lie', hit: 0.88, slip: 0.12, trust: 0.5, nerve: 0.9, wit: 0.6,
    meet: [['Κάτσε. Θα σε κάψω γρήγορα.', 'Sit. This will burn fast.']], hurt: [['Χα! Άλλη μία!', 'Ha! Again!'], ['Άξιζε!', 'Worth it!']], smug: [['Ωραία μυρωδιά.', 'Lovely smell.'], ['Χα! Το τράβηξες!', 'Ha! You pulled it!']], win: [['Διπλά ή τίποτα;', 'Double or nothing?']], lose: [['Τι βραδιά!', 'What a night!']] },
  { id: 'AMPER', name: 'AMPER', f: 0, tag: ['500 Watt, βαρύς', '500 watts, heavy'], lie: 0.45, hot: 0.05, sign: 'glow', mean: 'live', hit: 0.88, slip: 0.12, trust: 0.75, nerve: 0.2, wit: 0.7,
    meet: [['Κάθισε.', 'Sit.']], hurt: [['Χμ.', 'Hm.'], ['Γαργαλάει.', 'It tickles.']], smug: [['Μικρή λάμπα.', 'Small bulb.'], ['Έτσι.', 'There.']], win: [['Επόμενος.', 'Next.']], lose: [['Έπεσε η ασφάλεια.', 'The fuse is gone.']] },
  { id: 'VERA', name: 'VERA', f: 1, tag: ['40 Watt, γοητεία', '40 watts, charm'], lie: 0.6, hot: 0, sign: 'flicker', mean: 'truth', hit: 0.86, slip: 0.12, trust: 0.25, nerve: 0.1, wit: 0.9,
    meet: [['Εσένα δεν θα σου έλεγα ποτέ ψέματα.', 'I would never lie to you.']], hurt: [['Αγένεια.', 'How rude.'], ['Η γούνα μου!', 'My fur!']], smug: [['Με πίστεψες; Γλυκό.', 'You believed me? Sweet.'], ['Αχ, καημένε φίλε.', 'Oh, poor thing.']], win: [['Σβήσε το φως φεύγοντας.', 'Turn off the light on your way out.']], lose: [['Με διάβασες. Μόνο αυτή τη φορά.', 'You read me. Just this once.']] },
  { id: 'GLINT', name: 'GLINT', f: 0, tag: ['Καθρέφτης', 'Mirror'], lie: 0.5, hot: 0, sign: 'copy', mean: 'lie', hit: 0.88, slip: 0.12, trust: 'learn', nerve: 0.1, wit: 1,
    meet: [['Ό,τι δίνεις, παίρνεις.', 'You get what you give.']], hurt: [['Αυτό ήταν δικό σου.', 'That one was yours.']], smug: [['Από εσένα το έμαθα.', 'I learned it from you.']], win: [['Κοιτάξου.', 'Look at yourself.']], lose: [['Ράγισα.', 'I cracked.']] },
  { id: 'NIXIE', name: 'NIXIE', f: 1, tag: ['Μετράει τα πάντα', 'Counts everything'], lie: 0.5, hot: 0, sign: 'number', mean: 'lie', hit: 0.93, slip: 0.07, trust: 'learn', nerve: 0, wit: 1.4,
    meet: [['Πιθανότητα να κερδίσεις: μικρή.', 'Chance that you win: small.']], hurt: [['Απίθανο.', 'Improbable.']], smug: [['Αναμενόμενο.', 'Expected.']], win: [['Όπως το υπολόγισα.', 'As calculated.']], lose: [['Σφάλμα.', 'Error.']] }
];
const BOSSES = [
  { id: 'CAGE', name: 'CAGE', f: 0, boss: true, rule: 'BARS', tag: ['Boss', 'Boss'], lie: 0.5, hot: 0.05, sign: 'slow', mean: 'lie', hit: 0.9, slip: 0.08, trust: 0.5, nerve: 0, wit: 0.9,
    law: ['Δεν μπορείς να πεις «Τράβα εσύ» δύο φορές στη σειρά.', 'You cannot answer “You pull” twice in a row.'],
    meet: [['Από εδώ δεν βγαίνει φως.', 'No light leaves this place.']], hurt: [['Το κλουβί αντέχει.', 'The cage holds.']], smug: [['Μέσα κι εσύ.', 'In you go.']], win: [['Κλειδώνω.', 'Locking up.']], lose: [['Πάρε το κλειδί.', 'Take the key.']] },
  { id: 'TWIN', name: 'TWIN', f: 0, boss: true, rule: 'PAIR', tag: ['Boss', 'Boss'], lie: 0.5, hot: 0, sign: 'pair', mean: 'lie', hit: 1, slip: 0, trust: 'learn', nerve: 0.1, wit: 1,
    law: ['Ο ένας λέει πάντα ψέματα, ο άλλος πάντα αλήθεια. Όταν τρέχει ρεύμα μπορεί να αλλάξουν ρόλους, και τότε συνήθως τρεμοπαίζουν.', 'One always lies, the other never does. When current runs they may swap, and then they mostly flicker.'],
    meet: [['Εγώ λέω αλήθεια. Όχι, εγώ!', 'I tell the truth. No, I do!']], hurt: [['Εσύ φταις! Όχι, εσύ!', 'Your fault! No, yours!']], smug: [['Δύο φορές καλύτεροι.', 'Twice as good.']], win: [['Κερδίσαμε! Εγώ κέρδισα!', 'We won! I won!']], lose: [['Σβήνουμε μαζί.', 'We go out together.']] },
  { id: 'ARC', name: 'ARC', f: 0, boss: true, rule: 'FLOOR', floor: 3, tag: ['Τελευταίο boss', 'Last boss'], lie: 0.55, hot: 0.05, sign: 'flicker', mean: 'lie', hit: 0.85, slip: 0.25, trust: 'learn', nerve: 0.2, wit: 1.4,
    law: ['Ο κίνδυνος δεν πέφτει ποτέ κάτω από 3. Και έχει μάθει να τρεμοπαίζει ψεύτικα.', 'The danger never drops below 3. And it has learned to fake a flicker.'],
    meet: [['Όλο το ρεύμα της πόλης είμαι εγώ.', 'All the current in this city is me.']], hurt: [['Αποδεκτή απώλεια.', 'Acceptable loss.']], smug: [['Σκοτάδι.', 'Darkness.']], win: [['Η πόλη μένει δική μου.', 'The city stays mine.']], lose: [['Ποιος… έσβησε… το φως;', 'Who… turned off… the light?']] }
];
const rivalById = (id) => [...RIVALS, ...BOSSES].find((r) => r.id === id);
if (typeof module !== 'undefined') module.exports = { RIVALS, BOSSES, rivalById };
