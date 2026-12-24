// Contenu ajouté à un module après sa mise en ligne (D6, docs/decisions.md, porteur le 2026-12-11) : un module maîtrisé
// sur son contenu d'avant, quand l'apprenant reçoit l'ajout, reste maîtrisé (acquis antérieur) ; les questions ajoutées y
// sont « à découvrir ». Appliqué une fois par sauvegarde (progression.js › appliquerAjouts) : `ajoutsModules` y compte
// les entrées déjà prises en compte, donc une entrée ne se modifie, ne se retire ni ne se déplace jamais ; un nouvel ajout
// est une nouvelle entrée, en fin de liste, datée de sa mise en ligne. Les identifiants sont aussi dans modules-donnees.js.
// Fichier à part (et non un export de modules-donnees.js) : cache de GitHub Pages, voir CLAUDE.md › Pièges connus.
/** @type {ReadonlyArray<{ le: string, module: string, reco?: string[], calcul?: string[], panne?: string[], banc?: string[], isolement?: string[], depannage?: string[] }>} */
export const AJOUTS_MODULES = Object.freeze([
  { le: '2026-12-11', module: 'S03', reco: ['reco-vat-essai-source', 'reco-vat-points', 'reco-double-alimentation', 'reco-condamnation-bloqueur'] },
  { le: '2026-12-11', module: 'S04', reco: ['reco-fusible-am', 'reco-fusible-fondu', 'reco-selectivite', 'reco-pouvoir-coupure', 'reco-contacteur-court-circuit'] },
  { le: '2026-12-11', module: 'S05', reco: ['reco-slt-tt', 'reco-tn-defaut-masse', 'reco-ddr-sensibilite-prises', 'reco-ddr-recherche-depart', 'reco-ddr-bouton-test'] },
  { le: '2026-12-11', module: 'H02', reco: ['reco-telerupteur-poussoirs', 'reco-lampe-toujours-allumee', 'reco-va-et-vient-navette'] },
  { le: '2026-12-11', module: 'H03', reco: ['reco-irve-prise-renforcee'], panne: ['irve-prise-rallonge', 'pv-onduleur-remplacement'] },
  { le: '2026-12-11', module: 'S01', reco: ['reco-ohmmetre-hors-tension'], panne: ['radiateur-resistance-coupee', 'multimetre-fusible-borne-a'] },
  { le: '2026-12-11', module: 'S02', reco: ['reco-habilitation-bs'], panne: ['victime-electrisation', 'habilitation-prise'] },
  { le: '2026-12-11', module: 'S07', reco: ['reco-terre-mesureur', 'reco-terre-tt-100', 'reco-continuite-200ma', 'reco-ddr-temps-300ms'] },
  { le: '2026-12-15', module: 'S05', depannage: ['differentiel-heures-creuses'] },
  { le: '2026-12-15', module: 'I02', depannage: ['convoyeur-thermique-roulement'] },
  { le: '2026-12-24', module: 'I03', reco: ['reco-tension-composee', 'reco-cable-5g', 'reco-ordre-phases', 'reco-puissance-tension', 'reco-iz-groupement', 'reco-chute-en-charge', 'reco-neutre-equilibre', 'reco-neutre-harmoniques'], panne: ['desequilibre-phases-atelier'] },
  { le: '2026-12-24', module: 'I04', reco: ['reco-voyants-presence-tension', 'reco-cellule-panneau-terre', 'reco-plaque-transfo'] },
  { le: '2026-12-24', module: 'I02', depannage: ['variateur-ventilateur'] }
]);
