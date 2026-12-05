// Lot 2 · étape 2.2 — la sécurité non compensable (js/securite.js, js/progression.js).
// S1 (Node) : caractérisation. Les 300 sauvegardes de tests/maitrise (aucune erreur critique) donnent exactement ce que
//     le code donnait AVANT l'étape 2.2 (référence tests/maitrise/reference.json, écrite sur ef9d8f3) : statut des
//     14 modules, champs, texte de ce qui manque, prochaine séance.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));

export default async function ({ t }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const { etatsDeReference, NOMBRE } = await import('./maitrise/etats.mjs');
  const { decrire, resumer } = await import('./maitrise/decrire.mjs');
  const reference = lire('tests/maitrise/reference.json');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('S1. Caractérisation (Node) : sans erreur critique, la maîtrise des modules est inchangée');
  const etats = etatsDeReference();
  const obtenu = etats.map(e => resumer(decrire(e)));
  const ecarts = obtenu.map((o, i) => ({ i, o, a: reference.attendu[i] })).filter(x => x.o.statuts !== x.a.statuts || x.o.empreinte !== x.a.empreinte);
  const sansCritique = etats.every(e => Object.values(e.stats ?? {}).every(s => Object.values(s.elements).every(x => !('critique' in x))));
  t.ok(reference.nombre === NOMBRE && etats.length === 300 && obtenu.length === reference.attendu.length && sansCritique && ecarts.length === 0,
    `${etats.length} sauvegardes variées sans erreur critique (${Object.entries(reference.statuts).map(([s, n]) => `${s} ${n}`).join(', ')}) : statut, champs, texte et prochaine séance identiques à la référence d'avant l'étape 2.2${ecarts.length ? ` — ${ecarts.length} écart(s), sauvegardes ${ecarts.slice(0, 5).map(x => `n° ${x.i} (${x.a.statuts} → ${x.o.statuts})`).join(', ')}` : ''}`);
}
