// Lot 1 · étape 1.3 — protection de la progression avant migration.
// M1 (Node, faux stockage injecté dans storage.demarrer) : migrations v1 → v3, v2 → v3 et v1 → v2 → v3 sur des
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
  { nom: 'v1-e457ae8.json', cle: CLE, version: 1, titre: 'v1 (e457ae8) → v3' },
  { nom: 'v2-f16b8c2.json', cle: CLE, version: 2, titre: 'v2 (f16b8c2) → v3' },
  { nom: 'v1-e457ae8-puis-v2-f16b8c2.json', cle: CLE, version: 2, titre: 'v1 → v2 (écrite par l\'app v2) → v3' }
];
const T = Date.UTC(2026, 11, 4, 9);
const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });

// Faux stockage : Map, journal des écritures, pannes injectables (lecture, écriture, relecture).
function faux(init = {}, pannes = {}) {
  const m = new Map(Object.entries(init));
  const journal = [];
  return {
    m, journal,
    getItem(k) { if (pannes.lire?.(k)) throw new Error('stockage illisible'); const v = m.has(k) ? m.get(k) : null; return pannes.relire ? pannes.relire(k, v) : v; },
    setItem(k, v) { journal.push(`set ${k}`); const e = pannes.ecrire?.(k, v, m); if (e) throw e; m.set(k, String(v)); },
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

  // v1 → v2 → v3 : la sauvegarde passée par l'app v2 donne la même v3 que la conversion directe (rien perdu en route).
  {
    const direct = JSON.parse(propres['v1-e457ae8.json'].ls.m.get(CLE));
    const chaine = JSON.parse(propres['v1-e457ae8-puis-v2-f16b8c2.json'].ls.m.get(CLE));
    const champs = ['xp', 'stats', 'badges', 'activite', 'acquisAncienneRegle', 'profil', 'socle', 'positionnement', 'jalons', 'fichesVues'];
    const differents = champs.filter(c => !memes(direct[c], chaine[c]));
    t.ok(differents.length === 0, `v1 → v2 → v3 et v1 → v3 donnent la même progression (${champs.join(', ')})${differents.length ? ` — différents : ${differents.join(', ')}` : ''}`);
  }

  // Lancement suivant : déjà en v3, rien n'est réécrit, l'instantané est gardé.
  {
    const { ls } = propres['v1-e457ae8.json'];
    const avant = new Map(ls.m); ls.journal.length = 0;
    const d = S.demarrer(ls, { maintenant: T + 1000 });
    t.ok(d.protection === null && !d.instantane && ls.journal.length === 0 && memes([...ls.m], [...avant]),
      'lancement suivant (déjà en v3) : aucune écriture, instantané d\'origine conservé');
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
    const ls = faux({ [CLE]: brutV1 }, { relire: (k, v) => (k === CLE && v && v.startsWith('{"version":3') ? v.slice(0, 100) : v) });
    const d = S.demarrer(ls, { maintenant: T });
    t.ok(d.protection?.cause === 'ecriture-annulee' && ls.m.get(CLE) === brutV1, 'sauvegarde convertie relue abîmée : origine remise en place et vérifiée (« ecriture-annulee »)');
    const brutD = lire('dojo-v1-267c52d.json');
    const lsD = faux({ [ANCIENNE]: brutD }, { relire: (k, v) => (k === CLE && v ? v.slice(0, 100) : v) });
    const dD = S.demarrer(lsD, { maintenant: T });
    t.ok(dD.protection?.cause === 'ecriture-annulee' && !lsD.m.has(CLE) && lsD.m.get(ANCIENNE) === brutD,
      'même panne sous l\'ancien nom : la clé neuve est retirée, « dojo:v1 » reste intacte');
    let ecritures = 0;
    const lsR = faux({ [CLE]: brutV1 }, {
      relire: (k, v) => (k === CLE && v && v.startsWith('{"version":3') ? v.slice(0, 100) : v),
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
    t.ok(await page.$('.copie-securite[data-copie="intacte"]') && /Gardée le \d+ \S+ 20\d\d/.test(bloc) && bloc.includes('mise à jour v1 → v3') && bloc.includes('Empreinte vérifiée : intacte')
      && bloc.includes('205 XP') && bloc.includes('35 réponses') && bloc.includes('25 erreurs à réviser') && bloc.includes('Chasseur de pannes'),
      'Carnet : copie de sécurité affichée avec sa date, sa raison (« mise à jour v1 → v3 »), son empreinte vérifiée et son contenu (205 XP, 35 réponses, 25 erreurs, insigne)');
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
}
