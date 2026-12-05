// Compare deux journaux de tests d'Elec learning (skill « etape-lot ») : référence (main) et branche de l'étape.
//
//   node .claude/skills/etape-lot/comparer.mjs <journal-reference> <journal-branche>
//
// Un journal = la sortie de `npm run verifier` ou de `node tests/lancer.mjs`, lignes « ✔ … » et « ✘ … ».
// Les nombres sont remplacés par N avant de comparer : les tirages aléatoires (calculs, ordre des choix) changent les
// valeurs d'une exécution à l'autre sans changer la vérification. Une même vérification peut apparaître plusieurs fois :
// on compare des multiensembles.
//
// Affiche les totaux, les VARIANTES (même vérification, citation ou parenthèse tirée au hasard), les vérifications
// DISPARUES (à expliquer une par une dans le bilan : renommée ? supprimée ?) et les NOUVELLES.
// Code de sortie : 0 si aucune disparue, aucun échec dans la branche, et les deux journaux complets (ligne de bilan
// présente, « 0 échec » pour la branche) ; 1 sinon ; 2 si usage incorrect.

import fs from 'node:fs';

const [ref, branche] = process.argv.slice(2);
if (!ref || !branche) {
  console.error('Usage : comparer.mjs <journal-reference> <journal-branche>');
  process.exit(2);
}

const normaliser = l => l.replace(/^\s*[✔✘]\s+/, '').replace(/\d+(?:[.,]\d+)?/g, 'N').replace(/\s+/g, ' ').trim();
function lire(fichier) {
  const lignes = fs.readFileSync(fichier, 'utf8').split('\n');
  const ok = new Map(); const ko = [];
  for (const l of lignes) {
    if (/^\s*✔\s/.test(l)) { const n = normaliser(l); ok.set(n, (ok.get(n) ?? 0) + 1); }
    else if (/^\s*✘\s/.test(l)) ko.push(l.trim());
  }
  const ligne = lignes.filter(l => /vérifications? réussies?,/.test(l)).at(-1)?.trim();
  return { ok, ko: [...new Set(ko)], total: [...ok.values()].reduce((a, b) => a + b, 0), complet: Boolean(ligne), bilan: ligne ?? '(pas de ligne de bilan : exécution interrompue ?)' };
}
const ecart = (a, b) => [...a].flatMap(([n, c]) => Array(Math.max(0, c - (b.get(n) ?? 0))).fill(n));

// Même vérification, valeurs tirées au hasard : même texte une fois les citations « … » et les parenthèses masquées.
const forme = n => n.replace(/«[^»]*(?:»|$)/g, '«…»').replace(/\([^()]*\)/g, '(…)');

const A = lire(ref); const B = lire(branche);
const disparues = ecart(A.ok, B.ok);
const nouvelles = ecart(B.ok, A.ok);
const variantes = [];
for (let i = disparues.length - 1; i >= 0; i--) {
  const j = nouvelles.findIndex(n => forme(n) === forme(disparues[i]));
  if (j >= 0) { variantes.unshift([disparues[i], nouvelles[j]]); disparues.splice(i, 1); nouvelles.splice(j, 1); }
}

console.log(`Référence : ${A.total} ✔, ${A.ko.length} ✘ distincts — ${A.bilan}`);
console.log(`Branche   : ${B.total} ✔, ${B.ko.length} ✘ distincts — ${B.bilan}`);
console.log(`Écart     : ${B.total - A.total >= 0 ? '+' : ''}${B.total - A.total} (${nouvelles.length} nouvelles, ${disparues.length} disparues, ${variantes.length} variantes tirées au hasard)`);
if (B.ko.length) console.log(`\nÉCHECS DANS LA BRANCHE (${B.ko.length}) :\n${B.ko.map(l => `  ${l}`).join('\n')}`);
if (disparues.length) console.log(`\nDISPARUES (${disparues.length}) — à expliquer dans le bilan, jamais à taire :\n${disparues.map(l => `  - ${l}`).join('\n')}`);
if (variantes.length) console.log(`\nVARIANTES (${variantes.length}) — même vérification, autre tirage (à survoler) :\n${variantes.map(([a, b]) => `  ~ ${a}\n    ${b}`).join('\n')}`);
if (nouvelles.length) console.log(`\nNOUVELLES (${nouvelles.length}) :\n${nouvelles.map(l => `  + ${l}`).join('\n')}`);
const incomplets = [[A, 'référence'], [B, 'branche']].filter(([j]) => !j.complet).map(([, nom]) => nom);
const brancheEnEchec = B.complet && !/\b0 échec/.test(B.bilan);
if (incomplets.length) console.log(`\nJOURNAL INCOMPLET (${incomplets.join(', ')}) : pas de ligne de bilan, la comparaison ne vaut rien. Relancer la suite.`);
if (brancheEnEchec) console.log(`\nBILAN DE LA BRANCHE EN ÉCHEC : ${B.bilan}`);
process.exit(disparues.length || B.ko.length || incomplets.length || brancheEnEchec ? 1 : 0);
