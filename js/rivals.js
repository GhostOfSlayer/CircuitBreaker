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
//  trust  how much it believes you, or 'learn' = it starts unsure and learns faster. Your lies and truths move both (Duel.faith);  nerve = how eager it is to pull;  wit = how well it uses all that
//  mood   what it says while you hide: it believes you, it is not sure, it does not believe you
//  tale   what it tells about the city when it goes out
'use strict';
const RIVALS = [
  { id: 'DIM', name: 'DIM', f: 0, tag: ['20 Watt, φοβάται', '20 watts, afraid'], lie: 0.5, hot: 0, sign: 'flicker', mean: 'lie', hit: 0.95, slip: 0.04, trust: 0.7, nerve: -0.5, wit: 0.5,
    mood: [['Σε πιστεύω… νομίζω.', 'I believe you… I think.'], ['Δεν ξέρω τι να πιστέψω…', 'I do not know what to believe…'], ['Πάλι ψέματα θα μου πεις.', 'You will lie to me again.']], tale: ['Εκατό χρόνια ανάβω και δεν ξέρω για ποιον. Ο ARC δεν μας αφήνει να σβήσουμε.', 'I have been on for a hundred years and I do not know for whom. ARC will not let us go out.'],
    meet: [['Ε… γεια. Να καθίσω εδώ;', 'Um… hi. May I sit here?']], hurt: [['Άουτς!', 'Ouch!'], ['Μυρίζω καμένο.', 'I smell burning.']], smug: [['Συγγνώμη!', 'Sorry!'], ['Δεν το ήθελα!', 'I did not mean to!']], win: [['Κέρδισα; Αλήθεια;', 'I won? Really?']], lose: [['Το ήξερα ότι θα καώ.', 'I knew I would burn out.']] },
  { id: 'FLICK', name: 'FLICK', f: 0, tag: ['60 Watt, τζογαδόρος', '60 watts, gambler'], lie: 0.5, hot: 0.12, sign: 'smile', mean: 'lie', hit: 0.88, slip: 0.12, trust: 0.5, nerve: 0.9, wit: 0.6,
    mood: [['Στον λόγο σου ποντάρω.', 'I bet on your word.'], ['Πενήντα πενήντα.', 'Fifty-fifty.'], ['Μπλοφάρεις. Το βλέπω.', 'You are bluffing. I can see it.']], tale: ['Στοιχημάτισα ότι κάποτε υπήρχε νύχτα. Κανείς δεν τη θυμάται, για να με πληρώσει.', 'I bet that there used to be a night. No one remembers it, so no one pays me.'],
    meet: [['Κάτσε. Θα σε κάψω γρήγορα.', 'Sit. This will burn fast.']], hurt: [['Χα! Άλλη μία!', 'Ha! Again!'], ['Άξιζε!', 'Worth it!']], smug: [['Ωραία μυρωδιά.', 'Lovely smell.'], ['Χα! Το τράβηξες!', 'Ha! You pulled it!']], win: [['Διπλά ή τίποτα;', 'Double or nothing?']], lose: [['Τι βραδιά!', 'What a night!']] },
  { id: 'AMPER', name: 'AMPER', f: 0, tag: ['500 Watt, βαρύς', '500 watts, heavy'], lie: 0.45, hot: 0.05, sign: 'glow', mean: 'live', hit: 0.88, slip: 0.12, trust: 0.75, nerve: 0.2, wit: 0.7,
    mood: [['Ο λόγος σου μετράει.', 'Your word counts.'], ['Θα δούμε.', 'We will see.'], ['Λόγια.', 'Just words.']], tale: ['Φωτίζω μια πλατεία όπου δεν κοιμάται κανείς. Κουράστηκα.', 'I light a square where no one sleeps. I am tired.'],
    meet: [['Κάθισε.', 'Sit.']], hurt: [['Χμ.', 'Hm.'], ['Γαργαλάει.', 'It tickles.']], smug: [['Μικρή λάμπα.', 'Small bulb.'], ['Έτσι.', 'There.']], win: [['Επόμενος.', 'Next.']], lose: [['Έπεσε η ασφάλεια.', 'The fuse is gone.']] },
  { id: 'VERA', name: 'VERA', f: 1, tag: ['40 Watt, γοητεία', '40 watts, charm'], lie: 0.6, hot: 0, sign: 'flicker', mean: 'truth', hit: 0.86, slip: 0.12, trust: 0.25, nerve: 0.1, wit: 0.9,
    mood: [['Σχεδόν σε εμπιστεύομαι.', 'I almost trust you.'], ['Μμ… ίσως.', 'Mm… maybe.'], ['Ξέρω από ψέματα, γλυκό μου.', 'I know a lie when I hear one, dear.']], tale: ['Έλεγα σε όλους ότι πάνω από την πόλη δεν υπάρχει τίποτα. Ήταν το πιο μεγάλο μου ψέμα.', 'I told everyone there is nothing above the city. It was my biggest lie.'],
    meet: [['Εσένα δεν θα σου έλεγα ποτέ ψέματα.', 'I would never lie to you.']], hurt: [['Αγένεια.', 'How rude.'], ['Η γούνα μου!', 'My fur!']], smug: [['Με πίστεψες; Γλυκό.', 'You believed me? Sweet.'], ['Αχ, καημένε φίλε.', 'Oh, poor thing.']], win: [['Σβήσε το φως φεύγοντας.', 'Turn off the light on your way out.']], lose: [['Με διάβασες. Μόνο αυτή τη φορά.', 'You read me. Just this once.']] },
  { id: 'GLINT', name: 'GLINT', f: 0, tag: ['Καθρέφτης', 'Mirror'], lie: 0.5, hot: 0, sign: 'copy', mean: 'lie', hit: 0.88, slip: 0.12, trust: 'learn', nerve: 0.1, wit: 1,
    mood: [['Σε βλέπω καθαρά.', 'I see you clearly.'], ['Θολώνεις.', 'You are getting blurry.'], ['Βλέπω δύο πρόσωπα.', 'I see two faces.']], tale: ['Μια φορά κόπηκε το ρεύμα και καθρέφτισα τον ουρανό. Ήταν γεμάτος φώτα, και κανένα δεν ήταν δικό μας.', 'Once the power failed and I mirrored the sky. It was full of lights, and none of them were ours.'],
    meet: [['Ό,τι δίνεις, παίρνεις.', 'You get what you give.']], hurt: [['Αυτό ήταν δικό σου.', 'That one was yours.']], smug: [['Από εσένα το έμαθα.', 'I learned it from you.']], win: [['Κοιτάξου.', 'Look at yourself.']], lose: [['Ράγισα.', 'I cracked.']] },
  { id: 'NIXIE', name: 'NIXIE', f: 1, tag: ['Μετράει τα πάντα', 'Counts everything'], lie: 0.5, hot: 0, sign: 'number', mean: 'lie', hit: 0.93, slip: 0.07, trust: 'learn', nerve: 0, wit: 1.4,
    mood: [['Αξιοπιστία: υψηλή.', 'Credibility: high.'], ['Αξιοπιστία: μέτρια.', 'Credibility: medium.'], ['Αξιοπιστία: χαμηλή.', 'Credibility: low.']], tale: ['Μέτρησα όλα τα φώτα. Λείπουν μερικές χιλιάδες. Βρίσκονται από πάνω μας.', 'I counted every light. A few thousand are missing. They are above us.'],
    meet: [['Πιθανότητα να κερδίσεις: μικρή.', 'Chance that you win: small.']], hurt: [['Απίθανο.', 'Improbable.']], smug: [['Αναμενόμενο.', 'Expected.']], win: [['Όπως το υπολόγισα.', 'As calculated.']], lose: [['Σφάλμα.', 'Error.']] }
];
const BOSSES = [
  { id: 'CAGE', name: 'CAGE', f: 0, boss: true, rule: 'BARS', tag: ['Boss', 'Boss'], lie: 0.5, hot: 0.05, sign: 'slow', mean: 'lie', hit: 0.9, slip: 0.08, trust: 0.5, nerve: 0, wit: 0.9,
    law: ['Δεν μπορείς να πεις «Τράβα εσύ» δύο φορές στη σειρά.', 'You cannot answer “You pull” twice in a row.'],
    mood: [['Τα λόγια σου περνάνε.', 'Your words may pass.'], ['Στάσου να σε ψάξω.', 'Wait, let me search you.'], ['Από εδώ δεν περνάς.', 'You do not get past me.']], tale: ['Δεν φύλαγα τις λάμπες. Φύλαγα τον διακόπτη από τις λάμπες.', 'I was not guarding the lamps. I was guarding the switch from the lamps.'],
    meet: [['Από εδώ δεν βγαίνει φως.', 'No light leaves this place.']], hurt: [['Το κλουβί αντέχει.', 'The cage holds.']], smug: [['Μέσα κι εσύ.', 'In you go.']], win: [['Κλειδώνω.', 'Locking up.']], lose: [['Πάρε το κλειδί.', 'Take the key.']] },
  { id: 'TWIN', name: 'TWIN', f: 0, boss: true, rule: 'PAIR', tag: ['Boss', 'Boss'], lie: 0.5, hot: 0, sign: 'pair', mean: 'lie', hit: 1, slip: 0, trust: 'learn', nerve: 0.1, wit: 1,
    law: ['Ο ένας λέει πάντα ψέματα, ο άλλος πάντα αλήθεια. Όταν τρέχει ρεύμα μπορεί να αλλάξουν ρόλους, και τότε συνήθως τρεμοπαίζουν.', 'One always lies, the other never does. When current runs they may swap, and then they mostly flicker.'],
    mood: [['Σε πιστεύω! Κι εγώ!', 'I believe you! Me too!'], ['Σε πιστεύω! Εγώ όχι!', 'I believe you! I do not!'], ['Λες ψέματα! Συμφωνώ!', 'You are lying! I agree!']], tale: ['Ο ARC δεν φοβάται τίποτα. Ο ARC φοβάται το σκοτάδι. Διάλεξε.', 'ARC fears nothing. ARC fears the dark. Pick one.'],
    meet: [['Εγώ λέω αλήθεια. Όχι, εγώ!', 'I tell the truth. No, I do!']], hurt: [['Εσύ φταις! Όχι, εσύ!', 'Your fault! No, yours!']], smug: [['Δύο φορές καλύτεροι.', 'Twice as good.']], win: [['Κερδίσαμε! Εγώ κέρδισα!', 'We won! I won!']], lose: [['Σβήνουμε μαζί.', 'We go out together.']] },
  { id: 'ARC', name: 'ARC', f: 0, boss: true, rule: 'FLOOR', floor: 3, tag: ['Τελευταίο boss', 'Last boss'], lie: 0.55, hot: 0.05, sign: 'flicker', mean: 'lie', hit: 0.85, slip: 0.25, trust: 'learn', nerve: 0.2, wit: 1.4,
    law: ['Ο κίνδυνος δεν πέφτει ποτέ κάτω από 3. Και έχει μάθει να τρεμοπαίζει ψεύτικα.', 'The danger never drops below 3. And it has learned to fake a flicker.'],
    mood: [['Δεν θα τολμούσες ψέμα.', 'You would not dare to lie.'], ['Σε ζυγίζω.', 'I am weighing you.'], ['Κάθε λέξη σου είναι ψεύτικη.', 'Every word of yours is false.']], tale: ['Νόμιζα ότι χωρίς εμένα δεν θα έμενε κανένα φως.', 'I thought that without me no light would be left.'],
    meet: [['Όλο το ρεύμα της πόλης είμαι εγώ.', 'All the current in this city is me.']], hurt: [['Αποδεκτή απώλεια.', 'Acceptable loss.']], smug: [['Σκοτάδι.', 'Darkness.']], win: [['Η πόλη μένει δική μου.', 'The city stays mine.']], lose: [['Ποιος… έσβησε… το φως;', 'Who… turned off… the light?']] }
];
const rivalById = (id) => [...RIVALS, ...BOSSES].find((r) => r.id === id);
if (typeof module !== 'undefined') module.exports = { RIVALS, BOSSES, rivalById };
