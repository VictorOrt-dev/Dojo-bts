// « Du capteur à la sortie » (P20 A, module I01) : un détecteur 3 fils, une entrée et une sortie d'automate, un relais, un
// convoyeur. Logique pure : tout se déduit du montage, aucune bonne réponse n'est écrite dans les données.
// Le programme : pièce détectée (entrée allumée), sortie éteinte, convoyeur arrêté ; sinon le convoyeur tourne.
// L'entrée attend du +24 V. Un court-circuit de cette commande 24 V protégée, installation consignée, est une erreur
// ordinaire, jamais une erreur de sécurité (docs/decisions.md › D15).

/** @typedef {{ sortie: 'pnp' | 'npn', contact: 'no' | 'nf', noir: 'entree' | '24v' | '0v', coupe: boolean }} Montage */

/** @type {Readonly<Montage>} */
export const JUSTE = Object.freeze({ sortie: 'pnp', contact: 'no', noir: 'entree', coupe: false });
/** Les voyants, dans l'ordre où le signal les allume. */
export const CHAINE = Object.freeze(['b1', 'entree', 'q']);

/**
 * Ce que montrent les voyants et ce que fait le convoyeur, avec ou sans pièce devant le détecteur.
 * @param {Montage} m @param {boolean} piece
 */
export function etat({ sortie, contact, noir, coupe }, piece) {
  const conduit = contact === 'nf' ? !piece : piece;
  const cc = conduit && !coupe && noir === (sortie === 'pnp' ? '0v' : '24v');   // le 24 V tombe : tout s'éteint
  const entree = conduit && !coupe && sortie === 'pnp' && noir === 'entree';
  const q = !cc && !entree;
  return { conduit, cc, b1: conduit && !cc, entree, q, marche: q };
}

/** Le montage respecte-t-il le programme, avec et sans pièce ? Un arrêt par court-circuit n'est pas un arrêt voulu. @param {Montage} m */
export const respecte = m => [false, true].every(piece => { const e = etat(m, piece); return !e.cc && e.marche === !piece; });

/** Le voyant à regarder après celui-ci, en suivant le signal ; null après le dernier. @param {string} voyant */
export const voyantSuivant = voyant => CHAINE[CHAINE.indexOf(voyant) + 1] ?? null;
