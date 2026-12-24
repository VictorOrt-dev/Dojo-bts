// Sans navigateur. P20 A : règles de l'exercice de l'automate « Du capteur à la sortie » (js/automate.js) et contenu
// (data/logique-automate.json). Le comportement attendu de chaque montage est écrit ici en clair, à la main, puis comparé
// au moteur ; les textes sont ensuite comparés à ce que le moteur calcule.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

export default async function ({ t }) {
  const A = await import('../js/automate.js');
  const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
  const ex = JSON.parse(lire('data/logique-automate.json')).exercices[0];
  const vu = (m, piece) => { const e = A.etat({ ...A.JUSTE, ...m }, piece); return `${e.b1 ? 'B' : '-'}${e.entree ? 'I' : '-'}${e.q ? 'Q' : '-'}${e.marche ? ' tourne' : ' arrêté'}${e.cc ? ' cc' : ''}`; };

  t.section('P20 · chaque montage, sans pièce puis avec pièce');
  // B : voyant du détecteur, I : de l'entrée, Q : de la sortie ; cc : court-circuit.
  const ATTENDU = [
    ['PNP NO, noir à l\'entrée (le montage juste)', {}, '--Q tourne', 'BI- arrêté'],
    ['fil noir cassé', { coupe: true }, '--Q tourne', 'B-Q tourne'],
    ['NPN NO', { sortie: 'npn' }, '--Q tourne', 'B-Q tourne'],
    ['PNP NF', { contact: 'nf' }, 'BI- arrêté', '--Q tourne'],
    ['NPN NF', { sortie: 'npn', contact: 'nf' }, 'B-Q tourne', '--Q tourne'],
    ['PNP NO, noir au 24 V', { noir: '24v' }, '--Q tourne', 'B-Q tourne'],
    ['PNP NO, noir au 0 V', { noir: '0v' }, '--Q tourne', '--- arrêté cc'],
    ['PNP NF, noir au 0 V', { contact: 'nf', noir: '0v' }, '--- arrêté cc', '--Q tourne'],
    ['NPN NO, noir au 24 V', { sortie: 'npn', noir: '24v' }, '--Q tourne', '--- arrêté cc'],
    ['NPN NO, noir au 0 V', { sortie: 'npn', noir: '0v' }, '--Q tourne', 'B-Q tourne'],
    ['noir au 0 V, mais fil cassé', { noir: '0v', coupe: true }, '--Q tourne', 'B-Q tourne']
  ];
  const ecarts = ATTENDU.filter(([, m, sans, avec]) => vu(m, false) !== sans || vu(m, true) !== avec).map(([nom, m]) => `${nom} : ${vu(m, false)} / ${vu(m, true)}`);
  t.ok(!ecarts.length, `${ATTENDU.length} montages, voyants et convoyeur conformes${ecarts.length ? ' — ' + ecarts.join(' | ') : ''}`);
  const montages = ['pnp', 'npn'].flatMap(sortie => ['no', 'nf'].flatMap(contact => ['entree', '24v', '0v'].flatMap(noir => [false, true].map(coupe => ({ sortie, contact, noir, coupe })))));
  const bons = montages.filter(A.respecte);
  t.ok(montages.length === 24 && bons.length === 1 && JSON.stringify(bons[0]) === JSON.stringify(A.JUSTE), 'sur les 24 montages possibles, un seul respecte le programme : PNP, NO, fil noir entier à l\'entrée');
  t.ok(!A.respecte({ ...A.JUSTE, noir: '0v' }) && !A.etat({ ...A.JUSTE, noir: '0v' }, true).marche, 'court-circuit : le convoyeur s\'arrête bien devant la pièce, mais par panne ; le montage reste faux');
  t.ok(['b1', 'entree', 'q'].map(A.voyantSuivant).join() === 'entree,q,', 'ordre de recherche : détecteur, entrée, sortie, puis plus rien');

  t.section('P20 · le contenu dit ce que le moteur calcule');
  const allumes = JSON.stringify(A.CHAINE.filter(k => A.etat(A.JUSTE, true)[k]));
  t.ok(ex.predire.options.length === 3 && ex.predire.options.filter(o => JSON.stringify(o.voyants) === allumes).length === 1, 'prédire : trois propositions, une seule juste');
  t.ok(ex.comprendre.options.length === 3 && ex.comprendre.options.filter(o => o.voyant === A.voyantSuivant(ex.comprendre.apres)).length === 1, 'comprendre : trois propositions, une seule juste');
  const juges = ex.completer.map(c => c.choix.map(x => A.respecte({ ...A.JUSTE, ...x.montage })));
  t.ok(JSON.stringify(juges) === '[[true,false,false,false],[true,false,false]]', 'compléter : un seul détecteur, puis un seul raccordement justes');
  const contredits = ex.completer.flatMap(c => c.choix).filter(x => { const e = A.etat({ ...A.JUSTE, ...x.montage }, true); return /ne s'arrête plus/.test(x.pourquoi) && !e.cc && !e.marche; });
  t.ok(!contredits.length && ex.completer.flatMap(c => c.choix).every(x => x.pourquoi.length > 40), 'chaque choix a son explication ; « ne s\'arrête plus » n\'est dit que d\'un convoyeur qui tourne devant la pièce');
  const cc = ex.completer[1].choix.find(x => x.montage.noir === '0v');
  t.ok(/^Court-circuit/.test(cc.pourquoi) && /protection coupe le 24 V/.test(cc.pourquoi) && /ne s'arrête plus/.test(cc.pourquoi) && /chauffer/.test(cc.risque) && /^En 230 V ou en 400 V, .*erreur de sécurité\. En 24 V aussi, s'il met quelqu'un en danger/.test(cc.risque)
    && /consigné/.test(ex.completer[1].question) && /24 V protégée/.test(ex.completer[1].question),
    'fil noir au 0 V : le court-circuit et ses conséquences expliqués, commande dite protégée et consignée, limite de la règle (230 V, 400 V) rappelée');
  const tout = JSON.stringify(ex);
  t.ok(/repart aussitôt/.test(ex.observer.texte) && /une personne habilitée consigne/.test(ex.observer.texte) && /L'arrêt d'urgence ne remplace pas la consignation/.test(ex.comprendre.securite.texte)
    && /^Mesure réservée à une personne habilitée/.test(ex.comprendre.multimetre) && /cadenasser, identifier, vérifier l'absence de tension.*personne habilitée/.test(JSON.stringify(ex.mots)) && /personne habilitée consigne/.test(ex.retenir) && /pas une sécurité/.test(ex.bilan[1].texte) && !/valid/i.test(tout),
    'sécurité : redémarrage seul, consignation, arrêt d\'urgence insuffisant, mesure réservée à une personne habilitée');

  t.section('P20 · branchement');
  const { MODULES } = await import('../js/modules-donnees.js');
  const registre = JSON.parse(lire('data/statuts.json')).elements[`logique:${ex.id}`];
  t.ok(ex.relecture === true && registre.pedagogique.statut === 'en-relecture' && registre.technique.statut === 'en-relecture' && MODULES.find(m => m.id === 'I01').logique.includes(ex.id), 'module I01, en relecture sur les deux dimensions');
  t.ok(lire('jsconfig.json').includes('"js/automate.js"') && ['js/automate.js', 'js/automate-ecran.js', 'data/logique-automate.json'].every(f => lire('sw.js').includes(`'${f}'`)), 'logique typée (jsconfig.json), fichiers hors ligne (sw.js)');
  t.ok(!/document|window|localStorage|^import/m.test(lire('js/automate.js').replace(/^\s*\/\/.*$/gm, '')), 'logique pure : aucun import, ni DOM ni stockage');
}
