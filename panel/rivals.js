// The six rivals: how each one plays, how often it speaks and how often that is true.
//  skill  chance per decision of playing the solved best move instead of its own habit
//  need   how many usable lines must point at you before it likes to send
//  load   the most it sends by habit;  secret = chance of a secret turn on those sends
//  talk   chance of naming a line when it sends;  truth = chance that line is the real one
// nom / low / acc: the name with its Greek article, for the start of a sentence, inside one, and as an object.
// truth is never shown to the player: the rivals list only counts what they have heard.
// read = when you find its line, lied / told = when its hit follows a false / true call or a warning (all optional).
// warn = after every switch it announces a full, open send for its next turn: the warning, the send, and what it says
//        when the rail is too low or no usable line points at you. It never breaks this promise.
// odds = says the chance that a send comes back to the sender: exact for yours, an estimate for its own.
const RIVALS = [
  { id: 'VEX_CAUTIOUS', name: 'VEX-9', nom: 'Ο VEX-9', low: 'ο VEX-9', acc: 'τον VEX-9', tag: 'Προσεκτικός', skill: 0.1, need: 3, load: 2, secret: 0.1, talk: 0.4, truth: 1,
    meet: 'Αργά και σταθερά.', hurt: 'Καταγράφηκε.', smug: 'Σταθερά.', told: 'Σου το είπα.', win: 'Το ρεύμα έμεινε εδώ.', lose: 'Χρειάζομαι συντήρηση.' },
  { id: 'VEX_GAMBLER', name: 'VEX-9', nom: 'Ο VEX-9', low: 'ο VEX-9', acc: 'τον VEX-9', tag: 'Τζογαδόρος', skill: 0.4, need: 1, load: 3, secret: 0.35, talk: 0.45, truth: 0.8,
    meet: 'Όλα ή τίποτα!', hurt: 'Χα! Άξιζε.', smug: 'Τζακ ποτ!', win: 'Τυχερά κυκλώματα.', lose: 'Ξαναμοίρασε!' },
  { id: 'KNOX', name: 'KNOX', nom: 'Ο KNOX', low: 'ο KNOX', acc: 'τον KNOX', tag: 'Βαρύς', skill: 0.9, need: 2, load: 3, secret: 0.3, talk: 0.25, truth: 1,
    warn: ['Το επόμενο θα πονέσει.', 'Τώρα.', 'Μου το χάλασες.'],
    meet: 'Προειδοποιώ και χτυπάω στα ίσια.', hurt: 'Χμ.', smug: 'Πόνεσε;', told: 'Στο είπα.', win: 'Τέλος.', lose: 'Καλό χτύπημα.' },
  { id: 'MIRA', name: 'MIRA-0', nom: 'Η MIRA-0', low: 'η MIRA-0', acc: 'τη MIRA-0', tag: 'Ψεύτρα;', skill: 0.6, need: 2, load: 3, secret: 0.6, talk: 0.7, truth: 0.45,
    meet: 'Θα σου λέω πάντα την αλήθεια.', hurt: 'Αυτό δεν το περίμενα.', read: 'Ωραία, με διάβασες.', smug: 'Λάθος γραμμή.', lied: 'Με πίστεψες;', win: 'Μην το πάρεις προσωπικά.', lose: 'Τι κρίμα.' },
  { id: 'ECHO', name: 'ECHO', nom: 'Ο ECHO', low: 'ο ECHO', acc: 'τον ECHO', tag: 'Καθρέφτης', skill: 0.7, need: 2, load: 2, secret: 0.4, talk: 0.5, truth: 'mirror', habit: true,
    meet: 'Παίζω όπως εσύ.', hurt: 'Αυτό δεν το έκανες πριν.', smug: 'Το ήξερα.', win: 'Κέρδισες τον εαυτό σου. Σχεδόν.', lose: 'Άλλαξες.' },
  { id: 'VEX_CALC', name: 'VEX-9', nom: 'Ο VEX-9', low: 'ο VEX-9', acc: 'τον VEX-9', tag: 'Υπολογιστής', skill: 1, need: 2, load: 2, secret: 0, talk: 0, truth: 0, odds: true,
    meet: 'Υπολογίζω.', hurt: 'Απίθανο.', smug: 'Αναμενόμενο.', win: 'Όπως το υπολόγισα.', lose: 'Σφάλμα στον υπολογισμό.' }
];
if (typeof module !== 'undefined') module.exports = RIVALS;
