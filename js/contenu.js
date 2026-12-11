// Contenu chargé (identifiant, niveau, domaines) pour la progression par modules, et application unique de la
// migration v2 → v3 dès qu'il est disponible (les acquis antérieurs dépendent des niveaux du contenu), puis des ajouts
// de contenu aux modules (D6).
import * as stockage from './storage.js';
import { migrerModules, appliquerAjouts } from './progression.js';
import { AJOUTS_MODULES } from './ajouts-modules.js';
import { chargerQuestions, chargerPannes } from './donnees.js';

// dimensions : classement explicite (dimensions.js), gardé s'il est renseigné dans les données.
const reduire = l => l.map(e => ({ id: e.id, niveau: e.niveau, domaines: e.domaines ?? [], ...(e.dimensions ? { dimensions: e.dimensions } : {}) }));
let promesse = null;

export function chargerContenu() {
  promesse ??= Promise.all([
    chargerQuestions().catch(() => []),
    import('./calcul.js').then(m => m.GENERATEURS).catch(() => []),
    chargerPannes().catch(() => [])
  ]).then(([reco, calcul, panne]) => ({ reco: reduire(reco), calcul: reduire(calcul), panne: reduire(panne) }))
    .finally(() => { setTimeout(() => { promesse = null; }, 0); });
  return promesse;
}

// Charge le contenu et applique la migration des modules si elle est en attente. Renvoie le contenu.
export async function assurerMigration() {
  const contenu = await chargerContenu();
  if (stockage.lire().migrationModules && contenu.reco.length) {
    stockage.modifier(e => { e.modules = migrerModules(e, contenu); e.migrationModules = false; });
  }
  // D6 : une maîtrise acquise avant un ajout de contenu reste, enregistrée une fois (progression.js › appliquerAjouts).
  // shortcut: appliqué à l'accueil et à la carte, pas au démarrage ; à déplacer dans storage.js si un autre écran devient l'entrée.
  if ((stockage.lire().ajoutsModules ?? 0) < AJOUTS_MODULES.length) {
    stockage.modifier(e => { e.modules = appliquerAjouts(e); e.ajoutsModules = AJOUTS_MODULES.length; });
  }
  return contenu;
}
