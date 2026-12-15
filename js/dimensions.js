// Lot 2 · étape 2.1 — les quatre dimensions de la compétence (directive, § 2). Logique pure : aucune interface, aucun
// stockage ; vérifiée par tests/dimensions.mjs et par la vérification de types (npm run types).
//
// Classement d'un élément (question, calcul, cas, panne de banc, mesure d'isolement) :
//   - un champ `dimensions` explicite dans les données, s'il est valide (réservé au classement validé par le formateur :
//     aucun contenu ne le porte encore) ;
//   - sinon, une RÈGLE, à valider avec le formateur :
//       reconnaissance → connaissances théoriques ; calculs → calculs et interprétation ;
//       cas de panne, banc, mesure d'isolement → diagnostic et raisonnement ;
//       et, en plus, sécurité et méthode quand le contenu porte le domaine « securite » (déjà renseigné).
//
// L'état par dimension est un indicateur de suivi. Il NE CHANGE PAS la validation des modules (progression.js :
// 24 h, 80 %, prérequis, option A), ni les rangs, ni les insignes.

import { MODULES } from './modules-donnees.js';

/** @typedef {'connaissances' | 'calculs' | 'diagnostic' | 'securite'} Dimension */
/** @typedef {'reco' | 'calcul' | 'panne' | 'banc' | 'isolement' | 'depannage'} ModeDimension */

/** @type {ReadonlyArray<{ id: Dimension, nom: string }>} */
export const DIMENSIONS = Object.freeze([
  { id: 'connaissances', nom: 'Connaissances théoriques' },
  { id: 'calculs', nom: 'Calculs et interprétation' },
  { id: 'diagnostic', nom: 'Diagnostic et raisonnement' },
  { id: 'securite', nom: 'Sécurité et méthode' }
]);
const IDS = new Set(DIMENSIONS.map(d => d.id));

/** Dimension principale de chaque type d'exercice (règle). */
export const PAR_MODE = Object.freeze(/** @type {Record<ModeDimension, Dimension>} */ ({
  reco: 'connaissances', calcul: 'calculs', panne: 'diagnostic', banc: 'diagnostic', isolement: 'diagnostic', depannage: 'diagnostic'
}));
export const MODES_DIMENSION = /** @type {ModeDimension[]} */ (Object.keys(PAR_MODE));

/**
 * Dimensions d'un élément et origine du classement.
 * @param {ModeDimension} mode
 * @param {{ dimensions?: unknown, domaines?: string[] } | null | undefined} element contenu (au moins ses domaines)
 * @returns {{ dimensions: Dimension[], source: 'donnees' | 'regle' }}
 */
export function dimensionsDe(mode, element) {
  const explicites = element?.dimensions;
  if (Array.isArray(explicites) && explicites.length && explicites.every(d => IDS.has(d))) {
    return { dimensions: /** @type {Dimension[]} */ ([...new Set(explicites)]), source: 'donnees' };
  }
  const principale = PAR_MODE[mode];
  if (!principale) return { dimensions: [], source: 'regle' };
  const securite = (element?.domaines ?? []).includes('securite') && principale !== 'securite';
  return { dimensions: securite ? [principale, 'securite'] : [principale], source: 'regle' };
}

/** Tous les éléments des modules, sans doublon : { mode, id }. */
export function elementsDesModules() {
  const vus = new Set();
  const liste = [];
  for (const m of MODULES) {
    for (const mode of MODES_DIMENSION) {
      for (const id of m[mode]) {
        const cle = `${mode}:${id}`;
        if (!vus.has(cle)) { vus.add(cle); liste.push({ mode, id }); }
      }
    }
  }
  return liste;
}

/**
 * État par dimension, à partir des statistiques enregistrées (etat.stats) et du contenu chargé (pour les domaines).
 * Un élément est « acquis » s'il a été réussi au moins une fois et qu'aucune erreur n'attend de révision (boîte vide).
 * @param {any} etat état sauvegardé (lu, jamais modifié)
 * @param {Partial<Record<ModeDimension, Array<{ id: string, domaines?: string[], dimensions?: unknown }>>>} contenu
 * @returns {Array<{ id: Dimension, nom: string, total: number, vus: number, acquis: number, enRevision: number, parRegle: number }>}
 */
export function etatDimensions(etat, contenu = {}) {
  const index = new Map(MODES_DIMENSION.flatMap(mode => (contenu[mode] ?? []).map(e => [`${mode}:${e.id}`, e])));
  const lignes = new Map(DIMENSIONS.map(d => [d.id, { ...d, total: 0, vus: 0, acquis: 0, enRevision: 0, parRegle: 0 }]));
  for (const { mode, id } of elementsDesModules()) {
    const { dimensions, source } = dimensionsDe(mode, index.get(`${mode}:${id}`));
    const stats = etat?.stats?.[mode]?.elements?.[id];
    const vu = (stats?.essais ?? 0) > 0;
    const revision = !!stats?.boite;
    const acquis = vu && (stats?.reussites ?? 0) > 0 && !revision;
    for (const d of dimensions) {
      const l = lignes.get(d);
      l.total++;
      if (vu) l.vus++;
      if (acquis) l.acquis++;
      if (revision) l.enRevision++;
      if (source === 'regle') l.parRegle++;
    }
  }
  return [...lignes.values()];
}
