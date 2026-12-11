// Contenu ajouté à un module après sa mise en ligne (D6, docs/decisions.md, porteur le 2026-12-11) : un module dont les
// critères de maîtrise étaient remplis avant la date `le`, sur son contenu d'alors, reste maîtrisé ; les questions
// ajoutées y sont « à découvrir ». Les identifiants sont aussi dans modules-donnees.js. Une entrée ne se modifie ni ne
// se retire jamais : un nouvel ajout est une nouvelle entrée, datée du jour de sa mise en ligne (ou du lendemain).
// Fichier à part (et non un export de modules-donnees.js) : cache de GitHub Pages, voir CLAUDE.md › Pièges connus.
/** @type {ReadonlyArray<{ le: string, module: string, reco?: string[], calcul?: string[] }>} */
export const AJOUTS_MODULES = Object.freeze([
  { le: '2026-12-12', module: 'S03', reco: ['reco-vat-essai-source', 'reco-vat-points', 'reco-double-alimentation', 'reco-condamnation-bloqueur'] },
  { le: '2026-12-12', module: 'S04', reco: ['reco-fusible-am', 'reco-fusible-fondu', 'reco-selectivite', 'reco-pouvoir-coupure', 'reco-contacteur-court-circuit'] },
  { le: '2026-12-12', module: 'S05', reco: ['reco-slt-tt', 'reco-tn-defaut-masse', 'reco-ddr-sensibilite-prises', 'reco-ddr-recherche-depart', 'reco-ddr-bouton-test'] },
  { le: '2026-12-12', module: 'H02', reco: ['reco-telerupteur-poussoirs', 'reco-lampe-toujours-allumee', 'reco-va-et-vient-navette'] }
]);
