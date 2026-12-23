// Sans navigateur. Lot 5 · 5.2 : schémas du bâtiment (js/schemas.js, data/schemas-batiment.json).
// Z1 : moteur : points de jonction (T, trois bouts), croisement sans liaison, équipotentielles, défauts de dessin.
// Z2 : données : appareils de la bibliothèque, bornes sur la grille, conducteurs droits, aucun défaut, « en relecture ».
// Z3 : chaque schéma est électriquement juste : équipotentielles attendues, commande sur la phase, neutre direct
//      au récepteur, PE à la borne de terre du luminaire.
// Z4 : rendu noir sur blanc, couleur seulement sur demande, élément actif, cartouche « en relecture ».
// Z5 : schémas publiés à jour (docs/schemas/), branchement (types, hors ligne, logique pure).
// Z6 : unifilaire du tableau (chaque départ sous un 30 mA, type A où il le faut, parafoudre protégé), plans
//      architecturaux (prises et éclairage séparés, va-et-vient par la boîte du point lumineux), repères français.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const couleurs = svg => new Set([...svg.replace(/<style>[\s\S]*?<\/style>/, '').matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(m => m[1].toLowerCase()).filter(c => c !== 'none'));
/** Contrôle simple de bonne formation : balises équilibrées, aucune esperluette nue. */
function bienForme(svg) {
  const pile = [];
  for (const [, ferme, nom, auto] of svg.replace(/<style>[\s\S]*?<\/style>/, '').matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
    if (auto) continue;
    if (ferme) { if (pile.pop() !== nom) return false; } else pile.push(nom);
  }
  return pile.length === 0 && !/&(?!amp;|lt;|gt;|quot;)/.test(svg);
}
const nets = liste => JSON.stringify(liste.map(g => [...g].sort()).sort((a, b) => a[0].localeCompare(b[0])));

