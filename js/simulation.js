// Mention « Simulation pédagogique — ne vaut pas autorisation d'intervenir » (lot 1 · étape 1.2).
// Affichée partout où l'app simule une intervention (banc de mesure, cas de panne, mesure d'isolement), sur leurs
// rapports, et à côté des insignes dont le nom évoque une habilitation. Discrète (une ligne, pas de fenêtre, rien à
// fermer), mais toujours là : un exercice réussi ne remplace jamais une habilitation ni les règles de l'entreprise.
// Exclue du lexique tactile (js/lexique.js) pour rester une phrase simple, identique partout.

export const MENTION_SIMULATION = 'Simulation pédagogique — ne vaut pas autorisation d\'intervenir';
export const PRECISION_SIMULATION = 'Intervenir sur une installation réelle exige une habilitation électrique délivrée par l\'employeur et le respect des procédures de l\'entreprise.';
export const NOTE_INSIGNE = 'Insigne d\'entraînement : ne vaut pas habilitation électrique.';
// Insignes qui évoquent une habilitation, une consignation réelle ou un métier (identifiant historique « habilite-banc »,
// critère de consignation, « Électricien de l'habitat », « Électricien industriel ») : la note est conservée même après un renommage.
export const INSIGNES_SENSIBLES = ['habilite-banc', 'consignateur', 'habitat-complet', 'industrie-complet'];

const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';

/**
 * Mention de simulation. detail : ajoute la précision (rapports, Carnet).
 * @param {{ detail?: boolean }} [options]
 */
export function mentionSimulation({ detail = false } = {}) {
  return `<p class="mention-simulation${detail ? ' detail' : ''}" role="note">${ICONE}<span><strong>${MENTION_SIMULATION}</strong>${detail ? `<span class="mention-precision">${PRECISION_SIMULATION}</span>` : ''}</span></p>`;
}
