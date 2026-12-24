// Bus d'événements, sans DOM : les services (gains, insignes, stockage) annoncent ce qui s'est passé, l'interface
// s'abonne pour l'afficher. Un service n'importe donc jamais un module d'affichage.
//   'joker'            { jour }               un joker de la semaine couvre le jour manqué (xp.js)
//   'objectif-atteint' { jour, seances, danger }  objectif du jour atteint ; danger : sur une erreur de sécurité (xp.js)
//   'insignes'         { ids }                insignes tout juste décernés (recompenses.js)
//   'stockage:echec'   { plein }              première écriture refusée de cette ouverture (storage.js)
//   'stockage:plus-recente' {}                une version plus récente de l'app a écrit dans un autre onglet (storage.js)

/** @type {Map<string, Set<(donnees: any) => void>>} */
const abonnes = new Map();

/**
 * S'abonne à un événement. Renvoie la fonction qui désabonne.
 * @param {string} nom
 * @param {(donnees: any) => void} fonction
 * @returns {() => void}
 */
export function ecouter(nom, fonction) {
  if (!abonnes.has(nom)) abonnes.set(nom, new Set());
  abonnes.get(nom).add(fonction);
  return () => { abonnes.get(nom)?.delete(fonction); };
}

/**
 * Prévient les abonnés. Une erreur d'un abonné (affichage) n'interrompt ni les autres ni le service qui émet.
 * @param {string} nom
 * @param {any} [donnees]
 * @returns {number} nombre d'abonnés prévenus
 */
export function emettre(nom, donnees) {
  const liste = [...(abonnes.get(nom) ?? [])];
  for (const fonction of liste) {
    try { fonction(donnees); } catch (err) { console.error(`Abonné à « ${nom} » en erreur.`, err); }
  }
  return liste.length;
}
