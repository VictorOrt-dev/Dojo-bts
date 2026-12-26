# Elec learning — simulateur de terrain de l'électricien (PWA)

> *Simulateur de terrain de l'électricien. De zéro jusqu'au niveau expert : l'électricité du bâtiment et de l'industrie,
> comme sur le terrain.*

**Orientation** (validée le 26/11/2026) : devenir un vrai crack de l'électricité en partant de zéro, au **bâtiment** puis à
l'**industrie**. L'app ne couvre pas l'ensemble du BTS MS (mécanique, hydraulique, organisation de la maintenance) : elle
se concentre sur l'électricité. Plan pédagogique : [`docs/modules-proposition.md`](docs/modules-proposition.md). Le contenu
n'est pas encore relu par un formateur ; l'app ne prétend pas préparer à une épreuve du diplôme.

Pas une app de révision : un **simulateur d'entraînement pour électriciens**. Le cœur, c'est la
pratique : diagnostic au **banc de mesure** (panne cachée, multimètre, LoZ, pince, consignation), **cas de panne** pas à pas,
**calculs** des valeurs à lire avant de mesurer, **reconnaissance** des symboles et du matériel d'armoire. Chaque exercice est
classé par **niveau** (I à III) et par **domaine technique** ; chaque erreur est corrigée comme le ferait un tuteur de terrain :
le pourquoi physique, le piège en armoire, le risque humain et machine, la référence normative.

Les anciennes fiches de cours textuelles ont été retirées (dernière version : commit `3a0ae90`).
HTML/CSS/JS sans framework, sans build, sans npm (seuls les tests automatisés utilisent Playwright). Données de l'utilisateur dans `localStorage`. Fonctionne hors connexion.

En ligne : https://victorort-dev.github.io/Dojo-bts/ (le dépôt garde son nom d'origine, voir « Renommer le dépôt » plus bas).

## Lancer en local

```bash
npm install          # outils de développement seulement (ESLint, TypeScript) ; l'app n'a aucune dépendance
npm run serveur      # http://127.0.0.1:8000 (ou : python3 -m http.server 8000)
```

Vérifications (aussi exécutées par la CI avant chaque mise en ligne) :

```bash
npm run lint         # ESLint 9 (eslint.config.js)
npm run types        # vérification de types (checkJs) des modules de logique pure (jsconfig.json)
npm run audit        # audit d'intégrité du contenu → docs/audit-conformite.md (couverture module × mode, contenu en relecture)
npm test             # toutes les suites, en série (Node + navigateur Playwright, ≈ 10 min)
npm run test:parallele  # les mêmes suites en parallèle, un processus par suite, comme la CI (≈ 3 min sur 4 cœurs)
npm run verifier     # lint, types, audit, puis les suites en parallèle (la CI fait de même, sans l'audit)
npm run verifier:serie  # lint, types, audit, puis les suites en série
```

Puis ouvrir http://localhost:8000. Ouvrir `index.html` directement (file://) ne marche pas : le navigateur bloque le chargement des JSON.

## Mettre en ligne (GitHub Pages)

La mise en ligne passe par le workflow `.github/workflows/test.yml` : à chaque push sur `main`, les tests tournent
d'abord ; **le site n'est publié que si toutes les vérifications passent**. Une pull request vers `main` lance les tests sans rien publier.

