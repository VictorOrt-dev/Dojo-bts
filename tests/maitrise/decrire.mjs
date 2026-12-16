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

// Libellés renommés depuis la référence (ef9d8f3), ramenés à leur forme d'alors avant l'empreinte : tout le reste est
// comparé à l'identique. Le nouveau libellé est vérifié par tests/progression.mjs et tests/reussites.mjs.
const RENOMMES = [['(cas, banc, mesure ou dépannage)', '(cas, banc ou mesure)']];   // lot 4 · 4.4 (D8)

/** Forme compacte d'une description : statut de chaque module (une lettre) et empreinte de tout le reste. */
export function resumer(description) {
  const texte = RENOMMES.reduce((s, [nouveau, ancien]) => s.replaceAll(nouveau, ancien), JSON.stringify(description));
  return {
    statuts: description.modules.map(m => CODES[m.statut]).join(''),
    empreinte: createHash('sha256').update(texte).digest('hex').slice(0, 32)
  };
}
