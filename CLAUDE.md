# Elec learning : consignes de travail pour Claude

Simulateur de terrain de l'électricien (PWA) : de zéro au niveau expert, au bâtiment puis à l'industrie. La pratique
d'abord (banc de mesure, cas de panne, calculs, reconnaissance) ; chaque erreur est corrigée comme par un tuteur (le
pourquoi physique, le piège, le risque, la norme). JS et CSS natifs, sans framework ni build, hors ligne, données 100 %
locales. En ligne : https://victorort-dev.github.io/Dojo-bts/ (dépôt `VictorOrt-dev/Dojo-bts`). Le porteur du projet
écrit en français et tutoie : réponds en français, en le tutoyant.

- Où en est le projet, ce qui attend un accord, les décisions ouvertes : @docs/etat.md
- Référence complète (structure fichier par fichier, formats du contenu, conventions) : `README.md`
- Plan pédagogique : `docs/modules-proposition.md` ; rapports d'audit : `docs/audit-*.md` ; règles automatiques en
  attente de validation par le formateur : `docs/decisions.md` (toute nouvelle règle pédagogique s'y ajoute)

## Commandes

- `node outils/tableau-de-bord.mjs` : l'état réel (branche, main sur GitHub, version en ligne, contenu, registre,
  pull requests), lu à la source. Lancé aussi à l'ouverture de chaque session (hook SessionStart).
- `npm run verifier` : lint, types, audit, puis toute la suite en parallèle (`tests/lancer-parallele.mjs` : un
  processus par suite, ≈ 1 100 vérifications, ≈ 3 min sur 4 cœurs, la limite étant la suite `banc`). Le lancer en
  arrière-plan dans un journal, puis comparer à main (skill `etape-lot`). La CI lance les suites de la même façon
  (B3). En série : `npm run verifier:serie` (≈ 10 min).
- `node tests/lancer.mjs <suite…>` : une ou plusieurs suites (liste dans `tests/lancer.mjs`). Sans navigateur :
  `unitaires`, `progression`, `garde-fous`, `outillage`, `identifiants` (quelques secondes).
