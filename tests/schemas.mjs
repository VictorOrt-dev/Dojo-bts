// Sans navigateur. Lot 5 · 5.2 : schémas du bâtiment (js/schemas.js, data/schemas-batiment.json).
// Z1 : moteur : points de jonction (T, trois bouts), croisement sans liaison, équipotentielles, défauts de dessin.
// Z2 : données : appareils de la bibliothèque, bornes sur la grille, conducteurs droits, aucun défaut, « en relecture ».
// Z3 : chaque schéma est électriquement juste : équipotentielles attendues, commande sur la phase, neutre direct
//      au récepteur, PE à la borne de terre du luminaire.
// Z4 : rendu noir sur blanc, couleur seulement sur demande, élément actif, cartouche « en relecture ».
// Z5 : schémas publiés à jour (docs/schemas/), branchement (types, hors ligne, logique pure).

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const couleurs = svg => new Set([...svg.replace(/<style>[\s\S]*?<\/style>/, '').matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(m => m[1].toLowerCase()).filter(c => c !== 'none'));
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

  t.section('Z2. Données des schémas du bâtiment');
  const donnees = JSON.parse(lire('data/schemas-batiment.json')).schemas;
  const ids = donnees.map(s => s.id);
  t.ok(['simple-allumage', 'va-et-vient', 'telerupteur'].every(id => ids.includes(id)) && new Set(ids).size === ids.length, `schémas : ${ids.join(', ')}, identifiants uniques`);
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
    telerupteur: [['=L', 'S1:13', 'S2:13', 'S3:13', 'KL1:1'], ['S1:14', 'S2:14', 'S3:14', 'KL1:A1'], ['KL1:A2', 'E1:2', '=N'], ['KL1:2', 'E1:1'], ['=PE', 'X1:X']]
  };
  for (const s of donnees) {
    t.ok(ATTENDU[s.id] && nets(equipotentielles(s)) === nets(ATTENDU[s.id]), `${s.id} : équipotentielles attendues (${ATTENDU[s.id]?.map(g => g.join('-')).join(' | ')})`);
  }
  const commandes = s => s.appareils.filter(a => /^(S|KL)\d/.test(a.repere)).map(a => a.repere);
  const surNeutre = donnees.flatMap(s => equipotentielles(s).filter(g => g.includes('=N')).flatMap(g => g.filter(b => commandes(s).some(r => b.startsWith(`${r}:`) && !/:A2$/.test(b))).map(b => `${s.id} ${b}`)));
  t.ok(surNeutre.length === 0, `aucun contact de commande sur le neutre (la commande coupe la phase) : ${surNeutre.join(', ') || 'aucun'}`);
  t.ok(donnees.every(s => equipotentielles(s).some(g => g.includes('=N') && g.includes('E1:2'))), 'le neutre arrive directement à la lampe, sans contact');
  t.ok(donnees.every(s => nets(equipotentielles(s).filter(g => g.includes('=PE'))) === '[["=PE","X1:X"]]'), 'le PE ne va qu\'à la borne de terre du luminaire, jamais à un contact');
  const vv = donnees.find(s => s.id === 'va-et-vient');
  const y = (rep, id) => { const a = vv.appareils.find(x => x.repere === rep); return bornes(a.symbole, a).find(b => b.id === id).y; };
  t.ok(y('S1', '11') < y('S1', '14') && y('S2', '11') > y('S2', '14'), 'va-et-vient lu de haut en bas : commun de S1 en haut (côté L), commun de S2 en bas (côté lampe)');
  t.ok(donnees.every(s => s.textes.some(x => /L et N : même disjoncteur Ph\+N/.test(x.t) && /30 mA/.test(x.t))),
    'source : L et N du même disjoncteur, en aval d\'un différentiel 30 mA (jamais un neutre pris ailleurs)');
  t.ok(donnees.find(s => s.id === 'telerupteur').textes.some(x => /Poussoirs seulement/.test(x.t)), 'télérupteur : jamais d\'interrupteur à la place des poussoirs');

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

  t.section('Z5. Schémas publiés et branchement');
  const { fichier } = await import('../outils/dessiner-schemas.mjs');
  const perimes = donnees.filter(s => !fs.existsSync(path.join(RACINE, fichier(s.id))) || lire(fichier(s.id)) !== dessinerSchema(s)).map(s => s.id);
  t.ok(perimes.length === 0, `docs/schemas/*.svg à jour (sinon : node outils/dessiner-schemas.mjs) : ${perimes.join(', ') || 'tous'}`);
  const jsconfig = JSON.parse(lire('jsconfig.json').replace(/^\s*\/\/.*$/gm, ''));
  t.ok(jsconfig.files.includes('js/schemas.js') && ['js/schemas.js', 'data/schemas-batiment.json'].every(f => lire('sw.js').includes(`'${f}'`)), 'module typé (jsconfig.json), module et données hors ligne (sw.js)');
  const source = lire('js/schemas.js');
  t.ok([...source.matchAll(/^import .* from '(.+)';$/gm)].map(m => m[1]).join() === './symboles.js' && !/document|window|localStorage/.test(source), 'logique pure : n\'importe que la bibliothèque de symboles, ni DOM ni stockage');
}
