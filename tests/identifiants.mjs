// Sans navigateur. Identifiants des contenus figés (CLAUDE.md › Invariant 2 ; audit du 6 décembre 2026, B4).
// Les sauvegardes des apprenants désignent chaque contenu par son id : un id renommé ou retiré efface en silence des
// acquis, des rappels et des insignes. L'instantané tests/ids-figes.json (relevé le 6 décembre 2026) liste tous les
// identifiants ; on y ajoute ceux du nouveau contenu, on n'en retire jamais (le garde-fou de Claude Code le refuse).
// I1 : instantané lisible et complet (catégories attendues, sans doublon).
// I2 : chaque identifiant figé existe encore dans sa source (une vérification par catégorie).
// I3 : tout identifiant actuel est dans l'instantané (un contenu ajouté y entre aussitôt) ; aucun doublon dans les sources.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const CATEGORIES = {
  reco: 'questions de reconnaissance (data/reconnaissance.json)',
  calcul: 'générateurs de calcul (GENERATEURS de js/calcul.js)',
  panne: 'cas de panne (data/pannes.json)',
  'banc-circuit': 'circuits du banc (data/banc-*.json)',
  banc: 'pannes du banc (pannes de data/banc-*.json)',
  isolement: 'scénarios d\'isolement (data/isolement.json)',
  depannage: 'scénarios de dépannage en 7 étapes (data/depannage.json)',
  memo: 'fiches mémo (data/memos.json)',
  module: 'modules (MODULES de js/modules-donnees.js)',
  insigne: 'insignes (BADGES de js/badges.js)',
  appareil: 'appareils du mode Schéma (APPAREILS de js/schema-donnees.js)',
  logique: 'exercices de logique câblée (data/logique-batiment.json, data/logique-industrie.json, data/logique-automate.json)',
  registre: 'clés du registre des statuts (elements de data/statuts.json)'
};

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));

/** Identifiants actuels, lus dans leurs sources. */
export async function identifiantsActuels() {
  // js/calcul.js passe par storage.js, qui signale l'absence de localStorage en Node : avertissement sans objet ici.
  const avertir = console.warn; console.warn = () => {};
  let modules;
  try {
    modules = await Promise.all(['../js/calcul.js', '../js/modules-donnees.js', '../js/badges.js', '../js/schema-donnees.js'].map(m => import(m)));
  } finally { console.warn = avertir; }
  const [{ GENERATEURS }, { MODULES }, { BADGES }, { APPAREILS }] = modules;
  const bancs = fs.readdirSync(path.join(RACINE, 'data')).filter(f => /^banc-.+\.json$/.test(f)).sort().map(f => lire(`data/${f}`));
  return {
    reco: lire('data/reconnaissance.json').map(x => x.id),
    calcul: GENERATEURS.map(g => g.id),
    panne: lire('data/pannes.json').map(x => x.id),
    'banc-circuit': bancs.map(b => b.id),
    banc: bancs.flatMap(b => (b.pannes ?? []).map(p => p.id)),
    isolement: lire('data/isolement.json').map(x => x.id),
    depannage: lire('data/depannage.json').map(x => x.id),
    memo: lire('data/memos.json').map(x => x.id),
    module: MODULES.map(m => m.id),
    insigne: BADGES.map(b => b.id),
    appareil: APPAREILS.map(a => a.id),
    logique: ['batiment', 'industrie', 'automate'].flatMap(f => lire(`data/logique-${f}.json`).exercices.map(x => x.id)),
    registre: Object.keys(lire('data/statuts.json').elements)
  };
}

const doublons = liste => [...new Set(liste.filter((x, i) => liste.indexOf(x) !== i))];
const apercu = (liste, n = 6) => `${liste.slice(0, n).join(', ')}${liste.length > n ? ` … (${liste.length})` : ''}`;

export default async function ({ t }) {
  t.section('I1. Instantané des identifiants figés (tests/ids-figes.json)');
  let fige = null;
  try { fige = lire('tests/ids-figes.json'); } catch { /* signalé ci-dessous */ }
  const cats = Object.keys(CATEGORIES);
  const manquantes = cats.filter(c => !Array.isArray(fige?.[c]) || fige[c].length === 0);
  const doublonsFiges = cats.flatMap(c => doublons(fige?.[c] ?? []).map(id => `${c}:${id}`));
  const total = cats.reduce((n, c) => n + (fige?.[c]?.length ?? 0), 0);
  t.ok(fige !== null && manquantes.length === 0 && doublonsFiges.length === 0,
    `instantané lisible : ${cats.length} catégories, ${total} identifiants, aucun doublon${manquantes.length ? ` — catégories absentes ou vides : ${manquantes.join(', ')}` : ''}${doublonsFiges.length ? ` — doublons : ${apercu(doublonsFiges)}` : ''}`);

  t.section('I2. Chaque identifiant figé existe encore');
  const actuels = await identifiantsActuels();
  for (const c of cats) {
    const disparus = (fige?.[c] ?? []).filter(id => !actuels[c].includes(id));
    t.ok(Array.isArray(fige?.[c]) && disparus.length === 0,
      `${CATEGORIES[c]} : ${fige?.[c]?.length ?? 0} figés, tous présents${disparus.length ? ` — DISPARUS (renommés ou retirés) : ${apercu(disparus)}` : ''}`);
  }

  t.section('I3. Contenu ajouté figé aussitôt ; sources sans doublon');
  const nouveaux = cats.flatMap(c => actuels[c].filter(id => !(fige?.[c] ?? []).includes(id)).map(id => `${c}:${id}`));
  t.ok(nouveaux.length === 0,
    `tout identifiant actuel figure dans l'instantané${nouveaux.length ? ` — à y ajouter (contenu nouveau) : ${apercu(nouveaux)}` : ''}`);
  const doublonsSources = cats.flatMap(c => doublons(actuels[c]).map(id => `${c}:${id}`));
  t.ok(doublonsSources.length === 0,
    `aucun identifiant en double dans les sources (${cats.reduce((n, c) => n + actuels[c].length, 0)} lus)${doublonsSources.length ? ` — DOUBLONS : ${apercu(doublonsSources)}` : ''}`);
}
