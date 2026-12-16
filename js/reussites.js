// Lot 2 · étape 2.3 — qualité des réussites (directive, § 2) : avec aide, autonome, différée, transfert. Logique pure :
// aucune interface, aucun stockage ; vérifiée par tests/reussites.mjs et par la vérification de types (npm run types).
//
// Règles proposées, à valider avec le formateur :
//   - AVEC AIDE : une réussite obtenue avec une aide demandée avant de conclure : au banc, au moins un indice ; au socle,
//     la réponse au mini-quiz qui suit la leçon. Ailleurs, aucune aide n'existe avant la réponse (la correction et la fiche
//     mémo n'apparaissent qu'après) : la réussite est autonome.
//   - AUTONOME : une réussite sans aide.
//   - DIFFÉRÉE : une réussite autonome alors que la tentative précédente sur le même exercice date d'au moins 24 h
//     (rétention, et non mémoire immédiate).
//   - TRANSFERT : une réussite autonome du premier coup sur une situation pratique jamais rencontrée (cas de panne, panne
//     de banc, mesure d'isolement), hors panne du guide du banc déjà parcourue en tutoriel.
//
// Enregistré sur chaque exercice (champs facultatifs, ajoutés par xp.noterReponse) : `assistees` (réussites avec aide),
// `differees` (réussites différées), `transfert` (date de la réussite de transfert), `derniere` (date de la dernière
// tentative). Non rétroactif : les réussites enregistrées avant cette étape comptent comme autonomes (l'aide n'était
// pas notée) ; les réussites différées et les transferts ne sont comptés qu'à partir de cette étape.
//
// Effet sur la maîtrise des modules (progression.js) : la mise en pratique exigée doit être une réussite AUTONOME. Une
// réussite avec indices valide toujours l'étape « Banc » du parcours (validation.js, inchangée), pas la maîtrise.
//
// D4 (docs/decisions.md, tranchée par le porteur) : sur une mise en pratique (MODES_TRANSFERT), l'aide reçue compte
// encore SEUILS.module.aideHeures après la dernière aide reçue : tentative aidée, réussie ou ratée, ou indice affiché au
// banc même sans débrief (champ `aide` : sa date). La même
// pratique réussie sans aide dans ce délai est donc « avec aide » ; une autre pratique du module, jamais aidée, compte.

import { derniereReponse } from './leitner.js';
import { SEUILS } from './seuils.js';

const HEURE = 3_600_000;
export const ECART_DIFFERE_HEURES = 24;
export const MODES_TRANSFERT = Object.freeze(['panne', 'banc', 'isolement', 'depannage']);

/**
 * @typedef {{ essais?: number, reussites?: number, boite?: number, revoir?: number, assistees?: number,
 *   differees?: number, transfert?: number, derniere?: number, aide?: number }} Element
 * @typedef {{ autonome: boolean, assistee: boolean, differee: boolean, transfert: boolean }} Qualite
 */

/** Date de la dernière tentative sur un exercice : enregistrée, sinon déduite de la révision espacée ; null si inconnue. */
export function derniereTentative(/** @type {Element | undefined} */ element) {
  if (Number.isFinite(element?.derniere)) return /** @type {number} */ (element.derniere);
  if (element?.boite && Number.isFinite(element.revoir)) return derniereReponse(/** @type {{ boite: number, revoir: number }} */ (element));
  return null;
}

/**
 * Qualité d'une réponse.
 * @param {string} mode @param {Element | undefined} avant statistiques de l'exercice avant la réponse
 * @param {{ reussi: boolean, assiste?: boolean, inedit?: boolean, maintenant: number }} reponse
 *   assiste : aide utilisée ; inedit : situation réellement nouvelle (faux pour la panne du guide du banc).
 * @returns {Qualite}
 */
export function qualifier(mode, avant, { reussi, assiste = false, inedit = true, maintenant }) {
  const aide = assiste || aideRecente(mode, avant, maintenant);
  const autonome = reussi && !aide;
  const precedente = derniereTentative(avant);
  return {
    autonome,
    assistee: reussi && aide,
    differee: autonome && precedente !== null && maintenant - precedente >= ECART_DIFFERE_HEURES * HEURE,
    transfert: autonome && inedit && MODES_TRANSFERT.includes(mode) && !((avant?.essais ?? 0) > 0)
  };
}

/**
 * L'aide reçue sur cette mise en pratique compte-t-elle encore (D4) ? Faux hors mise en pratique ou sans aide notée.
 * Une date dans le futur (horloge reculée, sauvegarde importée) est ignorée : elle bloquerait la maîtrise jusqu'à elle.
 * @param {string} mode @param {Element | undefined} element @param {number} maintenant
 */
export function aideRecente(mode, element, maintenant) {
  if (!MODES_TRANSFERT.includes(mode) || !Number.isFinite(element?.aide)) return false;
  const ecart = maintenant - /** @type {number} */ (element?.aide);
  return ecart >= 0 && ecart < SEUILS.module.aideHeures * HEURE;
}

/**
 * Champs de qualité de l'exercice après la réponse (à ajouter aux compteurs de leitner.appliquerResultat).
 * @param {Element | undefined} avant @param {Qualite} q @param {number} maintenant
 * @param {{ mode?: string, assiste?: boolean }} [tentative] aide reçue pendant cette tentative, réussie ou non : sur
 *   une mise en pratique, sa date est notée (`aide`, D4).
 */
export function champsApres(avant, q, maintenant, { mode = '', assiste = false } = {}) {
  const assistees = (avant?.assistees ?? 0) + (q.assistee ? 1 : 0);
  const differees = (avant?.differees ?? 0) + (q.differee ? 1 : 0);
  const transfert = q.transfert ? maintenant : avant?.transfert;
  const aide = assiste && MODES_TRANSFERT.includes(mode) ? maintenant : avant?.aide;
  return {
    ...(assistees ? { assistees } : {}),
    ...(differees ? { differees } : {}),
    ...(Number.isFinite(transfert) ? { transfert } : {}),
    ...(Number.isFinite(aide) ? { aide } : {}),
    derniere: maintenant
  };
}

/** Nombre de réussites autonomes d'un exercice (les réussites antérieures au suivi comptent comme autonomes). */
export const autonomes = (/** @type {Element | undefined} */ e) => Math.max(0, (e?.reussites ?? 0) - (e?.assistees ?? 0));

/** L'exercice a-t-il été réussi au moins une fois sans aide ? */
export const reussiSeul = (/** @type {Element | undefined} */ e) => autonomes(e) > 0;

/**
 * Bilan de toutes les statistiques enregistrées (lecture seule).
 * @param {any} etat
 * @returns {{ reussites: number, autonomes: number, assistees: number, differees: number, transferts: number, suivis: number }}
 *   suivis : exercices tentés depuis cette étape (ceux qui portent la date de dernière tentative).
 */
export function bilanReussites(etat) {
  const b = { reussites: 0, autonomes: 0, assistees: 0, differees: 0, transferts: 0, suivis: 0 };
  for (const mode of Object.values(etat?.stats ?? {})) {
    for (const e of Object.values(mode?.elements ?? {})) {
      b.reussites += e.reussites ?? 0;
      b.autonomes += autonomes(e);
      b.assistees += Math.min(e.assistees ?? 0, e.reussites ?? 0);
      b.differees += e.differees ?? 0;
      if (Number.isFinite(e.transfert)) b.transferts++;
      if (Number.isFinite(e.derniere)) b.suivis++;
    }
  }
  return b;
}
