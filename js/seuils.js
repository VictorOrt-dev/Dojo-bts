// Seuils de validation : tous ici, et nulle part ailleurs. Les règles qui s'en servent sont dans validation.js.

export const SEUILS = {
  // Reconnaissance et calculs : un niveau est validé quand tout son contenu a été vu au moins une fois ET quand
  // l'apprenant a réussi (taux ≥ 80 %) au moins 2 séances complètes du niveau, espacées d'au moins 24 h.
  niveau: { taux: 0.8, seances: 2, ecartHeures: 24, toutVoir: true },
  // Cas de panne : au moins la moitié des cas du niveau réussis sans faute, sur au moins 2 jours différents.
  panne: { part: 0.5, jours: 2 },
  // Banc : au moins 3 pannes différentes réparées sans alerte de sécurité.
  banc: { pannes: 3 },
  // Module (phase 3) : tout son contenu de questions rapides vu, au moins 80 % sur 2 séances du module espacées d'au
  // moins 24 h, et au moins un cas ou une panne du module réussi (si le module en a). Une séance compte dès
  // `seanceMin` questions. Un module maîtrisé repasse « à revoir » dès `erreursARevoir` erreurs de révision après la maîtrise.
  // `aideHeures` (D4 de docs/decisions.md) : une aide reçue sur une mise en pratique (indices au banc), même sur une
  // tentative ratée, compte encore pendant ce délai : la même pratique réussie sans aide reste « avec aide ».
  module: { taux: 0.8, seances: 2, ecartHeures: 24, seanceMin: 3, erreursARevoir: 2, aideHeures: 24 },
  // Audit (phase 4) : au moins 8 questions rapides (reconnaissance + calculs) par module ; signalé, sans bloquer.
  audit: { questionsRapides: 8 },
  // Taille des journaux gardés dans la sauvegarde.
  journal: { seancesMax: 60, joursReussisMax: 10, erreursMax: 60 }
};
