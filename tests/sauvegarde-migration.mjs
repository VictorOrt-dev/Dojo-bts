// Lot 1 · étape 1.3 — protection de la progression avant migration.
// M1 (Node, faux stockage injecté dans storage.demarrer) : migrations v1 → v4, v2 → v4 et v1 → v2 → v4 sur des
//     sauvegardes RÉELLES (tests/sauvegardes, écrites par les anciennes versions elles-mêmes), conservation des XP,
//     statistiques, insignes et erreurs à réviser ; instantané pris avant toute modification ; instantané impossible,
//     migration interrompue, échouée ou invalide, écriture abîmée, stockage indisponible ou plein ; corruption détectée.
// M2 (navigateur, vrai localStorage) : migration au lancement et modules convertis, copie de sécurité affichée dans le
//     Carnet, restauration manuelle avec confirmation explicite et liste des pertes, copie corrompue refusée,
//     stockage plein (bandeau « Progression protégée », rien d'écrit), « Tout effacer ».

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, chargerPlaywright } from './outils.mjs';

const CLE = 'elec-learning:v1';
const ANCIENNE = 'dojo:v1';
const INST = 'elec-learning:instantane';
const lire = nom => fs.readFileSync(path.join(RACINE, 'tests/sauvegardes', nom), 'utf8');
const REELLES = [
  { nom: 'dojo-v1-267c52d.json', cle: ANCIENNE, version: 1, titre: 'v1 sous l\'ancien nom « dojo:v1 » (267c52d)' },
  { nom: 'v1-e457ae8.json', cle: CLE, version: 1, titre: 'v1 (e457ae8) → v4' },
  { nom: 'v2-f16b8c2.json', cle: CLE, version: 2, titre: 'v2 (f16b8c2) → v4' },
  { nom: 'v1-e457ae8-puis-v2-f16b8c2.json', cle: CLE, version: 2, titre: 'v1 → v2 (écrite par l\'app v2) → v4' }
];
const T = Date.UTC(2026, 11, 4, 9);
const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });

