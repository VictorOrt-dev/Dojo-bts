// Lance les tests automatisés d'Elec learning.
//
//   node tests/lancer.mjs                    toutes les suites
//   node tests/lancer.mjs unitaires          sans navigateur (solveur du banc, contrôle des sauvegardes)
//   node tests/lancer.mjs non-regression banc parcours service-worker
//
// Code de sortie : 0 si tout passe, 1 en cas d'échec (utilisable par une intégration continue).

import { creerTesteur, demarrerServeur, chargerPlaywright } from './outils.mjs';

const SUITES = {
  'unitaires': { fichier: './unitaires.mjs', navigateur: false, titre: 'Tests unitaires (Node)' },
  'progression': { fichier: './progression.mjs', navigateur: false, titre: 'Progression par modules et gamification (Node)' },
  'garde-fous': { fichier: './garde-fous.mjs', navigateur: false, titre: 'Garde-fous de Claude Code : js/circuit.js figé, rien sur main, aucun test supprimé (Node)' },
  'outillage': { fichier: './outillage.mjs', navigateur: false, titre: 'Outillage de Claude Code : sous-agents, tableau de bord, lanceur parallèle (Node)' },
  'depannage': { fichier: './depannage.mjs', navigateur: false, titre: 'Moteur de dépannage en 7 étapes, lot 4 (Node)' },
  'depannage-ecran': { fichier: './depannage-ecran.mjs', navigateur: true, titre: 'Écran du dépannage en 7 étapes, lot 4 (navigateur iPhone 13)' },
  'variateur': { fichier: './variateur.mjs', navigateur: false, titre: 'P21 · exercice du variateur : aucun chemin ne réussit sans VAT concluante (Node)' },
  'variateur-ecran': { fichier: './variateur-ecran.mjs', navigateur: true, titre: 'P21 · écran du variateur : tirage caché, tension jamais donnée, « Mes erreurs » (navigateur iPhone 13)' },
  'automate': { fichier: './automate.mjs', navigateur: false, titre: 'P20 · exercice de l\'automate : voyants, court-circuit, montages (Node)' },
  'automate-ecran': { fichier: './automate-ecran.mjs', navigateur: true, titre: 'P20 · écran de l\'automate : prédire, observer, comprendre, compléter ; aucune erreur de sécurité (navigateur iPhone 13)' },
  'symboles': { fichier: './symboles.mjs', navigateur: false, titre: 'Lot 5 · bibliothèque de symboles des schémas : IEC 60617, IEC 81346, noir sur blanc (Node)' },
  'schemas': { fichier: './schemas.mjs', navigateur: false, titre: 'Lot 5 · schémas du bâtiment : dessin, jonctions, équipotentielles, électriquement justes (Node)' },
  'schemas-industrie': { fichier: './schemas-industrie.mjs', navigateur: false, titre: 'Lot 5 · schémas de l\'industrie : équipotentielles, séquences simulées, verrouillages (Node)' },
  'logique': { fichier: './logique.mjs', navigateur: false, titre: 'V1 présentable · logique câblée : courant, tension sans courant, mémoire, dangers (Node)' },
  'logique-ecran': { fichier: './logique-ecran.mjs', navigateur: true, titre: 'V1 présentable · écran Logique câblée, bâtiment (navigateur iPhone 13)' },
  'charte': { fichier: './charte.mjs', navigateur: false, titre: 'Charte « Étincelle » : jetons des deux thèmes, contrastes, polices hébergées (Node)' },
  'charte-page': { fichier: './charte-page.mjs', navigateur: true, titre: 'Charte « Étincelle » : page interne, composants, contraste mesuré sur le rendu (navigateur iPhone 13)' },
  'charte-app': { fichier: './charte-app.mjs', navigateur: true, titre: 'Charte « Étincelle » : accueil et séance sous la charte, erreur de sécurité et « Refaire » (navigateur iPhone 13)' },
  'mouvement-son': { fichier: './mouvement-son.mjs', navigateur: true, titre: 'Charte « Étincelle » : mouvement et son, réglages, mouvement réduit (navigateur iPhone 13)' },
  'photos': { fichier: './photos.mjs', navigateur: true, titre: 'Photos du matériel : fichiers, crédits, textes alternatifs, emplacement 16:10, page Crédits (Node + navigateur iPhone 13)' },
  'identifiants': { fichier: './identifiants.mjs', navigateur: false, titre: 'Identifiants des contenus figés : instantané tests/ids-figes.json (Node)' },
  'non-regression': { fichier: './non-regression.mjs', navigateur: true, titre: 'Non-régression (navigateur iPhone 13)' },
  'banc': { fichier: './banc.mjs', navigateur: true, titre: 'Parcours du banc de mesure (navigateur iPhone 13)' },
  'parcours': { fichier: './parcours.mjs', navigateur: true, titre: 'Premier lancement et parcours guidé (navigateur iPhone 13)' },
  'isolement': { fichier: './isolement.mjs', navigateur: true, titre: 'Mesure d\'isolement au mégohmmètre (navigateur iPhone 13)' },
  'guidage': { fichier: './guidage.mjs', navigateur: true, titre: 'Guidage de l\'accueil et fiches mémo (navigateur iPhone 13)' },
  'apprentissage': { fichier: './apprentissage.mjs', navigateur: true, titre: 'Rappels d\'erreurs dans les séances et examen blanc (navigateur iPhone 13)' },
  'accueil': { fichier: './accueil.mjs', navigateur: true, titre: 'Accueil du grand débutant (audit D5) : une carte, un compteur, « Tout voir » (navigateur iPhone 13)' },
  'debutant': { fichier: './debutant.mjs', navigateur: true, titre: 'Grands débutants : lexique, « Je ne sais pas encore », examen calibré (navigateur iPhone 13)' },
  'terrain': { fichier: './terrain.mjs', navigateur: true, titre: 'Accessibilité et terrain : couleurs, sauvegarde, banc libre, schéma touchable (navigateur iPhone 13)' },
  'reprise': { fichier: './reprise.mjs', navigateur: true, titre: 'Reprise des séries et examen blanc (navigateur iPhone 13)' },
  'sas': { fichier: './sas.mjs', navigateur: true, titre: 'Sas d\'entrée : verrouillé sans profil (navigateur iPhone 13)' },
  'socle': { fichier: './socle.mjs', navigateur: true, titre: 'Premier lancement, socle des 4 piliers et mini-quiz (navigateur iPhone 13)' },
  'insignes': { fichier: './insignes.mjs', navigateur: true, titre: 'Insignes de terrain et séries (navigateur iPhone 13)' },
  'lancement': { fichier: './lancement.mjs', navigateur: true, titre: 'Prêt pour le lancement : prise en main, données locales, ergonomie iPhone' },
  'ergonomie': { fichier: './ergonomie.mjs', navigateur: true, titre: 'Ergonomie de terrain : banc sous le pouce, lisibilité, thème (navigateur iPhone 13)' },
  'statuts': { fichier: './statuts.mjs', navigateur: true, titre: 'Statuts des contenus : registre, audit, affichage (Node + navigateur iPhone 13)' },
  'calcul-exemple': { fichier: './calcul-exemple.mjs', navigateur: true, titre: 'P19 · exemple guidé au premier calcul d\'un type (navigateur iPhone 13)' },
  'doutes': { fichier: './doutes.mjs', navigateur: true, titre: 'Doutes signalés : notice une fois, « Signaler un doute », liste du Carnet (Node + navigateur iPhone 13)' },
  'fiabilite': { fichier: './fiabilite.mjs', navigateur: true, titre: 'Fiabilité des récompenses et couvertures rétablies (Node + navigateur iPhone 13)' },
  'maitrise-pratique': { fichier: './maitrise-pratique.mjs', navigateur: true, titre: 'Module achevé par une mise en pratique : annonce et bonus (navigateur iPhone 13)' },
  'onglets': { fichier: './onglets.mjs', navigateur: true, titre: 'Deux onglets ouverts : aucun n\'efface la progression de l\'autre (navigateur iPhone 13)' },
  'migration': { fichier: './sauvegarde-migration.mjs', navigateur: true, titre: 'Protection de la progression avant migration : instantané, pannes, restauration (Node + navigateur iPhone 13)' },
  'architecture': { fichier: './architecture.mjs', navigateur: true, titre: 'Architecture : services sans DOM, aucun cycle d\'imports, zone d\'annonce permanente (Node + navigateur iPhone 13)' },
  'dimensions': { fichier: './dimensions.mjs', navigateur: true, titre: 'Lot 2 · quatre dimensions de la compétence : classement du contenu, suivi dans le Carnet (Node + navigateur iPhone 13)' },
  'securite': { fichier: './securite.mjs', navigateur: true, titre: 'Lot 2 · sécurité non compensable : erreurs critiques, maîtrise bloquée ou à revoir (Node + navigateur iPhone 13)' },
  'reussites': { fichier: './reussites.mjs', navigateur: true, titre: 'Lot 2 · qualité des réussites : avec aide, autonome, différée, transfert (Node + navigateur iPhone 13)' },
  'journal': { fichier: './journal.mjs', navigateur: true, titre: 'Lot 2 · journal des erreurs, confiance, exercice refait sans XP (Node + navigateur iPhone 13)' },
  'debutant-batiment': { fichier: './debutant-batiment.mjs', navigateur: true, titre: 'V1 présentable · 4 : parcours bâtiment d\'avocat-debutant, un contrôle par constat corrigé (navigateur iPhone 13)' },
  'boutons': { fichier: './boutons.mjs', navigateur: true, titre: 'Aucun bouton mort : tous les modules dans tous les états, accueil, rapports (navigateur)' },
  'boutons-exercices': { fichier: './boutons-exercices.mjs', navigateur: true, titre: 'Aucun bouton mort : tous les exercices, bancs et autres écrans (navigateur)' },
  'revision-jour': { fichier: './revision-jour.mjs', navigateur: true, titre: 'P25 et P26 : révision du jour en petite dose, choix du parcours à la fin du socle (navigateur)' },
  'debutant-industrie': { fichier: './debutant-industrie.mjs', navigateur: true, titre: 'V1 présentable · 4 : parcours industrie d\'avocat-debutant, un contrôle par constat (navigateur iPhone 13)' },
  'retour': { fichier: './retour.mjs', navigateur: true, titre: 'P22 · barre cachée en séance, « Retour » et geste « retour » confirmés (navigateur iPhone 13)' },
  'melange': { fichier: './melange.mjs', navigateur: true, titre: 'D6 · la maîtrise résiste au mélange ancien / nouveau JS après une mise en ligne (navigateur iPhone 13)' },
  'simulation': { fichier: './simulation.mjs', navigateur: true, titre: 'Mention « Simulation pédagogique — ne vaut pas autorisation d\'intervenir » (Node + navigateur iPhone 13)' },
  'ecran-vide': { fichier: './ecran-vide.mjs', navigateur: true, titre: 'Plus jamais d\'écran vide : relance seule, message clair, erreurs notées (navigateur iPhone 13)' },
  'bilan-test': { fichier: './bilan-test.mjs', navigateur: true, titre: 'Mon bilan de test : texte copié mot pour mot, rien n\'est envoyé (Node + navigateur iPhone 13)' },
  'service-worker': { fichier: './service-worker.mjs', navigateur: true, titre: 'Service worker en production : réseau lent, hors ligne, mise à jour' }
};