1. Une seule fois : dans le dépôt, Settings › Pages › Build and deployment › Source : **« GitHub Actions »**.
   (Avec l'ancien réglage « Deploy from a branch », GitHub publie `main` à chaque push sans attendre les tests.)
2. Pousser sur `main`. Suivre le résultat dans l'onglet **Actions** : ✅ tests puis déploiement, ❌ rien n'est publié
   (cliquer sur le job « Tests automatisés » pour lire la vérification en échec).
3. L'app est servie sur `https://<pseudo>.github.io/<nom-du-depot>/`. Seuls les fichiers de l'app sont publiés
   (pas `tests/`, `docs/`, ni le README).
4. Sur iPhone : ouvrir l'URL dans Safari › Partager › « Sur l'écran d'accueil ».

Pour relancer à la main (ex. après avoir changé le réglage Pages) : onglet Actions › « Tests et déploiement » › Run workflow.
Un échec passager de Pages à la publication (« Fetching artifact metadata failed… ») est retenté automatiquement, deux fois
(après 1 puis 3 minutes), dans le même job. Si les trois tentatives échouent, relancer tout le workflow (Run workflow), jamais
le seul job de déploiement : il ré-empaquetterait le site et échouerait sur « Multiple artifacts ».

## Structure

```
index.html              coquille : barre du haut, zone #vue, onglets Entraînement · Banc · Carnet
manifest.webmanifest    installation PWA (nom, icônes, couleurs)
css/style.css           tout le style ; jetons des thèmes sombre et clair en tête de fichier
css/etincelle.css       charte « Étincelle » (docs/charte-style.md) : jetons des deux thèmes, polices Inter et Space Grotesk
sw.js                   service worker : cache d'abord en production (version injectée au déploiement), réseau d'abord en dev — liste FICHIERS à tenir à jour
js/app.js               routeur par hash : #/entrainement (accueil), #/entrainement/banc, /panne, /calcul, /reco, /isolement, /examen, #/profil
                        (anciens liens redirigés : #/dojo… → #/entrainement… ; #/cours et #/fiche/… → accueil)
js/secours.js           filet : relance l'app si un fichier manque, message à la place d'un écran vide, erreurs notées (clé à part)
js/storage.js           SEUL fichier qui touche la sauvegarde dans localStorage (clé "elec-learning:v1", reprend l'ancienne clé "dojo:v1") ;
                        démarrage protégé : copie de sécurité "elec-learning:instantane" avant toute transformation
js/instantane.js        copie de sécurité, logique pure : empreinte, vérification, résumé, pertes d'une restauration
js/donnees.js           service de données, sans DOM : chargement (avec cache) des questions, cas de panne, scénarios d'isolement, circuits du banc
js/sauvegarde.js        contrôle strict des données (import refusé à la moindre anomalie, stockage local nettoyé au démarrage)
js/profil.js            progression, export/import, remise à zéro
js/entrainement.js      accueil : « Ta prochaine séance », modes dans l'ordre du profil, carte de l'opérateur ; en-tête de séance, rapport, toast
js/parcours.js          parcours guidé, logique pure : profils, prochaine séance, mentions « Conseillé après… », règle du positionnement
js/modules-donnees.js   les 14 modules (socle, habitat, industrie) : objectifs, prérequis, contenu rattaché
js/ajouts-modules.js    contenu ajouté à un module après sa mise en ligne, daté (D6 : la maîtrise déjà acquise reste)
js/progression.js       progression par modules, logique pure : maîtrise, étoiles, déblocage, prochaine séance, migration v3
js/prudentes.js         réponses fausses mais plus prudentes que la norme : erreurs ordinaires (D18, logique pure)
js/securite.js          sécurité non compensable, logique pure : quelles erreurs sont critiques, date enregistrée ou effacée
js/reussites.js         qualité des réussites, logique pure : avec aide, autonome, différée, transfert ; bilan du Carnet
js/carte.js             carte des modules et fiche de module
js/contenu.js           chargement du contenu et application unique de la migration v3
js/gamification.js      rangs par modules, XP pondérée, objectif du jour, joker de série (logique pure)
js/celebration.js       célébrations (module maîtrisé, rang) et bandeaux (objectif, joker)
js/fete-module.js       module maîtrisé : bonus, célébration et rang, après une séance ou une mise en pratique (cas, banc, mesure, dépannage)
js/sons.js              sons synthétisés (Web Audio), coupure en un geste, clic au toucher
js/mouvement.js         mouvement de la charte en JS (étincelle de l'XP vers le score)
js/photos.js            photos du matériel (Wikimedia Commons) : remplacent à l'affichage le dessin mat-*.svg, crédits
js/credits.js           écran Crédits (#/credits, depuis le Carnet) : auteur, licence, source et retouche de chaque photo
js/schema.js            mode Schéma électrique (catalogue, séances générées) ; données : js/schema-donnees.js
js/logique-ecran.js     écran Logique câblée (#/entrainement/logique) : prédire, observer, comprendre, compléter ; bâtiment puis industrie, onglets Commande / Puissance quand le schéma a un moteur
js/logique-donnees.js   chargement des schémas et des exercices de logique câblée, bâtiment, industrie et automate (écran et fiche du module)
js/banc-logement.js     banc « tableau d'un logement » : logique de diagnostic sans interface
js/seuils.js            TOUS les seuils de validation (80 %, 2 séances, 24 h, moitié des cas sur 2 jours, 3 pannes au banc)
js/validation.js        règles de validation, logique pure : niveau, cas, banc, ce qui manque, tirage priorisé, acquis de l'ancienne règle
js/catalogue.js         registre du contenu chargé (identifiant, niveau, domaines), pour la règle « tout le niveau vu »
js/bienvenue.js         sas d'entrée : choix du profil obligatoire, plein écran (Grand débutant, En formation, Confirmé / Pro)
js/reprise.js           reprise des séries quittées en route (reconnaissance, calculs, examen blanc)
js/doutes.js            doutes signalés, logique pure : liste propre sans doublon (200 au plus), texte à copier pour un formateur
js/depannage.js         moteur de dépannage en 7 étapes, logique pure (lot 4 · 4.2) : format d'un scénario, démarche, preuve, rapport (D7)
js/symboles.js          bibliothèque de symboles des schémas, logique pure (lot 5 · 5.1) : IEC 60617, repères usage français et
                        IEC 81346-2, bornes sur la grille, renvois, table des contacts, folio ; noir sur blanc
js/schemas.js           dessin des schémas (lot 5 · 5.2), logique pure : appareils de js/symboles.js, conducteurs, points de
                        jonction automatiques, équipotentielles (le schéma est-il électriquement juste ?), défauts de dessin,
                        murs des plans ; sur un plan, aucun repère imprimé
js/logique.js           logique câblée, logique pure : courant, tension sans courant, mémoire (télérupteur), temporisations
                        au repos et au travail, contact thermique, pôles du contacteur, moteur triphasé (tourne, sens de
                        rotation par l'ordre des phases, couplage étoile ou triangle), dangers du câblage, verdict d'un
                        câblage proposé (court-circuit, marche intempestive, moteur bloqué sur deux phases…), dessin de
                        l'état (indépendant du solveur du banc)
js/variateur.js         exercice du variateur « Coupé n'est pas déchargé » (P21), logique pure : gestes libres, décharge du bus continu, VAT
                        concluante, tirage sain ou en panne (D13)
js/variateur-ecran.js   son écran, ouvert par le dépannage : scène, montre accélérée, mesures, bilan avec la courbe (jamais la tension avant)
js/automate.js          exercice de l'automate « Du capteur à la sortie » (P20), logique pure : voyants et convoyeur déduits du montage
js/automate-ecran.js    son écran, ouvert par la logique câblée : convoyeur, voyants, schéma vivant (aucun verdict « danger », D15)
js/depannage-ecran.js   écran du dépannage (lot 4 · 4.3) : liste des scénarios, intervention en 7 étapes jouée par le moteur, rapport
js/doutes-ecran.js      « Signaler un doute » sous les corrections non validées, notice « à vérifier » montrée une fois, liste du Carnet
js/socle.js             le socle : 4 piliers manipulables (tension, courant, résistance, phase / neutre / terre) et mini-quiz de 3 questions
js/positionnement.js    test de positionnement (12 questions : reconnaissance, calculs, cas de panne ; sans XP)
js/examen.js            Bilan · examen d'entraînement (15 questions et calculs chronométrés, calibrés sur le niveau, sans aide, bilan par compétence)
js/couleurs.js          couleurs en toutes lettres (daltonisme) : légende BN / BU / GNYE… sous les images colorées
js/rappel-sauvegarde.js rappel mensuel d'export de la sauvegarde (bandeau de l'accueil)
js/conseil-install.js   iPhone, dans Safari : conseil d'installer l'app, sur l'accueil jusqu'à « Compris » (Safari efface après 7 jours)
js/lexique.js           lexique tactile : 57 termes définis en 20 mots au plus, mots touchables sur tous les écrans, page Lexique
js/normes.js            éditions des normes citées, ajoutées d'elles-mêmes à la ligne « Réf. »
js/mise-a-jour.js       enregistrement du service worker, bandeau « Nouvelle version prête »
js/domaines.js          les 5 domaines techniques, repères couleur, filtre (barreDomaines), puces
js/tuteur.js            correction en deux temps : resume() (phrases entières), « le risque, en vrai » en entier (D14), norme, « En savoir plus »
js/panne.js             mode Cas de panne (interventions pas à pas, démarches expliquées, filtre par domaine)
js/banc.js              mode Banc de mesure (panne cachée, multimètre V~ / LoZ / Ω, pince, consignation, horloge, rapport)
js/tutoriel-banc.js     guide « Première intervention » du banc : 4 étapes, geste courant et surbrillance (logique pure)
js/circuit.js           petit solveur électrique du banc (potentiels en alternatif, transformateur, tensions fantômes, Ω)
js/atelier.js           plaque signalétique + galvanomètre, bornier de progression, salutation
js/charte.js            page interne « Charte » (#/charte, hors navigation) : composants Étincelle dans les deux thèmes
js/xp.js                niveaux, barème, gain d'XP, statistiques par mode, journal des erreurs (noterReponse)
js/bilan-test.js        texte de « Mon bilan de test » (logique pure) ; écran : bilan-ecran.js, chargé à la demande
js/journal.js           journal des erreurs : noter, corriger, trier, borner (logique pure)
js/journal-ecran.js     écran « Mes erreurs » (#/entrainement/erreurs) et sa carte dans le Carnet
js/refaire.js           question de confiance (« Sûr » / « Pas sûr »), « Sûr, mais faux », fin d'un exercice refait
js/quiz.js              mode Reconnaissance (QCM sur image, par niveau et par domaine)
js/calcul.js            mode Calculs flash (37 générateurs, 3 niveaux, 5 domaines, diagnostic d'erreur, clavier à l'écran)
js/difficulte.js        les 3 niveaux de difficulté + écran de choix niveau × domaine
js/hasard.js            tirages aléatoires (entier, parmi, melanger)
js/theme.js             thème Auto (défaut, suit le téléphone) / sombre / clair, mémorisé dans les préférences
js/mise-en-page.js      frontispice, titres de section, voyants d'état, typographie française (typo)
fonts/                  polices auto-hébergées (Archivo, JetBrains Mono, Inter, Space Grotesk — licence OFL)
js/util.js              esc(), plurielS()
data/reconnaissance.json CONTENU des questions de reconnaissance
data/pannes.json        CONTENU des cas de panne
data/schemas-batiment.json CONTENU des schémas du bâtiment (simple allumage, va-et-vient, télérupteur, minuterie ; unifilaire du tableau
                        d'un logement ; plans d'une chambre et d'un couloir), en relecture
data/schemas-industrie.json CONTENU des schémas de l'industrie (démarrage direct, inversion du sens de rotation, étoile-triangle,
                        temporisations travail et repos), commande en 24 V, en relecture
data/depannage.json     CONTENU des scénarios de dépannage : deux en 7 étapes (lot 4), et l'exercice du variateur (P21)
data/logique-batiment.json CONTENU des exercices de logique câblée du bâtiment (en relecture ; réponses calculées par js/logique.js)
data/logique-industrie.json CONTENU des exercices de logique câblée de l'industrie (I01, I02 ; en relecture ; mêmes règles)
data/logique-automate.json CONTENU de l'exercice de l'automate (I01 ; en relecture ; réponses calculées par js/automate.js)
data/banc-*.json        CIRCUITS et pannes du banc de mesure (départ moteur, étoile-triangle, éclairage)
img/banc/               schémas du banc (depart-moteur.svg, etoile-triangle.svg, eclairage.svg)
img/reco/               visuels des questions (sym-*.svg = symboles, mat-*.svg = matériel)
img/photos/             photos du matériel en WebP 800 × 500 (≤ 50 Ko), déclarées dans js/photos.js
img/icones/             icônes en trait de la charte (Lucide, licence ISC), utilisées en masque CSS
tests/                  tests automatisés (voir « Tests automatisés ») — hors de l'app, jamais mis en cache
.github/workflows/      test.yml : tests puis déploiement sur GitHub Pages
docs/schemas/           schémas du bâtiment et de l'industrie dessinés (régénérés par outils/dessiner-schemas.mjs) et leurs captures
                        (--png <f> --seulement id1,id2)
docs/symboles/          planche de tous les symboles (planche-symboles.svg, régénérée par outils/planche-symboles.mjs)
docs/relecture/         dossier de relecture pour un formateur (PDF, écrits par outils/dossier-relecture.mjs) et message de contact
docs/                   rapports d'audit ; etat.md : où en est le projet (tenu à jour à chaque fin de session) ;
                        decisions.md : règles automatiques en attente de validation par le formateur
CLAUDE.md, .claude/     consignes et outillage de Claude Code (skills, garde-fous) — hors de l'app, jamais publiés
                        outils tiers : Ponytail, Graphify, Agent skills (.claude/OUTILS-TIERS.md : sources, risques)
```

## Tests automatisés

Les tests sont versionnés dans `tests/` et se lancent depuis la racine du dépôt.
Ils démarrent eux-mêmes un petit serveur local : rien d'autre à lancer.

**Prérequis.** Node.js 18 ou plus récent. Pour les suites qui pilotent un navigateur, Playwright et Chromium, à installer une
seule fois (le dossier `node_modules/` créé est ignoré par Git ; l'app, elle, n'en a pas besoin) :

```bash
npm install --no-save playwright && npx playwright install chromium
```

**Lancer.**

```bash
node tests/lancer.mjs
```

On peut lancer une seule suite : `node tests/lancer.mjs unitaires` (quelques secondes, sans navigateur),
`node tests/lancer.mjs non-regression`, `banc`, `parcours`, `isolement`, `guidage`, `insignes`, `lancement`, `ergonomie`, `statuts`, `doutes`, `fiabilite`, `migration`, `architecture`, `simulation`, `service-worker`, ou, sans navigateur, `garde-fous`, `outillage` et `identifiants`. Le code de sortie vaut 0 si tout passe, 1 sinon.

**En parallèle.** `node tests/lancer-parallele.mjs` lance les mêmes suites, chacune dans son propre processus
`node tests/lancer.mjs <suite>` (son serveur, son Chromium), autant à la fois que de cœurs (`--jobs=N` pour changer), les
plus longues d'abord. Le journal est réimprimé dans l'ordre habituel, avec le bilan au même format : mêmes vérifications,
et `.claude/skills/etape-lot/comparer.mjs` le compare tel quel à un journal de la série. Une suite arrêtée sans bilan
cohérent compte comme un échec. On peut aussi nommer des suites : `node tests/lancer-parallele.mjs banc parcours`.

| Fichier | Contenu |
|---|---|
| `tests/lancer.mjs` | Point d'entrée : choisit les suites, démarre le serveur et Chromium, affiche le bilan |
| `tests/lancer-parallele.mjs` | Lanceur parallèle (audit du 6 décembre 2026, B1) : un processus `tests/lancer.mjs <suite>` par suite, journal réimprimé dans l'ordre et bilan d'ensemble |
| `tests/outils.mjs` | Serveur statique, page iPhone 13 qui collecte les erreurs de console, compteur de vérifications, `imageQuestion()` (image de la question affichée sous son chemin de `data/`, même quand une photo la remplace) |
| `tests/unitaires.mjs` | Sans navigateur. **U1** : solveur du banc (`circuit.js`), lectures attendues pour l'installation saine et chaque panne (tension fantôme, LoZ, fusible mesuré en place, retour de phase). **U2** : contrôle des sauvegardes (`sauvegarde.js`) : xp en texte, négatif, infini ou démesuré, compteurs incohérents, mode inconnu, profil et positionnement, `__proto__`, nettoyage au démarrage. **U3** : parcours guidé (`parcours.js`) : premier lancement, enchaînement des 10 étapes, mentions, règle du positionnement. **U0** : audit d'intégrité normatif et technique (`outils/audit.mjs`). **U4** : correction en deux temps : essentiel ≤ 70 mots sur tout le contenu. **U5** à **U9** : révision espacée, banc éclairage, guidage et fiches, insignes, corrections de l'audit 360°. **U10** : mégohmmètre dans le temps (lecture à 15 s, 1 min, IP et DAR, interprétation). **U11** : rappels d'erreurs dans les séances (délai, plafond, filtre, places dans la séance). **U12** : examen d'entraînement (3 par domaine, mentions « Très solide / Solide, à consolider / À retravailler », bilan par compétence). **U13** : guide du banc (cas de démonstration cohérent avec le circuit, étapes, prédiction, geste courant, surbrillance, écarts rattrapés). **U14** : débutants (lexique, recherche des termes, couverture du niveau I, reclassements, niveau socle, examen calibré). **U15** : couleurs en toutes lettres, rappel de sauvegarde, points des schémas, nouveaux contenus. **U16** : audit reproductible (deux exécutions, même détail ; hasard normal rétabli). **U17** : socle (piliers, loi d'Ohm, quiz, révision, sauvegarde). **U18** : reprise (signature, validité) et bilan d'examen sans les non traitées. **U19** : validation durcie (tout voir, 2 séances à 80 % espacées de 24 h, cas sur 2 jours, 3 pannes au banc, tirage priorisé, seuils configurables) et migration v1 → v2. **U20** (relecture sécurité) : textes critiques corrigés (accès HTA d'un habilité B ou BR, neutre et VAT, phrase de la prise), règle D5 dans `docs/decisions.md`, textes toujours « à vérifier ». **U21** (relecture sécurité, paquet 1) : consignation (toutes les sources, identification, MALT-CC après la VAT), domaines de tension sans BTA ni BTB, VAT avant la terre en HTA, barrette de terre, cumul des fuites en tête, isolement (contact N-PE franc, mesure entre phases à travers l'enroulement, décharge après l'essai). **U22** (paquet 2) : règle D5 appliquée (12 choix passés en « danger »), VAT du bus continu d'un variateur (décharge trop lente), isolement avant la mise sous tension, accès d'un BR et H0 au poste (hta-dgpt2). **U23** (dernier lot) : socle (neutre, VAT nommée, mesure au multimètre sur une pile), banc (habilitation et EPI de la mesure sous tension, moteur arrêté avant de consigner, isolement au mégohmmètre, moteur privé d'une phase), repère des 30 mA, lampe-h2 (valeur simplifiée), fuites mesurées en tête. **U24** (erreurs mineures) : textes corrigés de la reconnaissance, des fiches, des cas, de l'isolement, des bancs, des calculs et du socle ; statuts vérifiés un par un. **U25** (décisions du porteur sur les mineures) : surréglage d'une protection en « danger » (D5 élargie), tension d'essai d'isolement trop forte signalée, contact main-main à 400 V, continuité du PE à froid (ρ = 0,018), phrase de l'habilitation, sources « à vérifier » |
| `tests/non-regression.mjs` | Dans le navigateur. **A** : chaque générateur × 300 tirages, valeur recalculée indépendamment, contenus (domaines, risque, norme sur chaque élément, les 5 domaines couverts), équilibre des réponses, images muettes. **B** Reconnaissance. **C** Calculs. **D** domaines (filtres, séances filtrées, niveaux vides grisés) et retrait du module Cours. **E** Cas de panne (chaque cas joué jusqu'au diagnostic final). **F** ancien nom. **G** hors connexion (`sw.js` doit lister exactement les fichiers de l'app). **H** import de sauvegarde par l'écran Carnet (fichiers trafiqués refusés, données intactes, stockage abîmé nettoyé) |
| `tests/parcours.mjs` | **J** : premier lancement (« Où en es-tu ? »), « Ta prochaine séance », ordre des modes, mentions sans verrou, progression, test de positionnement, profil dans le Carnet |
| `tests/ergonomie.mjs` | **L** : banc sous le pouce (console, « Mesurer » sans défilement), bon replié au premier geste, aides du multimètre, volets en accordéon, appareil mémorisé, guide « Première intervention » joué au doigt de bout en bout (déclenchement au premier accès, surbrillances, fin, bouton « ? Guide du banc », « Quitter le guide »), « ? Guide du banc » réellement touchable (rien ne le recouvre) dans 13 états du banc et du guide, déclenchement du guide selon le point d'entrée, aucun texte sous 12 px sur 12 écrans (graduations du cadran comprises), thème Auto qui suit le téléphone |
| `tests/ecran-vide.mjs` | Suite `ecran-vide`. Fichier JS perdu une fois, absent du cache, qui n'arrive jamais, versions mélangées après une mise en ligne, données absentes, réseau muet, première ouverture coupée, écran qui se vide : relance seule ou message clair, progression gardée, erreur notée |
| `tests/bilan-test.mjs` | Suite `bilan-test`. Texte du bilan (Node), puis l'écran hors connexion : copié mot pour mot, rien d'envoyé ni d'enregistré |
| `tests/service-worker.mjs` | **K** : service worker en conditions de production (version injectée) : ouverture depuis le cache avec un réseau à 8 s par requête, hors ligne, mise à jour en arrière-plan avec bandeau, ancien cache supprimé |
| `tests/apprentissage.mjs` | **Q** : une erreur d'il y a 4 jours revient en 6e question d'une séance de niveau II, marquée « Rappel d'erreur » ; une erreur de 12 h n'y revient pas ; calculs rappelés avec de nouvelles valeurs ; filtre de domaine respecté. **R** : examen blanc joué au doigt (chronomètre, ni verdict ni fiche pendant l'épreuve, 10/15 → 67 %, « Solide, à consolider », bilan par compétence, corrigé, erreurs en révision, record à l'accueil, arrêt au bout du temps) |
| `tests/accueil.mjs` | **D5** (audit du 6 décembre 2026) : accueil du grand débutant après le socle, une seule carte en tête et son bouton visible sans défiler (iPhone 13 et écran de 4 pouces), un seul compteur, « Tout voir » replié à chaque visite (journée, progression, rang, 3 blocs, entraînement libre, notices), bilan « Mini-quiz sans faute. » et socle compté comme une séance, une seule fois même rejoué ; socle à faire sans séance : sa carte seule en tête, la prochaine séance sous « Tout voir » ; socle sauté après des séances hors parcours (D9) : le socle garde la tête, la séance (S01, pas S05) et la révision sous « Tout voir » ; socle fait, une seule carte en tête, la plus urgente : série quittée en route (la plus récente, reprise d'un toucher), sinon révision du jour, sinon prochaine séance (sans doublon de la révision), les autres repliées et annoncées dans le résumé ; la révision en tête seulement après une première séance ; point faible repéré replié et annoncé ; fin du socle qui atteint l'objectif : félicitation et insigne ; profil en formation inchangé |
| `tests/debutant.mjs` | **S** : lexique (mots touchables sans doublon ni bouton imbriqué, bulle, page, section du Carnet, banc), « Je ne sais pas encore » en reconnaissance et en calculs (réponse, fiche dépliée, pas d'XP perdu, révision), examen calibré (aucun niveau III pour un débutant, examen complet au choix, pas de lexique pendant l'épreuve), sigles de l'accueil en clair |
| `tests/terrain.mjs` | **T** : couleurs écrites sous l'image du câble, rappel de sauvegarde (affichage, export, « Plus tard », une fois par mois, rien pour un nouvel utilisateur), banc libre (pas de chrono ni de rapport ni de statistiques, idées, retour), pointes posées en touchant le schéma des 3 circuits, nouvelles fiches et cas |
| `tests/reprise.mjs` | **W** : séance quittée puis reprise (carte de l'accueil, bandeau), rien de compté pour le non-joué, calculs repris avec les mêmes valeurs, examen repris avec le chrono en pause (écran quitté, appli en arrière-plan), 13 questions non traitées hors révision, « Tout effacer » |
| `tests/sas.mjs` | **V** : sans profil, 7 entrées verrouillées (sas plein écran, aucun écran rendu, en-tête / écran / onglets inertes), seulement 3 choix ≥ 44 px, Échap et onglets sans effet ; au toucher, profil enregistré tout de suite, repli, page demandée ouverte aux couleurs du profil, pastille ; rechargement sans sas ; « Tout effacer » le fait revenir ; avec profil, jamais de sas. Audit D1 : « Elec learning ne remplace ni une formation ni l'habilitation électrique, obligatoire pour intervenir, délivrée par l'employeur pour des opérations précises » au-dessus des 3 choix, dans le premier écran. |
| `tests/socle.mjs` | **O** : premier lancement en deux grands choix, socle joué au doigt (4 manipulations, valeurs affichées), mini-quiz (erreur sans pénalité, révision, score), accueil puis examen calibré, carte « socle » si quitté en route, Confirmé / Pro direct, retour du choix après « Tout effacer », « Entre les deux ». Audit D1 : prise « geste de pro habilité ; d'ici là, aucun fil en 230 V », repère des 30 mA lampe allumée, fin du socle « ne remplace ni une formation ni l'habilitation électrique ». |
| `tests/statuts.mjs` | **X1** : registre des statuts (284 contenus, deux dimensions, aucun « Validé » sans nom ni date), statut global, contrôle de l'audit. **X2** : statut visible dans les exercices, corrections, révision, examen, fiches, banc, catalogue |
| `tests/calcul-exemple.mjs` | **P19** : exemple guidé avant le premier calcul d'un type (« Je te montre. », d'autres valeurs que l'exercice, une étape à la fois, « Je connais déjà, passer » sauf à la dernière, « À toi »), exercice caché derrière et clavier physique sans effet, noté comme vu sans score ni XP ni statistiques, « Revoir l'exemple » (mêmes valeurs, saisie et focus rendus, 44 px), lien retiré après la réponse, une seule fois par type, rien pour un type déjà pratiqué ; focus sur l'énoncé après « À toi », double toucher sans saut d'étape, A / B sans effet (couplage), bandeau de reprise visible, sortie vers l'accueil propre, aucun énoncé ni réponse de la série dans l'exemple (`tirerExemple`). `nouvellePage` marque tous les exemples comme vus (`exemplesVus`), sauf demande contraire |
| `tests/journal.mjs` | Suite `journal` (lot 2 · 2.4). **J1** (Node) : noter, corriger, trier, borner, erreurs d'avant le journal. **J2** (Node) : champ `journal` contrôlé et borné, ancienne sauvegarde sans perte. **J3** : cas de panne « Sûr » et faux, Carnet, « Mes erreurs », « Refaire », « Corrigées ». **J4** : la question de confiance au banc et en dépannage, jamais ailleurs. **J5** : une question ou un calcul refait seul (ni séance, ni série écrasée). **J6** : corriger ne rapporte pas d'XP, se tromper exprès ne paie jamais. **J7** : barre du bas cachée pendant l'exercice, « Retour » confirmé s'il est commencé |
| `tests/doutes.mjs` | **D4** (audit du 6 décembre 2026). **Y1** : liste des doutes nettoyée (clé, date, doublon, titre borné, 200 au plus), ajout en tête, retrait, texte à copier, attributs échappés, toutes les clés du registre acceptées, mention courte et « Signaler un doute », titre donné par chaque mode. **Y2** : pastille discrète (sans fond ni capitales, 12 px), notice sur la première correction non validée puis plus jamais (correction suivante, rechargement), « Signaler un doute » (44 px, confirmé sur place, gardé sur le téléphone ; stockage plein : rien d'annoncé, bouton gardé pour réessayer), titres des doutes en calcul et en cas de panne, Carnet (liste, date lisible, « Copier la liste », copie à la main si le presse-papiers est refusé, « Retirer », échec de « Retirer » annoncé), « Tout effacer » (doutes gardés si l'effacement n'a pas pu s'enregistrer) |
| `tests/fiabilite.mjs` | **F1** : maîtrise « provisoire » / « confirmée » (critères inchangés), rangs et insignes provisoires, l'audit n'attribue jamais « Validé », validation humaine traçable seulement, insignes Habitat, Industrie et Semaine de chantier. **F2** : affichage des deux états et évolution « À vérifier » → « Validé » sans perte de récompense. **F3** : passage de rang, 23 XP d'une notion découverte, « Niveau validé », les 9 modes de l'accueil (logique câblée comprise), sigles en clair et lexique de l'accueil débutant, repères de série |
| `tests/maitrise-pratique.mjs` | Suite `maitrise-pratique` (**P**, navigateur, V1 étape 9). Module achevé par un cas de panne : annonce « Module maîtrisé » et bonus de 100 XP, comme après une séance ; cas rejoué, ni seconde annonce ni second bonus ; banc et mesure d'isolement branchés de la même façon (code source) ; geste dangereux nommé au bilan (« Cas terminé, avec un geste dangereux ») ; fiche d'un module : mises en pratique par niveau croissant |
| `tests/onglets.mjs` | Suite `onglets` (**O**, navigateur, V1 étape 8). Deux onglets ouverts dans le même navigateur : XP gagnés dans l'un puis dans l'autre, ouvert avant, tous gardés ; l'onglet resté ouvert se met à jour quand l'autre enregistre (événement `storage`) ; sans cet événement, relecture avant d'écrire ; thème et profil changés dans le Carnet de chacun, tous deux enregistrés ; sauvegarde abîmée, illisible ou d'un ancien format écrite à côté : jamais adoptée, remplacée par la sienne ; sauvegarde d'une version plus récente de l'app : jamais réécrite, écritures verrouillées, bandeau « recharge » une seule fois |
| `tests/depannage.mjs` | Suite `depannage` (Node, lot 4 · 4.2). Moteur de dépannage en 7 étapes sur un scénario d'exemple : format vérifié (12 refus : cause absente ou non plausible, risques, contrôle qui écarte la cause, cause impossible à prouver…) ; démarche de pro réussie ; ordre des étapes ; sécurité (risque oublié, contrôle hors tension sans consignation, geste dangereux) ; preuve par élimination ou par confirmation ; mauvaise cause ; contrôle inutile ; état reçu jamais modifié |
| `tests/depannage-ecran.mjs` | Suite `depannage-ecran` (navigateur, lot 4 · 4.3). Scénarios publiés jouables, en relecture, hors ligne ; accès depuis l'accueil ; intervention de pro à l'écran (étapes dans l'ordre, boutons à bascule, consignation, rapport « Dépannage de pro. ») ; sécurité non compensable (risque oublié, contrôle hors tension refusé sans résultat, texte exact du geste dangereux, cause prouvée mais dangers listés) ; cause sans preuve, lecture fausse, mauvaise cause ; 4.4 : XP, suivi, erreur critique, séances, mémo après un échec, statut dans la liste, accueil, fiche du module S05, Carnet, révision espacée |
| `tests/variateur.mjs` | Suite `variateur` (Node, P21). Les deux bonnes fins, 14 raccourcis comptés et expliqués, signalement sans VAT valable, puis la recherche de tous les chemins (plus de 300 000 suites de gestes comparées à la règle relue dans les gestes seuls), tirage, mêmes retours sain ou en panne jusqu'à la VAT, aucune tension dans les phrases, décharge. |
| `tests/variateur-ecran.mjs` | Suite `variateur-ecran` (navigateur, P21). Parties complètes, sain et en panne ; écrans identiques, attributs compris, jusqu'à la VAT du bus ; tension jamais donnée pendant l'exercice (textes, lecteur d'écran, zone d'annonce) ; « Mes erreurs », refaire avec un nouveau tirage, arrêt dans le doute non enregistré, sortie confirmée, téléphone. |
| `tests/automate.mjs` | Suite `automate` (Node, P20). 11 montages décrits à la main, avec et sans pièce ; sur les 24 possibles, un seul juste ; court-circuit jamais accepté ; textes comparés au calcul, une seule bonne réponse par question ; sécurité, module, hors ligne. |
| `tests/automate-ecran.mjs` | Suite `automate-ecran` (navigateur, P20). Les 4 étapes, voyants et phrases, tapis animé seulement s'il tourne, focus, court-circuit 24 V en erreur ordinaire (D15), « Mes erreurs », refaire sans XP, 320 px. |
| `tests/sauvegarde-migration.mjs` | Suite `migration`. **M1** (Node, faux stockage injecté dans `storage.demarrer`) : sauvegardes **réelles** (`tests/sauvegardes/`, écrites par les anciennes versions elles-mêmes) converties v1 → v4, v2 → v4, v1 → v2 → v4 et depuis l'ancien nom `dojo:v1`, avec XP, statistiques, insignes, erreurs à réviser, jours, profil et modules conservés ; instantané écrit en premier, identique octet pour octet ; instantané impossible (stockage plein, écriture coupée, relecture abîmée), migration interrompue puis reprise, conversion en erreur ou invalide, écriture abîmée (origine remise et vérifiée), stockage illisible ; corruption détectée (7 cas et un bit inversé à chaque position testée). **M2** (navigateur) : migration au lancement (modules convertis comme avant), copie affichée dans le Carnet, restauration manuelle avec confirmation explicite et liste des pertes, « Annuler », progression modifiée après la confirmation (restauration refusée, pertes recalculées sur la sauvegarde présente), copie corrompue refusée, stockage plein (bandeau « Progression protégée », rien d'écrit), « Tout effacer ». **M3** (Node) : écriture abîmée et remise en place impossible, puis lancements suivants (incident sans aucune écriture, confirmation, reprise), confirmation impossible, résumé et pertes sur des champs absents ou invalides, restauration refusée sans le jeton de la confirmation affichée, un seul point d'écriture dans le code source. **M4** (navigateur, espion sur chaque écriture) : la même panne de bout en bout jusqu'à la restauration ; pendant un arrêt protégé, séances, série en cours, cas de panne, insignes, profil, thème, export, import, « Tout effacer » et conversion des modules ne tentent aucune écriture |
| `tests/architecture.mjs` | Suite `architecture`. **A1** : aucun cycle dans les imports de `js/` (détecteur contrôlé sur l'ancien cycle), `annoncerMontee` retirée, les écrans (`quiz`, `panne`, `isolement`, `banc`) ne servent plus de source de données, chargeurs définis seulement dans `donnees.js`. **A2** : les modules de logique (liste de `jsconfig.json`) n'accèdent ni au DOM ni au stockage et n'importent que des modules de logique. **A3** : service de données avec un faux `fetch` (un chargement par fichier, catalogue, nouvel essai après échec, circuit inconnu). **A4** : dans l'app, chaque fichier de données lu une seule fois, 8 écrans affichés sans erreur, `#annonce` permanente (même nœud, hors de `#vue`) qui reçoit les verdicts. **A5, A6** (caractérisation, écrite avant la refonte 1.4 bis) : bandeaux « Objectif du jour atteint » et « Série protégée » (joker), annonce d'insigne, jamais deux fois ; export par la feuille de partage et annulation. **A7** : services (`storage`, `xp`, `recompenses`, `contenu`, `donnees`, `evenements`) sans DOM, imports transitifs compris. **A8** (Node, faux `localStorage`) : événements `joker`, `objectif-atteint`, `insignes`, `stockage:echec`, chacun émis une fois |
| `tests/securite.mjs` | Suite `securite` (lot 2 · 2.2). **S1** (Node) : 300 sauvegardes sans erreur critique, maîtrise identique à la référence d'avant l'étape (`tests/maitrise/reference.json`), évaluée sur un instantané figé des modules (`tests/maitrise/modules-figes.js`, chargé par `fige.mjs`) : un ajout de contenu ne la casse pas. **S2** (Node) : erreurs critiques, enregistrement et effacement, contrôle de la sauvegarde, maîtrise bloquée avant / « à revoir » après sans rien retirer, textes. **S3** : cas de panne, banc, isolement, questions et examen enregistrent l'erreur critique ; fiche du module et accueil |
| `tests/reussites.mjs` | Suite `reussites` (lot 2 · 2.3). **Q1** (Node) : sans réussite avec aide, maîtrise des 300 sauvegardes de référence inchangée. **Q2** (Node) : qualification (avec aide, autonome, différée, transfert), champs enregistrés, non-rétroactivité, contrôle de la sauvegarde, maîtrise (mise en pratique sans aide exigée, réussites antérieures conservées), textes, bilan ; une autre panne sans indice juste après → maîtrise. **Q2 bis** (Node) : D4, l'aide reçue sur une mise en pratique compte 24 h (même sur une tentative ratée), date de l'aide enregistrée et contrôlée, effet sur la maîtrise. **Q3** : banc avec indices → réussite avec aide (rapport, fiche du module) ; même panne sans indice juste après → encore avec aide (note au rapport), 25 h après → maîtrise ; transfert, réussite différée, mini-quiz du socle ; Carnet › Qualité des réussites. **Q4** (D2 bis) : aide notée dès l'indice affiché, même banc quitté sans débrief ; indices puis abandon ; indice sur une panne déjà travaillée (compteurs gardés, date avancée) ; guide du banc sans statistique ; date d'aide future ignorée (Q2 bis) |
| `tests/dimensions.mjs` | Suite `dimensions` (lot 2 · 2.1). **D1** (Node, vraies données) : les 4 dimensions de la directive, les 228 éléments des modules classés (règle et classement explicite), état par dimension en lecture seule, validation des modules indépendante. **D2** : Carnet › Par dimension, mêmes nombres que le calcul, classement présenté comme automatique et à valider |
| `tests/melange.mjs` | Suite `melange` (navigateur, D6). Mise en ligne simulée (une question de plus dans S01), ancien et nouveau JS mélangés dans tous les ordres : un module maîtrisé le reste, S02 ne se reverrouille pas (première visite avec le nouveau module seul : dès que la liste d'ajouts arrive) ; rien de donné à tort, rien d'écrit pour rien. |
| `tests/retour.mjs` | Suite `retour` (navigateur, P22). Barre du bas cachée pendant une séance ou un exercice, seulement là ; commencé, « Retour » et le geste « retour » demandent la même confirmation sur 10 écrans ; refusée, l'écran n'a pas bougé, même trois fois de suite avec le vrai retour de Chromium ; écran qui redirige (révision vide, ancien lien) : « Retour » ne tourne pas en rond ; rien à perdre : pas de demande. |
| `tests/debutant-batiment.mjs` | Suite `debutant-batiment` (navigateur, V1 présentable · 4). Un contrôle par constat d'`avocat-debutant` : « Séance suivante du module » et « Retour » après un rapport ; heure exacte et pratique pendant l'attente (D14) ; risque entier ; exemple guidé de la même question ; schéma ouvert en haut ; fiches avant et après une séance ; conseil d'installation ; banc du parcours en cours, position de l'interrupteur ; lexique des volumes ; « À découvrir » ; bilan de la logique câblée. |
| `tests/debutant-industrie.mjs` | Suite `debutant-industrie` (navigateur, V1 présentable · 4). Un contrôle par constat d'`avocat-debutant` : débrancher sans consigner refusé (D16) ; formules des fiches entières ; aucune distance HTA ; tan φ donné ; suite des cas dans le module ; ordre de la révision ; fin du parcours ; schémas (pôles, sectionneur et PE dessinés comme le courant) ; « Prédire » sans la réponse ; indices du banc selon l'état réel ; mots de l'industrie ; série du Carnet. |
| `tests/revision-jour.mjs` | Suite `revision-jour` (Node et navigateur, P25 et P26). Dose de 5 par jour, erreurs de sécurité d'abord, un seul exercice pratique ; carte de l'accueil et ligne « Ensuite » ; suite proposée au rapport ; choix Bâtiment, Industrie ou « Je ne sais pas encore » à la fin du socle, modifiable, sans rien verrouiller. |
| `tests/boutons.mjs` | Suite `boutons` (navigateur). **Aucun bouton mort** : 14 modules dans 9 états, sur la fiche et sur l'accueil, et tous les rapports de séance. Un bouton est mort s'il est recouvert ou sans effet, un lien s'il mène au même écran ou à un écran vide. Mise au point : `BOUTONS=fiches`, `BOUTONS_DETAIL=1`. |
| `tests/boutons-exercices.mjs` | Suite `boutons-exercices` (navigateur) : la même exploration sur les cas, les bancs, l'isolement, les dépannages, la logique câblée et les autres écrans. |
| `tests/simulation.mjs` | **Y1** : mention « Simulation pédagogique — ne vaut pas autorisation d'intervenir » (texte exact, une note, jamais une alerte ni une fenêtre, précision sur l'habilitation). **Y2** : visible une fois sur le banc (4 circuits, banc libre, guide), les cas de panne et la mesure d'isolement, avec sa précision sur chaque rapport ; absente des 8 écrans sans simulation ; discrète (≤ 48 px, ne recouvre ni la console ni « ? Guide du banc ») ; insignes « Première panne diagnostiquée » et « Consignateur » ; Carnet. **Y3** : annonce d'un insigne lue dans l'ordre titre, nom, note, avec des pauses |
| `tests/banc.mjs` | **I** : les pannes des 3 circuits du banc résolues au doigt dans l'interface : mesures, alertes de sécurité, pièce inutile, réarmement, rapport (avec risque et norme) ; chaque panne résolue en suivant seulement les indices, lectures en clair |
| `tests/garde-fous.mjs` | Suite `garde-fous` (Node, sans navigateur) : les hooks de Claude Code (`.claude/hooks/garde-fous.mjs`). **G1** : décisions (modifier `js/circuit.js`, pousser vers main, supprimer ou vider un test, retirer des `t.ok(` ou une suite de `tests/lancer.mjs`, commiter l'un d'eux : refusé ; remettre `js/circuit.js` en état : permis ; fusionner une pull request, changer les garde-fous ou `creerTesteur` : confirmation ; lecture des commandes avec enveloppes, sous-shells, `cd`, variables et `xargs` ; filet d'après commande ; le travail courant passe). **G2** : le vrai script, lancé comme le fait Claude Code, sur un dépôt Git temporaire (avant et après les commandes). **G3** : branchement dans `.claude/settings.json` (PreToolUse et PostToolUse). **G4** (audit du 6 décembre 2026) : jamais « validé » par Claude (statut `valide` ou ligne « Validé par : <nom> » refusés, le mot seul permis : « non validé par un formateur »), entrée existante de `data/*.json` modifiée : confirmation, identifiants figés jamais retirés (ni par Edit / Write, ni par le shell ou un script), « git add … && git commit » jugé sur ce qui serait commité (voir G6) ; décisions, shell, commit, filet et vrai script. **G5** (incident du 6 décembre 2026) : garde-fous actifs même si la session s'ouvre hors du dépôt : sonde `outils/sonde-garde-fous.mjs` toujours refusée (et qui dit « GARDE-FOUS INACTIFS » si elle s'exécute), activation `outils/activer-garde-fous.mjs <dossier de départ>` (hooks recopiés avec des chemins absolus, sans doublon, autres réglages gardés), vérifiée de bout en bout depuis un autre dossier. **G6** (seconde relecture) : validation déclarée dans le texte d'un `.json` ou dans une citation qui porte un nom, noms à initiale ou en minuscules dans un champ, valeur ajoutée en fin de liste dans une entrée existante (confirmation, sauf cibles d'un mémo), « git add … && git commit » jugé sur une copie de l'index où les ajouts sont rejoués (fichier nouveau refusé, renommage et autre fichier permis), filet qui voit les fichiers non suivis, sonde seulement quand node la lance, activation refusée depuis le dossier personnel. **G7** (troisième relecture et sa contre-relecture) : nom derrière un article, un titre ou une civilité (« la formatrice », « le tuteur », « le formateur référent », « le Dr », « notre formateur », « DUPONT Jean », « Le Gall ») compte, organisme dans une phrase (« validée par le Consuel », « par la NF C 15-100 », « par le fabricant Schneider Electric ») et « en attente », « non renseigné », « inconnu » ne comptent pas ; ligne écrite dans un `.json` par le shell ou un script ; dans `repare` d'un composant de banc, un élément nouveau passe, un élément existant demande confirmation ; commit `-am` (rejeu avec `git add -u`), `git add f && git commit f`, `cd`, `bash -c`, `git -C`, `xargs git add`, heredoc lu par `bash` (aussi par un tube), git add caché suivi d'un git add visible, `git mv` + `git add` : fichier nouveau qui déclare une validation refusé (`git mv`, `git rm`, `xargs git diff` ou « git add » cité dans un message de commit : passe) ; chemins accentués lus sans guillemets (`-z`) ; activation par un lien vers le dossier personnel refusée, par un lien vers le dépôt : rien à faire |
| `tests/outillage.mjs` | Suite `outillage` (Node). **O1** : sous-agents `.claude/agents/` (`relecteur-technique` en lecture seule, ne valide jamais rien ; `avocat-debutant` ne modifie jamais le dépôt). **O2** : tableau de bord `outils/tableau-de-bord.mjs` (comptes recomptés, informations manquantes tolérées, lecture seule, hook SessionStart) et `docs/etat.md` sans identifiant de commit écrit à la main. **O3** : lanceur parallèle (toutes les suites déclarées et rien qu'elles, journal dans l'ordre, échec et plantage d'une suite comptés, marche sous Node 18, même journal que la série selon `comparer.mjs`). **O4** : intégration continue (job « Tests automatisés » requis par la protection de `main`, déploiement après lui et depuis `main` seulement, un seul lancement des tests sans liste de suites, par le lanceur parallèle). **O5** : outils tiers de `.claude/OUTILS-TIERS.md` (garde-fous toujours branchés, hooks sans téléchargement : Ponytail à l'ouverture, à chaque message et à chaque sous-agent, sauf `avocat-debutant` et `relecteur-technique`, avec le rappel de priorité de `CLAUDE.md` et sans rien écrire dans le dossier personnel ; Graphify après une compaction, muet si graphify n'est pas installé ; `graphify-out/` ignoré par git et jamais publié). **O6** : bonnes pratiques BP1 à BP8, détaillées dans les skills `etape-lot` et `bilan-etape`, une seule ligne de renvoi dans CLAUDE.md. **O7** : délégation, fusion seulement après la fin de la revue de Sourcery. **O8** : V1 « bâtiment complet » (`outils/v1.mjs` : chaque critère et chaque manque nommé, résumé ; même état dans l'audit et le tableau de bord). **O9** : dossier de relecture (`outils/dossier-relecture.mjs` : tous les textes de S02 et S03 repris, module non pris en charge refusé). |
| `tests/symboles.mjs` | Suite `symboles` (Node, lot 5 · 5.1). Bibliothèque de symboles des schémas (`js/symboles.js`) : **Y1** catalogue (identifiants, familles, repères usage français et IEC 81346-2, bornes sur la grille de 10 pour 1 à 4 pôles, points douteux repris dans `docs/doutes-contenu.md`) ; **Y2** marquage des contacts cohérent avec leur dessin (1-2 / 5-6 ouverture, 3-4 / 7-8 fermeture, 95-96, A1-A2, U1-V1-W1) ; **Y3** rendu noir sur blanc, SVG bien formé, repère échappé, multipolaire, symbole inconnu refusé ; **Y4** couleur seulement sous la classe `couleur` et sur l'élément actif, trait épaissi sans elle ; **Y5** renvoi, table des contacts, folio à colonnes numérotées ; **Y6** planche publiée à jour, module typé, hors ligne, sans import ni DOM ; **Y7** symboles du bâtiment (plan, unifilaire du tableau, types AC et A, traits obliques du nombre de conducteurs, notes de sécurité) ; symbole retourné haut-bas autour du milieu de ses bornes, qui restent sur la grille |
| `tests/logique.mjs` | Suite `logique` (Node). **G1** schémas du bâtiment : tables de vérité, chemin et sens du courant, tension sans courant ; **G2** télérupteur (front montant), auto-maintien et arrêt prioritaire, temporisation à la chute ; **G3** commande sur le neutre, court-circuit, PE parcouru ou relié au neutre, battement ; **G4** module typé, hors ligne, sans DOM ; **G5** exercices : une seule prédiction juste calculée, verdicts attendus de « compléter », dessin de l'état |
| `tests/logique-ecran.mjs` | Suite `logique-ecran` (navigateur). **H1** accès (mode Schéma électrique, fiche H02) ; **H2** simple allumage en 4 étapes, erreur de sécurité dite en clair ; **H3** télérupteur et minuterie à l'écran, jamais « hors tension » ni « sans danger », schéma blanc en thème sombre |
| `tests/schemas.mjs` | Suite `schemas` (Node, lot 5 · 5.2). **Z1** moteur : point de jonction sur un T, un coude ou trois bouts réunis, croisement sans point ni liaison, équipotentielles, défauts (bout en l'air, segment en biais, borne ou potentiel non raccordé, segments superposés, conducteur vide, texte hors du cadre) ; **Z2** données : appareils de la bibliothèque, bornes sur la grille, aucun défaut, « en relecture » ; **Z3** chaque schéma électriquement juste (équipotentielles attendues, commande sur la phase, neutre direct à la lampe, PE à la seule borne de terre) ; **Z4** rendu noir sur blanc, couleur sur demande, élément actif, cartouche, identifiant et titre échappés ; **Z5** schémas publiés à jour, module typé, hors ligne, n'importe que `js/symboles.js` ; **Z6** unifilaire du tableau (chaque départ sous un divisionnaire, un 30 mA et l'AGCP ; plaque et lave-linge sous le type A ; chauffe-eau par le contacteur jour/nuit ; parafoudre derrière son disjoncteur ; calibres et câbles), plans (prises et éclairage séparés, va-et-vient par la boîte du point lumineux, murs, aucun repère imprimé), repères à la française |
| `tests/schemas-industrie.mjs` | Suite `schemas-industrie` (Node, lot 5 · 5.4). **I1** données (en relecture, bornes sur la grille, aucun défaut de dessin, noms « repère:borne » uniques, chaque contact avec sa bobine, repères à la française, † expliquée, commande en 24 V) ; **I2** équipotentielles attendues des 4 schémas ; **I0** le simulateur éprouvé (battement, court-circuit, court-circuit de passage) ; **I3** séquences simulées dans tous les ordres de basculement, états de passage compris : auto-maintien, arrêt prioritaire, surcharge, précoupure de Q1, verrouillages (jamais KM1 et KM2, ni étoile et triangle ensemble), S2 et S3 enfoncés ensemble, KM2 (étoile) avant KM1, puis triangle après la durée T, couplages du moteur, temporisations au travail et au repos ; **I4** verrouillage mécanique dessiné, schémas publiés à jour, hors ligne |
| `tests/charte.mjs` | Suite `charte` (Node). Charte « Étincelle » (`docs/charte-style.md`) : **C1** jetons des deux thèmes égaux à ceux de la charte ; **C2** contrastes calculés (WCAG 2.2) : chaque couple texte/fond ≥ 4,5:1, chaque repère d'état ≥ 3:1, fonds translucides composés sur leur surface ; **C3** Inter et Space Grotesk hébergées (woff2, licence OFL), aucune adresse extérieure, feuille et polices hors ligne (`sw.js`) |
| `tests/charte-page.mjs` | Suite `charte-page` (navigateur). Page interne « Charte » : **P1** deux thèmes, hors navigation, l'app entière sous la charte (`<html class="etincelle">`), titre jamais réécrit par un écran plus lent ; **P2** jetons rendus de chaque thème ; **P3** contraste mesuré sur le rendu (chaque texte sur son fond réel ≥ 4,5:1, 3:1 en grand), aucun texte sous 12 px ; **P4** composants : bouton tactile (48 px, relief, s'enfonce), vrais `<button>`, réponse aux 5 états (icône et mot) et intermédiaire (tilde), deux grands choix, étape faite, barre « circuit », feuille de correction (danger d'abord, « Refaire »), pastilles, carte d'accueil, polices, aucun emoji |
| `tests/charte-app.mjs` | Suite `charte-app` (navigateur). L'app sous la charte (étape 3) : **A1** accueil et séance, dans les deux thèmes du téléphone : fond, police et couleur du navigateur de la charte, seulement Inter et Space Grotesk, contraste mesuré sur le rendu, aucun texte sous 12 px ; **A2** annonce « Question N sur T » au lecteur d'écran ; **A3** erreur de sécurité (D10) : « Erreur de sécurité » d'abord, réponse marquée « Danger », « Refaire » en principal, l'erreur comptée, le nouvel essai sans effet (score, XP, suivi, série) ; **A4** erreur ordinaire « Pas encore. » sans « Refaire », bonne réponse « Bien vu. » et l'XP ; **A5** accueil de la maquette du porteur (logo, titre d'écran pour le lecteur d'écran seul, carte vedette sombre dans les deux thèmes, nœuds de « Ton parcours » nommés, parcours en toutes lettres, trait ambre de l'onglet actif) ; **A6** écrans intérieurs sans le logo, titres d'écran en Space Grotesk 26 px, aucun bleu de l'ancien thème sur 12 écrans, dans les deux thèmes |
| `tests/photos.mjs` | Suite `photos` (Node + navigateur). **P1** chaque photo : WebP de 50 Ko au plus, dans `FICHIERS` de `sw.js`, dessin remplacé montré par une question, crédit complet (auteur, licence et son lien, page Wikimedia Commons, retouche et partage sous la même licence), texte alternatif sans la réponse des questions qui la montrent, légende des couleurs tirée de la photo ; détecteur et cadenas gardent leur dessin. **P2** dans les deux thèmes : photo 800 × 500 dans l'emplacement 16:10 (fond #F0F0EC, rayon 18 px, bordure 2 px), texte alternatif, légende ; une question sans photo garde son dessin. **P3** page Crédits depuis le Carnet, chaque mention, liens dans un nouvel onglet, « Retour » au Carnet |
| `tests/mouvement-son.mjs` | Suite `mouvement-son` (navigateur ; faux AudioContext et faux vibreur, rien n'est joué). **M0** caractérisation du son d'avant l'étape 4 ; **M1** mouvement de la charte mesuré sur le rendu (écran, bonne réponse, tremblement ±4 px, feuille de correction, courant de la barre, étincelle de l'XP et score mis à jour en reconnaissance et en calcul, rien ne bloque un toucher) ; **M2** mouvement réduit : fondus de 100 ms seulement ; **M3** sons (erreur, erreur de sécurité et vibration, clic au toucher, fin de séance réussie ou ratée, son coupé : ni son ni vibration) ; **M4** réglage « Sons et vibrations » du Carnet relié à l'en-tête |
| `tests/identifiants.mjs` | Suite `identifiants` (Node). Identifiants des contenus figés (invariant 2) : **I1** instantané `tests/ids-figes.json` (11 catégories : questions, calculs, cas, circuits et pannes du banc, isolement, mémos, modules, insignes, appareils, registre) ; **I2** chaque identifiant figé existe encore ; **I3** tout identifiant actuel est dans l'instantané, aucun doublon |

**Intégration continue.** GitHub relance toutes les suites à chaque push sur `main` et sur chaque pull request, en parallèle
(`node tests/lancer-parallele.mjs`, un processus par cœur du runner : audit du 6 décembre 2026, B3), dans le seul job
« Tests automatisés », contrôle exigé par la protection de `main` (Ubuntu 24.04, Node 22, Playwright 1.63.0 figés dans
`.github/workflows/test.yml`, Chromium mis en cache) et bloque le déploiement en cas d'échec. La suite `outillage` (O4)
vérifie qu'un seul lancement, sans liste de suites, fait tourner toutes les suites déclarées. Changer de version de Playwright :
modifier `PLAYWRIGHT_VERSION` dans le workflow.

**Règles.**
- Lancer `npm run verifier` (ou `node tests/lancer.mjs <suite>`) avant de pousser : c'est plus rapide que d'attendre l'échec dans l'onglet Actions.
- Nouvelle fonction = nouvelle vérification dans la suite concernée.
- Un test qui échoue après une modification voulue (ex. : nouvelle question) se met à jour en même temps que le contenu, jamais en le supprimant.
- Pour les tests, un écran peut exposer son état (`sessionEnCours()`, `interventionEnCours()`) ou accepter un paramètre (`?panne=<id>` au banc). L'interface ne doit jamais en dépendre.

## Conventions (à donner à l'IA à chaque session)

- **Pas de framework, pas de npm, pas de build.** Modules ES natifs (`import`/`export`), chemins relatifs.
- **Contenu ≠ code.** Le contenu pédagogique va dans `data/*.json` (et dans `GENERATEURS` pour les calculs). Pas de cours textuel :
  tout contenu est un exercice, avec `domaines`, `risque` et `norme` (les tests refusent un élément sans).
- **Stockage.** Seul `storage.js` lit/écrit `localStorage` (exception : `secours.js`, les erreurs techniques, sur sa propre clé), via `lire()` et `modifier(e => …)`. Nouveau champ = l'ajouter dans `etatParDefaut()` **et** dans `controler()` (tous deux dans `sauvegarde.js`), sinon il sera retiré à l'import et au démarrage. Changement de format = incrémenter `VERSION` et compléter `migrer()` (v4 : suivi du dépannage ; un onglet resté sur une version antérieure passe alors en lecture seule au lieu d'effacer ce qu'il ne connaît pas).
- **Données et dépendances.** Les fichiers de `data/` se chargent par `donnees.js` (un seul chargement par fichier pour toute l'app), jamais en important un écran. Les modules de logique (liste de `jsconfig.json`) restent sans DOM ni stockage et n'importent que des modules de logique ; aucun cycle d'imports (suite `architecture`).
- **Services sans DOM.** `storage.js`, `xp.js`, `recompenses.js`, `contenu.js`, `donnees.js` et `evenements.js` n'affichent rien et n'importent aucun module d'affichage, même indirectement. Ils émettent des événements (`evenements.js` : `joker`, `objectif-atteint`, `insignes`, `stockage:echec`, `stockage:plus-recente`) ; l'interface s'y abonne au démarrage (`app.js` : `brancherAlertesStockage`, `brancherFelicitations`, `brancherAnnoncesInsignes`). L'export (partage, téléchargement) est dans `partage.js`. Seul `storage.js` touche à `localStorage`.
- **Sécurité d'affichage.** Tout texte injecté dans `innerHTML` passe par `esc()`.
- **Un écran = une fonction `render…({ vue, definirTitre, id, params })`**, branchée dans le `switch` de `app.js`.
- **Langue.** Interface en français, tutoiement. Noms de variables et fonctions en français.
- **Normes.** Repérage : l'app indique les deux (IEC 81346 `-QA1`, `-KF1`… et usage français `Q1`, `KM1`…). _Noter ici celui de ton référentiel._ Symboles : IEC 60617. Unités SI, virgule décimale dans les textes.
- **Cache GitHub Pages (10 min).** Juste après une mise en ligne, le téléphone peut mélanger anciens et nouveaux fichiers JS. Pour une nouvelle fonction partagée, préférer un nouveau fichier plutôt qu'ajouter un export à un fichier existant.
- **Mode hors ligne.** Tout nouveau fichier (JS, données, image, police) doit être ajouté à la liste `FICHIERS` de `sw.js` ; les tests le vérifient.
  Ne jamais modifier la ligne `const VERSION = 'dev';` : le déploiement la remplace par le commit publié.
- **Une fonctionnalité par demande à l'IA, un commit Git dès que ça marche.**

## Charte de style

**Référence : la charte « Étincelle »** (`docs/charte-style.md`, validée par le porteur le 2026-12-16) : tout nouvel écran la
suit. Jetons des deux thèmes, polices Inter et Space Grotesk dans `css/etincelle.css` ; contrastes vérifiés par la suite
`charte`. Elle remplace « Graphite » par étapes (plan de la charte, section 10) : jetons et polices, composants, séance et
accueil, puis le reste des écrans. Les schémas électriques n'en font pas partie (IEC 60617, IEC 81346, noir sur blanc).
Leur bibliothèque de symboles est `js/symboles.js` (planche : `docs/symboles/planche-symboles.svg`) : traits noirs de 1,5
sur fond blanc ; la couleur de l'interaction (bleu `#0057B8`) marque l'élément actif d'un schéma interactif, sous la classe `couleur`,
et se désactive (l'élément actif garde alors un trait de 3). Dans l'écran Logique câblée, le même bleu montre le courant (trait
plein avec chevrons dans son sens) ; un fil sous tension sans courant est en orange foncé `#C2410C` (contraste 5,2:1), en
tirets (décision du porteur, 2026-12-22) ; un halo ambre désigne l'appareil à manœuvrer. Planche : courant et tension y figurent.
Depuis l'étape 3, `<html class="etincelle">` : toute l'app prend les jetons, les deux polices et les couleurs de la charte
(`--mono` y vaut Inter en chiffres tabulaires ; seul `code` garde une chasse fixe). L'en-tête, les onglets, l'accueil et la
séance de reconnaissance sont repris en détail (suite `charte-app`). L'accueil suit la maquette du porteur du 2026-12-16
(carte vedette sombre, « Ton parcours » en circuit, carte du banc ; charte, section 5) ; depuis, les autres écrans prennent
le même style : un seul accent (l'ambre : plus de bleu ni de couleur par parcours), titres d'écran en Space Grotesk 26 px,
écrans intérieurs avec « Retour » sans le logo (suite `charte-app`, A5 et A6).
Étape 4 : le mouvement et le son de la charte (sections 7 et 8 ; `js/mouvement.js`, `js/sons.js`, suite `mouvement-son`) :
écran en fondu et 8 px, bonne réponse qui se remplit, erreur qui tremble, feuille de correction qui glisse, « courant » qui
avance sur la barre, étincelle de l'XP vers le score ; en mouvement réduit, seulement des fondus de 100 ms.
Photos du matériel (section 6 ; `js/photos.js`, `js/credits.js`, suite `photos`) : 7 photos de Wikimedia Commons sous
licence libre remplacent à l'affichage leur dessin `mat-*.svg` (les données gardent le chemin du dessin : retirer une
entrée de `PHOTOS` remet le dessin). Recadrées en 16:10, marquages qui donneraient la réponse et logos masqués par une
pastille neutre ; crédits dans l'écran Crédits du Carnet.

### Charte « Graphite » (ancienne : mise en page des écrans pas encore repris en détail)

Sobre, élégante, « haut de gamme technique » : noir profond, surfaces graphite, très peu de couleur.

- **Fond et surfaces** : noir `#000` (économe sur OLED), cartes `--surface` `#111113`, boutons `--surface-2`, filets d'un pixel
  (`--filet`, blanc à 8 %). Thème **clair** pour le plein soleil (identifiant `porcelaine`, gardé pour la compatibilité des sauvegardes).
- **Typographie** : Archivo (grotesque grasse, interlettrage serré) pour tout le texte ; JetBrains Mono pour les mesures, les unités
  et l'afficheur. Grands titres et grands chiffres en **dégradé métallique** (`--metal`). Passer tout texte de contenu par `typo()`.
- **La couleur porte un sens, jamais une décoration** :
  - états : `--juste` vert, `--faux` rouge, `--attention` ambre ; action principale = pastille claire, texte noir ;
  - identité des modes : une **lueur de couleur** dans le coin de chaque carte (turquoise Banc, rouge Cas de panne, bleu Calculs, ambre Reconnaissance) ;
  - domaines : **repères de gaine** aux couleurs réelles des conducteurs.
- **Formes** : cartes à grands rayons (22 px), boutons 14 px, en-tête et onglets translucides (flou d'arrière-plan).
- **Lisibilité en atelier** : aucun texte sous 12 px (13 px pour les aides de calcul), tests à l'appui ; thème **Auto** par défaut,
  qui suit le réglage clair / sombre du téléphone, avec choix manuel Auto / Sombre / Clair dans le Carnet.
- **Ergonomie** : lecture en haut, actions dans la zone du pouce (`.pousse-bas`) ; « Suivant » collé au-dessus des onglets (`.action-collee`) ;
  cibles d'au moins 44 px.
- **Sobriété** : aucune animation en boucle, animations ≤ 180 ms sur `transform` / `opacity` (sauf le balayage de l'aiguille, une fois) ;
  `prefers-reduced-motion` respecté.
- **Contrastes** vérifiés WCAG : AA minimum partout, AAA pour le texte principal, dans les deux thèmes.

## Hors connexion et mises à jour (`sw.js`, `js/mise-a-jour.js`)

- **En production : « cache d'abord ».** Chaque fichier est servi depuis le cache du téléphone, sans attendre le réseau :
  l'app s'ouvre en une fraction de seconde, même en sous-sol, quand le réseau affiche des barres mais ne répond pas
  (mesuré : environ 0,1 s, contre 15,4 s avec l'ancienne stratégie « réseau d'abord », pour un réseau à 8 s par requête).
- **Mises à jour atomiques.** Le déploiement injecte le commit dans `VERSION` : à chaque mise en ligne, le téléphone télécharge
  **tous** les fichiers d'un bloc dans un cache neuf (tout ou rien), en arrière-plan. La nouvelle version attend : un bandeau
  « Nouvelle version prête · Recharger » la propose, sans jamais couper une séance ; sinon elle s'applique au prochain lancement
  à froid. Jamais de mélange d'anciens et de nouveaux fichiers. L'ancien cache est supprimé à l'activation.
- **En développement** (`VERSION = 'dev'`, serveur local) : « réseau d'abord », pour voir ses modifications aussitôt.
- La toute première ouverture demande du réseau (rien n'est encore en cache).

## Parcours guidé (`js/parcours.js`)

- **Premier lancement** (ni profil ni progression) : écran « Où en es-tu ? » à 3 choix, enregistré dans `profil`
  (`debutant`, `formation`, `confirme`), modifiable dans le Carnet. Un utilisateur qui a déjà joué n'y est jamais renvoyé.
- **« Ta prochaine séance »**, en tête de l'accueil : la première étape du parcours pas encore acquise.

  | Profil | Parcours (R = Reconnaissance, C = Calculs, P = Cas de panne, B = Banc, T = positionnement) | Ordre des modes |
  |---|---|---|
  | Débutant | R1 → C1 → P1 → B → R2 → C2 → P2 → R3 → C3 → P3 | Reconnaissance, Schéma, Calculs, Cas, Banc, Isolement, Dépannage, Examen blanc |
  | En formation | R1 → C1 → R2 → C2 → P1 → B → P2 → R3 → C3 → P3 | idem |
  | Confirmé | T → B → P2 → C2 → P3 → C3 → R3 → … | Banc, Dépannage, Isolement, Cas, Schéma, Calculs, Reconnaissance, Examen blanc |

  **Validation d'un niveau** (`validation.js`, seuils dans `seuils.js`) :
  - Reconnaissance et Calculs : tout le contenu du niveau vu au moins une fois (une réponse, même « Je ne sais pas
    encore », en séance, en révision ou à l'examen) **et** au moins 80 % sur 2 séances complètes du niveau (10 questions,
    tous domaines, hors révision) espacées d'au moins 24 h. Les séances tirent d'abord les questions jamais vues, puis
    les erreurs à réviser, puis le reste.
  - Cas de panne : au moins la moitié des cas du niveau réussis sans faute, sur au moins 2 jours différents.
  - Banc : au moins 3 pannes différentes réparées sans alerte de sécurité (indices compris).
  - Ce qui manque est affiché partout : cartes de niveau, « Ta prochaine séance », rapport de séance, liste des cas,
    rapport du banc (« 18/26 questions vues · 1 séance réussie sur 2 »). Le tampon « Niveau validé » n'apparaît que sur
    la séance qui fait basculer le niveau.
  - Le test de positionnement fixe le **point de départ** (étapes sautées, mentions levées) mais ne valide aucun niveau.
  - **Migration v1 → v2** (`storage.migrer`) : ce qui était validé avec l'ancienne règle (un 8/10, un cas réussi, une
    panne réparée, le positionnement) reste acquis (`acquisAncienneRegle`), marqué « ancienne règle » avec ce qui manque
    pour la nouvelle. Aucune réponse n'est perdue : elles comptent toutes pour « vu ».
- **Déblocage souple, jamais de verrou.** Niveaux II et III, domaine HTA, et le Banc pour un débutant portent une mention
  « Conseillé après… » tant que le niveau précédent n'est pas acquis ; ils restent ouvrables d'un toucher.
- **Test de positionnement** (12 questions, 4 par niveau : 2 reconnaissances, 1 calcul en QCM, 1 situation de cas de panne ;
  sans XP). Un niveau est atteint à 3/4, chaque niveau exigeant les précédents. **Chaque mode n'est placé que par ses
  propres questions** (`resultatPositionnement`) : réussir les symboles ne place ni les calculs ni les cas. Un ancien
  résultat (reconnaissance seule) ne place que la reconnaissance. Il fixe le point de départ, sans valider de niveau.
  Proposé en premier aux confirmés.

## Normes et audit d'intégrité (`js/normes.js`, `outils/audit.mjs`)

- Chaque référence est complétée de l'édition de la norme (« NF C 18-510:2012+A1:2020 »). Ajouter une norme = une ligne
  dans `EDITIONS` ; l'audit refuse toute norme citée sans édition.
- **Règle de citation** : les paragraphes de la NF C 15-100 suivent son édition 2002 (433 surcharges, 434 courts-circuits,
  523 courants admissibles, 525 chute de tension, 531 différentiels, 535 sélectivité, 542 prises de terre, 771 locaux
  d'habitation) ; la protection contre les chocs électriques (schémas TT, TN, IT, différentiel 30 mA) se cite dans
  l'IEC 60364-4-41:2005, § 411.x.
- `node outils/audit.mjs` : **audit d'intégrité normatif et technique** de tout le contenu (nombre d'éléments et de
  contrôles à jour dans son rapport), écrit `docs/audit-conformite.md` et sort en erreur à la moindre anomalie. Il contrôle les normes et
  leurs éditions, 200 tirages de chaque calcul (valeur retrouvée dans le calcul posé, erreurs typiques distinctes), les
  seuils d'isolement (IEC 60364-6), la présence des blocs « Le risque, en vrai » et « Le piège en armoire », et la
  structure (une seule bonne démarche, embranchements, pannes réparables, démarches cohérentes avec le circuit).
  La suite `unitaires` l'exécute : la CI bloque tout envoi qui le casse.
- **V1 « bâtiment complet »** (`outils/v1.mjs`, porteur, 2026-12-11) : pour les 10 modules du socle et de l'habitat, au
  moins 8 questions de reconnaissance, 2 dépannages (cas de panne ou banc) dont un de niveau I ou II, et une fiche mémo.
  L'audit en donne le tableau (section « V1 · bâtiment complet », signalée sans bloquer) ; le tableau de bord, le résumé.

## Domaines techniques (`js/domaines.js`)

En plus des 3 niveaux, chaque exercice porte un tableau `domaines` (le premier est le domaine principal). Le filtre est proposé
sur l'écran de choix du niveau (Reconnaissance, Calculs) et sur la liste des Cas de panne ; un niveau vide pour le domaine choisi est grisé.

| id | Domaine | Contenu | Repère couleur |
|---|---|---|---|
| `tbt-cc` | TBT & courant continu | circuits de commande, alimentations 24 V DC, capteurs, automatismes | bleu foncé (NF EN 60204-1 : commande en courant continu) |
| `mono-bt` | Monophasé & basse tension | circuits terminaux, éclairage, prises, protection des personnes | brun + bleu clair (phase + neutre) |
| `tri` | Triphasé & puissance | départs moteurs, transformateurs, couplages, réactif | brun, noir, gris (L1, L2, L3) |
| `securite` | Sécurité & habilitations | consignation, VAT, risques électriques, NF C 18-510 | vert-jaune (PE) |
| `hta` | Haute tension · postes | cellules HTA, protections de transformateur, sélectivité (niveau expert) | rouge (danger) |

**Couverture au 6 décembre 2026** (éléments par niveau I / II / III ; un élément peut compter dans plusieurs domaines ;
les comptes à jour sont donnés par `node outils/tableau-de-bord.mjs` et `docs/audit-conformite.md`) :

| Domaine | Reconnaissance (86) | Calculs (37 générateurs) | Cas de panne (30) |
|---|---|---|---|
| TBT & CC | 8 / 12 / 2 | 3 / 1 / 1 | 1 / 2 / 2 |
| Monophasé & BT | 12 / 19 / 3 | 4 / 6 / 3 | 4 / 5 / 3 |
| Triphasé & puissance | 6 / 11 / 7 | 1 / 10 / 9 | 2 / 3 / 6 |
| Sécurité & habilitations | 9 / 17 / 6 | 1 / 6 / 1 | 5 / 7 / 6 |
| HTA · postes | 1 / 3 / 3 | 1 / 2 / 2 | 1 / 1 / 2 |

Aucune case vide : chaque domaine se travaille à chaque niveau, dans chaque mode.

- Une séance filtrée peut compter moins de 10 questions (Reconnaissance) ; les Calculs restent à 10, les générateurs du domaine étant repris à tour de rôle.
- Les records par niveau ne comptent que les séances « tous domaines ». Le bonus sans faute exige au moins 5 questions.

## Pédagogie : un tuteur de terrain, pas un manuel

- **Pas de chrono.** Le score ne dépend que de la justesse : on prend le temps de poser son raisonnement.
- **Trois niveaux** (`js/difficulte.js`) : I Fondations (+10 XP), II Pratique courante (+15 XP), III Cas complexes et
  subtilités normatives (+20 XP). À partir de 80 % de bonnes réponses, le rapport propose le niveau supérieur (s'il existe dans le domaine).
- **Une erreur = une leçon de terrain.** La correction affiche, selon le mode :
  - le **pourquoi** : pourquoi la réponse choisie est fausse (`pourquoiPas`), le diagnostic de l'erreur de calcul (√3 oublié,
    aller-retour, W/kW…), l'explication physique, le calcul posé ;
  - le **piège en armoire** : ce qui trompe vraiment sur le terrain ;
  - **« le risque, en vrai »** (`risque`) : ce que l'erreur coûte à un humain (électrisation, arc, brûlure) ou à la machine
    (bobinage grillé, démarrage intempestif, appareil qui explose) ;
  - la **référence normative** (`norme`) : NF C 15-100, NF C 18-510, NF EN 60204-1, IEC 60947…
  **Correction en deux temps** (`js/tuteur.js`) : d'emblée, l'essentiel (la bonne réponse, une phrase
  de pourquoi, « Le risque, en vrai »), en phrases entières, le risque jamais résumé (D14) ; le reste (explication complète, calcul posé,
  piège, repérage, norme, remède) sous « En savoir plus ». Les tests vérifient sa longueur sur tout le contenu.
  Une bonne réponse garde tout replié.

## Format d'une question de reconnaissance (`data/reconnaissance.json`)

```json
{
  "id": "mat-contacteur",
  "niveau": 1,
  "type": "materiel",
  "image": "img/reco/mat-contacteur.svg",
  "question": "Quel est ce matériel ?",
  "nom": "Contacteur tripolaire",
  "reperage": "-QA en IEC 81346 ; KM en usage français…",
  "role": "Établit et coupe à distance…",
  "faux": ["Relais thermique", "Disjoncteur moteur", "Sectionneur porte-fusibles"],
  "pourquoiPas": {
    "Relais thermique": "Le relais thermique porte une molette de réglage et un bouton RESET…",
    "Disjoncteur moteur": "…",
    "Sectionneur porte-fusibles": "…"
  },
  "explication": "Trois pôles de puissance, une bobine A1-A2 et un contact 13-14 : la signature d'un contacteur.",
  "domaines": ["tri"],
  "norme": "IEC 60947-4-1",
  "risque": "Un contacteur n'est pas un organe de séparation : ses contacts peuvent se souder…"
}
```

- `type` : `symbole` ou `materiel`. `faux` : exactement 3 réponses, toutes différentes de `nom`.
- `pourquoiPas` : une phrase par mauvaise réponse (mêmes textes que dans `faux`), affichée si on la choisit.
- `explication` : comment reconnaître, ce qu'il faut retenir. Une même image peut servir à plusieurs questions (repérage des bornes, réglage…).
- `domaines` : un ou plusieurs ids de domaine (voir « Domaines techniques »). `risque` : ce que l'erreur coûte, à l'humain ou à la machine.
  `norme` : la référence, courte (« NF EN 60204-1 (§ 10.3) »).
- Viser au moins 10 questions par niveau (une séance = 10 questions du niveau choisi, moins si un domaine en compte peu).

## Règles d'écriture des exercices (Reconnaissance et Cas de panne)

- **Pas de biais de longueur** : toutes les propositions d'une question ont la même longueur, le même niveau de détail et la même rigueur
  (la plus longue ≤ 1,45 × la plus courte). La bonne réponse ne doit pas être plus souvent la plus longue que le hasard (≤ 35 %). Les tests le vérifient.
- **Des fausses pistes crédibles** : des erreurs qu'un technicien fait vraiment (23-24 au lieu de 13-14, différentiel AC au lieu de B,
  vérifier 0 V sur L1-L2-L3 au lieu du bus continu…), jamais des énormités.
- **Des images muettes** : aucun repère de borne, calibre ni marquage écrit sur les illustrations (sauf ce qui fait partie du symbole IEC,
  comme « M 3~ »). Si la question porte sur un marquage, il est cité dans le texte de la question.
- `image` : SVG ou photo (`.jpg`/`.webp`, max ~200 Ko). Les visuels `mat-*.svg` sont des illustrations simplifiées : les remplacer par tes propres photos d'armoire (atelier, stage) dès que possible, en gardant le même champ `image`.
- Une séance tire 10 questions au hasard parmi celles du niveau (et du domaine) choisis.

## Format d'un cas de panne (`data/pannes.json`)

```json
{
  "id": "moteur-grogne",
  "niveau": 2,
  "domaines": ["tri"],
  "titre": "Le moteur grogne et ne démarre pas",
  "contexte": "Bon d'intervention : machine, symptômes signalés…",
  "etapes": [
    {
      "situation": "Ce que tu constates à cette étape.",
      "question": "Ta première action ?",
      "choix": [
        { "texte": "Consigner le départ moteur", "verdict": "bon", "explication": "Pourquoi c'est la bonne démarche." },
        { "texte": "Réarmer et relancer", "verdict": "mauvais", "explication": "Pourquoi ce n'est pas ça." },
        { "texte": "Surrégler le relais thermique", "verdict": "danger", "explication": "Pourquoi c'est dangereux." }
      ]
    }
  ],
  "conclusion": { "cause": "…", "remede": "…", "lecon": "…", "piege": "…", "risque": "…", "norme": "…" }
}
```

**Embranchements (niveau III).** Une étape peut porter `"id"` et `"branche": true` (hors du chemin normal) ; un choix
peut porter `"vers": "<id d'étape>"` et `"consequence": { "texte": "…", "minutes": 240 }`. Le choix s'applique quel que
soit son verdict : la machine change d'état (carter brûlant, moteur grillé…), on ne le rattrape pas, et le rapport
liste « Ce que tes choix ont coûté » avec les heures d'arrêt. Dans une étape « branche », la bonne démarche rejoint
le chemin normal par `vers`. Exemples : `pompe-thermique-rearme`, `tgbt-reenclenchement`.

- `verdict` : `bon` (on passe à l'étape suivante), `acceptable` (on passe, avec une remarque), `mauvais` ou `danger`
  (on lit l'explication, puis on choisit autre chose ; `danger` compte une alerte sécurité). Une seule réponse `bon` par étape.
- L'ordre des choix est mélangé à l'affichage. XP : niveau × étapes réussies du premier coup, + 20 si intervention sans faute.

## Scénario de dépannage en 7 étapes (`js/depannage.js`, `js/depannage-ecran.js`, `data/depannage.json`, lot 4)

Écran `#/entrainement/depannage` (8e mode de l'accueil, lot 4 · 4.3) : liste des scénarios par niveau, puis
`?s=<id>` pour une intervention ; l'écran affiche les retours du moteur et le rapport. Le rapport est enregistré (lot 4 ·
4.4, `docs/decisions.md` › D8) : XP (30, plus 20 sans erreur ni contrôle inutile, rien sur un échec), suivi
`stats.depannage` (révision espacée, erreur critique sur un geste dangereux), statut « Réussi » ou « Fait » dans la liste,
mémo après un échec, ligne au Carnet, dimension « Diagnostic » ; un dépannage réussi met son module en pratique (S05,
I02, rattachés par `depannage` dans `js/modules-donnees.js` et des ajouts D6). Deux scénarios en 7 étapes (niveaux I et II) et l'exercice du variateur, en relecture, clés `depannage:<id>` au registre,
vérifiés par l'audit (format, normes, risque, piège, domaines). Un scénario : `id`, `niveau`, `domaines`, `titre`,
`symptome` ; `risques` (`texte`, `reel`, `pourquoi` ; au moins un vrai et un faux) ; `hypotheses` (`id`, `texte`,
`plausible`, `pourquoi` ; au moins 3) ; `controles` (`id`, `texte`, `minutes`, `etat` : `consigne`, `service` ou `libre`,
`resultat`, `elimine` : hypothèses écartées, `confirme` : prouve la cause, ou `danger` : geste refusé et compté) ;
`cause` (une hypothèse plausible) ; `conclusion` complète comme un cas de panne. `verifierScenario()` liste ce qui ne va
pas (dont : un contrôle ne doit jamais écarter la cause, et la cause doit pouvoir se prouver). `jouer(scenario, etat,
action)` renvoie une copie de l'état et le retour à afficher ; `rapport()` dit si l'intervention est réussie (règles :
`docs/decisions.md` › D7).

**Exercice du variateur** (`"type": "variateur"`, `js/variateur.js`, `js/variateur-ecran.js`, P21) : même fichier, même mode,
même suivi (XP, « Mes erreurs », I02), mais des gestes libres au lieu des 7 étapes. Champs : `id`, `niveau`, `domaines`, `titre`,
`symptome`, et une `conclusion` complète avec, en plus, `causeDefaillante` (décharge en panne) et `savoirPlus` (liste). L'état de
l'appareil et la durée de l'étiquette sont tirés à chaque partie : ni les données ni l'écran ne doivent l'annoncer (règles :
`docs/decisions.md` › D13).

## Calculs Flash (`js/calcul.js`)

Chaque générateur de `GENERATEURS` a un `id`, un `niveau` (1 à 3), un `titre`, des `domaines`, un `risque`, une `norme`
(facultative) et une fonction `creer()` qui renvoie
`{ enonce, aide?, unite, reponse, tolerance?, solution, explication, piege, erreurs, donnees }` (ou `{ enonce, choix, reponse, … }` pour un QCM).
`tolerance` (facultatif, relative) remplace les ±2 % par défaut : ex. 0,004 pour lire une tension au volt près.
Priorité aux **valeurs attendues** utiles sur le terrain (tension à lire au récepteur, charge d'un moteur d'après la pince et la plaque,
déséquilibre entre phases) plutôt qu'aux exercices de manuel.
`erreurs` liste les erreurs types : `[{ valeur, message }]` ; si la réponse tombe à ±2 % d'une valeur, son message s'affiche.
`diagnostiquer()` détecte aussi les erreurs d'unité (×1 000), de virgule (×10) et de √3.
Ajouter un type de calcul = ajouter un objet dans ce tableau, et sa valeur attendue dans le test A (`tests/non-regression.mjs`).
Une séance = 10 calculs répartis entre les générateurs du niveau (et du domaine) choisis.

## Banc de mesure (`js/banc.js`, `js/circuit.js`, `data/banc-depart-moteur.json`)

**Quatrième circuit : tableau d'un logement** (`data/banc-tableau-logement.json`, logique dans `js/banc-logement.js`, isolée
de l'interface : l'essai et les voyants renvoient des données). AGCP, différentiel 30 mA, éclairage du séjour (1,5 mm², 16 A),
prises de la chambre (2,5 mm², 20 A) et radiateur. Trois pannes en relecture : interrupteur hors service, neutre de prise
desserré, radiateur en défaut d'isolement (le différentiel redéclenche au réarmement). Points de mesure posés sur le schéma.

Trois circuits : un départ moteur direct (Q1 porte-fusibles aM, KM1, F2, M1 ; commande 230 V par T1, pupitre Marche / Arrêt
distant), un démarrage étoile-triangle et un éclairage de couloir par télérupteur (voir « Trois circuits » plus bas).
Une panne cachée est tirée au sort parmi celles du fichier (jamais deux fois de suite). L'élève mesure, consigne, contrôle
et remplace ; chaque geste avance une **horloge d'intervention simulée** (pas de chronomètre réel). Le rapport compare
son temps à celui d'un technicien confirmé, liste les alertes sécurité et les pièces changées pour rien, puis explique
la cause, la démarche d'un pro et le piège du cas.

- **Les lectures sont calculées, pas écrites à la main** : `circuit.js` résout le circuit dans l'état du moment
  (contacts ouverts ou fermés, Marche maintenu, panne). Un conducteur « en l'air » affiche une tension fantôme
  (fraction de `fantomes[nœud].couplage`) au multimètre classique, avec un afficheur instable ; en LoZ, elle disparaît.
- **Gestes dangereux** (alerte sécurité + temps perdu) : ohmmètre sans consigner, ohmmètre sur l'amont de Q1,
  retirer un fusible ou démonter une pièce sous tension, 3e essai sur un moteur bloqué.
- **Mission en une ligne** en tête d'écran (« trouver la pièce en panne, la remplacer, faire redémarrer le moteur ») et
  panneau repliable **« Comment ça marche ? »** : la démarche en 4 étapes (mesurer sous tension en suivant le courant,
  consigner, confirmer en Ω ou contrôler le fusible puis remplacer, déconsigner et essayer).
- **Bouton « Indice »** (console) : donne l'étape suivante de la démarche de référence de la panne (`pistes`), avec son
  pourquoi. Pour une mesure, il règle la fonction et place les deux pointes ; pour un geste, il ouvre Actions et
  surligne le bouton (`data-suggere`), en présélectionnant le fusible ou la pièce. Une étape déjà faite par l'élève
  est sautée ; un indice n'est compté qu'une fois par étape.
- **Lectures en clair** sous l'afficheur : « ≈ 230 V : la tension arrive bien entre ces deux points », « 0 V : pas de
  tension », « OL : circuit ouvert », « l'afficheur hésite : refais en LoZ », « l'amont reste sous tension, même consigné ».
- **Pannes graduées** (`niveau` 1 à 3 dans le JSON) : la panne cachée est tirée au niveau du premier palier pas encore
  franchi (`pannesCandidates` dans `js/parcours.js`) : niveau I (FU1, bobine) puis II (95-96, fusible L2) puis III (câble
  du pupitre), puis tirage libre. Un palier est franchi par une panne **réparée sans alerte de sécurité, indices compris** ;
  c'est aussi ce qui valide l'étape Banc du parcours. Le « sans faute » reste un bonus XP.
- **XP** : 50 si réparé, − 10 par pièce inutile, − 15 par alerte sécurité, − 5 par indice (minimum 10), + 20 si sans faute
  (aucune alerte, aucune pièce inutile, aucun indice, temps ≤ 1,3 × la référence). Le rapport affiche les indices utilisés.
- **Ajouter une panne** : un objet dans `pannes` : `{ id, symptome, ouvre: [éléments coupés], relaisDeclenche?,
  reference (minutes), domaines, cause, methode, piege, risque, norme, pistes }`. Elle doit être réparable par un élément de `composants[].repare`.
  `pistes` = la démarche de référence, une étape par objet, chacune avec un `pourquoi` : `{ mesure: [fonction, rouge, noir] }`,
  `{ consigner: true }`, `{ controle: 'fu1' | 'fu-l2' }`, `{ remplacer: id }`, `{ deconsigner: true }`, `{ collegue: true }`,
  `{ rearmer: true }`, `{ essai: true }`. Le test **I** vérifie que chaque panne se résout en suivant seulement les indices, sans alerte.
- `#/entrainement/banc?panne=<id>` force une panne précise (tests).
- **Trois circuits** (`js/banc-profils.js`, sélecteur en tête du banc, `?circuit=eclairage`) : le départ moteur direct
  et l'**éclairage de couloir par télérupteur** (`data/banc-eclairage.json`, schéma `img/banc/eclairage.svg`) : Q1
  bipolaire, poussoirs S1 et S3 (25 m), télérupteur KL, boîte de dérivation, lampes H1 et H2. Cinq pannes graduées :
  lampe H2 (I), bobine du télérupteur (I), câble vers S3 (II), neutre coupé dans la boîte (II, neutre des lampes à
  230 V), contact du télérupteur brûlé (III, même symptôme que le neutre coupé : c'est la mesure du retour lampes qui
  tranche). Un profil de circuit fournit les textes, les voyants, la pince, les pièces à contrôler hors circuit et ce
  qui se passe à l'essai ; multimètre, consignation, indices et rapport sont communs. Nouveau type de piste : `{ appui: true }`.
- **Démarrage étoile-triangle** (`data/banc-etoile-triangle.json`, schéma `img/banc/etoile-triangle.svg`, `?circuit=etoile-triangle`) :
  KM1 ligne, KM3 étoile, KM2 triangle (en amont de F2, qui voit le courant d'enroulement), temporisateur KT (55-56 repos,
  67-68 travail), verrouillages croisés NF. Quatre pannes : fil de maintien KM1 13-14 coupé (I : le moteur ne tourne que
  bouton appuyé), temporisateur hors service (II : reste en étoile), enroulement V déséquilibré (II : 0,54 Ω au lieu de
  0,62 Ω, courants de ligne 24 / 31 / 31 A à la pince, F2 déclenche), contacteur étoile KM3 collé (III : KM2 bloqué par
  le NF de KM3, couplage étoile au-delà de la temporisation, F2 déclenche).
  Deux types de pannes s'ajoutent à `ouvre` : `resistances` (`{ élément: Ω }`, une résistance modifiée) et `soudes`
  (contacteurs aux pôles collés, une commande logique toujours fermée). Nouveau type de piste : `{ pince: n }` (index de la
  pince à lire, l'indice ouvre l'onglet Pince).
- **Sous le pouce** : la console d'instruments (onglets Multimètre / Pince / Actions, V~ / LoZ / Ω, pointe rouge et COM,
  afficheur et « Mesurer » côte à côte) est fixée au-dessus des onglets ; le contenu (symptôme, bon d'intervention, état
  de l'armoire, schéma, résultat, journal) défile au-dessus. Le bon d'intervention se replie au premier geste.
  L'appareil **arrive replié** en une barre « Appareil de mesure » toujours visible (dernière mesure affichée, bouton
  « Indice » à côté) : la toucher le déplie ou le replie ; « Indice » le déplie de lui-même.
- **Guide « Première intervention »** (`js/tutoriel-banc.js`, logique pure) : au tout premier passage au banc, quel
  que soit le point d'entrée (onglet, accueil, bloc, `?circuit=`), sauf lien direct vers une panne (`?panne=`) et banc
  libre ; ou à tout moment par un bouton **« ? Guide du banc »** (`?tuto=1`, attribut `data-guide`). Il y en a un en
  tête du banc, un dans la barre de l'appareil de mesure à côté d'« Indice » (toujours sous le pouce, même appareil
  déplié), un dans la fiche du guide (« Recommencer »), et un sur le rapport d'intervention. Après le guide, « Quitter »
  et « Ma première vraie panne » ramènent au circuit que l'apprenti avait choisi. Un cas de démonstration
  toujours identique, le câble du pupitre coupé, joué en 4 étapes et 10 gestes : 1. lire le symptôme du bon
  d'intervention ; 2. poser les pointes (rouge sur le point testé, COM sur le 0 V) en armoire, puis au pupitre ;
  3. V~ ou LoZ : 91 V qui hésitent, la LoZ les fait tomber à 0 V (tension fantôme) ; 4. localiser le câble, consigner,
  confirmer à l'ohmmètre (OL), remplacer, déconsigner, essai. La fiche du guide est en tête de la console, sous le pouce,
  avec la progression en 4 segments ; ce qu'il faut toucher est **mis en surbrillance** (`.tuto-cible`) et l'onglet
  utile s'ouvre de lui-même. Un écart est rattrapé (« déconsigne d'abord », « consigne d'abord »). La fin rappelle les
  4 réflexes et lance « Ma première vraie panne ». La démonstration ne compte ni en statistiques ni en XP ; elle est
  mémorisée dans `preferences.tutoBanc` (un apprenti qui avait fait l'ancienne visite, `visiteBanc`, n'y est pas forcé).
- **Volets en accordéon** : « Comment ça marche ? », le bon d'intervention et le schéma de l'armoire sont des
  `<details name="volets-banc">` : un seul ouvert à la fois. Le symptôme signalé reste affiché en une ligne.
- **Aides du multimètre** : sous chaque fonction, une légende (V~ « Tension ? », V~ LoZ « Anti-fantôme »,
  Ω « Hors tension ») ; sous le sélecteur, l'aide de la fonction choisie (`#aide-fonction`, reliée par
  `aria-describedby`), qui passe en alerte si Ω est choisi départ non consigné. Un geste dangereux à la mesure est
  rappelé dans la console même.
- **Appareil mémorisé** : replié à la toute première intervention, il garde ensuite l'état choisi
  (`preferences.consoleBanc`) : laissé ouvert, il revient ouvert, « Mesurer » sous le pouce sans aucun geste.

## Mesure d'isolement (`js/isolement.js`, `data/isolement.json`)

- Un scénario = un circuit (`points`, `tensionReseau`), la tension d'essai conseillée (`essaiConseille` : 250 V DC en TBT,
  500 V DC jusqu'à 500 V), le `seuil` en MΩ, l'électronique à débrancher (`electronique` : variateur, automate, regulateur ou null),
  la valeur des paires saines (`sain`) et des paires en défaut (`mesures`, clé « A|B » triée), les mesures indispensables
  (`cles`), trois conclusions dont une seule bonne, et une conclusion (cause, remède, piège, risque, norme).
- Trois temps : préparer (consigner + VAT, débrancher l'électronique), mesurer (tension d'essai, deux pointes,
  « Tester »), conclure. Essai sous tension = alerte sécurité ; électronique raccordée = matériel endommagé et mesure
  sans valeur ; mauvaise tension d'essai = erreur de méthode. Une conclusion n'est validée que si les mesures clés ont
  été faites correctement. `lecture()` est pure.
- **Dimension temporelle** : durée d'essai 15 s, 1 min (par défaut, la lecture de référence) ou 10 min · IP. Un
  enroulement de machine tournante porte `absorption` : `{ "15", "30", "600" }`, la valeur à 15 s, 30 s et 10 min
  rapportée à celle d'1 minute (le diélectrique se polarise, R monte). L'essai de 10 minutes affiche R30 s, R1 min,
  R10 min, **DAR = R1 min / R30 s** et **IP = R10 min / R1 min** (IEC 60034-27-4), interprétés : IP < 1 dangereux,
  1 à 2 douteux, 2 à 4 bon, ≥ 4 très bon ; DAR < 1 mauvais, < 1,25 douteux, < 1,6 bon. Lire à 15 s sur un enroulement
  est une erreur de méthode (valeur sous-estimée). Sans `absorption` (câble, prises), la lecture est stable et l'IP
  n'apporte rien. `ipRequis` : la conclusion n'est validée qu'avec un IP mesuré sur une paire clé.
- Huit scénarios, dont deux machines tournantes : un alternateur de groupe resté à l'arrêt en local humide (3,2 MΩ,
  IP 1,04 : sécher avant démarrage, régulateur AVR à débrancher) et un moteur de broyeur de 22 ans (80 MΩ, IP 1,30 :
  vernis vieilli, réimprégnation à planifier). L'audit recalcule l'IP et vérifie qu'il figure dans la cause.
- XP : 30 si juste, − 15 par alerte, − 10 par dégât, − 5 par erreur de méthode (minimum 10), + 20 sans faute.

## Modules et carte de progression (phase 3 : `js/modules-donnees.js`, `js/progression.js`, `js/carte.js`)

- **14 modules** en trois parcours : socle commun (S01 à S07), Bâtiment (H01 à H03, identifiant `habitat`), Industrie (I01 à I04). Chaque module :
  objectifs « Je sais… », prérequis, `competenceReferentiel` vide (à remplir avec le formateur), contenu rattaché par identifiant.
- **Renvois** (`renvois` dans `modules-donnees.js`, I01 et I02) : liens « À voir aussi » vers des mesures d'isolement de S07.
  Elles comptent dans S07 seulement.
- **Maîtrise** (`progression.js`, seuils dans `seuils.js › module`) : tout le contenu de questions rapides vu, au moins 80 %
  sur 2 séances du module espacées d'au moins 24 h, et une mise en pratique réussie **sans aide** (cas, banc, mesure ou dépannage) si le
  module en a (voir « Qualité des réussites »).
  Étoiles : 1 commencé, 2 tout vu + une séance réussie, 3 maîtrisé. Un module maîtrisé repasse « à revoir » après 2 erreurs de révision,
  ou dès une erreur de sécurité (voir « Sécurité non compensable »).
- **Déblocage souple** : un module est ouvert si ses prérequis sont maîtrisés, s'il a été commencé, ou si le positionnement
  l'a placé au-dessus ; sinon « conseillé plus tard », jamais verrouillé.
- **Séances de module** (`#/entrainement/reco?m=S01`, `#/entrainement/calcul?m=S01`) : jamais vu d'abord, dans un ordre logique
  (niveau I → III) ; la révision, elle, mélange les modules.
- **« Ta prochaine séance »** : module à revoir, puis révision qui déborde, puis module en cours, puis premier module ouvert.
- **Carte** (`#/entrainement/carte`) et **fiche de module** (`#/entrainement/module?m=S01`).
- **Migration v2 → v3** (option A, validée) : un module dont tout le contenu était vu et dont les niveaux étaient validés devient
  « maîtrisé (acquis antérieur) » ; appliquée une fois, dès que le contenu est chargé (`contenu.js`). Rien n'est perdu.
- **Contenu ajouté à un module** (D6, `js/ajouts-modules.js`) : à la première ouverture de la version qui apporte l'ajout
  (une seule fois, `contenu.js`, champ de sauvegarde `ajoutsModules`), un module maîtrisé sur son contenu d'avant devient
  « maîtrisé (acquis antérieur) », et sa fiche annonce les questions nouvelles « à découvrir » ; rien ne se reverrouille.
  Un ajout peut porter des cas ou des pannes : le premier cas d'un module sans pratique ne la rend pas exigible pour
  cette maîtrise d'avant. Sinon, la maîtrise demande tout le contenu. La maîtrise est écrite dans la sauvegarde dès
  qu'elle est acquise : mélanger ancien et nouveau JS après une mise en ligne ne la fait pas perdre. Tests : U24 de
  `tests/progression.mjs`, `tests/melange.mjs`.
- **Examen d'entraînement** : tiré des modules en cours ou maîtrisés (tout le contenu tant qu'ils sont moins de 15 éléments).

## Quatre dimensions de la compétence (lot 2 · 2.1 : `js/dimensions.js`)

- **Dimensions** (directive, § 2) : connaissances théoriques ; calculs et interprétation ; diagnostic et raisonnement ;
  sécurité et méthode. Chaque élément des modules (200) en a au moins une.
- **Classement par règle, à valider avec le formateur** : reconnaissance → connaissances ; calculs → calculs ; cas de panne,
  banc et mesure d'isolement → diagnostic ; « Sécurité et méthode » en plus pour les contenus du domaine `securite`.
  Un champ `dimensions` dans les données (ex. `"dimensions": ["securite"]`) remplace la règle pour un contenu, une fois
  le classement validé ; aucun contenu ne le porte encore.
- **Suivi dans le Carnet** (Progression › Par dimension) : éléments vus, acquis (réussis au moins une fois, sans erreur à
  réviser), en révision. Calculé à partir des statistiques existantes : rien de nouveau n'est enregistré.
- **Sans effet sur la validation** : la maîtrise des modules (24 h, 80 %, prérequis, option A), les rangs et les insignes
  n'en dépendent pas (vérifié par `tests/dimensions.mjs`).

## Sécurité non compensable (lot 2 · 2.2 : `js/securite.js`)

- **Erreur critique** (règle proposée, à valider avec le formateur) : une mauvaise réponse à une question de reconnaissance
  du domaine `securite` (pas « Je ne sais pas encore », ni une question passée à l'examen, ni le mini-quiz de découverte du
  socle) ; au moins un choix « danger » dans un cas de panne ; au moins une alerte de sécurité au banc ou pendant une
  mesure d'isolement ; en logique câblée, un câblage dangereux choisi au premier essai de « Compléter » (décision du
  porteur, 2026-12-22 ; noté dans les statistiques du mode Schéma électrique, l'exercice déclaré dans le champ `logique`
  de son module, hors critères de maîtrise). Un court-circuit seul dans un exercice `commandeProtegee` (24 V protégé,
  installation consignée) est une erreur ordinaire (D15), comme une réponse fausse mais plus prudente que la norme (D18,
  liste dans `js/prudentes.js` ; dans le doute, une réponse n'y entre pas). Les calculs n'en produisent pas.
- **Enregistrement** : la date de l'erreur, dans le champ facultatif `critique` des statistiques de l'exercice
  (`xp.noterReponse`). Une erreur ordinaire la garde ; seule une réussite de ce même exercice l'efface
  (exceptions, D15 et D18 : celle de `logique-temporisations`, et celles dont le journal montre un choix plus prudent que la
  norme, converties à la lecture de la sauvegarde). Pas de changement
  de version de la sauvegarde ni de migration : les anciennes sauvegardes n'ont simplement pas ce champ, et une valeur
  invalide est écartée au contrôle (`sauvegarde.js`).
- **Effet sur les modules** (`progression.js`) : tant qu'une erreur critique attend sur un exercice du module, les autres
  réussites ne la compensent pas. Survenue avant la maîtrise, elle l'empêche ; après la maîtrise (ou sur un acquis
  antérieur), le module repasse « à revoir » : la maîtrise reste acquise, aucun rang, insigne ni XP n'est retiré.
- **Affichage** : la fiche du module liste les exercices à refaire (une question revient dans la révision, un cas, une
  panne ou une mesure se refait directement) ; « Ta prochaine séance » mène à cette fiche.
- **Inchangé** : la validation des niveaux (`validation.js`), les XP, les rangs et les insignes. Sans erreur critique, la
  maîtrise des modules est identique à celle d'avant l'étape : 300 sauvegardes de référence le vérifient
  (`tests/maitrise/`, `tests/securite.mjs`).

## Qualité des réussites (lot 2 · 2.3 : `js/reussites.js`)

- **Quatre qualités** (directive, § 2 ; règles proposées, à valider avec le formateur) :
  - **avec aide** : réussite obtenue après une aide demandée avant de conclure : au banc, au moins un indice ; au socle,
    la réponse au mini-quiz qui suit la leçon. Ailleurs, la correction et la fiche mémo n'apparaissent qu'après la
    réponse : la réussite est autonome ;
  - **autonome** : réussite sans aide ; sur une mise en pratique, aucune aide reçue sur ce même exercice depuis 24 h
    (D4 de `docs/decisions.md`, `SEUILS.module.aideHeures`), même sur une tentative ratée : sinon, la réussite est « avec aide » ;
  - **différée** : réussite autonome alors que la tentative précédente sur le même exercice date d'au moins 24 h ;
  - **transfert** : réussite autonome du premier coup sur une situation pratique jamais rencontrée (cas de panne, panne de
    banc, mesure d'isolement), hors panne du guide du banc.
- **Enregistrement** (`xp.noterReponse`, champs facultatifs des statistiques de l'exercice) : `assistees`, `differees`,
  `transfert` (date), `derniere` (date de la dernière tentative), `aide` (date de la dernière aide reçue sur une mise en
  pratique, D4 : au banc, notée dès l'indice affiché, hors guide ; une date future est ignorée). Pas de changement de
  version ni de migration ; une
  valeur invalide est écartée au contrôle (`sauvegarde.js`), de même qu'un transfert sans réussite autonome ou hors mise en pratique.
- **Non rétroactif** : les réussites d'avant l'étape comptent comme autonomes (l'aide n'était pas notée) ; les réussites
  différées et les transferts ne sont comptés qu'à partir de l'étape.
- **Effet sur la maîtrise** (`progression.js`) : la mise en pratique exigée doit être réussie sans aide. Une panne réparée
  avec indices apparaît « Réussi avec aide » sur la fiche du module, et le rapport du banc le dit ; refaite sans indice
  moins de 24 h après, elle reste « avec aide » et le rapport l'explique (une autre panne du module, ou la même le lendemain). Elle valide toujours
  l'étape « Banc » du parcours (`validation.js`, inchangée).
- **Carnet** (Progression › Qualité des réussites) : réussites sans aide, avec aide, différées, transferts.
- **Inchangé** : XP, rangs, insignes, validation des niveaux, mesure « acquis » des dimensions. Sans réussite avec aide, la
  maîtrise des modules est identique à celle d'avant l'étape (300 sauvegardes de référence, `tests/reussites.mjs`).

## Gamification (`js/gamification.js`, `js/celebration.js`, `js/sons.js`)

- **Rangs gagnés par modules maîtrisés** : Apprenti (0), Compagnon (2), Technicien (5), Technicien confirmé (9), Expert (14).
- **XP pondérée par la maîtrise** : bonne réponse × 1,5 sur une notion découverte, × 0,5 sur une notion déjà acquise
  (3 bonnes réponses de suite) ; +100 XP par module maîtrisé. **Corriger une erreur ne rapporte rien** (D12) : tant
  qu'elle est en attente, l'exercice réussi l'efface, sans XP, quel que soit le chemin. Après « Je ne sais pas encore »,
  la bonne réponse garde le tarif normal, une seule fois par exercice (champ `nsp`).
- **Objectif du jour** (2 séances par défaut) et **série protégée** : un joker par semaine couvre un jour manqué.
- **Célébrations** plein écran (module maîtrisé, nouveau rang) et bandeaux discrets (objectif, joker), jamais deux fois.
- **Sons** synthétisés (Web Audio, aucun fichier), activés par défaut, coupés d'un geste (bouton de l'en-tête, ou réglage
  « Sons et vibrations » du Carnet), session « ambient » : ils respectent le mode silencieux du téléphone. Charte, section
  8 : clic au toucher d'un bouton, deux notes montantes pour une bonne réponse, une note grave pour une erreur, deux notes
  graves plus marquées et une vibration pour une erreur de sécurité, trois notes à la fin d'une séance réussie (≥ 80 %).
  La vibration se coupe avec le son.
- **14 insignes**, dont 6 de progression (premier module, socle, Habitat, Industrie, objectif tenu, semaine de chantier).

## Mode Schéma électrique (`js/schema.js`, `js/schema-donnees.js`)

Symbole, aspect réel et fonction de 24 appareils : un catalogue consultable et des séances de 10 questions générées
(symbole → nom, aspect → nom, symbole → aspect avec choix en images, aspect → fonction). Deux appareils au même symbole
(voyant / lampe) ne sont jamais opposés. Symboles nouveaux et fonctions nouvelles marqués « En relecture ».

## Contenu en relecture

Le contenu ajouté en décembre 2026 porte `"relecture": true` : 51 questions (tableau du logement, éclairage, recharge et
photovoltaïque, consignation, vérifications, protections, différentiels, habilitation, mesure de terre et de continuité,
réseau triphasé et câbles, poste HTA/BT), les 3 pannes du banc « tableau d'un logement »,
12 cas de panne (tableau du logement : surcharge, calibre surdimensionné ; recharge sur rallonge ; remplacement d'un
onduleur photovoltaïque ; résistance coupée ; fusible du multimètre ; victime d'électrisation ; habilitation BS ;
sectionneur et consignation ; auto-maintien ; va-et-vient au commun inversé ; phases déséquilibrées), les fonctions et symboles
nouveaux du mode Schéma. L'app l'affiche « En relecture » ; l'audit en tient la liste (`docs/audit-conformite.md`).
La NF C 15-100 n'a plus d'édition figée : chaque référence porte « édition à vérifier » et une note pour le formateur.

## Données 100 % locales

- Aucune donnée ne quitte l'appareil : pas de compte, pas de serveur, pas de mesure d'audience, polices embarquées.
- **Politique de sécurité de contenu** (`index.html`) : tout vient de l'app elle-même, aucun script en ligne, aucun hôte
  externe (images, requêtes, cadres, objets interdits) ; styles en ligne seuls autorisés. Vérifiée par la suite P, qui
  tente un script injecté, une image et une requête externes.
- **Écriture impossible** (stockage plein, navigation privée) : bandeau d'alerte « Progression non enregistrée », une
  fois par ouverture, qui invite à exporter.
  Le Carnet le dit : « Tes données de progression restent 100 % locales sur ton appareil. Zéro compte requis, zéro
  serveur externe. »
- Export JSON (partage iOS ou téléchargement) et import contrôlé ; la suite **P** vérifie l'aller-retour complet
  export → tout effacer → import (statistiques, révision, positionnement, insignes, série, jalons).

## Prochaine étape : guidage par domaine (`js/guidage.js`)

- L'encart de l'accueil est choisi d'après les **10 dernières réponses** de chaque question, calcul et cas (`recents`,
  « 1 » juste / « 0 » faux, dans `stats.<mode>.elements`), cumulées par **domaine principal** : un progrès efface la
  lacune. Une ancienne sauvegarde sans historique récent est ramenée à 10 réponses, à la même proportion :
  1. **lacune** : un domaine avec au moins 6 réponses et 35 % d'échec ou plus (le plus faible d'abord) → « Taux d'échec
     élevé en Triphasé (42 %) — Lancer la séance ciblée », vers le mode et le niveau qui concentrent les erreurs
     (`#/entrainement/calcul?n=2&d=tri`) ou le cas le plus raté (`#/entrainement/panne?c=…`) ;
  2. **niveau** : reconnaissance et calculs acquis à un niveau, pas au suivant → « Fondations acquises — Passe au niveau II » ;
  3. sinon, la suite du **parcours guidé** (`parcours.js`).
- L'encart affiche aussi la réussite par domaine (« TRI 58 % ») et garde l'avancement du parcours.

## Fiches mémo (`js/memos.js`, `data/memos.json`)

- 27 fiches de 30 secondes (100 mots au plus) : formule, schéma en texte ou règle critique. Chaque fiche porte ses
  `cibles` (`reco`, `calcul`, `panne`, `isolement`) : **chaque** question, calcul, cas et mesure a sa fiche (vérifié par U7).
- Texte en Markdown réduit, échappé avant mise en forme : paragraphes, listes `-`, `**gras**`, `` `code` ``, règle `>`,
  blocs ``` pour les formules et schémas.
- Après une erreur (question ratée, calcul faux, démarche mauvaise ou dangereuse, conclusion d'isolement fausse) :
  encart replié « Comprendre la notion · titre » sous la correction.
- Toutes les fiches, rangées par domaine : Carnet › Fiches mémo (`#/entrainement/memos`, `?m=<id>` en ouvre une).

## Insignes de terrain et séries (`js/badges.js`, `js/insignes.js`)

- **8 insignes** (Carnet › Qualifications & insignes), pictogrammes SVG au trait, verrouillés avec leur progression
  ou « Obtenu le … » :

  | Insigne | Condition |
  |---|---|
  | Première panne diagnostiquée (identifiant `habilite-banc`, anciennement « Habilité au banc ») | une panne réparée au banc sans alerte de sécurité · insigne d'entraînement, ne vaut pas habilitation électrique |
  | Maître du mégohmmètre | les 6 mesures d'isolement réussies sans endommager de matériel |
  | Chasseur de pannes | 5 cas de panne différents menés jusqu'au diagnostic final |
  | Rigueur normative | 10 fiches mémo ouvertes sous une correction ratée |
  | Zéro piège | un cas de niveau III à embranchements réussi sans faute du premier coup |
  | Régularité de chantier | 3 jours d'entraînement consécutifs |
  | Consignateur | les cas de consignation et de VAT réussis sans faute |
  | Sans faute | une séance de 10 questions ou 10 calculs à 10/10 |

- Stockage : `activite.jours` (jours d'entraînement, heure locale), `jalons` (`memosApresErreur`, `isolementPropre`),
  `badges` (`{ id: date }`), contrôlés à l'import. Les insignes sont vérifiés après chaque réponse et à l'ouverture
  de l'accueil et du Carnet ; un insigne obtenu le reste.
- Seules les dates réelles comptent : une date impossible rend une sauvegarde invalide, une date future (horloge
  avancée) est ignorée.
- **Série** : jours consécutifs jusqu'à aujourd'hui (ou hier, tant que la journée n'est pas finie), affichée
  discrètement sur l'accueil (« Série : 3 jours ») et dans la vitrine avec la meilleure série.
- **Retours visuels** : annonce « Insigne obtenu » dont l'icône se pose comme un tampon (jamais bloquante,
  `pointer-events: none`), tampon « Niveau validé » sur le rapport de la séance qui valide le niveau ; vibration
  brève après un geste de l'utilisateur ; animations coupées si le téléphone demande moins de mouvement.

## À réviser : répétition espacée (`js/leitner.js`, `js/revision.js`)

- Toute erreur (question ratée, calcul faux, cas pas sans faute, panne du banc avec alerte de sécurité) place l'élément
  en **boîte 1**, à revoir tout de suite. Chaque réussite le fait monter d'une boîte : revu après 1, 3, 7 puis 15 jours ;
  réussi en boîte 5, il sort de la révision. Une erreur le renvoie en boîte 1. Stocké dans `stats.<mode>.elements[id]`
  (`boite`, `revoir`), contrôlé à l'import.
- Écran `#/entrainement/revision` (depuis le Carnet ou le rappel de l'accueil) : éléments à revoir par mode ;
  `#/entrainement/reco?revision=1` et `#/entrainement/calcul?revision=1` lancent une séance des seuls éléments dus,
  les cas et les pannes du banc s'ouvrent directement.
- **Rappels dans les séances ordinaires** (`rappelsPourSeance`, `intercaler`) : une question ou un calcul raté revient
  de lui-même dans une séance ordinaire de reconnaissance ou de calculs, **quelques jours plus tard** : arrivé à échéance
  et dont la dernière réponse remonte à 2 jours au moins (`DELAI_RAPPEL_JOURS`). Au plus 3 par séance de 10
  (`RAPPELS_MAX`), les plus en retard d'abord, répartis dans la séance (jamais en premier : places 3, 6 et 8 pour trois
  rappels), de même niveau ou d'un niveau inférieur, dans le domaine de la séance. Marqués « Rappel d'erreur » ; un calcul
  revient avec de nouvelles valeurs. Le rapport indique « Dont N rappels d'erreurs passées : M retrouvés ». La réponse
  fait avancer (ou redescendre) l'élément dans ses boîtes, comme en révision.

- **Révision du jour** (`js/revision-jour.js`, P25, D17) : l'accueil propose 5 éléments au plus par jour, dont un seul exercice
  pratique, jamais le total (il reste dans « Mes erreurs »). Une erreur de sécurité passe toujours en premier, même devant une
  série à reprendre. `#/entrainement/reco?revision=1&jour=1` ne prend que la dose ; sans `jour=1`, tout ce qui est dû.
  La dose se recalcule seule : elle ne s'enregistre pas comme série à reprendre, et n'efface pas celle qui attend.
  Rien de nouveau dans la sauvegarde.

## Bilan · examen d'entraînement (`js/examen.js`)

Un entraînement en conditions d'épreuve, pas un examen du diplôme : ni note sur 20 ni « prêt pour l'examen ».

- `#/entrainement/examen`, sixième mode de l'accueil. 15 éléments tirés au sort (`composerExamen`) : **3 par domaine**,
  questions de reconnaissance et calculs alternés, tous niveaux ; les calculs passent en QCM (`calculEnQcm`).
- **15 minutes** au chronomètre (`DUREE_EXAMEN`, `?duree=` en secondes pour les tests) ; passé 2 minutes restantes, il
  passe en couleur d'alerte. Au bout du temps, l'examen s'arrête seul : les questions restantes comptent sans réponse.
- **Aucune aide pendant l'épreuve** : ni verdict, ni correction, ni fiche mémo ; « Passer la question » compte comme une
  erreur.
- **Rapport** (`bilanExamen`) : score sur 15 et pourcentage, mention (≥ 80 % « Très solide », ≥ 60 % « Solide, à
  consolider », sinon « À retravailler »), bilan par compétence.
- Les réponses sont enregistrées comme en séance (XP du niveau, révision espacée) ; `stats.examen` garde le nombre
  d'examens et le meilleur score, affiché sur la carte de l'accueil.

## Premier lancement et socle des 4 piliers (`js/bienvenue.js`, `js/socle.js`)

- **Sas d'entrée** (`ouvrirSas`) : tant qu'aucun profil n'est enregistré, quel que soit le lien d'arrivée (accueil,
  banc, examen, Carnet, ancien lien), le routeur ne rend aucun écran et un sas plein écran recouvre tout
  (`role="dialog"`, `aria-modal`) : « Bienvenue sur le chantier. Choisis ton point de départ pour adapter
  l'expérience. » En-tête, écran et onglets sont inertes (`inert`, `aria-hidden`) ; ni croix, ni « Plus tard », ni
  Échap. Trois grands blocs (≥ 96 px) : **Grand débutant**, **En formation** (CAP, Bac Pro, BTS, alternance),
  **Confirmé / Pro**. Au toucher : profil enregistré aussitôt, le sas se replie (fondu de 0,36 s, instantané si
  « réduire les animations »), puis l'app s'ouvre sur la page demandée, le grand débutant sur le socle. Un ancien
  utilisateur sans profil passe une fois par le sas, sa progression est gardée. « Tout effacer » fait revenir le sas
  aussitôt, et à chaque rechargement tant qu'aucun choix n'est fait.
- **Couleurs du profil** (`html[data-profil]`) : ambre pour le grand débutant, bleu en formation, turquoise pour le
  confirmé ; pastille du profil en tête de l'accueil (vers le Carnet) et liseré de la carte « Ta prochaine séance ».
- **Le socle** (`#/entrainement/socle`), pour le grand débutant juste après son choix : les 4 piliers, chacun avec son
  unité, une image simple (pression, débit, frein, aller / retour / sortie de secours), un texte de 50 mots au plus,
  « À retenir », et une **manipulation** :
  1. **Tension** : toucher une source (pile 1,5 V, batterie 12 V, prise 230 V, poste HTA 20 000 V) → sa tension et
     son danger ;
  2. **Courant** : ouvrir / fermer l'interrupteur d'une lampe → 230 V dans les deux cas, 0 A puis 0,26 A ;
  3. **Résistance** : choisir 12, 24 ou 230 V et faire glisser R → I = U / R en direct (« ça chauffe fort » au-delà
     de 10 A) ;
  4. **Phase, neutre, terre** : toucher un conducteur → couleurs en toutes lettres (BN / BK / GY, BU, GNYE), rôle et
     danger.
- **Mini-quiz de 3 questions** (tension / courant, loi d'Ohm, conducteur dangereux), correction immédiate, sans
  pénalité ni XP : une erreur affiche « Presque : voici l'idée », l'explication et « Revoir le pilier », et
  l'élément correspondant rejoint la révision espacée. Pas de lexique touchable pendant le quiz. Fin : score,
  `socle = { fait, score, date }`, puis « Commencer mon parcours » vers l'accueil standard (profil débutant :
  parcours guidé, examen blanc calibré 10 / 5).
- Un débutant qui quitte le socle en route le retrouve en tête de l'accueil (« Le socle : 4 piliers en 3 minutes »),
  sauf si une série quittée en route attend : elle passe devant, le socle sous « Tout voir » ; il reste accessible
  depuis le bloc « Bases & monophasé » et le Carnet.

## Grands débutants (audit débutant, `docs/audit-debutant-2026-11.md`)

- **Lexique tactile** (`js/lexique.js`) : 57 termes fondamentaux (tension, courant, phase, neutre, PE, LoZ, VAT,
  consignation, TBT, BT, HTA, contacteur, relais thermique, sélectivité, schémas TT / TN / IT, et depuis la V1
  présentable : erreur de sécurité, couplage, auto-maintien, verrouillage, temporisation, repères KM / KA…), chacun défini en
  20 mots au plus. À chaque rendu de l'écran (`MutationObserver`), la **première occurrence visible** de chaque terme
  devient un mot souligné en pointillé (`button.terme`) ; le toucher ouvre une bulle (`<dialog>`) avec la définition
  et « Tout le lexique » (`#/entrainement/lexique`, aussi depuis la section « Lexique » du Carnet). Jamais dans un
  bouton, un lien, une liste ou un volet replié ; jamais pendant une épreuve sans aide (`[data-sans-lexique]` :
  examen blanc, positionnement). La recherche (`trouver`, `termePour`) est pure : le plus long l'emporte (« basse
  tension » avant « tension »), « NF C 15-100 » n'est pas un contact NF. L'audit vérifie que chaque terme technique
  du contenu de niveau I (questions, calculs, cas, pannes du banc, guide du banc) a sa définition. Pendant l'audit, les
  tirages suivent une graine fixe (`GRAINE_AUDIT`) : `docs/audit-conformite.md` ne change que si le contenu change.
- **« Je ne sais pas encore »** en Reconnaissance et en Calculs : la réponse, l'explication (et le calcul posé) et la
  fiche mémo **dépliée**, sous « On le découvre ensemble. » ; ni « Pas encore », ni XP perdu ; l'élément part en
  révision (boîte 1) comme une erreur, et la borne du bornier est bleue.
- **Exemple guidé au premier calcul d'un type** (P19, forme B, choisie par le porteur le 2026-12-23) : avant le
  premier calcul d'un type jamais pratiqué, l'écran « Je te montre. » déroule un exemple tiré du même calcul avec
  d'autres valeurs, en trois étapes (la règle, première phrase de l'explication ; le calcul posé ; le piège), puis
  « À toi : d'autres valeurs ». « Je connais déjà, passer » saute l'exemple. Pendant le calcul, « Revoir l'exemple »
  le rouvre (mêmes valeurs) sans perdre la saisie : l'exercice reste en place, caché. Montré automatiquement une seule
  fois par type (`exemples` de la sauvegarde : { calcul: date }), jamais pour un type déjà pratiqué ; il ne compte ni
  dans le score, ni en XP, ni dans les statistiques. Aucun contenu nouveau : le texte vient du générateur.
  L'exemple (`tirerExemple`) ne reprend jamais un énoncé de la série ni la réponse d'un de ses calculs de ce type, pas
  même écrite dans son énoncé avec la même unité (`valeursEn` : « 400 V » pour un calcul qui attend 400 V) ; un type à
  trop peu de valeurs n'a alors pas d'exemple : jamais pour `tensions-reseau` (ses deux questions se répondent), souvent
  pour `tensions-industrie` quand il revient plusieurs fois dans la série (paires inverses, « 690 V » contre 690 V).
  Les milliers s'écrivent avec l'espace fine insécable de `toLocaleString('fr-FR')`, que `valeursEn` lit aussi. Pendant l'exemple, ni le clavier physique ni
  les touches A / B ne répondent derrière ; le bandeau « Reprendre » d'une série en cours reste visible au-dessus.
- **Niveau socle** : CAT III, habilitation B1V face à la HTA, décharge des condensateurs d'un variateur, rapport
  20 kV / 410 V et réseau 690 V (nouveau calcul `tensions-industrie`) passent au niveau II. Le niveau I gagne
  5 questions de découverte (tension ou courant, ce que mesure un multimètre, phase dangereuse, rôle du vert-jaune,
  quelle grandeur pour une prise) et un calcul volts / kilovolts, avec la fiche « Tension, courant, phase, neutre,
  terre ».
- **Guide du banc** : à l'étape 2, « Voir le schéma de l'armoire » l'ouvre en grand sans quitter l'appareil, et la
  fiche nomme le groupe du point dans la liste ; à l'étape 4, avant de consigner, la question **« Où est le
  défaut ? »** (armoire, câble, bouton S1) : une mauvaise réponse est expliquée et la question reste posée.
- **Examen blanc calibré** (`compositionExamen`) : niveau atteint = plus haut niveau validé en reconnaissance et en
  calculs (ou au positionnement ; « confirmé » ≥ II). Répartition : rien de validé → 10 de niveau I et 5 de niveau II ;
  I validé → 5 / 7 / 3 ; II → 3 / 6 / 6 ; III → 5 / 5 / 5. L'écran d'accueil de l'examen l'annonce ; « Passer à
  l'examen complet (tous niveaux) » reste au choix (`?complet=1`).
- **Accueil en clair** : les 3 blocs et les modes écrivent les sigles en toutes lettres (très basse tension, haute
  tension HTA 20 000 V, monophasé 230 V, vérification d'absence de tension).

## Accessibilité, sauvegarde et terrain

- **Copie de sécurité avant migration** (`js/storage.js`, `js/instantane.js`, lot 1 · étape 1.3). Au lancement, une
  sauvegarde à transformer (ancienne version, ancien nom `dojo:v1`, données abîmées à nettoyer, texte illisible) suit
  toujours le même ordre : 1. copie du texte d'origine, octet pour octet, sous `elec-learning:instantane`, avec sa
  taille et une empreinte (cyrb53), relue et vérifiée ; 2. contrôle strict de la sauvegarde convertie (les
  conversions `migrer()` et `migrerModules()` sont inchangées) ; 3. une seule écriture, relue ; 4. la copie passe de
  « en-cours » à « termine ». Si l'une de ces étapes échoue, la sauvegarde d'origine reste intacte (ou est remise en
  place et vérifiée), un bandeau « Progression protégée » l'explique, et rien n'est écrit jusqu'au lancement suivant.
  Une copie restée « en-cours » est examinée au lancement suivant, avant tout : si la sauvegarde présente n'est ni
  l'origine ni la sauvegarde convertie attendue (empreinte), c'est un **incident** : rien n'est migré ni écrit, la
  copie n'est jamais remplacée, et le bandeau demande une intervention (restaurer la copie depuis le Carnet). Une
  sauvegarde déjà à jour n'est ni copiée ni réécrite. Le Carnet montre la copie (date, raison, contenu) ; la restaurer
  demande une confirmation qui dit quelle copie sera remise et ce qui serait perdu par rapport à la sauvegarde
  **présente dans le stockage** (XP, réponses, séances, jours, insignes, modules maîtrisés, erreurs à réviser
  comparées une à une) ; si la copie ou la sauvegarde présente changent après l'affichage, la restauration est
  refusée. L'écriture est relue, puis l'app redémarre. Une copie dont l'empreinte ou la taille ne correspond plus
  est signalée « inutilisable » et jamais restaurée. **Verrou** : après le démarrage, toute écriture dans
  `localStorage` passe par `ecrire()` / `retirer()` de `storage.js`, refusées pendant un arrêt protégé (seule la
  restauration de la copie reste permise en cas d'incident). « Tout effacer » efface aussi la copie. Une seule copie
  est gardée : la plus récente. L'empreinte détecte une corruption accidentelle, pas une modification volontaire.
- **Plusieurs onglets** (`js/storage.js`, V1 étape 8). Avant chaque `modifier()`, et dès qu'un autre onglet écrit
  (événement `storage`, branché par `alertes-stockage.js`), l'onglet relit la sauvegarde et repart de celle de l'autre : rien de ce qu'il a enregistré
  n'est effacé. Une sauvegarde abîmée, illisible ou d'un ancien format n'est jamais adoptée (la sienne la remplace,
  comme avant). Une sauvegarde d'une version plus récente de l'app n'est jamais réécrite : écritures verrouillées
  jusqu'au rechargement, bandeau « recharge cette page » (`stockage:plus-recente`, `alertes-stockage.js`). L'import et
  « Tout effacer » relisent d'abord, et les gains d'XP, de niveau et de séance (`xp.js`) comparent « avant » et « après »
  sur la sauvegarde relue. Au lancement, une version ancienne de l'app ne convertit jamais une sauvegarde plus récente :
  démarrage protégé `version-recente`, rien d'écrit. Limites : l'onglet resté ouvert adopte les données de l'autre, mais
  le thème, le profil et l'écran affichés ne changent qu'au prochain écran ou lancement ; un écran qui calcule une
  valeur depuis un ancien `lire()` puis l'écrit telle quelle peut encore la remplacer (aucun cas dans le code actuel).

- **Couleurs en toutes lettres** (`js/couleurs.js`) : toute image dont les couleurs portent l'information reçoit sous
  le visuel la légende de ses couleurs avec le code IEC 60757 (« Fil du haut : Marron (BN) », « Bleu clair (BU) »,
  « Vert-jaune (GNYE) », « Noir (BK) »…) : câble, capteur 3 fils, arrêt d'urgence, témoins et boutons rouges. La
  légende suit l'image (`IMAGES_COULEURS`) : séance, révision, examen blanc et positionnement l'affichent. Le lexique
  et la fiche « Tension, courant, phase, neutre, terre » donnent aussi les codes. L'audit refuse une image qui porte
  une teinte signifiante (`TEINTES_SIGNIFIANTES`) sans légende.
- **Rappel de sauvegarde mensuel** (`js/rappel-sauvegarde.js`) : s'il y a une progression à perdre et que ni export,
  ni rappel, ni début d'activité ne datent de moins de 30 jours, l'accueil affiche un bandeau discret : « Exporter
  maintenant » (le même export JSON que le Carnet) ou « Plus tard ». Le rappel montré est daté
  (`preferences.rappelSauvegarde`) : il ne revient pas avant un mois. Une ancienne sauvegarde sans aucune date commence
  à compter sans bandeau.
- **Banc libre** (`#/entrainement/banc?libre=1`, bouton « Banc libre, sans panne ») : le circuit choisi, sain ; ni
  chrono, ni compteur d'alertes, ni rapport, ni statistiques ; un essai réussi ne clôt rien. « Une idée ? » remplace
  l'indice et propose 6 pistes d'exploration. « Quitter le banc libre » revient à une panne cachée.
- **Pointes posées sur le schéma** : à côté de chaque pointe, un viseur (46 px) ouvre le schéma en grand ; toucher le
  dessin pose la pointe sur le point de mesure le plus proche (à 32 px près), les pointes déjà posées sont montrées.
  Coordonnées dans chaque circuit (`schemaTaille`, `schemaPoints`, unités du viewBox). Les listes restent disponibles
  (clavier, lecteur d'écran).
- **Contenus du bâtiment** : 5 questions (borne de recharge et qualification IRVE, différentiel type B d'une borne,
  photovoltaïque toujours sous tension côté continu, alimentation de LED, différentiel en amont d'un variateur), avec
  leurs visuels ; fiches « Bornes de recharge (IRVE) et photovoltaïque » et « Vérifier une installation : PE,
  différentiel, terre » ; 3 calculs (continuité du PE, seuil d'un différentiel en % de IΔn, tension de contact sur une
  terre mesurée) et 2 cas (continuité du PE à la mise en service, test d'un différentiel 30 mA) ; lexique : IRVE,
  photovoltaïque, onduleur.

## Doutes signalés (`js/doutes.js`, `js/doutes-ecran.js` ; audit D4)

- Sous chaque correction qu'aucun formateur n'a encore relue : une ligne courte, « Correction à vérifier : pas
  encore relue » en substance, et le bouton « Signaler un doute ». La pastille « À vérifier » / « En relecture »
  est discrète (contour fin, sans fond ni capitales, 12 px : le plus petit texte permis).
- La notice complète (ce que veut dire « à vérifier », la norme et un professionnel qualifié font foi, à quoi sert le
  bouton) n'est montrée qu'une fois, sur la première correction non validée affichée.
- Un doute est gardé sur le téléphone, dans une clé à part (`elec-learning:doutes`, ni exportée ni importée, vidée par
  « Tout effacer ») : clé du contenu, titre lisible, date. Le Carnet (section Progression) les liste ; « Copier la
  liste » les met dans le presse-papiers (date · titre (clé)), ou les affiche sélectionnés si la copie est refusée.
  Une écriture impossible n'est jamais annoncée comme faite : le bouton reste pour réessayer.

## Reprise des séries (`js/reprise.js`)

- Une séance de reconnaissance ou de calculs, ou un examen blanc, quittée en route (accueil, autre appli, téléphone
  verrouillé) se reprend là où on l'a laissée : la série est enregistrée après chaque réponse, dans une clé à part
  (`elec-learning:en-cours`, ni exportée ni importée), et effacée à la fin ou par « Tout effacer ». Valable 7 jours.
- Reprise depuis la carte « À reprendre » de l'accueil (`?reprendre=1`), ou depuis le bandeau « Série en cours » en
  rouvrant les mêmes réglages (non bloquant : répondre à la série neuve la remplace). Les calculs reprennent avec les
  mêmes valeurs. Rien de ce qui n'a pas été joué n'est compté.
- **Examen blanc** : le chrono ne compte que pendant que l'examen est à l'écran (quitter l'écran ou l'appli le met en
  pause). Au temps écoulé, les questions jamais vues valent 0 dans la note mais **ne sont pas des erreurs** : ni
  révision, ni statistiques, ni verdict de compétence (« Pas évalué, faute de temps »). Une question **passée**, elle,
  reste une erreur et rejoint la révision.

## Plus jamais d'écran vide, et bilan de test (`js/secours.js`, `js/bilan-test.js`, `js/bilan-ecran.js`)

- **Cause** : l'app est faite de près de 90 fichiers JS ; un seul qui n'arrive pas, et aucun ne s'exécute. Le navigateur abandonne
  parfois un fichier au démarrage (`net::ERR_ABORTED`), même en cache, même en ligne.
- **Filet** : `secours.js`, script classique chargé avant `app.js`, relance l'app une seule fois tant qu'elle ne s'ouvre pas ; ensuite, ou si un
  écran reste vide, il affiche un message, « Réessayer » et « Retour à l'accueil ». Une erreur sans gravité pendant l'ouverture est
  seulement notée ; sans aucune erreur, après 10 s : « L'app met du temps à s'ouvrir. » `app.js` l'utilise aussi quand un écran échoue
  ou dépasse 8 s. Hors de portée : le téléphone a effacé tout le cache et il n'y a pas de réseau (page d'erreur du navigateur).
- **Erreurs notées** : 10 au plus, sur le téléphone, clé `elec-learning:erreurs`, effacée par « Tout effacer ».
- **Mon bilan de test** (`#/entrainement/bilan-test`, depuis le Carnet) : l'aperçu est le texte copié, mot pour mot. Rien n'est
  envoyé ni enregistré ; type d'appareil sans modèle exact, aucun nom.

## Mes erreurs : journal, confiance, « Refaire » (`js/journal.js`, `js/journal-ecran.js`, `js/refaire.js`)

- **Carnet › Mes erreurs** (`#/entrainement/erreurs`) : erreurs de sécurité d'abord, puis « Sûr, mais faux », puis les
  autres ; chacune avec sa date, le geste choisi quand il était dangereux (jamais la bonne réponse) et « Refaire ».
  Réussie, elle passe dans « Corrigées ». L'écran porte aussi le lien vers la révision.
- **Où sont les erreurs** : dans les statistiques d'abord (boîte 1, erreur critique), donc celles d'avant l'étape 2.4 y
  sont. Le champ `journal` de la sauvegarde y ajoute le geste, « Sûr », la date et la correction. Il garde 60 entrées au
  plus (`SEUILS.journal.erreursMax`) : les corrigées partent d'abord, une erreur de sécurité en dernier.
- **Confiance** : « Tu es sûr de toi ? », une seule fois par intervention, avant le verdict : dernière décision d'un cas
  de panne, première pièce remplacée au banc (hors guide, banc libre et pièce donnée par l'indice), cause d'un dépannage
  (sauf si l'app vient de corriger la lecture des résultats). Jamais pour une question, un calcul ou un isolement. Seul
  « Sûr » et faux est gardé ; le score ne change pas.
- **« Refaire »** : `reco?refaire=<id>` et `calcul?refaire=<id>` ouvrent la question seule, sans compter de séance ni
  toucher à la série en cours ; les autres exercices s'ouvrent comme d'habitude. Bilan : « Exercice réussi cette fois. ».
- **Pendant une séance ou un exercice** (P22) : la barre du bas est cachée (moins de 1024 px de large), et « Retour »
  demande confirmation s'il est commencé (`[data-commence]`, posé par l'écran ; valeur `reprise` : la séance se reprend
  depuis l'accueil, sinon l'exercice est à refaire). Le socle, une leçon, garde la barre.
- **Geste « retour » du téléphone** : il ne s'empêche pas (iOS prévient après coup). `js/app.js` pose alors la même question ;
  refusée, on revient à l'adresse et l'écran n'a pas été redessiné : rien n'est perdu. Non rattrapable : fermer l'app ou
  l'onglet, quitter le site par le geste (exercice ouvert directement par un lien). Tests : `tests/retour.mjs`.

## XP et niveaux (`js/xp.js`)

| Action | XP |
|---|---|
| Bonne réponse, niveau I | +10 |
| Bonne réponse, niveau II | +15 |
| Bonne réponse, niveau III | +20 |
| Séance sans faute (au moins 5 questions) | +20 |
| Rapidité | sans effet |

Ces montants sont pondérés par la maîtrise (voir « Gamification ») ; les rangs se gagnent par modules maîtrisés, plus par l'XP.
Les résultats par question sont gardés dans `stats.reco.elements` / `stats.calcul.elements` (base de la révision espacée et des rappels) ;
le meilleur score par niveau dans `stats.reco.niveaux` / `stats.calcul.niveaux`.

## Feuille de route

- [x] Étape 1 : socle, module Cours, sauvegarde export/import, installable
- [x] Étape 2 : Exercices — Reconnaissance visuelle (QCM), Calculs Flash, XP & niveaux
- [x] Étape 3 : Cas de panne (interventions pas à pas), mode hors ligne (service worker), nom « Elec learning »
- [x] Audit, phase 1 : choix équilibrés, images muettes, calculs de valeurs attendues
- [x] Audit, phase 2 : banc de mesure virtuel (panne cachée, multimètre, pince, consignation)
- [x] P0 : tests versionnés, import sécurisé, intégration continue
- [x] Pivot « simulateur de terrain » : fiches de cours retirées, 5 domaines techniques, risque et norme sur chaque exercice,
      nouveaux contenus TBT & CC, Sécurité (consignation / VAT) et HTA (DGPT2, couplage Dyn11, sectionneur de terre)
- [x] Contenu « niveau expert » : 12 questions, 7 calculs, 6 cas de panne ; plus aucune case vide niveau × domaine × mode
- [x] Audit UX, chantier 4 : service worker « cache d'abord » versionné, mises à jour atomiques
- [x] Audit UX, chantier 1 : premier lancement, « Ta prochaine séance », déblocage souple, test de positionnement
- [x] Audit UX, chantiers 2 et 3 : banc sous le pouce et visite guidée, correction en deux temps, textes ≥ 12 px, thème Auto
- [x] Banc plus simple : mission, « Comment ça marche ? », indices pas à pas, lectures en clair
- [x] Audit pédagogique, P0 : banc validé avec indices et gradué, positionnement mode par mode, 5 questions reclassées, éditions des normes
- [x] Audit pédagogique, P2 : « À réviser » (répétition espacée en 5 boîtes), cas de niveau III à embranchements, module Mesure d'isolement (6 scénarios), second circuit au banc (éclairage par télérupteur)
- [x] Audit 360° et corrections C1 à C6 : aiguillage sur les 10 dernières réponses, dates de série contrôlées, libellés du banc, CSP, alerte d'écriture
- [x] Lancement : première prise en main en 2 phrases, parcours en 3 blocs, mention « 100 % locales », audit ergonomique iPhone (touches ≥ 44 px, textes ≥ 12 px, clair et sombre)
- [x] Phase 2 : 8 insignes de terrain, séries de jours, tampons « Insigne obtenu » et « Niveau validé »
- [x] Phase 1 : prochaine étape guidée par domaine (lacunes), 23 fiches mémo sous les corrections et dans le Carnet
- [x] Validation par audit d'intégrité normatif et technique automatique (`outils/audit.mjs`), contenu revu en entier
- [x] Audit pédagogique, P1 : 12 cas de panne (VAT, isolement, schéma IT, sélectivité, serrures HTA…), 14 questions (CAT III / IV, lecture de schéma, composants d'armoire), 8 calculs de terrain (Iz corrigé, Icc en aval, seuils magnétiques, réglage Ir, isolement attendu, énergie résiduelle, sortie d'automate, glissement)
- [x] Refonte « high-end » (décembre 2026) : outillage (lint, types, serveur), modules et carte, migration v3, gamification par la maîtrise, célébrations et sons, interface tablette / ordinateur, mode Schéma électrique, banc « tableau d'un logement », 16 questions Habitat en relecture, contrôles de couverture dans l'audit
- [x] Orientation « de zéro à crack, bâtiment et industrie » ; examen d'entraînement ; accessibilité : verdict annoncé et focalisé, touches A à D, zone d'annonce dédiée, contraste des onglets, zones tactiles du lexique ; banc lisible sur iPhone SE
- [x] Plan pédagogique, phase 1 : validation durcie (tout voir + 2 séances espacées de 24 h, cas sur 2 jours, 3 pannes au banc), ce qui manque affiché, migration v1 → v2 sans perte
- [x] Enrichissement terrain : banc étoile-triangle (4 pannes), mégohmmètre à 1 minute avec DAR et indice de polarisation, rappels d'erreurs dans les séances, Bilan · examen blanc
- [x] Banc pour non-initié : guide « Première intervention » en 4 étapes, volets en accordéon, aides du multimètre, appareil mémorisé
- [x] Grands débutants : lexique tactile, « Je ne sais pas encore », niveau socle, prédiction au banc, examen calibré, accueil en clair
- [x] Accessibilité et terrain : couleurs en toutes lettres, rappel de sauvegarde mensuel, banc libre, pointes posées sur le schéma, IRVE, photovoltaïque, LED, variateurs, vérifications d'installation
- [x] Premier lancement en deux grands choix et socle des 4 piliers avec mini-quiz
- [x] Sas d'entrée obligatoire : choix du profil avant tout accès, couleurs du profil
- [ ] Banc : VAT faite par l'élève, nouveaux circuits (inverseur, différentiel)

## Renommer le dépôt (facultatif)

Le dépôt GitHub s'appelle encore `Dojo-bts`, donc l'adresse reste `…/Dojo-bts/`. Pour la changer : GitHub › Settings › General › Repository name.
Les données restent sur le téléphone (même domaine `github.io`), mais l'app installée pointe vers l'ancienne adresse :
exporter la sauvegarde, supprimer l'app de l'écran d'accueil, l'installer depuis la nouvelle adresse, puis importer la sauvegarde.
