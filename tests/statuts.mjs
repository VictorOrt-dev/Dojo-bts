// Lot 1 · étape 1.1 — statut de validation de chaque contenu (data/statuts.json, js/statuts.js).
// X1 (Node) : registre complet, règles du statut global, validation traçable, contrôle de l'audit.
// X2 (navigateur) : le statut est visible dans les exercices, les corrections, la révision, l'examen, les fiches, le banc.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage } from './outils.mjs';

const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();

export default async function ({ t, url: U, navigateur }) {
  t.section('X1. Statuts des contenus : registre complet, deux dimensions, aucune validation sans nom ni date');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const S = await import('../js/statuts.js');
  const { auditer } = await import('../outils/audit.mjs');
  const registre = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/statuts.json'), 'utf8')).elements;
  const cles = Object.keys(registre);
  S.definirStatuts(registre);
  const c = S.compterStatuts(cles);
  t.ok(cles.length === 277 && c.valide === 0 && c['en-relecture'] === 65 && c['a-verifier'] === 212,
    `registre : ${cles.length} contenus, 0 validé, ${c['en-relecture']} en relecture, ${c['a-verifier']} à vérifier (aucun contenu présenté comme validé)`);
  const audit = await auditer();
  const ligneStatuts = audit.lignes.find(l => l.id === 'registre-des-statuts');
  t.ok(ligneStatuts && ligneStatuts.anomalies.length === 0 && ligneStatuts.controles >= cles.length * 2 && audit.statuts.valide === 0,
    `audit : chaque contenu (questions, calculs, cas, banc, isolement, fiches, appareils, modules) a un statut explicite sur les deux dimensions`);
  S.definirStatuts({ a: { pedagogique: { statut: 'valide', par: 'X', le: '2026-12-01' }, technique: { statut: 'en-relecture' } },
    b: { pedagogique: { statut: 'valide', par: 'X', le: '2026-12-01' }, technique: { statut: 'valide', par: 'Y', le: '2026-12-02' } } });
  t.ok(S.statutDe('a').global === 'en-relecture' && !S.statutDe('a').valide && S.statutDe('b').valide && S.statutDe('inconnu').global === 'a-verifier',
    'statut global = le moins avancé des deux dimensions ; un contenu absent du registre est « à vérifier », jamais validé par défaut');
  t.ok(S.badgeStatut('b') === '' && S.badgeStatut('a').includes('En relecture') && S.badgeStatut('inconnu').includes('À vérifier') && S.noteCorrection('b') === '' && S.noteCorrection('inconnu').includes('pas encore validée'),
    'pastille et mention de correction : rien pour un contenu validé, « À vérifier » ou « En relecture » sinon');
  const anomalies = S.controlerStatuts({
    x: { pedagogique: { statut: 'valide' }, technique: { statut: 'a-verifier' } },
    y: { pedagogique: { statut: 'approuve' }, technique: { statut: 'a-verifier' } },
    orphelin: { pedagogique: { statut: 'a-verifier' }, technique: { statut: 'a-verifier' } }
  }, ['x', 'y', 'manquant']);
  t.ok(anomalies.some(a => a.startsWith('x') && a.includes('non traçable')) && anomalies.some(a => a.startsWith('y') && a.includes('inconnu'))
    && anomalies.some(a => a.startsWith('manquant')) && anomalies.some(a => a.startsWith('orphelin')),
    'contrôle bloquant : « validé » sans nom ni date, valeur inconnue, contenu sans statut, statut orphelin');
  S.definirStatuts(registre);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('X2. Le statut est visible partout où le contenu apparaît (exercices, corrections, révision, examen, fiches, banc)');
  const { contexte, page: p } = await nouvellePage(navigateur);
  // Les questions de niveau 1 qui ne sont pas « à vérifier » (en relecture depuis le 2026-12-11) sont marquées vues : la
  // première question tirée (jamais vue d'abord) est alors « à vérifier », quel que soit le tirage.
  const pasAVerifier = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'))
    .filter(q => q.niveau === 1 && !S.badgeStatut(`reco:${q.id}`).includes('À vérifier')).map(q => q.id);
  await contexte.addInitScript(ids => {
    if (sessionStorage.getItem('elec-learning:test-statuts')) return;
    sessionStorage.setItem('elec-learning:test-statuts', '1');
    const e = JSON.parse(localStorage.getItem('elec-learning:v1') ?? '{}');
    e.stats = { reco: { sessions: 0, meilleurScore: 0, derniereSession: null, elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1 }])) } };
    localStorage.setItem('elec-learning:v1', JSON.stringify(e));
  }, pasAVerifier);

  await p.goto(U + '#/entrainement/reco?n=1'); await p.waitForSelector('.choix-btn:not([disabled])');
  t.ok(net(await p.textContent('.badge-statut')) === 'À vérifier', 'question : « À vérifier » affiché avant de répondre');
  await p.click('#je-ne-sais-pas'); await p.waitForSelector('.explication');   // erreur certaine : elle rejoint la révision
  t.ok(net(await p.textContent('.explication .note-statut')).includes('pas encore validée par un formateur') && !(await p.locator('.essentiel .note-statut').count()),
    'correction : mention « pas encore validée par un formateur », hors de l\'essentiel');

  await p.goto(U + '#/entrainement/calcul?n=1'); await p.waitForSelector('.exercice');
  t.ok(net(await p.textContent('.badge-statut')) === 'À vérifier', 'calcul : « À vérifier » affiché');

  await p.goto(U + '#/entrainement/panne?c=commande-hs'); await p.waitForSelector('.choix-btn');
  t.ok(net(await p.textContent('.badge-statut')) === 'À vérifier', 'cas de panne : « À vérifier » sous le titre');
  await p.click('.choix-btn >> nth=0'); await p.waitForSelector('.explication');
  t.ok(await p.locator('.explication .note-statut').count() === 1, 'cas de panne : la correction de chaque choix porte la mention');

  await p.goto(U + '#/entrainement/banc?circuit=tableau-logement&panne=neutre-prise'); await p.waitForSelector('.console-banc');
  t.ok(net(await p.textContent('.badge-statut')) === 'En relecture', 'banc : la panne du lot de décembre est « En relecture »');

  await p.goto(U + '#/entrainement/memos?m=slt'); await p.waitForSelector('.memo-corps .badge-statut', { state: 'attached' });
  t.ok(net(await p.textContent('.memo-corps .badge-statut')) === 'À vérifier', 'fiche mémo : « À vérifier »');

  await p.goto(U + '#/entrainement/revision'); await p.waitForSelector('.ligne-revision');
  t.ok((await p.textContent('.liste-revision')).includes('à vérifier'), 'révision : chaque erreur à revoir affiche son statut');

  await p.goto(U + '#/entrainement/module?m=H01'); await p.waitForSelector('.statuts-module');
  t.ok(/0 validé, \d+ en relecture, \d+ à vérifier/.test(net(await p.textContent('.statuts-module'))) && await p.locator('.module-tete ~ section .badge-statut').count() >= 1,
    `fiche de module : « ${net(await p.textContent('.statuts-module'))} », objectifs « à vérifier »`);

  await p.goto(U + '#/entrainement/examen?duree=3'); await p.waitForSelector('#commencer-examen');
  await p.click('#commencer-examen'); await p.waitForSelector('.choix-btn');
  t.ok(await p.locator('.badge-statut').count() === 0, 'pendant l\'examen : aucune pastille (épreuve sans aide)');
  await p.waitForSelector('.bilan-examen', { timeout: 8000 });
  t.ok(await p.locator('.liste-corrige li .badge-statut').count() === 15, 'corrigé de l\'examen : le statut de chacune des 15 questions');

  await p.goto(U + '#/entrainement/schema?vue=catalogue'); await p.waitForSelector('.fiche-appareil');
  t.ok(await p.locator('.fiche-appareil .badge-statut').count() === 24, 'catalogue du mode Schéma : le statut des 24 appareils');
  t.ok(p.erreurs.length === 0, 'statuts : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
