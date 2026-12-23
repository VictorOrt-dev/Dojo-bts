// Sans navigateur. Lot 5 · 5.4 : schémas développés de l'industrie (data/schemas-industrie.json), dessinés pour l'écran
// de logique câblée.
// I0 : le simulateur éprouvé sur des cas construits (battement, court-circuit, court-circuit de passage).
// I1 : données : identifiants, « en relecture », appareils de la bibliothèque, bornes sur la grille, aucun défaut de dessin,
//      noms « repère:borne » uniques (bobine et contacts d'un même appareil partagent le repère), repères français, †.
// I2 : équipotentielles attendues de chaque schéma.
// I3 : séquences simulées : contacts fermés selon l'état des bobines, des poussoirs, du relais thermique et des
//      temporisations, jusqu'à un état stable. Auto-maintien, arrêt prioritaire, verrouillages, étoile puis triangle.
// I4 : rendu (verrouillage mécanique), schémas publiés à jour, hors ligne.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const nets = liste => JSON.stringify(liste.map(g => [...g].sort()).sort((a, b) => a[0].localeCompare(b[0])));

// Organes de chaque symbole : [borne, borne, nature]. NO / NF : contact de la bobine de même repère ; BP : poussoir ou
// commutateur actionné ; BPF : poussoir à ouverture ; TH : contact du relais thermique ; NOT / NFT : temporisés au travail ;
// NOR : temporisé au repos ; SEC : pôle du sectionneur (fermé sauf s'il est ouvert) ; X : toujours fermé (éléments
// chauffants du relais thermique). Un NO qui porte le repère d'un sectionneur est son contact de précoupure ; un NO sans
// bobine ni sectionneur de même repère reste ouvert.
const POLES = n => [['1', '2', n], ['3', '4', n], ['5', '6', n]];
const ORGANES = {
  'contact-no': [['13', '14', 'NO']], 'contact-no-43': [['43', '44', 'NO']], 'contact-nf': [['21', '22', 'NF']], contacteur: POLES('NO'),
  'bp-marche': [['13', '14', 'BP']], commutateur: [['13', '14', 'BP']], 'bp-arret': [['11', '12', 'BPF']],
  'contact-thermique': [['95', '96', 'TH']], 'sectionneur-fusible': POLES('SEC'), 'relais-thermique': POLES('X'),
  'no-temporise-travail': [['67', '68', 'NOT']], 'nf-temporise-travail': [['55', '56', 'NFT']], 'no-temporise-repos': [['67', '68', 'NOR']]
};
const BOBINES = new Set(['bobine', 'bobine-travail', 'bobine-repos']);

