// Contenu chargé (identifiant, niveau, domaines) pour la progression par modules, et application unique de la
// migration v2 → v3 dès qu'il est disponible (les acquis antérieurs dépendent des niveaux du contenu), puis des ajouts
// de contenu aux modules (D6).
import * as stockage from './storage.js';
import { migrerModules, appliquerAjouts, etatModule } from './progression.js';
import { MODULES } from './modules-donnees.js';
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

// Un module maîtrisé l'est pour de bon : la maîtrise est écrite dans la sauvegarde dès qu'on la voit, pas seulement quand un
// ajout arrive. Sinon, un téléphone qui mélange l'ancien et le nouveau JS après une mise en ligne (cache de 10 min) la perd.
const aGarder = e => MODULES.filter(m => !e.modules?.[m.id]?.acquis).map(m => etatModule(e, m)).filter(x => x.maitrise);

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
  if (aGarder(stockage.lire()).length) {
    stockage.modifier(e => { for (const { module: m, maitriseLe } of aGarder(e)) e.modules = { ...e.modules, [m.id]: { ...(e.modules?.[m.id] ?? { seances: [] }), acquis: 'anterieur', depuis: maitriseLe ?? Date.now() } }; });
  }
  return contenu;
}
