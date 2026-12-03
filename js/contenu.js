// Contenu chargé (identifiant, niveau, domaines) pour la progression par modules, et application unique de la
// migration v2 → v3 dès qu'il est disponible (les acquis antérieurs dépendent des niveaux du contenu).
import * as stockage from './storage.js';
import { migrerModules } from './progression.js';

const reduire = l => l.map(e => ({ id: e.id, niveau: e.niveau, domaines: e.domaines ?? [] }));
let promesse = null;

export function chargerContenu() {
  promesse ??= Promise.all([
    import('./quiz.js').then(m => m.chargerQuestions()).catch(() => []),
    import('./calcul.js').then(m => m.GENERATEURS).catch(() => []),
    import('./panne.js').then(m => m.chargerPannes()).catch(() => [])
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
  return contenu;
}
