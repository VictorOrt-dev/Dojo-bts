// Lot 2 · étape 2.2 — la sécurité non compensable (directive, § 2). Logique pure : aucune interface, aucun stockage ;
// vérifiée par tests/securite.mjs et par la vérification de types (npm run types).
//
// Une ERREUR CRITIQUE est une erreur de sécurité. Les autres réussites ne la compensent pas : elle reste en attente sur
// l'exercice concerné (champ `critique` de ses statistiques, date de l'erreur) jusqu'à ce qu'il soit de nouveau réussi
// (seules exceptions : D15 et D18, sauvegarde.js › rendreOrdinaire).
// Sont critiques :
//   - reconnaissance : une mauvaise réponse à une question du domaine « securite » (pas « Je ne sais pas encore », ni
//     une question passée à l'examen, ni le mini-quiz de découverte du socle, ni une réponse fausse mais plus prudente que la
//     norme : prudentes.js, D18) ;
//   - cas de panne : au moins un choix « danger » pendant le cas ;
//   - banc de mesure et mesure d'isolement : au moins une alerte de sécurité pendant l'exercice ;
//   - logique câblée : un câblage dangereux choisi au premier essai de l'étape « Compléter » (verdict « danger ») ; jamais
//     un court-circuit dans une commande 24 V protégée et consignée (docs/decisions.md › D15).
// Les calculs ne produisent pas d'erreur critique.
// Effet sur les modules (progression.js) : une erreur critique en attente empêche la maîtrise ; survenue après la
// maîtrise, elle fait repasser le module « à revoir », sans retirer la maîtrise ni aucune récompense.

/** @typedef {'reco' | 'calcul' | 'panne' | 'banc' | 'isolement' | 'depannage' | 'logique'} ModeExercice */

/**
 * L'issue d'un exercice est-elle une erreur critique ?
 * @param {ModeExercice | string} mode
 * @param {{ reussi?: boolean, domaines?: string[], alertes?: number, decouverte?: boolean }} issue
 *   reussi : réponse juste (reconnaissance) ; domaines : ceux de la question ; alertes : choix dangereux ou alertes de
 *   sécurité pendant le cas, le banc ou la mesure ; decouverte : « Je ne sais pas encore » ou question passée.
 */
export function estCritique(mode, { reussi = false, domaines = [], alertes = 0, decouverte = false } = {}) {
  if (mode === 'reco') return !reussi && !decouverte && (domaines ?? []).includes('securite');
  if (mode === 'panne' || mode === 'banc' || mode === 'isolement' || mode === 'depannage' || mode === 'logique') return alertes > 0;
  return false;
}

/**
 * Nouvelle valeur du champ `critique` d'un élément après une réponse : la date de l'erreur critique ; une réussite
 * l'efface ; une erreur ordinaire garde celle qui attendait déjà.
 * @param {number | undefined} avant @param {boolean} reussi @param {boolean} critique @param {number} maintenant
 * @returns {number | undefined}
 */
export function critiqueApres(avant, reussi, critique, maintenant) {
  if (critique) return maintenant;
  if (reussi) return undefined;
  return avant;
}