- `npm run lint`, `npm run types` (tsc sur les modules de logique de `jsconfig.json`), `npm run audit` (réécrit
  `docs/audit-conformite.md`), `npm run serveur` (http://localhost:8000, service worker en mode « dev »).
- Session cloud : Playwright et Chromium sont déjà installés, ne pas les réinstaller. Fichiers temporaires dans le
  scratchpad, jamais dans le dépôt. La CI (`.github/workflows/test.yml`) teste chaque push sur main et chaque pull
  request ; elle ne déploie que main, et seulement si tout passe. Elle est figée sur Ubuntu 24.04, Node 22, Playwright 1.63.0.

## Architecture (4 couches, vérifiées par la suite `architecture`)

- **Interface** : un écran = `render…({ vue, definirTitre, id, params })`, branché dans le `switch` de `js/app.js`
  (routeur par hash `#/entrainement/...`, `#/profil`). Tout texte injecté dans `innerHTML` passe par `esc()`.
- **Services sans DOM** : `storage.js` (SEUL accès à `localStorage`, par `lire()` et `modifier(e => …)` ; exception : `secours.js`, sa clé d'erreurs), `xp.js`,
  `recompenses.js`, `contenu.js`, `donnees.js` (questions, pannes, isolement, bancs), `evenements.js` (l'interface
  s'abonne). `memos.js`, `statuts.js` et `carte.js` chargent encore eux-mêmes leurs fichiers `data/`.
- **Logique pure** (liste `files` de `jsconfig.json`) : `seuils`, `validation`, `progression`, `securite`,
  `dimensions`, `statuts`, `sauvegarde`, `circuit`… Ni DOM ni stockage, n'importe que de la logique ; aucun cycle.
- **Données** : `data/*.json` (questions, cas de panne, bancs, isolement, mémos), `data/statuts.json` (registre
  `"mode:id"`), `js/modules-donnees.js` (14 modules), `js/seuils.js` (TOUS les seuils de validation),
  `GENERATEURS` de `js/calcul.js`.
- **Sauvegarde** : nouveau champ = l'ajouter dans `etatParDefaut()` ET `controler()` (`js/sauvegarde.js`), sinon il est
  effacé au démarrage. Format changé = `VERSION` (`js/sauvegarde.js`) + `migrer()` (`js/storage.js`), instantané
  vérifié avant toute migration.
- **Charte de style** : tout nouvel écran suit la charte « Étincelle » (`docs/charte-style.md`, jetons dans
  `css/etincelle.css`, contrastes vérifiés par la suite `charte`). Les schémas électriques n'en font pas partie : ils
  suivent leur propre charte, fidèle aux normes (IEC 60617, IEC 81346, noir sur blanc).
- **Hors ligne** : tout nouveau fichier de l'app va dans `FICHIERS` de `sw.js`. Ne jamais toucher la ligne
  `const VERSION = 'dev';` : le déploiement y écrit les 12 premiers caractères du commit.

## Invariants : à ne jamais casser sans l'accord explicite du porteur

1. **Tests jamais affaiblis.** Ne supprime pas d'assertion, ne l'élargis pas, ne la mets pas en commentaire, ne change
   pas une valeur attendue pour faire passer un test. Si un changement voulu impose de modifier une assertion,
   présente l'ancienne, la nouvelle, la raison et la couverture perdue, puis attends son accord. Une nouvelle
   fonction appelle une nouvelle vérification. Seule exception, prévue par le README : quand on ajoute du contenu, un
   compteur (242 statuts, 178 éléments…) prend la nouvelle valeur exacte, et chaque compteur modifié est listé dans
   le bilan. La délégation ci-dessous permet aussi d'adapter ou de régénérer une vérification quand c'est la
   conséquence voulue d'un changement, sans couverture perdue, expliqué au bilan.
2. **Identifiants des contenus figés** : questions, cas, pannes, scénarios, modules, mémos, insignes, clés du registre
   des statuts. Un libellé peut changer, son `id` jamais (les sauvegardes en dépendent).
3. **`js/circuit.js` figé** : la physique du solveur du banc ne se modifie pas.
4. **Règles pédagogiques conservées** : 24 h, 80 %, prérequis, option A (migration v2 → v3 des acquis), seuils de
   `js/seuils.js`, sécurité non compensable. Les migrations existantes s'étendent et ne se réécrivent pas.
5. **Jamais « Validé » sans nom et date.** Le statut `valide` exige `par` et `le` (AAAA-MM-JJ), donnés par une
   validation humaine. Un audit, un script ou une IA ne valide jamais. Nouveau contenu : `en-relecture` sur les
   deux dimensions (`a-verifier` est réservé au contenu existant ; skill `ajouter-contenu`).
6. **Rien sur main sans son accord.** Travaille sur une branche, pousse-la, attends « accord pour fusionner ». Une
   fusion dans main déploie en production. La délégation ci-dessous vaut cet accord quand la CI est verte, la revue
   de Sourcery (ou, Sourcery indisponible, la relecture de `code-reviewer`) terminée sur le dernier commit et ses
   remarques triées, et qu'aucun invariant n'est touché.
7. Aucun contenu pédagogique existant modifié sans demande, sauf une correction plus prudente ou plus exacte (statut
   « à vérifier », notée au bilan) ; fonctions d'accessibilité préservées.

## Délégation (décidée par le porteur le 2026-12-11, remplace celle du 2026-12-10)

Travail en autonomie, comme un ingénieur expert. Elle prime sur les consignes contraires de la méthode ci-dessous et des
skills (`etape-lot`, `bilan-etape`, `verifier-production`) ; les invariants ci-dessus restent.

- **Tu décides seul, et tu le notes dans le bilan :**
  - tous les choix techniques ;
  - les tests : tu peux adapter ou régénérer une vérification quand c'est la conséquence voulue d'un changement, à
    condition qu'aucune couverture ne soit perdue, et tu l'expliques au bilan ;
  - les nouveaux contenus, relus par relecteur-technique, statut « en relecture » ;
  - l'ordre des étapes à l'intérieur de la feuille de route validée ;
  - les fusions, quand la CI est verte et que la revue Sourcery est finie, les deux sur le dernier commit poussé
    (remarques triées : BP4 ; puis la CI de main et la vérification de la production).
    Sourcery indisponible (quota épuisé, panne) : la relecture du diff entier par le sous-agent `code-reviewer`
    la remplace, sur le dernier commit poussé (une correction poussée ensuite se relit à son tour), remarques triées
    de même et notées dans la pull request (décidé par le porteur le 2026-12-17).
- **Tu t'arrêtes et tu me demandes seulement pour :**
  - un choix de goût ou de vision : style, ton, nouvelle fonctionnalité visible ;
  - tout ce qui coûte de l'argent ou passe par un service extérieur (hors GitHub et ce que le dépôt y utilise déjà :
    pull requests, CI, Sourcery, fusions, Pages).
- **Force de proposition en ergonomie et en style** (décidé par le porteur le 2026-12-16), comme un designer produit,
  appuyé sur `avocat-debutant` (ce qui bloque vraiment un débutant, pas un goût personnel) :
  - ergonomie qui ne change pas le style (libellé plus clair, espacement, ordre des éléments, une action en moins,
    lisibilité) : appliquée par délégation, listée au bilan ;
  - ce qui change ce que voit l'apprenant (animation, écran réorganisé, nouveau composant, parcours) : jamais appliqué ;
    écrit dans `docs/propositions-ux.md` (problème constaté, proposition, capture avant/après si possible, effort),
    le porteur choisit ;
  - tout reste dans la charte « Étincelle » ; une idée qui demande de modifier la charte le dit explicitement.
- **Questions** : toutes regroupées dans un seul message, une fois par jour au maximum. Un doute critique en sécurité y
  va aussi ; le contenu concerné n'est pas publié avant la réponse, le reste du travail continue.
- **Doutes de contenu non critiques** : dans `docs/doutes-contenu.md`, sans bloquer l'étape en cours.
- **Bilan** : 5 lignes par étape ; le bilan complet va dans la pull request.

## Méthode de travail par étapes (lots 1 à 7, une étape à la fois)

1. Lire le code réel. Ne considère jamais une fonction comme faite parce qu'un plan ou un document le dit.
2. Partir de main : branche `lot<N>-etape-<x.y>`. Annoncer les choix d'interprétation ; poser au porteur les
   décisions qui lui reviennent.
3. Tests de caractérisation du comportement actuel avant de le changer (commit séparé).
4. Implémenter par petits pas, un commit distinct par sous-étape (message : `Lot N · x.y : …`).
5. Ajouter des tests, puis les éprouver par mutation : le code cassé exprès, le test doit échouer.
6. Lancer `npm run verifier`, puis comparer à main : aucune vérification perdue, chaque nouvelle expliquée.
7. Rédiger le bilan (skill `bilan-etape`) : fichiers, changements, tests, limites, incidents honnêtes. Pousser la
   branche, puis S'ARRÊTER et attendre l'accord, sauf si la délégation permet de fusionner.
8. Après l'accord (ou dans le cadre de la délégation), et seulement alors :
   - fusionner ;
   - suivre la CI ;
   - vérifier la production (skill `verifier-production`) ;
   - rédiger le bilan final et proposer l'étape suivante, sans la commencer.
9. Au moindre problème, ne pas enchaîner : le signaler tel quel, sans l'enjoliver.
10. Bonnes pratiques BP1 à BP8 (bug reproduit d'abord, retour en arrière sans perte…) : skills `etape-lot`, `bilan-etape`.

## Garde-fous automatiques (`.claude/settings.json` → `.claude/hooks/garde-fous.mjs`)

- **D'abord, vérifier qu'ils sont actifs.** Claude Code ne lit `.claude/settings.json` que dans le dossier de départ de
  la session : une session ouverte sans le dépôt (cloné en cours de route) n'a aucun garde-fou (incident du 6 décembre
  2026). Signe : le tableau de bord ne s'est pas affiché à l'ouverture. Avant toute modification, lancer
  `node outils/sonde-garde-fous.mjs` : le garde-fou doit la refuser. Si elle s'exécute (« GARDE-FOUS INACTIFS »),
  lancer `node outils/activer-garde-fous.mjs <dossier de départ>` (hooks recopiés dans ses réglages, appliqués aussitôt),
  relancer la sonde et prévenir le porteur. Le porteur, lui, ouvre chaque session avec le dépôt sélectionné.
- En mode auto, une « demande de confirmation » ne remonte pas au porteur : le mode auto la tranche seul. Pour ces cas
  (fusion, garde-fous, contenu existant), n'agir qu'avec son accord écrit dans la conversation, ou dans le cadre de la
  section « Délégation » (fusion sur CI verte et revue de Sourcery terminée, correction plus prudente ou plus exacte).
- Refusé avant d'agir : modifier `js/circuit.js` (y compris par fusion ou cherry-pick qui le changerait) ; `git push`
  vers main (seule exception, ouverte par le porteur le 2026-12-30 et le 2027-01-01 : deux autres dépôts à lui, `DEPOTS_LIBRES`, et seulement sous
  la forme `git push <adresse complète> main`, sans option) ; supprimer, vider ou sortir un fichier de `tests/` ; réduire le nombre de `t.ok(` d'une suite ou de suites
  dans `tests/lancer.mjs` ; écrire un statut `valide` ou une ligne qui déclare une validation (« Validé par : <nom> »,
  « Statut : validé ») dans `data/`, `docs/` ou un autre `.json` / `.md` du projet (le mot seul passe : « non validé par
  un formateur ») ; retirer un identifiant de `tests/ids-figes.json` ; commiter l'un de ces changements. Permis :
  remettre `js/circuit.js` en état (`git restore --staged --worktree js/circuit.js`, ou `git checkout main -- js/circuit.js`).
- Demande de confirmation : fusion d'une pull request ; modifier `.claude/settings*.json`, `.claude/hooks/garde-fous.mjs`
  ou `creerTesteur()` de `tests/outils.mjs` ; modifier ou retirer une entrée existante de `data/*.json` (un ajout passe). Chemin de fusion, après l'accord : pull request vers main, puis fusion
  (la CI tourne aussi sur la pull request). En session cloud, `gh pr …` est refusé (GraphQL) : passer par l'API REST,
  commandes dans la skill `verifier-production`.
- Filet après chaque commande shell : si `js/circuit.js` ou un test a changé malgré tout (certaines formes, comme
  `cp /dev/null tests/….json`, ne sont vues qu'après coup), ou si une validation est apparue, Claude est prévenu aussitôt.
- Ne contourne jamais un refus, et ne désactive pas les hooks sans son accord. Les hooks lisent le shell de façon
  approchée : une assertion mise en commentaire passe au travers, mais la règle 1 s'applique quand même. Un script
  (node, python…) qui semble écrire et cite `js/circuit.js`, `tests/ids-figes.json`, `data/statuts.json` avec le mot
  `valide`, ou une ligne « Validé par : <nom> », est refusé, même s'il écrit ailleurs : l'écrire alors dans un fichier
  avec Write, puis le lancer. Tests des hooks : `node tests/lancer.mjs garde-fous`.

## Pièges connus

- Tests de navigation par hash : attendre que le nouvel écran soit affiché avant de le lire, sinon le test lit encore
  l'ancien DOM (exemple : `ouvrirFiche` de `tests/securite.mjs`).
- Les tirages aléatoires changent les nombres d'un journal de tests à l'autre : comparer les journaux normalisés
  (`.claude/skills/etape-lot/comparer.mjs`).
- Cache GitHub Pages : 10 min. Juste après un déploiement, un téléphone peut mélanger ancien et nouveau JS. Pour une
  fonction partagée, préférer un nouveau fichier à un nouvel export.
- Contenu : 3 distracteurs avec `pourquoiPas`, aucun biais de longueur, images muettes, `domaines`, `risque`, `norme`
  avec son édition dans `EDITIONS` de `js/normes.js` (détails : skill `ajouter-contenu`).

## Skills du dépôt

`/etape-lot` (mener une étape), `/bilan-etape` (bilan avant accord), `/verifier-production` (après une fusion),
`/ajouter-contenu` (exercice ou mémo), `/clore-session` (fin de session, met à jour `docs/etat.md`).
Sous-agents (`.claude/agents/`) : `avocat-debutant` (joue l'app comme un débutant complet et seul),
`relecteur-technique` (liste les erreurs techniques probables, lecture seule, ne valide jamais rien),
`code-reviewer` (relit le diff d'une pull request quand Sourcery est indisponible, lecture seule).

## Outils tiers : Ponytail, Graphify, Agent skills (installés le 2026-12-10 ; détails : `.claude/OUTILS-TIERS.md`)

- **Priorité** : ce fichier et les règles du projet passent avant ces outils. En cas de conflit, la règle du projet
  s'applique d'office, sans demander.
- **Ponytail** (actif à chaque session, `/ponytail lite|full|ultra`, « stop ponytail ») : « le plus petit changement »
  vaut pour le code de l'app, jamais pour les tests, les vérifications de sécurité ni les mutations. Il ne retire,
  n'élargit ni ne regroupe aucune assertion, ne saute aucune mutation, ne raccourcit pas `npm run verifier` ; son « un
  petit test » est un minimum, la règle 1 et la méthode (caractérisation, mutation) s'appliquent en entier.
- **Agent skills** (26 skills, 5 agents, commandes `/agent-skills-…`) : des aides, qui ne remplacent ni `/etape-lot`
  ni la délégation. Pas de SPEC.md, `tasks/`, CONSTRAINTS.md ni flux git à elles ; un doute non critique se tranche
  seul et va au bilan ; `/agent-skills-build auto` ou `/agent-skills-ship` ne valent jamais accord de fusion.
- **Graphify** (facultatif) : absent au démarrage d'une session cloud, son hook ne fait rien. Pour s'en servir :
  `/graphify` (installe `graphifyy`) ou `graphify update .` (code seul, sans LLM). `graphify-out/` est ignoré par git
  et jamais publié. Pas de sous-agents d'extraction sans demande du porteur.