export default async function ({ t }) {
  const M = await import('../js/schemas.js');
  const { symbole, bornes, PAS } = await import('../js/symboles.js');
  const { equipotentielles, jonctions, anomalies, dessinerSchema } = M;

  t.section('Z1. Moteur : jonctions, croisements, équipotentielles, défauts');
  const base = { id: 'essai', titre: 'Essai', largeur: 200, hauteur: 200 };
  const croix = { ...base, appareils: [], conducteurs: [[[0, 50], [100, 50]], [[50, 0], [50, 100]]], potentiels: [{ nom: 'A', x: 0, y: 50 }, { nom: 'B', x: 50, y: 0 }] };
  t.ok(jonctions(croix).length === 0 && equipotentielles(croix).length === 2, 'croisement sans bout commun : ni point, ni liaison (deux équipotentielles)');
  const te = { ...croix, conducteurs: [[[0, 50], [100, 50]], [[50, 50], [50, 100]]], potentiels: [{ nom: 'A', x: 0, y: 50 }, { nom: 'B', x: 50, y: 100 }] };
  t.ok(JSON.stringify(jonctions(te)) === '[[50,50]]' && nets(equipotentielles(te)) === '[["=A","=B"]]', 'bout posé sur un conducteur (T) : un point de jonction, une seule équipotentielle');
  const coin = { ...base, appareils: [], conducteurs: [[[0, 0], [50, 0]], [[50, 0], [50, 50]]], potentiels: [{ nom: 'A', x: 0, y: 0 }, { nom: 'B', x: 50, y: 50 }] };
  const trois = { ...coin, conducteurs: [...coin.conducteurs, [[50, 0], [100, 0]]], potentiels: [...coin.potentiels, { nom: 'C', x: 100, y: 0 }] };
  t.ok(jonctions(coin).length === 0 && JSON.stringify(jonctions(trois)) === '[[50,0]]', 'coin (deux bouts) sans point ; trois bouts réunis : un point');
  const contact = { ...base, appareils: [{ repere: 'S1', symbole: 'contact-no', x: 50, y: 50 }], conducteurs: [[[0, 50], [50, 50]], [[50, 90], [50, 120]]], potentiels: [{ nom: 'L', x: 0, y: 50 }, { nom: 'R', x: 50, y: 120 }] };
  t.ok(nets(equipotentielles(contact)) === '[["=L","S1:13"],["=R","S1:14"]]', 'un contact sépare deux équipotentielles (ses bornes ne sont reliées que par le conducteur)');
  t.ok(anomalies(contact).length === 0, 'schéma d\'essai sans défaut');
  const enLAir = { ...contact, conducteurs: [...contact.conducteurs, [[120, 10], [150, 10]]] };
  const biais = { ...contact, conducteurs: [...contact.conducteurs, [[0, 50], [30, 80]]] };
  const nonRaccorde = { ...contact, conducteurs: [contact.conducteurs[0]], potentiels: [contact.potentiels[0]] };
  t.ok(anomalies(enLAir).some(a => /bout en l'air/.test(a)) && anomalies(biais).some(a => /en biais/.test(a)) &&
    anomalies(nonRaccorde).includes('S1:14 non raccordée') && anomalies({ ...nonRaccorde, appareils: [{ ...contact.appareils[0], libres: ['14'] }] }).length === 0,
  'défauts détectés : bout en l\'air, segment en biais, borne non raccordée (sauf borne déclarée libre)');
  const avecTexte = (x, y, txt) => anomalies({ ...contact, textes: [{ x, y, t: txt }] }).filter(a => /hors du cadre/.test(a)).length;
  t.ok(avecTexte(10, 100, 'Court') === 0 && avecTexte(10, 100, 'x'.repeat(60)) === 1 && avecTexte(10, 165, 'Court') === 1 && avecTexte(10, 25, 'Court') === 1,
    'texte hors du cadre détecté : trop long à droite, dans le cartouche, dans le bandeau du haut (un texte qui tient passe)');

  const coude = { ...base, appareils: [], conducteurs: [[[0, 0], [50, 0], [50, 50]], [[50, 0], [100, 0]]], potentiels: [{ nom: 'A', x: 0, y: 0 }, { nom: 'B', x: 50, y: 50 }, { nom: 'C', x: 100, y: 0 }] };
  t.ok(JSON.stringify(jonctions(coude)) === '[[50,0]]' && equipotentielles(coude).length === 1, 'bout posé sur le coude d\'un autre conducteur : un point de jonction (T à trois branches)');
  const superposes = { ...contact, conducteurs: [...contact.conducteurs, [[0, 50], [30, 50]]] };
  const potentielSeul = { ...contact, potentiels: [...contact.potentiels, { nom: 'N', x: 25, y: 50 }] };
  t.ok(anomalies(superposes).some(a => /segments superposés/.test(a)) && anomalies(potentielSeul).includes('potentiel N non raccordé') &&
    anomalies({ ...contact, conducteurs: [...contact.conducteurs, []] }).some(a => /moins de deux points/.test(a)) && avecTexte(2, 100, 'Court') === 1,
    'défauts détectés : segments superposés, potentiel posé hors d\'un sommet, conducteur vide, texte qui sort à gauche');
  const parSommets = { ...base, appareils: [], conducteurs: [[[0, 50], [50, 50], [100, 50]], [[50, 0], [50, 50], [50, 100]]], potentiels: [{ nom: 'A', x: 0, y: 50 }, { nom: 'B', x: 100, y: 50 }, { nom: 'C', x: 50, y: 0 }, { nom: 'D', x: 50, y: 100 }] };
  const retourneTexte = { ...contact, appareils: [{ repere: 'Q1', symbole: 'disjoncteur-divisionnaire', x: 50, y: 50, retourne: true }] };
  t.ok(anomalies(parSommets).includes('liaison sans point de jonction en 50,50') && anomalies(retourneTexte).some(a => /symbole à texte retourné/.test(a)) &&
    anomalies({ ...contact, conducteurs: [...contact.conducteurs, [[0, 50], [0, 50]]] }).some(a => /longueur nulle/.test(a)) &&
    anomalies({ ...contact, conducteurs: [...contact.conducteurs, [[0, 50], [0, 90], [0, 70]]] }).some(a => /revient sur lui-même/.test(a)),
    'défauts détectés : croisement par deux sommets (relié par le calcul, pas par le dessin), symbole à texte retourné, segment nul, demi-tour');
  const avecBout = { ...parSommets, conducteurs: [...parSommets.conducteurs, [[50, 50], [80, 50], [80, 80]]], potentiels: [...parSommets.potentiels, { nom: 'E', x: 80, y: 80 }] };
  t.ok(!anomalies(avecBout).some(a => /liaison sans point/.test(a)) && anomalies(avecBout).some(a => /segments superposés/.test(a)) && JSON.stringify(jonctions(avecBout)) === '[[50,50]]',
    'sommet commun où arrive le bout d\'un troisième conducteur : point de jonction dessiné, pas de « liaison sans point » (le recouvrement, inévitable ici, est signalé à part)');

  t.section('Z2. Données des schémas du bâtiment');
  const donnees = JSON.parse(lire('data/schemas-batiment.json')).schemas;
  const ids = donnees.map(s => s.id);
  t.ok(['simple-allumage', 'va-et-vient', 'telerupteur', 'minuterie', 'tableau-logement', 'plan-chambre', 'plan-couloir'].every(id => ids.includes(id)) && new Set(ids).size === ids.length, `schémas : ${ids.join(', ')}, identifiants uniques`);
  t.ok(donnees.every(s => s.statut === 'en-relecture' && s.titre && s.representation), 'chaque schéma : titre, représentation, statut « en relecture » (jamais validé par un script)');
  t.ok(donnees.every(s => s.appareils.every(a => symbole(a.symbole))), 'tous les appareils viennent de la bibliothèque de symboles');
  t.ok(donnees.every(s => s.appareils.every(a => bornes(a.symbole, a).every(b => b.x % PAS === 0 && b.y % PAS === 0))), `toutes les bornes sur la grille de ${PAS}`);
  const defauts = donnees.flatMap(s => anomalies(s).map(a => `${s.id} : ${a}`));
  t.ok(defauts.length === 0, `aucun défaut de dessin : ${defauts.join(' ; ') || 'aucun'}`);
  t.ok(donnees.every(s => new Set(s.appareils.map(a => a.repere)).size === s.appareils.length), 'repères uniques dans chaque schéma');

  t.section('Z3. Chaque schéma est électriquement juste');
  const ATTENDU = {
    'simple-allumage': [['=L', 'S1:13'], ['S1:14', 'E1:1'], ['E1:2', '=N'], ['=PE', 'X1:X']],
    'va-et-vient': [['=L', 'S1:11'], ['S1:14', 'S2:14'], ['S1:12', 'S2:12'], ['S2:11', 'E1:1'], ['E1:2', '=N'], ['=PE', 'X1:X']],
    telerupteur: [['=L', 'S1:13', 'S2:13', 'S3:13', 'KL1:1'], ['S1:14', 'S2:14', 'S3:14', 'KL1:A1'], ['KL1:A2', 'E1:2', '=N'], ['KL1:2', 'E1:1'], ['=PE', 'X1:X']],
    minuterie: [['=L', 'S1:13', 'S2:13', 'S3:13', 'KA1:1'], ['S1:14', 'S2:14', 'S3:14', 'KA1:A1'], ['KA1:A2', 'E1:2', '=N'], ['KA1:2', 'E1:1'], ['=PE', 'X1:X']],
    'tableau-logement': [['=Arrivée', 'AGCP:1'], ['AGCP:2', 'Q1:1', 'Q2:1', 'Q6:1'], ['Q1:2', 'F1:1'], ['F1:PE', '=PE'], ['Q2:2', 'Q3:1', 'Q4:1', 'Q5:1', 'Q9:1'],
      ['Q3:2', 'KM1:1'], ['Q9:2', 'P1:13'], ['P1:14', 'KM1:A1'], ['KM1:A2', '=N de Q9'], ['KM1:2', '=C1'], ['Q4:2', '=C2'], ['Q5:2', '=C3'], ['Q6:2', 'Q7:1', 'Q8:1'], ['Q7:2', '=C4'], ['Q8:2', '=C5']],
    'plan-chambre': [['=C2', 'E1:C', 'S1:C'], ['=C3', 'P1:C', 'P2:C', 'P3:C']],
    'plan-couloir': [['TD:C', 'E1:C', 'S1:C', 'S2:C']]
  };
  for (const s of donnees) {
    t.ok(ATTENDU[s.id] && nets(equipotentielles(s)) === nets(ATTENDU[s.id]), `${s.id} : équipotentielles attendues (${ATTENDU[s.id]?.map(g => g.join('-')).join(' | ')})`);
  }
  const commandes = s => s.appareils.filter(a => symbole(a.symbole).famille !== 'architecture' && /^(S|KL|KM|P)\d/.test(a.repere)).map(a => a.repere);
  const surNeutre = donnees.flatMap(s => equipotentielles(s).filter(g => g.some(b => /^=N( |$)/.test(b))).flatMap(g => g.filter(b => commandes(s).some(r => b.startsWith(`${r}:`) && !/:A2$/.test(b))).map(b => `${s.id} ${b}`)));
  t.ok(surNeutre.length === 0, `aucun contact de commande sur le neutre (la commande coupe la phase) : ${surNeutre.join(', ') || 'aucun'}`);
  const developpes = donnees.filter(s => s.representation === 'schéma développé');
  t.ok(developpes.length === 4, `schémas développés : ${developpes.map(s => s.id).join(', ')} (les vérifications suivantes leur sont propres)`);
  t.ok(developpes.every(s => equipotentielles(s).some(g => g.includes('=N') && g.includes('E1:2'))), 'le neutre arrive directement à la lampe, sans contact');
  t.ok(developpes.every(s => nets(equipotentielles(s).filter(g => g.includes('=PE'))) === '[["=PE","X1:X"]]'), 'le PE ne va qu\'à la borne de terre du luminaire, jamais à un contact');
  const vv = donnees.find(s => s.id === 'va-et-vient');
  const y = (rep, id) => { const a = vv.appareils.find(x => x.repere === rep); return bornes(a.symbole, a).find(b => b.id === id).y; };
  t.ok(y('S1', '11') < y('S1', '14') && y('S2', '11') > y('S2', '14'), 'va-et-vient lu de haut en bas : commun de S1 en haut (côté L), commun de S2 en bas (côté lampe)');
  t.ok(developpes.every(s => s.textes.some(x => /L et N : même disjoncteur Ph\+N/.test(x.t) && /30 mA/.test(x.t))),
    'source : L et N du même disjoncteur, en aval d\'un différentiel 30 mA (jamais un neutre pris ailleurs)');
  t.ok(donnees.find(s => s.id === 'telerupteur').textes.some(x => /Poussoirs seulement/.test(x.t)), 'télérupteur : jamais d\'interrupteur à la place des poussoirs');
  const mi = donnees.find(s => s.id === 'minuterie');
  t.ok(mi.textes.some(x => /Poussoirs seulement/.test(x.t)) && mi.textes.some(x => /Raccordement 4 fils/.test(x.t)) && mi.textes.some(x => /†/.test(x.t) && /formateur/.test(x.t)),
    'minuterie : poussoirs seulement, raccordement 4 fils dit, symbole de la minuterie signalé à vérifier (†)');

  t.section('Z4. Rendu noir sur blanc');
  const rendu = dessinerSchema(donnees[0]);
  t.ok(rendu.startsWith('<svg') && rendu.includes(`data-schema="${donnees[0].id}"`) && /<rect width="\d+" height="\d+" fill="#fff"\/>/.test(rendu), 'SVG autonome, fond blanc, marqué de son identifiant');
  const hors = [...new Set(donnees.flatMap(s => [...couleurs(dessinerSchema(s))]))].filter(c => !['#000', '#fff'].includes(c));
  t.ok(hors.length === 0, `aucune couleur hors du noir et du blanc (feuille de style à part) : ${hors.join(', ') || 'aucune'}`);
  t.ok(!rendu.includes('class="schema couleur"') && dessinerSchema(donnees[0], { couleur: true }).includes('class="schema couleur"'), 'couleur d\'interaction seulement sur demande');
  const actif = dessinerSchema(donnees[0], { actif: 'S1' });
  t.ok((actif.match(/class="sym actif"/g) ?? []).length === 1 && actif.includes('class="sym actif" data-symbole="contact-no"'), 'élément actif : le seul appareil demandé');
  t.ok(donnees.every(s => /non validé par un formateur/.test(dessinerSchema(s)) && dessinerSchema(s).includes(`>${s.titre} · ${s.representation}<`)), 'cartouche : titre, représentation, « non validé par un formateur »');
  t.ok((dessinerSchema(donnees.find(s => s.id === 'telerupteur')).match(/<circle [^>]*r="1.8"/g) ?? []).length === 6, 'télérupteur : 6 points de jonction (3 sur la phase, 2 sur le retour des poussoirs, 1 sur le neutre)');

  const piege = dessinerSchema({ ...donnees[0], id: '"><script>x</script>', titre: '<b>T</b> & "q"' });
  t.ok(!piege.includes('<script>') && !piege.includes('<b>') && piege.includes('data-schema="&quot;&gt;&lt;script&gt;') && donnees.every(s => bienForme(dessinerSchema(s))),
    'rendu sûr : identifiant et titre échappés (aucune balise injectée), SVG bien formé pour chaque schéma');

  t.section('Z5. Schémas publiés et branchement');
  const { fichier } = await import('../outils/dessiner-schemas.mjs');
  const perimes = donnees.filter(s => !fs.existsSync(path.join(RACINE, fichier(s.id))) || lire(fichier(s.id)) !== dessinerSchema(s)).map(s => s.id);
  t.ok(perimes.length === 0, `docs/schemas/*.svg à jour (sinon : node outils/dessiner-schemas.mjs) : ${perimes.join(', ') || 'tous'}`);
  const jsconfig = JSON.parse(lire('jsconfig.json').replace(/^\s*\/\/.*$/gm, ''));
  t.ok(jsconfig.files.includes('js/schemas.js') && ['js/schemas.js', 'data/schemas-batiment.json'].every(f => lire('sw.js').includes(`'${f}'`)), 'module typé (jsconfig.json), module et données hors ligne (sw.js)');
  const source = lire('js/schemas.js');
  t.ok([...source.matchAll(/^import .* from '(.+)';$/gm)].map(m => m[1]).join() === './symboles.js' && !/document|window|localStorage/.test(source), 'logique pure : n\'importe que la bibliothèque de symboles, ni DOM ni stockage');

  t.section('Z6. Tableau en unifilaire, plans architecturaux, repères');
  const tab = donnees.find(s => s.id === 'tableau-logement');
  t.ok(tab.representation === 'schéma unifilaire' && ['plan-chambre', 'plan-couloir'].every(id => donnees.find(s => s.id === id).representation === 'schéma architectural'),
    'représentations : unifilaire pour le tableau, architectural pour les plans');
  // Remonte un départ jusqu'à l'appareil qui l'alimente, de borne de sortie (2) en borne d'entrée (1).
  const netsTab = equipotentielles(tab);
  const symboleDe = rep => tab.appareils.find(a => a.repere === rep)?.symbole;
  const amont = depart => {
    const chemin = [];
    let net = netsTab.find(g => g.includes(`=${depart}`));
    for (let i = 0; net && i < 10; i++) {
      const sortie = net.find(b => /:2$/.test(b));
      if (!sortie) break;
      const rep = sortie.split(':')[0];
      chemin.push(symboleDe(rep));
      net = netsTab.find(g => g.includes(`${rep}:1`));
    }
    return chemin;
  };
  const departs = ['C1', 'C2', 'C3', 'C4', 'C5'];
  t.ok(departs.every(c => amont(c)[0] !== undefined && amont(c).includes('disjoncteur-divisionnaire') && amont(c).some(x => /^id-30ma-/.test(x)) && amont(c).at(-1) === 'disjoncteur-branchement'),
    `chaque départ : un disjoncteur divisionnaire, sous un 30 mA, en aval de l'AGCP (${departs.map(c => `${c} ← ${amont(c).join(' ← ')}`).join(' ; ')})`);
  t.ok(['C4', 'C5'].every(c => amont(c).includes('id-30ma-a')) && /Plaque de cuisson/.test(tab.textes.find(x => x.t.startsWith('C4')).t) && /Lave-linge/.test(tab.textes.find(x => x.t.startsWith('C5')).t),
    'plaque de cuisson (C4) et lave-linge (C5) sous le 30 mA type A');
  // D11 complétée par le porteur le 2026-12-23 : au moins 2 interrupteurs différentiels 30 mA, 8 circuits au plus chacun.
  const ids30 = tab.appareils.filter(a => /^id-30ma-/.test(a.symbole)).map(a => a.repere);
  const circuits = rep => (netsTab.find(g => g.includes(`${rep}:2`)) ?? []).filter(b => /:1$/.test(b) && symboleDe(b.split(':')[0]) === 'disjoncteur-divisionnaire').length;
  t.ok(ids30.length >= 2 && ids30.every(r => circuits(r) >= 1 && circuits(r) <= 8) && tab.textes.some(x => /^Au moins 2 interrupteurs différentiels 30 mA, 8 circuits au plus chacun/.test(x.t)),
    `au moins 2 interrupteurs différentiels 30 mA, 8 circuits au plus chacun (${ids30.map(r => `${r} : ${circuits(r)}`).join(', ')}), règle écrite dans la légende`);
  t.ok(/Chauffe-eau.*Sous le type AC\.$/.test(tab.textes.find(x => x.t.startsWith('C1 ')).t), 'chauffe-eau sous le type AC, sans † (tranché par le porteur)');
  // Règle tranchée par le porteur le 2026-12-22 (docs/decisions.md, D11) : type A exigé pour ces usages, type AC admis ailleurs.
  const legende = c => tab.textes.find(x => x.t.startsWith(`${c} `))?.t ?? '';
  const exigeA = departs.filter(c => /plaque|lave-linge|recharge|véhicule/i.test(legende(c)));
  const sousAC = departs.filter(c => amont(c).includes('id-30ma-ac'));
  t.ok(exigeA.length >= 2 && exigeA.every(c => amont(c).includes('id-30ma-a') && !amont(c).includes('id-30ma-ac')) && sousAC.every(c => !exigeA.includes(c)),
    `type A pour chaque départ de plaque, lave-linge ou recharge de véhicule (${exigeA.join(', ')}) ; type AC seulement ailleurs (${sousAC.join(', ')})`);
  const regle = tab.textes.find(x => /type A :/.test(x.t))?.t ?? '';
  t.ok(/plaque/.test(regle) && /lave-linge/.test(regle) && /recharge de véhicule/.test(regle) && /type AC admis/.test(regle) && /NF C 15-100-10/.test(regle) && !regle.includes('†') &&
    ['id-30ma-ac', 'id-30ma-a'].every(id => /NF C 15-100-10/.test(symbole(id).note) && /recharge de véhicule/.test(symbole(id).note)),
    'légende et fiches des 30 mA : la règle du type A dite sans † (tranchée par le porteur), avec sa source NF C 15-100-10');
  t.ok(amont('C1').includes('contacteur-jour-nuit') && netsTab.some(g => g.includes('KM1:A1') && g.includes('P1:14')) && netsTab.some(g => g.includes('P1:13') && g.includes('Q9:2')) &&
    netsTab.some(g => g.includes('Q9:1') && g.some(b => /^Q\d+:2$/.test(b) && /^id-30ma-/.test(symboleDe(b.split(':')[0])))) && netsTab.some(g => g.includes('=N de Q9') && g.includes('KM1:A2')),
    'chauffe-eau (C1) par le contacteur jour/nuit ; bobine alimentée par son disjoncteur (Q9, sous un 30 mA) à travers le contact heures creuses du compteur (P1, contact sec), retour par le neutre de Q9');
  t.ok(netsTab.some(g => g.includes('F1:1') && g.some(b => /^Q\d+:2$/.test(b) && symboleDe(b.split(':')[0]) === 'disjoncteur-divisionnaire')) && netsTab.some(g => g.includes('F1:PE') && g.includes('=PE')),
    'parafoudre derrière son propre disjoncteur (dispositif de déconnexion), raccordé au PE');
  const calibres = { C1: /20 A, 3G2,5/, C2: /10 A, 3G1,5/, C3: /20 A, 3G2,5/, C4: /32 A, 3G6/, C5: /20 A, 3G2,5/ };
  t.ok(departs.every(c => tab.textes.some(x => x.t.startsWith(c) && calibres[c].test(x.t))), 'légende : calibre et câble de chaque départ (section adaptée au calibre)');
  const traitsDe = (s, x) => (s.traits ?? []).filter(tr => tr.x === x).map(tr => tr.n);
  t.ok(traitsDe(tab, 60).includes(2) && [190, 250, 310, 390, 450].every(x => traitsDe(tab, x).includes(3)), 'traits obliques : 2 conducteurs à l\'arrivée, 3 (Ph, N, PE) sur chaque départ');

  const chambre = donnees.find(s => s.id === 'plan-chambre'), couloir = donnees.find(s => s.id === 'plan-couloir');
  const netsCh = equipotentielles(chambre);
  t.ok(netsCh.find(g => g.includes('=C3')).filter(b => /^P\d:C$/.test(b)).length === 3 && !netsCh.find(g => g.includes('=C3')).includes('E1:C'),
    'chambre : les trois prises 2P+T sur le circuit des prises, jamais sur celui de l\'éclairage');
  t.ok(couloir.appareils.filter(a => a.symbole === 'va-et-vient-plan').length === 2 && (couloir.traits ?? []).filter(tr => tr.n === 3).length === 3,
    'couloir : deux va-et-vient et trois canalisations de 3 conducteurs (tableau, puis chaque va-et-vient par la boîte du point lumineux)');
  const planRendu = dessinerSchema(chambre);
  t.ok(planRendu.includes('<g class="murs"') && !/>(S1|E1|P1)<\/text>/.test(planRendu) && dessinerSchema(tab).includes('>KM1</text>'),
    'plans : murs dessinés, aucun repère imprimé sur un appareil (le schéma unifilaire garde les siens)');

  const FRANCAIS = /^(AGCP|Q|F|KM|KA|KL|S|E|H|X|P|TD)\d*$/;
  const horsUsage = donnees.flatMap(s => s.appareils.filter(a => !FRANCAIS.test(a.repere)).map(a => `${s.id} ${a.repere}`));
  t.ok(horsUsage.length === 0, `repères à la française sur les schémas (KM1, Q1, S1…), jamais le code IEC 81346 (-QA1) : ${horsUsage.join(', ') || 'tous'}`);
  const sansLegende = donnees.filter(s => s.textes.some(x => x.t.includes('†')) && !s.textes.some(x => x.t.startsWith('† : '))).map(s => s.id);
  t.ok(sansLegende.length === 0, `chaque schéma qui porte un † l'explique (« † : … ») : ${sansLegende.join(', ') || 'tous'}`);
  // Porteur, 2026-12-23 : « tout couper » laissait croire qu'ouvrir l'AGCP consigne ; la légende dit le contraire.
  const agcp = tab.textes.map(x => x.t).join(' ');
  t.ok(/AGCP .*il coupe toute l'installation en aval/.test(agcp) && /Ce n'est pas une consignation : il peut être réenclenché \(rien ne le condamne\), et l'amont et le compteur restent sous tension/.test(agcp) &&
    /Pour intervenir \(habilité\) : séparer, condamner, identifier, VAT au détecteur bipolaire, même AGCP ouvert/.test(agcp) && /Son réglage est plombé : on n'y touche jamais/.test(agcp) &&
    !/tout couper/.test(agcp) && /on peut l’ouvrir pour couper.*ce n’est pas une consignation/.test(symbole('disjoncteur-branchement').note),
    'AGCP : on peut l\'ouvrir pour couper l\'aval, mais ce n\'est pas une consignation (réenclenchable, amont et compteur sous tension ; séparer, condamner, identifier, VAT au détecteur bipolaire), dit aussi dans la fiche ; réglage plombé');
  t.ok(donnees.find(s => s.id === 'telerupteur').textes.some(x => x.t === 'KL1 : télérupteur †'), 'télérupteur : nommé sur le schéma, avec † (bobine dessinée en symbole général)');
}