export default async function ({ t }) {
  const { equipotentielles, anomalies, dessinerSchema } = await import('../js/schemas.js');
  const { symbole, bornes, PAS } = await import('../js/symboles.js');
  const donnees = JSON.parse(lire('data/schemas-industrie.json')).schemas;
  const sch = id => donnees.find(s => s.id === id);

  /**
   * État stable d'un schéma : bobines alimentées (A1 au 24 V, A2 au 0 V) à partir des bobines d'avant (mémoire de
   * l'auto-maintien). e : { appuyes, ecoules (temporisation finie), retenus (temporisé au repos encore fermé), declenche, ouverts (sectionneurs ouverts) }.
   */
  const fermes = (def, bob, e) => def.appareils.flatMap(a => (ORGANES[a.symbole] ?? []).filter(([, , n]) => ({
    // Contact de précoupure : un NO qui porte le repère d'un sectionneur suit le sectionneur ; tout autre NO suit sa bobine.
    NO: def.appareils.some(b => b.repere === a.repere && b.symbole === 'sectionneur-fusible') ? !e.ouverts?.includes(a.repere) : bob.has(a.repere),
    SEC: !e.ouverts?.includes(a.repere), NF: !bob.has(a.repere), BP: e.appuyes?.includes(a.repere), BPF: !e.appuyes?.includes(a.repere),
    TH: !e.declenche, X: true, NOT: bob.has(a.repere) && e.ecoules?.includes(a.repere), NFT: !(bob.has(a.repere) && e.ecoules?.includes(a.repere)),
    NOR: bob.has(a.repere) || e.retenus?.includes(a.repere)
  })[n]).map(([b1, b2]) => {
    const bs = bornes(a.symbole, a);
    const [p, q] = [bs.find(b => b.id === b1), bs.find(b => b.id === b2)];
    return [[p.x, p.y], [q.x, q.y]];
  }));
  const reseau = (def, bob, e) => equipotentielles({ ...def, conducteurs: [...def.conducteurs, ...fermes(def, bob, e)] });
  // Une bobine bascule à la fois, mais dans TOUS les ordres possibles : chaque état de passage est gardé, pour vérifier
  // qu'aucun ordre ne ferme ensemble deux contacteurs verrouillés, ni ne court-circuite la commande.
  const explorer = (def, avant, e0 = {}) => {
    // La durée T ne court qu'une fois la bobine alimentée : une temporisation n'est écoulée que pour une bobine déjà
    // alimentée à l'état de départ.
    // shortcut: la durée n'est pas remise à zéro si la bobine retombe puis ré-attire pendant une même exploration ;
    // à revoir si un schéma en dépend.
    const e = { ...e0, ecoules: e0.ecoules?.filter(r => [...avant].includes(r)) };
    const cleDe = b => [...b].sort().join('+');
    const vus = new Map(), stables = new Map(), file = [new Set(avant)];
    let court = false;
    while (file.length && vus.size < 256) {
      const bob = file.shift(), k = cleDe(bob);
      if (vus.has(k)) continue;
      vus.set(k, bob);
      const g = reseau(def, bob, e);
      if (g.some(n => n.includes('=24V') && n.includes('=0V'))) court = true;
      const sous = rep => g.some(n => n.includes('=24V') && n.includes(`${rep}:A1`)) && g.some(n => n.includes('=0V') && n.includes(`${rep}:A2`));
      const changent = [...new Set(def.appareils.filter(a => BOBINES.has(a.symbole) && sous(a.repere) !== bob.has(a.repere)).map(a => a.repere))];
      if (!changent.length) stables.set(k, { bobines: bob, reseau: g });
      for (const rep of changent) file.push(new Set(bob.has(rep) ? [...bob].filter(x => x !== rep) : [...bob, rep]));
    }
    if (file.length) throw new Error(`${def.id} : plus de 256 états à explorer`);
    return { stables: [...stables.values()], passages: [...vus.values()], court };
  };
  /** État stable unique (sinon : battement si aucun, course si plusieurs), avec les états de passage. */
  const etat = (def, avant, e = {}) => {
    const x = explorer(def, avant, e), unique = x.stables.length === 1;
    return { bobines: unique ? x.stables[0].bobines : new Set(['?']), reseau: unique ? x.stables[0].reseau : [], court: x.court,
      battement: x.stables.length === 0, course: x.stables.length > 1, stables: x.stables, passages: x.passages };
  };
  const dit = s => [...s].sort().join('+') || 'aucune';

  t.section('I0. Le simulateur lui-même (cas construits)');
  const dd0 = sch('demarrage-direct');
  const oscillant = { ...dd0, appareils: dd0.appareils.map(a => (a.repere === 'KM1' && a.symbole === 'contact-no' ? { ...a, symbole: 'contact-nf' } : a)) };
  t.ok(etat(oscillant, []).battement && !etat(dd0, []).battement, 'battement détecté : KM1 alimenté par son propre contact à ouverture n\'a aucun état stable');
  const bobKM1 = dd0.appareils.find(a => a.repere === 'KM1' && a.symbole === 'bobine');
  const enCourt = { ...dd0, conducteurs: [...dd0.conducteurs, bornes('bobine', bobKM1).map(b => [b.x, b.y])] };
  t.ok(etat(enCourt, [], { appuyes: ['S2'] }).court && !etat(dd0, [], { appuyes: ['S2'] }).court, 'court-circuit détecté : bobine de KM1 shuntée, S2 enfoncé relie le 24 V au 0 V');
  const orphelin = { ...dd0, appareils: dd0.appareils.map(a => (a.repere === 'KM1' && a.symbole === 'contact-no' ? { ...a, repere: 'KM9' } : a)) };
  const o1 = etat(orphelin, [], { appuyes: ['S2'] });
  t.ok(dit(o1.bobines) === 'KM1' && etat(orphelin, o1.bobines).bobines.size === 0,
    'contact NO sans bobine ni sectionneur (repère KM9 mal tapé) : reste ouvert, KM1 ne se maintient pas');
  // Court-circuit seulement de passage : KA1 et KA2 toujours alimentés ; KA1 13-14 et KA2 21-22 en série entre 24 V et 0 V.
  // Si KA1 attire avant KA2, le 24 V est un instant relié au 0 V ; l'état final, lui, est sain.
  const passage = { id: 'passage', titre: 'Essai', largeur: 300, hauteur: 300, potentiels: [{ nom: '24V', x: 50, y: 80 }, { nom: '0V', x: 50, y: 210 }],
    appareils: [{ repere: 'KA1', symbole: 'bobine', x: 100, y: 100 }, { repere: 'KA2', symbole: 'bobine', x: 150, y: 100 },
      { repere: 'KA1', symbole: 'contact-no', x: 200, y: 100 }, { repere: 'KA2', symbole: 'contact-nf', x: 200, y: 150 }],
    conducteurs: [[[50, 80], [200, 80], [200, 100]], [[100, 80], [100, 100]], [[150, 80], [150, 100]], [[200, 140], [200, 150]],
      [[50, 210], [200, 210], [200, 190]], [[100, 140], [100, 210]], [[150, 140], [150, 210]]] };
  const pas = etat(passage, []);
  t.ok(pas.court && dit(pas.bobines) === 'KA1+KA2' && !pas.reseau.some(n => n.includes('=24V') && n.includes('=0V')),
    'court-circuit de passage détecté (un seul ordre de basculement le produit), même si l\'état final est sain');

  t.section('I1. Données des schémas de l\'industrie');
  const ids = donnees.map(s => s.id);
  t.ok(ids.join() === 'demarrage-direct,inversion-sens,etoile-triangle,temporisations', `schémas : ${ids.join(', ')}`);
  t.ok(donnees.every(s => s.statut === 'en-relecture' && s.titre && s.representation === 'schéma développé'), 'chaque schéma : titre, schéma développé, « en relecture » (jamais validé par un script)');
  t.ok(donnees.every(s => s.appareils.every(a => symbole(a.symbole))), 'tous les appareils viennent de la bibliothèque de symboles');
  t.ok(donnees.every(s => s.appareils.every(a => bornes(a.symbole, a).every(b => b.x % PAS === 0 && b.y % PAS === 0))), `toutes les bornes sur la grille de ${PAS}`);
  const defauts = donnees.flatMap(s => anomalies(s).map(a => `${s.id} : ${a}`));
  t.ok(defauts.length === 0, `aucun défaut de dessin (bout en l'air, segment en biais, borne non raccordée, texte hors du cadre…) : ${defauts.slice(0, 3).join(' ; ') || 'aucun'}`);
  // Un même repère pour la bobine et les contacts d'un appareil (KM1 : bobine, pôles, 13-14) : c'est le nom de la borne qui doit rester unique.
  const doublons = donnees.flatMap(s => {
    const noms = s.appareils.flatMap(a => bornes(a.symbole, a).map(b => `${a.repere}:${b.id}`));
    return noms.filter((n, i) => noms.indexOf(n) !== i).map(n => `${s.id} ${n}`);
  });
  t.ok(doublons.length === 0, `noms « repère:borne » uniques dans chaque schéma (deux contacts d'un même appareil ont des bornes différentes) : ${doublons.join(', ') || 'aucun doublon'}`);
  // Exception voulue (porteur, 2026-12-23) : le contact de précoupure n'a pas de bobine, il suit son sectionneur (même repère).
  const sansBobine = donnees.flatMap(s => s.appareils.filter(a => ['NO', 'NF', 'NOT', 'NFT', 'NOR'].includes(ORGANES[a.symbole]?.[0][2]) &&
    !s.appareils.some(b => b.repere === a.repere && (BOBINES.has(b.symbole) || (b.symbole === 'sectionneur-fusible' && a.symbole === 'contact-no')))).map(a => `${s.id} ${a.repere}`));
  t.ok(sansBobine.length === 0, `chaque contact commandé a sa bobine dans le schéma (même repère), ou son sectionneur pour le contact de précoupure : ${sansBobine.join(', ') || 'tous'}`);
  t.ok(donnees.every(s => s.appareils.every(a => ORGANES[a.symbole] || BOBINES.has(a.symbole) || ['moteur-triphase', 'moteur-6-bornes', 'voyant'].includes(a.symbole))),
    'chaque appareil a son comportement dans la simulation (contact, bobine) ou n\'en a pas besoin (moteur, voyant)');
  const FRANCAIS = /^(Q|F|KM|KA|S|H|M)\d+$/;
  const horsUsage = donnees.flatMap(s => s.appareils.filter(a => !FRANCAIS.test(a.repere)).map(a => `${s.id} ${a.repere}`));
  t.ok(horsUsage.length === 0, `repères à la française (KM1, KA1, S1, F1, Q1, H1, M1), jamais le code IEC 81346 : ${horsUsage.join(', ') || 'tous'}`);
  const sansLegende = donnees.filter(s => s.textes.some(x => x.t.includes('†')) && !s.textes.some(x => x.t.startsWith('† : '))).map(s => s.id);
  t.ok(sansLegende.length === 0, `chaque schéma qui porte un † l'explique (« † : … ») : ${sansLegende.join(', ') || 'tous'}`);
  const puissance = donnees.filter(s => s.appareils.some(a => a.symbole === 'sectionneur-fusible'));
  t.ok(puissance.length === 3 && puissance.every(s => s.textes.some(x => /Q1 \(sectionneur\).*moteur arrêté, après S1, jamais en charge/.test(x.t))) &&
    sch('inversion-sens').textes.some(x => /attendre l'arrêt du moteur/.test(x.t)),
    'sécurité dite : le sectionneur ne s\'ouvre jamais en charge (3 schémas de puissance) ; on attend l\'arrêt du moteur avant d\'inverser');
  t.ok(puissance.every(s => nets(equipotentielles(s).filter(g => g.includes('=24V'))) === '[["=24V","Q1:13"]]' &&
    s.appareils.some(a => a.repere === 'Q1' && a.symbole === 'contact-no') && s.textes.some(x => /^Q1 13-14 : contact de précoupure.*†\.$/.test(x.t))),
    'contact de précoupure Q1 13-14 en tête de la commande des 3 schémas de puissance, seul relié au 24 V, dit avec † (dessiné en attendant le formateur)');
  t.ok(puissance.every(s => s.textes.some(x => /^Q1 ouvert n'est pas consigné : rien n'empêche sa refermeture.*consigner \(condamner, identifier, VAT\)/.test(x.t))),
    'Q1 ouvert n\'est pas consigné, dit sur les 3 schémas de puissance, avec les étapes condamner, identifier, VAT');
  t.ok(donnees.every(s => s.textes.some(x => /Commande en 24 V ~/.test(x.t)) && s.potentiels.some(p => p.nom === '24V') && s.potentiels.some(p => p.nom === '0V')),
    'commande en 24 V ~ (potentiels 24V et 0V), dite sur chaque schéma');

  t.section('I2. Équipotentielles attendues');
  const RESEAU = [['=L1', 'Q1:1'], ['=L2', 'Q1:3'], ['=L3', 'Q1:5'], ['=PE', 'M1:PE'], ['F1:2', 'M1:U1'], ['F1:4', 'M1:V1'], ['F1:6', 'M1:W1'], ['=24V', 'Q1:13'], ['F1:95', 'Q1:14'], ['F1:96', 'S1:11']];
  const ATTENDU = {
    'demarrage-direct': [...RESEAU, ['KM1:1', 'Q1:2'], ['KM1:3', 'Q1:4'], ['KM1:5', 'Q1:6'], ['F1:1', 'KM1:2'], ['F1:3', 'KM1:4'], ['F1:5', 'KM1:6'],
      ['KM1:13', 'S1:12', 'S2:13'], ['KM1:14', 'KM1:A1', 'S2:14'], ['=0V', 'KM1:A2']],
    'inversion-sens': [...RESEAU, ['KM1:1', 'KM2:1', 'Q1:2'], ['KM1:3', 'KM2:3', 'Q1:4'], ['KM1:5', 'KM2:5', 'Q1:6'],
      ['F1:1', 'KM1:2', 'KM2:6'], ['F1:3', 'KM1:4', 'KM2:4'], ['F1:5', 'KM1:6', 'KM2:2'],
      ['KM1:13', 'KM2:13', 'S1:12', 'S2:13', 'S3:13'], ['KM1:14', 'KM2:21', 'S2:14'], ['KM1:A1', 'KM2:22'], ['KM1:21', 'KM2:14', 'S3:14'], ['KM1:22', 'KM2:A1'], ['=0V', 'KM1:A2', 'KM2:A2']],
    'etoile-triangle': [...RESEAU, ['KM1:1', 'Q1:2'], ['KM1:3', 'Q1:4'], ['KM1:5', 'Q1:6'], ['F1:1', 'KM1:2', 'KM3:1'], ['F1:3', 'KM1:4', 'KM3:3'], ['F1:5', 'KM1:6', 'KM3:5'],
      ['KM2:5', 'KM3:2', 'M1:W2'], ['KM2:1', 'KM3:4', 'M1:U2'], ['KM2:3', 'KM3:6', 'M1:V2'], ['KM2:2', 'KM2:4', 'KM2:6'],
      ['KM1:13', 'S1:12', 'S2:13'], ['KA1:55', 'KA1:67', 'KA1:A1', 'KM1:14', 'KM1:43', 'KM2:13', 'S2:14'], ['KM1:44', 'KM1:A1', 'KM2:14'],
      ['KA1:56', 'KM3:21'], ['KM2:A1', 'KM3:22'], ['KA1:68', 'KM2:21'], ['KM2:22', 'KM3:A1'],
      ['=0V', 'KA1:A2', 'KM1:A2', 'KM2:A2', 'KM3:A2']],
    temporisations: [['=24V', 'KA1:67', 'KA2:67', 'S1:13'], ['KA1:A1', 'KA2:A1', 'S1:14'], ['H1:X1', 'KA1:68'], ['H2:X1', 'KA2:68'], ['=0V', 'H1:X2', 'H2:X2', 'KA1:A2', 'KA2:A2']]
  };
  for (const s of donnees) t.ok(nets(equipotentielles(s)) === nets(ATTENDU[s.id] ?? []), `${s.id} : équipotentielles attendues (${(ATTENDU[s.id] ?? []).length} ensembles)`);

  t.section('I3. Séquences simulées');
  const dd = sch('demarrage-direct');
  const marche = etat(dd, [], { appuyes: ['S2'] });
  const tenu = etat(dd, marche.bobines);
  t.ok(etat(dd, []).bobines.size === 0 && marche.bobines.has('KM1') && tenu.bobines.has('KM1'), 'démarrage direct : au repos, KM1 retombé ; appui sur S2, KM1 attire ; S2 relâché, KM1 reste (auto-maintien)');
  t.ok(etat(dd, tenu.bobines, { appuyes: ['S1'] }).bobines.size === 0 && etat(dd, [], { appuyes: ['S1', 'S2'] }).bobines.size === 0 && etat(dd, tenu.bobines, { appuyes: ['S1', 'S2'] }).bobines.size === 0,
    'arrêt prioritaire : S1 coupe KM1, et S1 + S2 enfoncés ensemble laissent KM1 retombé (à l\'arrêt comme en marche)');
  const declenche = etat(dd, tenu.bobines, { declenche: true });
  t.ok(declenche.bobines.size === 0 && etat(dd, declenche.bobines).bobines.size === 0, 'surcharge : F1 95-96 coupe KM1, qui ne repart pas seul une fois F1 réarmé');
  const sans24 = { ...dd, potentiels: dd.potentiels.filter(p => p.nom !== '24V') };
  const coupe = etat(sans24, tenu.bobines);
  t.ok(coupe.bobines.size === 0 && etat(dd, coupe.bobines).bobines.size === 0, 'coupure du 24 V en marche : KM1 retombe, et ne repart pas seul au retour du 24 V');
  const moteur = (def, bob, e = {}) => {
    const g = reseau(def, new Set(bob), e);
    return ['U1', 'V1', 'W1', 'U2', 'V2', 'W2'].map(b => g.find(n => n.includes(`M1:${b}`))?.find(x => /^=L\d$/.test(x)) ?? '-').join(' ');
  };
  t.ok(moteur(dd, ['KM1']) === '=L1 =L2 =L3 - - -' && moteur(dd, []) === '- - - - - -', 'puissance : KM1 fermé, U1 V1 W1 sur L1 L2 L3 ; ouvert, moteur isolé du réseau');
  const ouvreQ1 = etat(dd, tenu.bobines, { ouverts: ['Q1'] });
  t.ok(ouvreQ1.bobines.size === 0 && etat(dd, ouvreQ1.bobines).bobines.size === 0 && moteur(dd, [], { ouverts: ['Q1'] }) === '- - - - - -' && moteur(dd, ['KM1'], { ouverts: ['Q1'] }) === '- - - - - -',
    'Q1 ouvert en marche : la précoupure fait retomber KM1, qui ne repart pas à la refermeture ; moteur isolé du réseau');

  const inv = sch('inversion-sens');
  const av = etat(inv, etat(inv, [], { appuyes: ['S2'] }).bobines), ar = etat(inv, etat(inv, [], { appuyes: ['S3'] }).bobines);
  t.ok(dit(av.bobines) === 'KM1' && dit(ar.bobines) === 'KM2', `inversion : S2 puis relâché, ${dit(av.bobines)} tenu ; S3 puis relâché, ${dit(ar.bobines)} tenu`);
  t.ok(dit(etat(inv, av.bobines, { appuyes: ['S3'] }).bobines) === 'KM1' && dit(etat(inv, ar.bobines, { appuyes: ['S2'] }).bobines) === 'KM2',
    'verrouillage électrique : en marche dans un sens, l\'autre poussoir ne fait rien (KM2 21-22, KM1 21-22)');
  const depart = [[], ['KM1'], ['KM2']];
  const ensemble = depart.flatMap(b => [[], ['S2'], ['S3'], ['S2', 'S3'], ['S1', 'S2'], ['S1', 'S3']].map(ap => ({ ...etat(inv, b, { appuyes: ap }), ap: ap.join('+') })));
  t.ok(ensemble.every(r => r.passages.every(b => !(b.has('KM1') && b.has('KM2'))) && !r.battement && !r.court && (!r.course || r.ap === 'S2+S3')),
    `jamais KM1 et KM2 ensemble, quel que soit l'appui ni l'ordre de basculement, états de passage compris (${ensemble.length} cas)`);
  const lesDeux = etat(inv, [], { appuyes: ['S2', 'S3'] });
  t.ok(lesDeux.course && lesDeux.stables.map(x => dit(x.bobines)).sort().join(' ou ') === 'KM1 ou KM2' && lesDeux.passages.every(b => !(b.has('KM1') && b.has('KM2'))),
    'S2 et S3 enfoncés ensemble : KM1 seul ou KM2 seul (le premier fermé ouvre le circuit de l\'autre), jamais les deux');
  t.ok(dit(etat(inv, etat(inv, av.bobines, { appuyes: ['S1'] }).bobines, { appuyes: ['S3'] }).bobines) === 'KM2', 'changer de sens : S1 (arrêt) d\'abord, puis S3');
  t.ok(moteur(inv, ['KM1']) === '=L1 =L2 =L3 - - -' && moteur(inv, ['KM2']) === '=L3 =L2 =L1 - - -', 'puissance : KM2 croise L1 et L3 (U1 sur L3, W1 sur L1), L2 reste sur V1');
  const deux = reseau(inv, new Set(['KM1', 'KM2']), {});
  t.ok(deux.some(n => n.includes('=L1') && n.includes('=L3')) && inv.verrous?.length === 1 && /Mécanique/.test(inv.textes.map(x => x.t).join(' ')),
    'KM1 et KM2 fermés ensemble : L1 et L3 réunis (court-circuit), d\'où les verrouillages ; verrouillage mécanique dessiné et expliqué');

  const et = sch('etoile-triangle');
  const etoile = etat(et, [], { appuyes: ['S2'] });
  const etoileTenue = etat(et, etoile.bobines);
  const triangle = etat(et, etoileTenue.bobines, { ecoules: ['KA1'] });
  t.ok(dit(etoile.bobines) === 'KA1+KM1+KM2' && dit(etoileTenue.bobines) === 'KA1+KM1+KM2', `étoile-triangle : S2, ${dit(etoile.bobines)} ; S2 relâché, tenu`);
  // Porteur, 2026-12-23 : KM2 (étoile) se ferme avant KM1, comme les schémas de référence (l'étoile se ferme à vide).
  t.ok(etoile.passages.every(b => !b.has('KM1') || b.has('KM2')) && etoile.passages.some(b => b.has('KM2') && !b.has('KM1')) && !etoile.course,
    'KM2 (étoile) avant KM1 (ligne), quel que soit l\'ordre de basculement : KM1 n\'attire jamais sans KM2');
  t.ok(dit(triangle.bobines) === 'KA1+KM1+KM3' && dit(etat(et, triangle.bobines, { ecoules: ['KA1'] }).bobines) === 'KA1+KM1+KM3', `après la durée T : ${dit(triangle.bobines)} (KM2 retombé, KM3 attiré), stable`);
  t.ok(etat(et, triangle.bobines, { appuyes: ['S1'], ecoules: ['KA1'] }).bobines.size === 0 && etat(et, triangle.bobines, { declenche: true, ecoules: ['KA1'] }).bobines.size === 0,
    'S1 ou F1 : tout retombe');
  t.ok(etat(et, triangle.bobines, { ouverts: ['Q1'], ecoules: ['KA1'] }).bobines.size === 0 && etat(inv, av.bobines, { ouverts: ['Q1'] }).bobines.size === 0,
    'Q1 ouvert en marche (triangle, inversion) : la précoupure fait tout retomber');
  t.ok([dd, inv, et].every(d => etat(d, [], { appuyes: ['S2'], ouverts: ['Q1'] }).bobines.size === 0) && etat(inv, [], { appuyes: ['S3'], ouverts: ['Q1'] }).bobines.size === 0,
    'Q1 ouvert : S2 (ou S3) ne démarre rien (direct, inversion, étoile-triangle)');
  const cas = [[], ['KA1', 'KM1', 'KM2'], ['KA1', 'KM1', 'KM3']].flatMap(b => [[], ['KA1']].flatMap(ec => [[], ['S2']].map(ap => etat(et, b, { appuyes: ap, ecoules: ec }))));
  t.ok(cas.every(r => r.passages.every(b => !(b.has('KM2') && b.has('KM3'))) && !r.battement && !r.court && !r.course),
    `jamais KM2 (étoile) et KM3 (triangle) ensemble, quel que soit l'ordre de basculement, états de passage compris (${cas.length} cas)`);
  t.ok(etat(et, etoileTenue.bobines, { ecoules: ['KA1'] }).passages.map(dit).join(' → ') === 'KA1+KM1+KM2 → KA1+KM1 → KA1+KM1+KM3',
    'après T, un seul chemin : KM2 retombe d\'abord, KM3 n\'attire qu\'ensuite (KM2 21-22)');
  const g = (bob) => reseau(et, new Set(bob), {});
  const avec = (gr, a, b) => gr.some(n => n.includes(a) && n.includes(b));
  const ge = g(['KM1', 'KM2']), gt = g(['KM1', 'KM3']);
  t.ok(moteur(et, ['KM1', 'KM2']).startsWith('=L1 =L2 =L3') && avec(ge, 'M1:U2', 'M1:V2') && avec(ge, 'M1:V2', 'M1:W2') && !ge.some(n => n.filter(x => /^=L\d$/.test(x)).length > 1),
    'puissance en étoile : U1 V1 W1 sur L1 L2 L3, U2 V2 W2 réunis, aucune phase réunie à une autre');
  t.ok(avec(gt, '=L1', 'M1:W2') && avec(gt, '=L2', 'M1:U2') && avec(gt, '=L3', 'M1:V2') && moteur(et, ['KM1', 'KM3']) === '=L1 =L2 =L3 =L2 =L3 =L1',
    'puissance en triangle : U1-W2 sur L1, V1-U2 sur L2, W1-V2 sur L3');
  t.ok(g(['KM1', 'KM2', 'KM3']).some(n => n.filter(x => /^=L\d$/.test(x)).length > 1), 'KM2 et KM3 fermés ensemble : phases réunies (court-circuit), d\'où le verrouillage');
  t.ok(et.textes.some(x => /In \/ √3 †/.test(x.t)), 'réglage de F1 sur le courant d\'un enroulement, marqué † (de mémoire)');

  const tp = sch('temporisations');
  const voyants = r => ['H1', 'H2'].filter(h => r.reseau.some(n => n.includes('=24V') && n.includes(`${h}:X1`))).join('+') || 'aucun';
  const ferme = etat(tp, [], { appuyes: ['S1'] });
  t.ok(dit(ferme.bobines) === 'KA1+KA2' && voyants(ferme) === 'H2', `S1 fermé : KA1 et KA2 alimentés, ${voyants(ferme)} allumé aussitôt`);
  t.ok(voyants(etat(tp, ferme.bobines, { appuyes: ['S1'], ecoules: ['KA1'] })) === 'H1+H2', 'après la durée T : H1 s\'allume aussi (temporisé au travail)');
  // Le retard lui-même est donné par le test (retenus) : ce qui est vérifié, c'est le câblage (H2 par le 24 V, pas par S1).
  const ouvert = etat(tp, ferme.bobines, { retenus: ['KA2'] });
  t.ok(ouvert.bobines.size === 0 && voyants(ouvert) === 'H2' && etat(tp, [], {}).bobines.size === 0 && voyants(etat(tp, [], {})) === 'aucun',
    'S1 ouvert : H1 s\'éteint aussitôt, H2 reste allumé pendant la durée T (temporisé au repos), puis s\'éteint');

  t.section('I4. Rendu, publication, hors ligne');
  const rendu = dessinerSchema(inv);
  t.ok(/<g class="verrous" fill="none" stroke="#000" stroke-width="1"><path d="M95.5 199H155.5" stroke-dasharray="3 2"\/><path d="M121.5 195H129.5L125.5 202Z"\/><\/g>/.test(rendu) &&
    !dessinerSchema(dd).includes('class="verrous"'), 'verrouillage mécanique : liaison en tirets et triangle, noirs, d\'une liaison des pôles à l\'autre (y = 199) ; rien sans verrou');
  // Le repère de KM2 passe à droite : à gauche, il couperait la liaison du verrouillage.
  const km2 = rendu.match(/data-symbole="contacteur" transform="translate\(160 180\)"[\s\S]*?<\/g>/)?.[0] ?? '';
  t.ok(/<text x="48" y="23"[^>]*>KM2<\/text>/.test(km2) && !/text-anchor="end"[^>]*>KM2</.test(km2) && /text-anchor="end"[^>]*>KM1</.test(rendu),
    'repère à droite sur demande (KM2, x = 44 + 4), à gauche sinon (KM1)');
  const couleurs = svg => new Set([...svg.replace(/<style>[\s\S]*?<\/style>/, '').matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(m => m[1].toLowerCase()).filter(c => c !== 'none'));
  const bienForme = svg => {
    const pile = [];
    for (const [, ferme, nom, auto] of svg.replace(/<style>[\s\S]*?<\/style>/, '').matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
      if (auto) continue;
      if (ferme) { if (pile.pop() !== nom) return false; } else pile.push(nom);
    }
    return pile.length === 0 && !/&(?!amp;|lt;|gt;|quot;)/.test(svg);
  };
  const rendus = donnees.map(s => dessinerSchema(s));
  t.ok(rendus.every(r => bienForme(r) && [...couleurs(r)].every(c => ['#000', '#fff'].includes(c)) && r.includes('En relecture, non validé par un formateur.')) &&
    donnees.every((s, i) => rendus[i].includes(`>${s.titre} · schéma développé<`)),
    'chaque schéma rendu : SVG bien formé, noir sur blanc seulement, cartouche (titre, « schéma développé », « en relecture, non validé par un formateur »)');
  const piege = dessinerSchema({ ...inv, verrous: [{ x1: '"/><a>', x2: '"/><b>', y: '"/><c>' }] });
  t.ok(!/<[abc]>/.test(piege) && piege.includes('d="MNaN NaNHNaN"'), 'verrou : les trois coordonnées passées par Number(), rien d\'injecté dans le SVG');
  const { fichier } = await import('../outils/dessiner-schemas.mjs');
  const perimes = donnees.filter(s => !fs.existsSync(path.join(RACINE, fichier(s.id))) || lire(fichier(s.id)) !== dessinerSchema(s)).map(s => s.id);
  t.ok(perimes.length === 0, `docs/schemas/*.svg à jour (sinon : node outils/dessiner-schemas.mjs) : ${perimes.join(', ') || 'tous'}`);
  t.ok(lire('sw.js').includes("'data/schemas-industrie.json'"), 'données hors ligne (sw.js)');
}
