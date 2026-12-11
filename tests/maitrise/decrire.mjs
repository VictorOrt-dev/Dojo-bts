// Ce que la progression dit d'une sauvegarde : état des 14 modules, texte de ce qui manque, prochaine séance.
// Partagé par generer.mjs (référence) et tests/securite.mjs (comparaison).
import { createHash } from 'node:crypto';
import { chargerFige } from './fige.mjs';

// Code actuel de la progression, évalué sur les modules figés (fige.mjs).
const { carte, texteManque, prochaineSeance } = await chargerFige('progression.js');

export const MAINTENANT = Date.UTC(2026, 6, 1);   // fixe : la sortie ne dépend pas du jour où le test tourne
const CHAMPS = ['statut', 'maitrise', 'maitriseLe', 'aRevoir', 'etoiles', 'vus', 'total', 'seancesReussies', 'pratiqueRequise', 'pratiqueReussie', 'ancien', 'confirme', 'aValider', 'ouvert', 'prochaineLe'];
const CODES = { maitrise: 'M', 'a-revoir': 'R', 'en-cours': 'C', ouvert: 'O', verrouille: 'V' };

export function decrire(etat) {
  const maintenant = Date.now;
  Date.now = () => MAINTENANT;   // texteManque lit l'heure : on la fige le temps de la description
  try {
    const modules = carte(etat).map(e => ({ id: e.module.id, ...Object.fromEntries(CHAMPS.map(c => [c, e[c]])), manque: texteManque(e) }));
    const p = prochaineSeance(etat, { revisionDue: 0, maintenant: MAINTENANT });
    return { modules, prochaine: { type: p.type, titre: p.titre, href: p.href, desc: p.desc } };
  } finally { Date.now = maintenant; }
}

/** Forme compacte d'une description : statut de chaque module (une lettre) et empreinte de tout le reste. */
export function resumer(description) {
  return {
    statuts: description.modules.map(m => CODES[m.statut]).join(''),
    empreinte: createHash('sha256').update(JSON.stringify(description)).digest('hex').slice(0, 32)
  };
}
