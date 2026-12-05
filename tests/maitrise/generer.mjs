// Caractérisation de la maîtrise des modules AVANT la sécurité non compensable (lot 2 · étape 2.2).
// Écrit reference.json : pour chacune des 300 sauvegardes de etats.mjs (graine fixe, régénérées à l'identique par le
// test), ce que le code de progression.js renvoyait alors, sous forme compacte : le statut des 14 modules et une
// empreinte de tout le reste (champs de chaque module, texte de ce qui manque, prochaine séance).
// Régénérer ce fichier efface la référence : ne le faire que sur un code dont le comportement est voulu, et le dire.
// Pour voir le détail d'un écart : lancer decrire() sur la sauvegarde concernée avec le code de ef9d8f3 et avec le code actuel.
//   node tests/maitrise/generer.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRAINE, NOMBRE, T0, etatsDeReference } from './etats.mjs';
import { decrire, resumer, MAINTENANT } from './decrire.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const attendu = etatsDeReference().map(e => resumer(decrire(e)));
const compte = c => attendu.reduce((n, a) => n + [...a.statuts].filter(x => x === c).length, 0);
const reference = {
  genere: 'avant la sécurité non compensable (lot 2 · 2.2), sur le code de ef9d8f3',
  graine: GRAINE, nombre: NOMBRE, T0, maintenant: MAINTENANT,
  statuts: { maitrise: compte('M'), 'a-revoir': compte('R'), 'en-cours': compte('C'), ouvert: compte('O'), verrouille: compte('V') },
  attendu
};
fs.writeFileSync(path.join(ICI, 'reference.json'), JSON.stringify(reference, null, 1) + '\n');
console.log(`${NOMBRE} sauvegardes ; états des modules : ${Object.entries(reference.statuts).map(([s, n]) => `${s} ${n}`).join(', ')}`);