const DEJA_ECRIT = Symbol('écriture abîmée déjà faite par la panne');
// Faux stockage : Map, journal des écritures, pannes injectables (lecture, écriture, relecture).
function faux(init = {}, pannes = {}) {
  const m = new Map(Object.entries(init));
  const journal = [];
  return {
    m, journal,
    getItem(k) { if (pannes.lire?.(k)) throw new Error('stockage illisible'); const v = m.has(k) ? m.get(k) : null; return pannes.relire ? pannes.relire(k, v) : v; },
    setItem(k, v) { journal.push(`set ${k}`); const e = pannes.ecrire?.(k, v, m); if (e === DEJA_ECRIT) return; if (e) throw e; m.set(k, String(v)); },
    removeItem(k) { journal.push(`remove ${k}`); if (pannes.retirer?.(k)) throw new Error('retrait impossible'); m.delete(k); }
  };
}
const aReviser = etat => Object.entries(etat.stats ?? {}).flatMap(([mode, s]) => Object.entries(s.elements ?? {}).filter(([, e]) => e.boite).map(([id, e]) => `${mode}:${id}:${e.boite}:${e.prochaine}`)).sort();
const memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const S = await import('../js/storage.js');
  const I = await import('../js/instantane.js');
  const { controler, VERSION } = await import('../js/sauvegarde.js');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('M1. Démarrage protégé (Node) : sauvegardes réelles, instantané, pannes du stockage');

  // Migrations réelles : la sauvegarde convertie est en v3, contrôlée sans anomalie, et garde tout.
  const propres = {};
  for (const r of REELLES) {
    const brut = lire(r.nom);
    const origine = JSON.parse(brut);
    const ls = faux({ [r.cle]: brut });
    const d = S.demarrer(ls, { maintenant: T });
    const ecrit = ls.m.get(CLE) ? JSON.parse(ls.m.get(CLE)) : null;
    const inst = ls.m.get(INST) ? JSON.parse(ls.m.get(INST)) : null;
    propres[r.nom] = { d, ls };
    t.ok(origine.version === r.version && d.protection === null && d.instantane && ecrit?.version === VERSION && controler(ecrit).anomalies.length === 0 && ecrit.migrationModules === true,
      `${r.titre} : sauvegarde réelle convertie en v${VERSION}, contrôlée sans anomalie, modules à convertir dès le contenu chargé`);
    t.ok(ecrit.xp === origine.xp && memes(ecrit.stats, origine.stats) && memes(ecrit.badges ?? {}, origine.badges ?? {})
      && memes(aReviser(ecrit), aReviser(origine)) && memes(ecrit.activite?.jours ?? [], origine.activite?.jours ?? []) && (ecrit.profil ?? null) === (origine.profil ?? null),
      `${r.titre} : XP (${ecrit.xp}), statistiques (${I.resumer(ecrit).reponses} réponses), insignes (${Object.keys(ecrit.badges).join(', ') || 'aucun'}), erreurs à réviser (${aReviser(ecrit).length}), jours et profil conservés à l'identique`);
    t.ok(inst?.brut === brut && inst.cle === r.cle && inst.version === r.version && inst.cree === T && I.verifierInstantane(inst).intact && I.verifierInstantane(inst).restaurable
      && ls.journal[0] === `set ${INST}`,
      `${r.titre} : instantané écrit EN PREMIER, texte d'origine identique octet pour octet (${brut.length} caractères), empreinte vérifiée (« ${inst?.raison} »)`);
    if (r.cle === ANCIENNE) {
      t.ok(!ls.m.has(ANCIENNE) && ls.journal.indexOf(`remove ${ANCIENNE}`) > ls.journal.indexOf(`set ${CLE}`),
        'ancien nom « dojo:v1 » : retiré seulement APRÈS l\'écriture vérifiée de la sauvegarde convertie');
    }
  }

  // v1 → v2 → v4 : la sauvegarde passée par l'app v2 donne la même v4 que la conversion directe (rien perdu en route).
  {
    const direct = JSON.parse(propres['v1-e457ae8.json'].ls.m.get(CLE));
    const chaine = JSON.parse(propres['v1-e457ae8-puis-v2-f16b8c2.json'].ls.m.get(CLE));
    const champs = ['xp', 'stats', 'badges', 'activite', 'acquisAncienneRegle', 'profil', 'socle', 'positionnement', 'jalons', 'fichesVues'];
    const differents = champs.filter(c => !memes(direct[c], chaine[c]));
    t.ok(differents.length === 0, `v1 → v2 → v4 et v1 → v4 donnent la même progression (${champs.join(', ')})${differents.length ? ` — différents : ${differents.join(', ')}` : ''}`);
  }

  // Lancement suivant : déjà en v3, rien n'est réécrit, l'instantané est gardé.
  {
    const { ls } = propres['v1-e457ae8.json'];
    const avant = new Map(ls.m); ls.journal.length = 0;
    const d = S.demarrer(ls, { maintenant: T + 1000 });
    t.ok(d.protection === null && !d.instantane && ls.journal.length === 0 && memes([...ls.m], [...avant]),
      'lancement suivant (déjà en v4) : aucune écriture, instantané d\'origine conservé');
  }

  // Cas ordinaire : une sauvegarde v3 saine n'est ni copiée ni réécrite.
  {
    const v3 = propres['v2-f16b8c2.json'].ls.m.get(CLE);
    const ls = faux({ [CLE]: v3 });
    const d = S.demarrer(ls);
    t.ok(ls.journal.length === 0 && !ls.m.has(INST) && d.etat.xp === 160, 'sauvegarde v3 saine : lue telle quelle, aucune écriture, pas d\'instantané');
  }

  // Instantané impossible (stockage plein) : arrêt, sauvegarde d'origine intacte, rien d'écrit.
  const brutV1 = lire('v1-e457ae8.json');
  {
    const ls = faux({ [CLE]: brutV1 }, { ecrire: () => quota() });
    const d = S.demarrer(ls, { maintenant: T });
    t.ok(d.protection?.cause === 'instantane' && ls.m.get(CLE) === brutV1 && !ls.m.has(INST) && ls.journal.every(j => j === `set ${INST}`),
      'stockage plein, instantané impossible : migration suspendue, sauvegarde d\'origine intacte octet pour octet, aucune autre écriture');
    t.ok(d.etat.xp === 205 && aReviser(d.etat).length === 25 && /n'a pas été modifiée/.test(d.protection.message),
      'l\'app reste utilisable sur une copie en mémoire (205 XP, 25 erreurs à réviser) et le message dit que l\'origine est intacte');
  }
  {
    // Instantané écrit à moitié puis coupure : refusé, origine intacte ; au lancement suivant, il est refait proprement.
    const ls = faux({ [CLE]: brutV1 }, { ecrire: (k, v, m) => { if (k === INST) { m.set(k, v.slice(0, v.length / 2)); return new Error('coupure'); } } });
    const d = S.demarrer(ls, { maintenant: T });
    const ls2 = faux(Object.fromEntries(ls.m));
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d.protection?.cause === 'instantane' && ls.m.get(CLE) === brutV1 && d2.protection === null && JSON.parse(ls2.m.get(INST)).brut === brutV1 && JSON.parse(ls2.m.get(CLE)).version === VERSION,
      'coupure pendant l\'écriture de l\'instantané : origine intacte ; au lancement suivant, instantané refait et migration terminée');
  }
  {
    // Instantané relu différent de l'instantané écrit (stockage qui abîme) : même arrêt.
    const ls = faux({ [CLE]: brutV1 }, { relire: (k, v) => (k === INST && v ? v.replace('\\"xp\\":205', '\\"xp\\":905') : v) });
    const d = S.demarrer(ls, { maintenant: T });
    t.ok(d.protection?.cause === 'instantane' && ls.m.get(CLE) === brutV1, 'instantané relu différent (stockage qui abîme les données) : migration suspendue, origine intacte');
  }

  // Migration interrompue : l'écriture de la sauvegarde convertie est coupée ; le lancement suivant termine le travail.
  {
    const ls = faux({ [CLE]: brutV1 }, { ecrire: k => (k === CLE ? new Error('coupure de courant') : null) });
    const d = S.demarrer(ls, { maintenant: T });
    t.ok(d.protection?.cause === 'ecriture' && ls.m.get(CLE) === brutV1 && JSON.parse(ls.m.get(INST)).brut === brutV1,
      'migration interrompue à l\'écriture : sauvegarde d\'origine intacte, instantané en place');
    const ls2 = faux(Object.fromEntries(ls.m));
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d2.protection === null && ls2.m.get(CLE) === propres['v1-e457ae8.json'].ls.m.get(CLE),
      'lancement suivant : la migration reprend et donne exactement la même sauvegarde qu\'une migration sans incident');
  }
  {
    // Coupure entre l'écriture et le retrait de l'ancien nom : la nouvelle clé est lue en premier, rien n'est perdu.
    const brut = lire('dojo-v1-267c52d.json');
    const ls = faux({ [ANCIENNE]: brut }, { retirer: k => k === ANCIENNE });
    const d = S.demarrer(ls, { maintenant: T });
    const ls2 = faux(Object.fromEntries(ls.m));
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d.protection === null && ls.m.has(ANCIENNE) && d2.etat.xp === 90 && ls2.journal.length === 0 && JSON.parse(ls2.m.get(CLE)).version === VERSION,
      'retrait de « dojo:v1 » impossible après l\'écriture : la sauvegarde convertie est lue au lancement suivant (90 XP), sans rien réécrire');
  }

  // Migration en erreur ou invalide : arrêt, origine intacte, rien d'écrit dans la sauvegarde.
  const casFautifs = [
    ['migration-echouee', 'conversion qui lève une erreur', () => { throw new Error('conversion cassée'); }],
    ['migration-invalide', 'conversion qui produit des XP négatifs', d => { const r = S.migrer(d); r.etat.xp = -5; return r; }],
    ['migration-invalide', 'conversion qui oublie de passer en v3', d => { const r = S.migrer(d); r.etat.version = 2; return r; }],
    ['migration-invalide', 'conversion qui abîme les statistiques', d => { const r = S.migrer(d); r.etat.stats = { reco: 'n\'importe quoi' }; return r; }]
  ];
  for (const [cause, titre, migration] of casFautifs) {
    const ls = faux({ [CLE]: brutV1 });
    const d = S.demarrer(ls, { migration, maintenant: T });
    t.ok(d.protection?.cause === cause && ls.m.get(CLE) === brutV1 && !ls.journal.includes(`set ${CLE}`) && JSON.parse(ls.m.get(INST)).brut === brutV1
      && controler(JSON.parse(JSON.stringify(d.etat))).anomalies.length === 0,
      `${titre} : « ${cause} », sauvegarde d'origine jamais écrite, instantané gardé, état montré cohérent (contrôlé)`);
  }

  // Écriture abîmée : relue différente → l'origine est remise et vérifiée ; remise impossible → signalé, copie gardée.
  {
    const ls = faux({ [CLE]: brutV1 }, { relire: (k, v) => (k === CLE && v && v.startsWith('{"version":4') ? v.slice(0, 100) : v) });
    const d = S.demarrer(ls, { maintenant: T });
    t.ok(d.protection?.cause === 'ecriture-annulee' && ls.m.get(CLE) === brutV1, 'sauvegarde convertie relue abîmée : origine remise en place et vérifiée (« ecriture-annulee »)');
    const brutD = lire('dojo-v1-267c52d.json');
    const lsD = faux({ [ANCIENNE]: brutD }, { relire: (k, v) => (k === CLE && v ? v.slice(0, 100) : v) });
    const dD = S.demarrer(lsD, { maintenant: T });
    t.ok(dD.protection?.cause === 'ecriture-annulee' && !lsD.m.has(CLE) && lsD.m.get(ANCIENNE) === brutD,
      'même panne sous l\'ancien nom : la clé neuve est retirée, « dojo:v1 » reste intacte');
    let ecritures = 0;
    const lsR = faux({ [CLE]: brutV1 }, {
      relire: (k, v) => (k === CLE && v && v.startsWith('{"version":4') ? v.slice(0, 100) : v),
      ecrire: k => (k === CLE && ++ecritures > 1 ? quota() : null)
    });
    const dR = S.demarrer(lsR, { maintenant: T });
    const instR = JSON.parse(lsR.m.get(INST));
    t.ok(dR.protection?.cause === 'restauration-impossible' && instR.brut === brutV1 && I.verifierInstantane(instR).restaurable && /copie de sécurité/.test(dR.protection.message),
      'remise en place impossible : signalée (« restauration-impossible »), l\'instantané intact garde la sauvegarde d\'origine');
  }

  // Stockage indisponible : état vierge, aucune écriture, aucune erreur.
  {
    const ls = faux({ [CLE]: brutV1 }, { lire: () => true });
    const d = S.demarrer(ls);
    t.ok(d.protection === null && d.etat.xp === 0 && ls.journal.length === 0, 'stockage illisible (navigation privée stricte) : état vierge, aucune écriture tentée');
    const vide = faux();
    t.ok(S.demarrer(vide).etat.version === VERSION && vide.journal.length === 0, 'premier lancement (stockage vide) : rien d\'écrit avant la première action');
  }

  // Sauvegarde illisible ou abîmée : gardée dans l'instantané avant d'être remplacée ou nettoyée.
  {
    const ls = faux({ [CLE]: '{"version":3,"xp":12' });
    const d = S.demarrer(ls, { maintenant: T });
    const v = I.verifierInstantane(JSON.parse(ls.m.get(INST)));
    t.ok(d.protection === null && JSON.parse(ls.m.get(INST)).brut === '{"version":3,"xp":12' && v.intact && !v.restaurable,
      'sauvegarde illisible : texte gardé intact dans l\'instantané (signalé non restaurable) avant d\'être remplacé');
    const abimee = JSON.stringify({ ...JSON.parse(propres['v2-f16b8c2.json'].ls.m.get(CLE)), xp: 'beaucoup' });
    const ls2 = faux({ [CLE]: abimee });
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d2.protection === null && JSON.parse(ls2.m.get(INST)).brut === abimee && /nettoyage/.test(JSON.parse(ls2.m.get(INST)).raison) && aReviser(d2.etat).length === 28,
      'sauvegarde v3 abîmée (XP non numérique) : gardée telle quelle dans l\'instantané, puis nettoyée (erreurs à réviser conservées)');
  }

  // Modules : une sauvegarde v3 avec des modules (séances, acquis antérieur), à nettoyer, garde ses modules à l'identique.
  {
    const base = JSON.parse(propres['v2-f16b8c2.json'].ls.m.get(CLE));
    const modules = {
      S01: { seances: [{ t: T - 86_400_000, score: 9, total: 10, mode: 'reco' }, { t: T - 3_600_000, score: 10, total: 10, mode: 'reco' }] },
      H03: { seances: [], acquis: 'anterieur', depuis: T - 172_800_000 }
    };
    const abimee = JSON.stringify({ ...base, migrationModules: false, modules, objectif: 'beaucoup' });
    const ls = faux({ [CLE]: abimee });
    const d = S.demarrer(ls, { maintenant: T });
    const ecrit = JSON.parse(ls.m.get(CLE));
    t.ok(d.protection === null && memes(ecrit.modules, modules) && JSON.parse(ls.m.get(INST)).brut === abimee && I.resumer(ecrit).modules === 2 && I.resumer(ecrit).seances === 2,
      'sauvegarde v3 avec modules, nettoyée : séances et acquis antérieur des modules conservés à l\'identique, copie gardée avant le nettoyage');
  }

  // Intégrité : toute corruption de l'instantané est détectée.
  {
    const inst = JSON.parse(propres['v1-e457ae8.json'].ls.m.get(INST));
    const v = x => I.verifierInstantane(x);
    const variantes = [
      ['un caractère modifié', { ...inst, brut: inst.brut.replace('"xp":205', '"xp":905') }],
      ['texte tronqué', { ...inst, brut: inst.brut.slice(0, -40) }],
      ['texte tronqué avec la taille ajustée', { ...inst, brut: inst.brut.slice(0, -40), taille: inst.brut.length - 40 }],
      ['empreinte modifiée', { ...inst, empreinte: inst.empreinte.replace(/.$/, c => (c === '0' ? '1' : '0')) }],
      ['format inconnu', { ...inst, format: 2 }],
      ['contenu absent', { ...inst, brut: undefined }],
      ['instantané illisible', null]
    ];
    const ratees = variantes.filter(([, x]) => v(x).intact || v(x).restaurable).map(([n]) => n);
    t.ok(ratees.length === 0, `corruption détectée dans les ${variantes.length} cas (${variantes.map(([n]) => n).join(', ')})${ratees.length ? ` — non détectée : ${ratees.join(', ')}` : ''}`);
    let detectees = 0;
    for (let i = 0; i < inst.brut.length; i += 7) {
      const c = inst.brut.charCodeAt(i);
      if (!v({ ...inst, brut: inst.brut.slice(0, i) + String.fromCharCode(c ^ 1) + inst.brut.slice(i + 1) }).intact) detectees++;
    }
    const essais = Math.ceil(inst.brut.length / 7);
    t.ok(detectees === essais, `un seul bit inversé, à ${essais} positions différentes du texte : ${detectees}/${essais} corruptions détectées`);
  }

  // Ce que contient une copie et ce qui serait perdu en la restaurant.
  {
    const copie = I.resumer(propres['v1-e457ae8.json'].d.etat);
    const plus = structuredClone(propres['v1-e457ae8.json'].d.etat);
    plus.xp += 40; plus.badges['serie-3'] = T; plus.activite.jours.push('2026-12-05');
    plus.stats.reco.elements.zzz = { essais: 3, reussites: 3 };
    const p = I.pertes(copie, I.resumer(plus));
    t.ok(copie.xp === 205 && copie.aReviser === 25 && memes(copie.insignes, ['chasseur-pannes']) && copie.reponses === 35,
      `résumé de la copie : ${copie.xp} XP, ${copie.reponses} réponses, ${copie.aReviser} erreurs à réviser, insigne ${copie.insignes.join(', ')}`);
    t.ok(memes(p.map(x => x.quoi), ['xp', 'reponses', 'jours', 'insignes']) && p[0].detail === '40 XP gagnés' && memes(p[3].ids, ['serie-3']) && I.pertes(copie, copie).length === 0,
      `pertes listées : ${p.map(x => x.detail).join(' ; ')} ; aucune perte si rien n'a changé`);
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('M3. Remise en place impossible, lancements suivants, restauration et pertes (Node)');
  const instDe = ls => JSON.parse(ls.m.get(INST));

  // Lancement normal : l'instantané est confirmé (« termine ») et porte l'empreinte de la sauvegarde convertie.
  {
    const { ls } = propres['v1-e457ae8.json'];
    const inst = instDe(ls);
    t.ok(inst.statut === 'termine' && inst.attendu === I.empreinte(ls.m.get(CLE)) && ls.journal.length === 0,
      'migration réussie : instantané confirmé (« termine »), avec l\'empreinte de la sauvegarde convertie écrite');
  }

  // Écriture abîmée ET remise en place impossible : la sauvegarde présente est incertaine (texte tronqué).
  const panneDouble = () => {
    let n = 0;
    return faux({ [CLE]: brutV1 }, { ecrire: (k, v, m) => { if (k !== CLE) return null; if (++n === 1) { m.set(k, v.slice(0, 120)); return DEJA_ECRIT; } return quota(); } });
  };
  {
    const ls = panneDouble();
    const d = S.demarrer(ls, { maintenant: T });
    const inst = instDe(ls);
    t.ok(d.protection?.cause === 'restauration-impossible' && /demande une intervention/.test(d.protection.message) && /restaure cette copie/.test(d.protection.message)
      && inst.statut === 'en-cours' && inst.brut === brutV1 && I.verifierInstantane(inst).restaurable && ls.m.get(CLE) === JSON.stringify(d.etat).slice(0, 120),
      'écriture abîmée puis remise en place impossible : arrêt « restauration-impossible », message « demande une intervention », instantané d\'origine intact et resté « en-cours »');
    // Lancement suivant (stockage réparé) : ni l'origine ni la sauvegarde attendue → incident, rien migré, rien écrit.
    const ls2 = faux(Object.fromEntries(ls.m));
    const avant = new Map(ls2.m);
    const d2 = S.demarrer(ls2, { maintenant: T + 60_000 });
    t.ok(d2.protection?.cause === 'incident' && /état incertain/.test(d2.protection.message) && /demande une intervention/.test(d2.protection.message) && ls2.journal.length === 0 && memes([...ls2.m], [...avant]),
      'lancement suivant sur un état incertain : arrêt « incident », AUCUNE écriture (ni migration, ni nouvel instantané), stockage identique');
    const d3 = S.demarrer(ls2, { maintenant: T + 120_000 });
    t.ok(d3.protection?.cause === 'incident' && ls2.journal.length === 0 && instDe(ls2).brut === brutV1, 'et au lancement d\'après encore : même arrêt, l\'instantané d\'origine n\'est jamais remplacé');
  }
  {
    // Variantes : relecture seulement capricieuse (la sauvegarde convertie était bien écrite) → confirmée au lancement suivant.
    let n = 0;
    const ls = faux({ [CLE]: brutV1 }, {
      relire: (k, v) => (k === CLE && v && v.startsWith('{"version":4') && n < 2 ? v.slice(0, 100) : v),
      ecrire: k => (k === CLE && ++n > 1 ? quota() : null)
    });
    const d = S.demarrer(ls, { maintenant: T });
    const ls2 = faux(Object.fromEntries(ls.m));
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d.protection?.cause === 'restauration-impossible' && d2.protection === null && instDe(ls2).statut === 'termine' && ls2.journal.join() === `set ${INST}` && d2.etat.xp === 205,
      'si la sauvegarde présente est exactement la sauvegarde convertie attendue : la transformation est confirmée au lancement suivant (205 XP), sans autre écriture');
    // Origine finalement intacte (seule la vérification avait échoué) → la migration est simplement refaite.
    const ls3 = faux({ [CLE]: brutV1, [INST]: JSON.stringify({ ...I.creerInstantane({ brut: brutV1, cle: CLE, version: 1, raison: 'x', attendu: 'c53-0-0', maintenant: T }) }) });
    const d3 = S.demarrer(ls3, { maintenant: T });
    t.ok(d3.protection === null && JSON.parse(ls3.m.get(CLE)).version === VERSION && instDe(ls3).statut === 'termine',
      'si la sauvegarde présente est encore l\'origine : rien n\'avait été modifié, la migration est refaite normalement');
    // Sauvegarde disparue, ou ancien nom : toujours un incident, l'instantané reste.
    const sansRien = faux({ [INST]: ls3.m.get(INST).replace('"termine"', '"en-cours"') });
    const lsD = faux({ [ANCIENNE]: lire('dojo-v1-267c52d.json') });
    let k = 0;
    const lsD2 = faux({ [ANCIENNE]: lire('dojo-v1-267c52d.json') }, { ecrire: (c, v, m) => { if (c !== CLE) return null; if (++k === 1) { m.set(c, v.slice(0, 80)); return DEJA_ECRIT; } return null; }, retirer: c => c === CLE });
    S.demarrer(lsD2, { maintenant: T });
    const dD = S.demarrer(faux(Object.fromEntries(lsD2.m)), { maintenant: T });
    t.ok(S.demarrer(sansRien).protection?.cause === 'incident' && sansRien.journal.length === 0 && dD.protection?.cause === 'incident' && lsD2.m.get(ANCIENNE) === lire('dojo-v1-267c52d.json') && lsD.journal.length === 0,
      'sauvegarde disparue après une transformation non confirmée, ou clé neuve abîmée sous l\'ancien nom : incident, rien écrit, « dojo:v1 » intacte');
    // Origine illisible (rien de restaurable) : pas d'incident, la transformation continue.
    const illisible = faux({ [CLE]: '{"abîmé', [INST]: JSON.stringify(I.creerInstantane({ brut: '{"vieux', cle: CLE, version: null, raison: 'x', maintenant: T })) });
    t.ok(S.demarrer(illisible, { maintenant: T }).protection === null, 'instantané « en-cours » d\'une sauvegarde déjà illisible (rien de restaurable) : pas d\'incident, la transformation continue');
  }
  {
    // Confirmation impossible (4e écriture refusée) : arrêt par précaution, puis confirmation au lancement suivant.
    let n = 0;
    const ls = faux({ [CLE]: brutV1 }, { ecrire: k => (k === INST && ++n === 2 ? quota() : null) });
    const d = S.demarrer(ls, { maintenant: T });
    const ls2 = faux(Object.fromEntries(ls.m));
    const d2 = S.demarrer(ls2, { maintenant: T });
    t.ok(d.protection?.cause === 'confirmation' && JSON.parse(ls.m.get(CLE)).version === VERSION && d2.protection === null && instDe(ls2).statut === 'termine',
      'confirmation de l\'instantané impossible : arrêt par précaution (rien écrit pendant la session) ; au lancement suivant, la transformation est reconnue et confirmée');
    // Progression enregistrée après une migration confirmée, puis nettoyage : pas d'incident (instantané « termine »).
    const ok = propres['v2-f16b8c2.json'].ls;
    const plus = JSON.stringify({ ...JSON.parse(ok.m.get(CLE)), xp: 999, objectif: 'abîmé' });
    const ls3 = faux({ [CLE]: plus, [INST]: ok.m.get(INST) });
    const d3 = S.demarrer(ls3, { maintenant: T });
    t.ok(d3.protection === null && d3.etat.xp === 999 && instDe(ls3).brut === plus, 'progression enregistrée après une migration confirmée, puis nettoyage : transformation normale, nouvel instantané');
  }

  // Résumé et pertes : champs absents ou invalides, comparaison élément par élément.
  {
    const vides = [null, undefined, 42, 'texte', [], {}, { xp: 'beaucoup', stats: [], badges: null, modules: 5, activite: { jours: 'lundi' } },
      { stats: { reco: { elements: { a: null, b: { essais: '3', boite: 2 } } } }, modules: { S01: { seances: 'x', acquis: 'anterieur' } } }];
    const r = vides.map(v => { try { return I.resumer(v); } catch (e) { return e; } });
    t.ok(r.every(x => !(x instanceof Error) && Number.isFinite(x.xp) && Number.isFinite(x.reponses) && Array.isArray(x.insignes)) && r[6].xp === 0 && r[7].aReviser === 1 && r[7].reponses === 0 && memes(r[7].modulesAcquis, ['S01']),
      `résumé sans erreur sur ${vides.length} états aux champs absents ou invalides (null, texte, tableau, XP en texte, essais en texte…) : comptés pour rien`);
    const base = I.resumer({ stats: { reco: { elements: { a: { essais: 1, boite: 1 }, b: { essais: 1, boite: 1 } } } } });
    const autre = I.resumer({ stats: { reco: { elements: { a: { essais: 1, boite: 1 }, c: { essais: 1, boite: 1 } } } }, modules: { S01: { seances: [], acquis: 'anterieur' } } });
    const p = I.pertes(base, autre);
    t.ok(base.aReviser === autre.aReviser && p.some(x => x.quoi === 'aReviser' && /1 ajoutée depuis disparaîtrait, 1 déjà revue reviendrait/.test(x.detail)) && p.some(x => x.quoi === 'modules' && memes(x.ids, ['S01'])),
      `même nombre d'erreurs à réviser mais pas les mêmes : signalé (« ${p.find(x => x.quoi === 'aReviser')?.detail} ») ; module maîtrisé depuis : signalé`);
    const schema = I.resumer({ stats: { schema: { elements: { 'logique-va-et-vient': { essais: 1, boite: 1 } } }, panne: { elements: { c: { essais: 1, boite: 1 } } } } });
    t.ok(schema.reponses === 2 && schema.aReviser === 1 && memes(schema.aReviserIds, ['panne:c']),
      `« erreurs à réviser » : seulement les modes que la révision propose (une erreur en logique câblée, notée en mode Schéma, compte comme réponse mais pas à réviser : ${schema.aReviserIds.join(', ')})`);
  }

  // lireInstantane / restaurerInstantane sur le stockage réel du module (localStorage remplacé par un faux) : sans écriture.
  {
    const vrai = globalThis.localStorage;
    try {
      const copieInvalide = JSON.stringify({ version: 3, xp: 'beaucoup', stats: { reco: 'abîmé' }, profil: 'formation' });
      const presente = JSON.stringify({ ...JSON.parse(propres['v2-f16b8c2.json'].ls.m.get(CLE)), xp: 999 });
      const ls = faux({ [CLE]: presente, [INST]: JSON.stringify({ ...I.creerInstantane({ brut: copieInvalide, cle: CLE, version: 3, raison: 'nettoyage', maintenant: T }), statut: 'termine' }) });
      globalThis.localStorage = ls;
      const c = S.lireInstantane();
      t.ok(c.verification.restaurable && c.resume.xp === 0 && c.resume.reponses === 0 && c.comparaison === 'stockage' && c.actuel.xp === 999 && S.lire().xp !== 999
        && c.pertes.some(x => x.quoi === 'xp' && x.detail === '999 XP gagnés') && c.pertes.some(x => x.quoi === 'aReviser'),
        'copie aux champs invalides (XP en texte, statistiques abîmées) : résumée telle qu\'elle serait restaurée (0 XP, nettoyée), comparée à la sauvegarde PRÉSENTE (999 XP, pas à l\'état en mémoire) : « 999 XP gagnés » et erreurs à réviser listés');
      const refus = j => { try { S.restaurerInstantane(j); return 'restaurée'; } catch (e) { return e.message; } };
      const sansJeton = refus(undefined);
      ls.m.set(CLE, JSON.stringify({ ...JSON.parse(presente), xp: 1500 }));   // progression plus récente après la confirmation
      const changee = refus(c.jeton);
      const c2 = S.lireInstantane();
      ls.m.set(INST, JSON.stringify({ ...I.creerInstantane({ brut: presente, cle: CLE, version: 3, raison: 'autre', maintenant: T }), statut: 'termine' }));
      const autreCopie = refus(c2.jeton);
      t.ok([sansJeton, changee, autreCopie].every(m => m.includes('a changé depuis l\'affichage')) && JSON.parse(ls.m.get(CLE)).xp === 1500 && !ls.journal.some(j => j === `set ${CLE}`),
        'restauration sans confirmation, après une progression plus récente, ou d\'une autre copie que celle affichée : refusée, aucune écriture, les 1500 XP présents restent');
      ls.m.set(CLE, '{"illisible');
      t.ok(S.lireInstantane().comparaison === 'memoire', 'sauvegarde présente illisible : la comparaison porte sur l\'état affiché par l\'app (signalé dans la confirmation)');
    } finally {
      globalThis.localStorage = vrai;
    }
  }

  // Verrou des écritures (code source) : un seul point d'écriture dans localStorage, aucun autre module n'y accède.
  {
    const dossier = path.join(RACINE, 'js');
    const sansCommentaires = c => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
    const fichiers = fs.readdirSync(dossier).filter(f => f.endsWith('.js'));
    // secours.js note les erreurs techniques sur ses propres clés, jamais la sauvegarde (vérifié par la suite architecture, A7).
    const acces = fichiers.filter(f => !['storage.js', 'secours.js'].includes(f) && /\b(localStorage|sessionStorage|indexedDB)\b|Storage\.prototype/.test(sansCommentaires(fs.readFileSync(path.join(dossier, f), 'utf8'))));
    const src = sansCommentaires(fs.readFileSync(path.join(dossier, 'storage.js'), 'utf8'));
    const compte = (re, texte = src) => (texte.match(re) ?? []).length;
    const avantDepart = src.slice(0, src.indexOf('const depart'));
    t.ok(acces.length === 0 && fichiers.length > 50, `hors storage.js et secours.js, aucun des ${fichiers.length - 2} autres modules ne touche au stockage du navigateur (localStorage, sessionStorage, indexedDB)${acces.length ? ` — ${acces.join(', ')}` : ''}`);
    t.ok(compte(/localStorage\.setItem\(/g) === 1 && compte(/localStorage\.removeItem\(/g) === 1 && compte(/localStorage\.clear\(/g) === 0 && compte(/\bls\.(setItem|removeItem)\(/g) === compte(/\bls\.(setItem|removeItem)\(/g, avantDepart)
      && /function ecrire\(cle, valeur, options\) \{\s*if \(verrouille\(options\)\) return false;\s*localStorage\.setItem/.test(src) && /function retirer\(cle, options\) \{\s*if \(verrouille\(options\)\) return false;\s*localStorage\.removeItem/.test(src),
      'storage.js : une seule écriture et un seul retrait dans localStorage, dans ecrire() et retirer(), tous deux derrière le verrou ; le démarrage protégé écrit seulement avant que la session commence');
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('M2. Copie de sécurité dans l\'app (navigateur) : migration, Carnet, restauration, copie corrompue, stockage plein');
  const { devices } = chargerPlaywright();
  // Contexte qui pose une sauvegarde réelle avant le premier lancement ; « plein » : le navigateur refuse toute écriture.
  async function contexte(depart, { plein = false } = {}) {
    const ctx = await navigateur.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await ctx.addInitScript(([d, p]) => {
      if (!sessionStorage.getItem('test-pose')) {
        sessionStorage.setItem('test-pose', '1');
        if (p) sessionStorage.setItem('test-plein', '1');
        for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
      }
      const ecrire = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (this === localStorage && sessionStorage.getItem('test-plein')) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        return ecrire.call(this, k, v);
      };
    }, [depart, plein]);
    const page = await ctx.newPage();
    page.erreurs = [];
    page.on('console', m => m.type() === 'error' && page.erreurs.push(m.text()));
    page.on('pageerror', e => page.erreurs.push(e.message));
    page.on('dialog', d => d.accept());
    return { ctx, page };
  }
  const stockageDe = page => page.evaluate(([a, b, c]) => ({ cle: localStorage.getItem(a), ancienne: localStorage.getItem(b), inst: localStorage.getItem(c) }), [CLE, ANCIENNE, INST]);
  const texte = async (page, sel) => (await page.textContent(sel))?.replace(/\s+/g, ' ').trim() ?? '';

  // Migration au lancement avec une sauvegarde v1 réelle : modules convertis comme avant, instantané en place.
  {
    const { ctx, page } = await contexte({ [CLE]: brutV1 });
    await page.goto(U + '#/');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? '{}').migrationModules === false, CLE, { timeout: 15000 });
    const s = await stockageDe(page);
    const ecrit = JSON.parse(s.cle);
    // Référence : migrerModules appliquée à migrer(sauvegarde d'origine), calculée dans la page avec le contenu réel.
    const attendu = await page.evaluate(async brut => {
      const [{ migrer }, { chargerContenu }, { migrerModules }] = await Promise.all([import('./js/storage.js'), import('./js/contenu.js'), import('./js/progression.js')]);
      const m = migrerModules(migrer(JSON.parse(brut)).etat, await chargerContenu());
      return Object.fromEntries(Object.entries(m).map(([id, x]) => [id, { acquis: x.acquis ?? null, seances: x.seances?.length ?? 0 }]));
    }, brutV1);
    const obtenu = Object.fromEntries(Object.entries(ecrit.modules ?? {}).map(([id, x]) => [id, { acquis: x.acquis ?? null, seances: x.seances?.length ?? 0 }]));
    t.ok(ecrit.version === VERSION && ecrit.xp === 205 && memes(obtenu, attendu) && aReviser(ecrit).length === 25 && memes(Object.keys(ecrit.badges), ['chasseur-pannes']),
      `lancement avec une sauvegarde v1 réelle : v${VERSION}, 205 XP, 25 erreurs à réviser, insigne gardé, modules convertis comme la migration existante (${Object.keys(obtenu).length} module(s) : ${Object.entries(obtenu).map(([id, x]) => `${id} ${x.acquis ?? 'en cours'}`).join(', ') || 'aucun'})`);
    t.ok(JSON.parse(s.inst).brut === brutV1, 'l\'instantané garde la sauvegarde v1 d\'origine, octet pour octet');

    // Carnet : la copie, sa date, sa raison et son contenu.
    await page.goto(U + '#/profil');
    await page.waitForSelector('.copie-securite');
    const bloc = await texte(page, '.copie-securite');
    t.ok(await page.$('.copie-securite[data-copie="intacte"]') && /Gardée le \d+ \S+ 20\d\d/.test(bloc) && bloc.includes('mise à jour v1 → v4') && bloc.includes('Empreinte vérifiée : intacte')
      && bloc.includes('205 XP') && bloc.includes('35 réponses') && bloc.includes('25 erreurs à réviser') && bloc.includes('Chasseur de pannes'),
      'Carnet : copie de sécurité affichée avec sa date, sa raison (« mise à jour v1 → v4 »), son empreinte vérifiée et son contenu (205 XP, 35 réponses, 25 erreurs, insigne)');
    t.ok(await page.isHidden('#confirmation-restauration') && await page.getAttribute('#btn-restaurer', 'aria-expanded') === 'false',
      'la restauration n\'est jamais immédiate : le bouton ouvre d\'abord une confirmation (fermée au départ)');

    // De nouveaux progrès, puis la confirmation : ce qui serait perdu est listé.
    await page.evaluate(async () => {
      const S = await import('./js/storage.js');
      S.modifier(e => { e.xp += 40; e.badges['serie-3'] = Date.now(); e.stats.reco.elements['test-nouvelle'] = { essais: 2, reussites: 1 }; });
    });
    await page.goto(U + '#/x'); await page.goto(U + '#/profil');
    await page.waitForSelector('#btn-restaurer');
    await page.click('#btn-restaurer');
    const conf = await texte(page, '#confirmation-restauration');
    const pertesAff = await page.$$eval('.pertes li', l => l.map(x => x.dataset.perte));
    t.ok(await page.isVisible('#confirmation-restauration') && await page.getAttribute('#btn-restaurer', 'aria-expanded') === 'true'
      && await page.evaluate(() => document.activeElement?.id) === 'btn-annuler-restauration',
      'confirmation ouverte : aria-expanded="true", le focus va sur « Annuler » (le choix sûr d\'abord)');
    t.ok(/Tu vas remplacer ta progression actuelle par la copie du \d+/.test(conf) && memes(pertesAff, ['xp', 'reponses', 'insignes'])
      && conf.includes('40 XP gagnés') && conf.includes('2 réponses enregistrées') && /l'insigne \S/.test(conf) && conf.includes('Exporte d\'abord'),
      `confirmation explicite : quelle copie (sa date) et ce qui sera perdu (${pertesAff.join(', ')} : « 40 XP gagnés », « 2 réponses enregistrées », l'insigne gagné depuis), avec le conseil d'exporter`);
    const avantAnnuler = await stockageDe(page);
    await page.click('#btn-annuler-restauration');
    t.ok(await page.isHidden('#confirmation-restauration') && memes(await stockageDe(page), avantAnnuler) && JSON.parse(avantAnnuler.cle).xp === 245,
      '« Annuler » : confirmation refermée, rien de modifié (245 XP gardés)');

    // Progression plus récente écrite APRÈS l'affichage de la confirmation (autre onglet) : la restauration est refusée,
    // rien n'est écrasé ; rouverte, la confirmation compare la copie à la sauvegarde présente (et non à l'état en mémoire).
    await page.click('#btn-restaurer');
    await page.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.xp += 100; localStorage.setItem(k, JSON.stringify(d)); }, CLE);
    const plusRecente = (await stockageDe(page)).cle;
    await page.click('#btn-confirmer-restauration');
    await page.waitForTimeout(800);
    const refusChange = await texte(page, '#message');
    t.ok(refusChange.includes('a changé depuis l\'affichage de la confirmation') && (await stockageDe(page)).cle === plusRecente && JSON.parse(plusRecente).xp === 345,
      `progression plus récente écrite après l'affichage de la confirmation : restauration refusée (« ${refusChange.slice(0, 70)}… »), les 345 XP présents ne sont pas écrasés`);
    await page.goto(U + '#/x'); await page.goto(U + '#/profil'); await page.waitForSelector('#btn-restaurer');
    await page.click('#btn-restaurer');
    const conf2 = await texte(page, '#confirmation-restauration');
    t.ok(conf2.includes('140 XP gagnés') && await page.evaluate(async () => (await import('./js/storage.js')).lire().xp) === 245,
      'confirmation rouverte : pertes recalculées sur la sauvegarde PRÉSENTE (« 140 XP gagnés » : 345 − 205), alors que l\'état en mémoire n\'en a que 245');
    await page.click('#btn-annuler-restauration');

    // Confirmation : restauration vérifiée, redémarrage, retour à la progression de la copie.
    await page.click('#btn-restaurer');
    const recharge = page.waitForEvent('load', { timeout: 10000 });
    await page.click('#btn-confirmer-restauration');
    const message = await texte(page, '#message');   // affiché avant le redémarrage (600 ms)
    await recharge;
    await page.goto(U + '#/');   // l'accueil applique la conversion des modules (contenu chargé)
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? '{}').migrationModules === false, CLE, { timeout: 15000 });
    const apres = await stockageDe(page);
    const restaure = JSON.parse(apres.cle);
    t.ok(restaure.xp === 205 && !restaure.badges['serie-3'] && memes(restaure.badges, ecrit.badges) && memes(restaure.stats, ecrit.stats) && memes(aReviser(restaure), aReviser(ecrit))
      && restaure.version === VERSION && JSON.parse(apres.inst).brut === brutV1 && message.includes('Copie restaurée et vérifiée'),
      'restauration confirmée : « Copie restaurée et vérifiée », l\'app redémarre sur la copie (205 XP, mêmes statistiques, insignes et erreurs à réviser qu\'à la migration), repassée par la migration protégée');
    await page.goto(U + '#/profil'); await page.waitForSelector('.copie-securite');
    t.ok((await texte(page, '.copie-securite')).includes('205 XP') && page.erreurs.length === 0, `après redémarrage : Carnet cohérent, aucune erreur JavaScript${page.erreurs.length ? ` (${page.erreurs.join(' | ')})` : ''}`);

    // Copie corrompue : signalée, jamais proposée, restauration refusée.
    for (const [nom, abimer] of [['un caractère modifié', i => ({ ...i, brut: i.brut.replace('"xp":205', '"xp":999') })], ['texte tronqué', i => ({ ...i, brut: i.brut.slice(0, -30) })]]) {
      await page.evaluate(([k, f]) => { const i = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(new Function('i', `return (${f})(i)`)(i))); }, [INST, abimer.toString()]);
      await page.goto(U + '#/x'); await page.goto(U + '#/profil');
      await page.waitForSelector('.copie-securite');
      const avant = (await stockageDe(page)).cle;
      const refus = await page.evaluate(async () => { try { (await import('./js/storage.js')).restaurerInstantane(); return 'restaurée'; } catch (e) { return e.message; } });
      const msg = await texte(page, '.copie-securite');
      t.ok(await page.$('.copie-securite[data-copie="abimee"]') && !(await page.$('#btn-restaurer')) && /inutilisable : (empreinte|taille) différente/.test(msg) && msg.includes('ne sera jamais restaurée')
        && refus.startsWith('Copie de sécurité refusée') && (await stockageDe(page)).cle === avant,
        `copie corrompue (${nom}) : signalée « inutilisable », aucun bouton de restauration, restauration refusée par storage.js, progression inchangée`);
    }

    // « Tout effacer » efface aussi la copie. (Plus de profil : le sas revient ; on en choisit un, puis le Carnet.)
    await page.click('#btn-effacer');
    await page.waitForSelector('#sas [data-profil="formation"]');
    const efface = await stockageDe(page);
    await page.click('#sas [data-profil="formation"]');
    await page.waitForSelector('#sas', { state: 'detached' });
    await page.goto(U + '#/x'); await page.goto(U + '#/profil'); await page.waitForSelector('#btn-effacer');
    t.ok(efface.inst === null && JSON.parse(efface.cle).xp === 0 && !(await page.$('.copie-securite')), '« Tout effacer » efface aussi la copie de sécurité (plus rien dans le Carnet)');
    await ctx.close();
  }

  // Ancien nom de l'app : migré, ancienne clé retirée, copie gardée avec sa raison.
  {
    const brut = lire('dojo-v1-267c52d.json');
    const { ctx, page } = await contexte({ [ANCIENNE]: brut });
    await page.goto(U + '#/');
    await page.waitForFunction(k => localStorage.getItem(k) !== null, CLE, { timeout: 15000 });
    const s = await stockageDe(page);
    const inst = JSON.parse(s.inst);
    t.ok(s.ancienne === null && JSON.parse(s.cle).xp === 90 && inst.brut === brut && inst.cle === ANCIENNE && /ancien nom de l'app/.test(inst.raison) && page.erreurs.length === 0,
      `sauvegarde réelle « dojo:v1 » : convertie (90 XP), ancienne clé retirée, copie gardée (« ${inst.raison} »), aucune erreur`);
    await ctx.close();
  }

  // Stockage plein dès le lancement : bandeau, sauvegarde d'origine intacte, rien d'écrit ; puis lancement normal.
  {
    const { ctx, page } = await contexte({ [CLE]: brutV1 }, { plein: true });
    await page.goto(U + '#/');
    await page.waitForSelector('.alerte-protection');
    const bandeau = await texte(page, '.alerte-protection');
    t.ok(await page.getAttribute('.alerte-protection', 'role') === 'alert' && bandeau.startsWith('Progression protégée.') && bandeau.includes('stockage plein ou indisponible') && bandeau.includes('n\'a pas été modifiée'),
      `stockage plein : bandeau « Progression protégée » (role=alert) : « ${bandeau.slice(0, 90)}… »`);
    await page.goto(U + '#/entrainement/reco?n=1'); await page.waitForSelector('.choix-btn');
    await page.click('.choix-btn'); await page.waitForTimeout(200);
    await page.goto(U + '#/profil'); await page.waitForSelector('.selecteur-profil');
    const s = await stockageDe(page);
    const carnet = await texte(page, '#vue');
    const xpAffiche = Number(carnet.match(/XP\s*(\d+)/)?.[1]);   // 205, plus les XP de la réponse s'il a bien répondu (en mémoire)
    t.ok(s.cle === brutV1 && s.inst === null && carnet.includes('Progression protégée') && xpAffiche >= 205,
      `l'app reste utilisable en mémoire (question répondue, Carnet à ${xpAffiche} XP) ; la sauvegarde d'origine reste identique octet pour octet, aucune écriture tentée après l'arrêt${s.cle === brutV1 && s.inst === null ? '' : ' — stockage modifié'}${carnet.includes('Progression protégée') ? '' : ' — ligne de protection absente'}${xpAffiche >= 205 ? '' : ` — Carnet : ${carnet.slice(0, 200)}`}`);
    const attendues = page.erreurs.filter(e => /Démarrage protégé : instantane/.test(e));
    t.ok(attendues.length === 1 && page.erreurs.length === 1, `une seule erreur en console, celle qui explique l'arrêt${page.erreurs.length !== 1 ? ` (${page.erreurs.join(' | ')})` : ''}`);
    await page.evaluate(() => sessionStorage.removeItem('test-plein'));
    await page.goto(U + '#/x'); await page.reload();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? '{}').migrationModules === false, CLE, { timeout: 15000 });
    const s2 = await stockageDe(page);
    t.ok(JSON.parse(s2.cle).xp === 205 && JSON.parse(s2.inst).brut === brutV1 && !(await page.$('.alerte-protection')),
      'stockage de nouveau disponible : au lancement suivant, la migration se fait normalement (205 XP, copie gardée), sans bandeau');
    await ctx.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('M4. Incident et verrou des écritures (navigateur) : remise en place ratée, lancement suivant, aucune écriture');
  // Espion : chaque écriture dans localStorage (setItem, removeItem, clear) est notée dans sessionStorage, quelle qu'en
  // soit l'origine. Mode « abime » : la 1re écriture de la sauvegarde est tronquée, la suivante refusée (quota).
  async function contexteEspion(depart, mode) {
    const ctx = await navigateur.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(([d, m, cle]) => {
      const P = Storage.prototype, set = P.setItem, rem = P.removeItem, clr = P.clear, ss = window.sessionStorage;
      if (!ss.getItem('test-pose')) {
        set.call(ss, 'test-pose', '1'); set.call(ss, 'test-mode', m);
        for (const [k, v] of Object.entries(d)) set.call(localStorage, k, v);
      }
      const noter = (op, k) => { const j = JSON.parse(ss.getItem('test-ecritures') || '[]'); j.push(`${op} ${k}`); set.call(ss, 'test-ecritures', JSON.stringify(j)); };
      let n = 0;
      P.setItem = function (k, v) {
        if (this !== localStorage) return set.call(this, k, v);
        noter('set', k);
        if (ss.getItem('test-mode') === 'abime' && k === cle) {
          if (++n === 1) return set.call(this, k, String(v).slice(0, 120));
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        }
        return set.call(this, k, v);
      };
      P.removeItem = function (k) { if (this === localStorage) noter('remove', k); return rem.call(this, k); };
      P.clear = function () { if (this === localStorage) noter('clear', '*'); return clr.call(this); };
    }, [depart, mode, CLE]);
    const page = await ctx.newPage();
    page.erreurs = [];
    page.on('console', m => m.type() === 'error' && page.erreurs.push(m.text()));
    page.on('pageerror', e => page.erreurs.push(e.message));
    page.on('dialog', d => d.accept());
    return { ctx, page };
  }
  const ecritures = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('test-ecritures') || '[]'));
  const remettreAZero = page => page.evaluate(() => sessionStorage.setItem('test-ecritures', '[]'));
  const inattendues = page => page.erreurs.filter(e => !/Démarrage protégé|Sauvegarde convertie refusée|Failed to load resource/.test(e));

  // Point 1, de bout en bout : écriture abîmée puis remise en place refusée, avec une sauvegarde v1 réelle.
  {
    const { ctx, page } = await contexteEspion({ [CLE]: brutV1 }, 'abime');
    await page.goto(U + '#/');
    await page.waitForSelector('.alerte-protection');
    const bandeau = await texte(page, '.alerte-protection');
    const s = await stockageDe(page);
    const inst = JSON.parse(s.inst);
    t.ok(bandeau.includes('demande une intervention') && bandeau.includes('restaure cette copie') && s.cle.length === 120 && inst.statut === 'en-cours' && inst.brut === brutV1
      && memes(await ecritures(page), [`set ${INST}`, `set ${CLE}`, `set ${CLE}`]),
      'écriture tronquée puis remise en place refusée : bandeau « … demande une intervention », instantané d\'origine intact (« en-cours »), seules les 3 écritures du démarrage tentées');
    await remettreAZero(page);
    await page.goto(U + '#/entrainement/reco?n=1'); await page.waitForSelector('.choix-btn'); await page.click('.choix-btn'); await page.waitForTimeout(200);
    await page.goto(U + '#/profil'); await page.waitForSelector('.selecteur-profil');
    await page.click('.selecteur-profil [data-profil="confirme"]'); await page.waitForTimeout(200);
    t.ok((await ecritures(page)).length === 0 && memes(await stockageDe(page), s), 'pendant ce lancement : réponse, Carnet, changement de profil → aucune écriture tentée, stockage identique');

    // Lancement suivant, stockage réparé : état incertain → incident, aucune écriture, pas de nouvelle migration.
    await page.evaluate(() => sessionStorage.setItem('test-mode', 'normal'));
    await remettreAZero(page);
    await page.goto(U + '#/x'); await page.reload();
    await page.waitForSelector('.alerte-protection');
    const bandeau2 = await texte(page, '.alerte-protection');
    t.ok(bandeau2.includes('état incertain') && bandeau2.includes('demande une intervention') && (await ecritures(page)).length === 0 && memes(await stockageDe(page), s),
      `lancement suivant : « ${bandeau2.slice(0, 95)}… » ; aucune migration ni écriture, l'instantané n'est pas remplacé`);
    // Intervention : le Carnet propose la copie (sauvegarde présente illisible : comparaison sur l'état affiché).
    if (await page.$('#sas [data-profil="formation"]')) { await page.click('#sas [data-profil="formation"]'); await page.waitForSelector('#sas', { state: 'detached' }); }
    await page.goto(U + '#/profil'); await page.waitForSelector('#btn-restaurer');
    await page.click('#btn-restaurer');
    const conf = await texte(page, '#confirmation-restauration');
    t.ok(conf.includes('Ta sauvegarde présente est illisible') && (await ecritures(page)).length === 0, 'Carnet pendant l\'incident : restauration de la copie proposée, avec la confirmation (sauvegarde présente illisible signalée), toujours aucune écriture');
    const recharge = page.waitForEvent('load', { timeout: 10000 });
    await page.click('#btn-confirmer-restauration');
    await recharge;
    await page.goto(U + '#/');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? '{}').migrationModules === false, CLE, { timeout: 15000 });
    const s3 = await stockageDe(page);
    t.ok(JSON.parse(s3.cle).xp === 205 && aReviser(JSON.parse(s3.cle)).length === 25 && JSON.parse(s3.inst).statut === 'termine' && !(await page.$('.alerte-protection')) && inattendues(page).length === 0,
      `copie restaurée : migration refaite normalement (205 XP, 25 erreurs à réviser), instantané confirmé, plus de bandeau, aucune autre erreur${inattendues(page).length ? ` (${inattendues(page).join(' | ')})` : ''}`);
    await ctx.close();
  }

  // Point 3 : pendant un arrêt protégé, aucun chemin d'écriture n'aboutit (Carnet, séances, récompenses, import, migration).
  {
    const presente = JSON.stringify({ ...JSON.parse(propres['v2-f16b8c2.json'].ls.m.get(CLE)), xp: 300, migrationModules: true });
    const enCours = JSON.stringify(I.creerInstantane({ brut: brutV1, cle: CLE, version: 1, raison: 'mise à jour v1 → v3', attendu: 'c53-00000000000000-1', maintenant: T }));
    const { ctx, page } = await contexteEspion({ [CLE]: presente, [INST]: enCours }, 'normal');   // journal vide au départ
    await page.goto(U + '#/');   // accueil : la conversion des modules (migrationModules) est tentée
    await page.waitForSelector('.alerte-protection');
    await page.waitForFunction(async () => (await import('./js/storage.js')).lire().migrationModules === false, null, { timeout: 15000 });
    // Séance complète (XP, statistiques, révision, insignes, série), puis une série laissée en cours.
    await page.goto(U + '#/entrainement/reco?n=1');
    for (let i = 0; i < 40 && !(await page.$('.bilan')); i++) {
      const choix = await page.$$('.choix-btn:not([disabled])');
      if (choix.length) await choix[i % choix.length].click();
      const suite = await page.$('#suivant, #suite');
      if (suite) await suite.click();
      await page.waitForTimeout(60);
    }
    const bilan = !!(await page.$('.bilan'));
    await page.goto(U + '#/entrainement/calcul?n=1'); await page.waitForTimeout(600);   // série commencée puis quittée : reprise enregistrée d'habitude
    const c1 = await page.$('.choix-btn'); if (c1) { await c1.click(); await page.waitForTimeout(150); }
    await page.goto(U + '#/entrainement/panne'); await page.waitForTimeout(600);
    const c2 = await page.$('.choix-btn'); if (c2) { await c2.click(); await page.waitForTimeout(150); }
    // Carnet : profil, thème, export, import, « Tout effacer ».
    await page.goto(U + '#/profil'); await page.waitForSelector('.selecteur-profil');
    await page.click('.selecteur-profil [data-profil="debutant"]'); await page.waitForTimeout(150);
    await page.waitForSelector('.selecteur-theme'); await page.click('.selecteur-theme [data-theme="porcelaine"]'); await page.waitForTimeout(150);
    const [telechargement] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.click('#btn-export')]);
    await page.waitForTimeout(300);
    await page.setInputFiles('#fichier-import', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'elec-learning', ...JSON.parse(presente), xp: 5 })) });
    await page.waitForTimeout(400);
    const msgImport = await texte(page, '#message');
    await page.click('#btn-effacer'); await page.waitForTimeout(300);
    const msgEffacer = await texte(page, '#message');
    const memoire = await page.evaluate(async () => { const e = (await import('./js/storage.js')).lire(); return { xp: e.xp, profil: e.profil, migrationModules: e.migrationModules, theme: e.preferences?.matiere, stats: e.stats }; });
    const reponses = I.resumer({ stats: memoire.stats }).reponses, avantReponses = I.resumer(JSON.parse(presente)).reponses;
    const journal = await ecritures(page);
    const final = await stockageDe(page);
    t.ok(bilan && reponses > avantReponses && memoire.xp >= 300 && memoire.profil === 'debutant' && memoire.theme === 'porcelaine' && memoire.migrationModules === false && !!telechargement,
      `l'app a bien tenté d'enregistrer : séance terminée (${reponses - avantReponses} réponses, ${memoire.xp - 300} XP), profil et thème changés, conversion des modules faite, export téléchargé — en mémoire seulement${bilan ? '' : ' — bilan non atteint'}${telechargement ? '' : ' — pas de téléchargement'}`);
    t.ok(msgImport.startsWith('Import impossible pendant cette session') && msgEffacer.startsWith('Rien n\'a été effacé') && memoire.xp >= 300 && reponses > avantReponses,
      `import refusé explicitement (« ${msgImport.slice(0, 60)}… ») ; « Tout effacer » refusé et expliqué (« ${msgEffacer.slice(0, 50)}… »), rien effacé même en mémoire`);
    t.ok(journal.length === 0 && final.cle === presente && final.inst === enCours,
      `arrêt protégé : séances, série en cours, cas de panne, insignes, profil, thème, export, import, « Tout effacer » et conversion des modules → ${journal.length} écriture tentée dans localStorage${journal.length ? ` (${journal.join(', ')})` : ''} ; sauvegarde et copie identiques octet pour octet`);
    t.ok(inattendues(page).length === 0, `aucune erreur JavaScript inattendue${inattendues(page).length ? ` (${inattendues(page).join(' | ')})` : ''}`);
    await ctx.close();
  }
}