const demandees = process.argv.slice(2);
// Liste des suites, dans l'ordre du journal, pour tests/lancer-parallele.mjs : rien n'est lancé.
if (demandees.length === 1 && demandees[0] === '--liste') {
  console.log(JSON.stringify(Object.keys(SUITES)));
  process.exit(0);
}
const inconnues = demandees.filter(n => !SUITES[n]);
if (inconnues.length) {
  console.error(`Suite inconnue : ${inconnues.join(', ')}. Suites disponibles : ${Object.keys(SUITES).join(', ')}.`);
  process.exit(2);
}
const choisies = demandees.length ? demandees : Object.keys(SUITES);

const t = creerTesteur();
const debut = Date.now();
let serveur = null;
let navigateur = null;
try {
  if (choisies.some(n => SUITES[n].navigateur)) {
    serveur = await demarrerServeur();
    navigateur = await chargerPlaywright().chromium.launch();
  }
  for (const nom of choisies) {
    const suite = SUITES[nom];
    console.log(`\n━━━ ${suite.titre} ━━━`);
    const { default: executer } = await import(suite.fichier);
    try {
      await executer({ t, url: serveur?.url, navigateur });
    } catch (err) {
      t.ok(false, `${nom} interrompue : ${err.message.split('\n')[0]}`);
    }
  }
} finally {
  await navigateur?.close();
  await serveur?.arreter();
}

const duree = Math.round((Date.now() - debut) / 1000);
console.log(`\n${t.reussis} vérification${t.reussis > 1 ? 's' : ''} réussie${t.reussis > 1 ? 's' : ''}, ${t.echecs.length} échec${t.echecs.length > 1 ? 's' : ''} (${duree} s).`);
if (t.echecs.length) {
  console.log('\nÉCHECS :');
  t.echecs.forEach(m => console.log(`  ✘ ${m}`));
  process.exit(1);
}
console.log('TOUS LES TESTS PASSENT');
