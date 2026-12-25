// D18 (2026-12-25, docs/decisions.md) : une réponse fausse mais plus prudente que la norme est une erreur ordinaire. Exiger
// 10 Ω là où la norme admet 100 Ω est faux, mais ne met personne en danger. Logique pure : ni DOM, ni stockage.
// Dans le doute, une réponse ne vient PAS ici : elle reste une erreur de sécurité. Textes exacts de data/reconnaissance.json
// (tests/securite.mjs vérifie qu'ils existent toujours, et que la question est bien du domaine sécurité).

/** Question → ses réponses fausses, mais plus sévères que la bonne. @type {Record<string, string[]>} */
export const PRUDENTES = {
  'reco-terre-tt-100': ['10 Ω au plus', '1 Ω au plus'],
  'reco-ddr-temps-300ms': ['En 40 ms au plus'],
  'reco-isolement-seuil': ['Au moins 100 MΩ'],
  'reco-cat-tgbt': ['Non : il faudrait un appareil CAT IV 1000 V']
};

/** La réponse choisie est-elle fausse, mais plus prudente que la norme ? @param {string} id @param {string | null | undefined} choisi */
export const estPrudente = (id, choisi) => Object.hasOwn(PRUDENTES, id) && PRUDENTES[id].includes(choisi ?? '');
