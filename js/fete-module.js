// Annonce d'un module maîtrisé (bonus d'XP, célébration, rang) : après une séance (entrainement.js › bilanModule) ou après
// une mise en pratique (cas, banc, mesure). Fichier à part : un nouvel export d'un fichier déjà en cache pourrait manquer
// juste après une mise en ligne (cache GitHub Pages, README).

import { gagnerXP } from './xp.js';
import { carte as carteModules, resumeParcours } from './progression.js';
import { rangPour, BONUS_MODULE } from './gamification.js';
import { etoiles } from './carte.js';
import { celebrer } from './celebration.js';
import { typo } from './mise-en-page.js';
import * as stockage from './storage.js';

// Module maîtrisé : bonus d'XP, et rang supérieur si ce module fait franchir un palier.
export function feterModule(mod, apres) {
  // Écrite tout de suite (D6, contenu.js › aGarder) : l'app peut être fermée ici, avant de repasser par l'accueil.
  stockage.modifier(e => { e.modules = { ...e.modules, [mod.id]: { ...(e.modules?.[mod.id] ?? { seances: [] }), acquis: 'anterieur', depuis: apres.maitriseLe ?? Date.now() } }; });
  gagnerXP(BONUS_MODULE);
  const n = carteModules(stockage.lire()).filter(e => e.maitrise).length;
  const rang = rangPour(n);
  const monte = rangPour(n - 1).index < rang.index;
  const parcours = mod.parcours !== 'socle' && resumeParcours(stockage.lire()).find(r => r.parcours === mod.parcours && r.maitrises === r.total);
  const fin = parcours ? `Parcours ${mod.parcours === 'habitat' ? 'Bâtiment' : 'Industrie'} terminé : ${parcours.total} modules sur ${parcours.total}. ` : '';
  const fiabilite = apres.confirme ? 'confirmé' : 'provisoire';
  setTimeout(() => celebrer({
    cle: `module-${mod.id}`,
    surtitre: `${monte ? 'Nouveau rang' : 'Module maîtrisé'} · ${fiabilite}`,
    titre: monte ? rang.nom : `${mod.id} · ${mod.titre}`,
    texte: fin + (monte ? typo(`Module ${mod.id} maîtrisé : tu passes « ${rang.nom} ». +${BONUS_MODULE} XP.${apres.confirme ? '' : ' Provisoire : le contenu du module n\'est pas encore validé par un formateur.'}`) : `Tout vu, deux séances réussies à 24 h d'écart${apres.pratiqueRequise ? ', une mise en pratique' : ''}. +${BONUS_MODULE} XP.${apres.confirme ? '' : ' Provisoire : le contenu du module n\'est pas encore validé par un formateur.'}`),
    visuel: `<span class="celebration-etoiles">${etoiles(3)}</span>`,
    action: { href: '#/entrainement/carte', libelle: 'Voir la carte' }
  }), 450);
}

// Une mise en pratique (cas, banc, mesure) peut achever un module : même bonus et même annonce qu'après une séance.
// avant : modulesMaitrises() relevé juste avant d'enregistrer le résultat.
export const modulesMaitrises = () => new Set(carteModules(stockage.lire()).filter(e => e.maitrise).map(e => e.module.id));
export function feterMaitrisesPratique(avant) {
  const nouveaux = carteModules(stockage.lire()).filter(e => e.maitrise && !avant.has(e.module.id));
  nouveaux.forEach(e => feterModule(e.module, e));
  return nouveaux.map(e => e.module.id);
}
