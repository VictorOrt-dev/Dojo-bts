# État du projet : mis à jour le 2026-12-23

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lots 1 et 2 (2.1 à 2.3) ; relecture sécurité ; D2, D4, D5, D6 ; délégation ; V1 bâtiment (#26 à #33) ; lot 4
  (#35 à #42) ; charte « Étincelle » (#43 à #45) ; 7 photos de matériel (#46) ; lot 5 · 5.1 à 5.3, symboles et schémas
  du bâtiment (#47) ; écran Logique câblée du bâtiment, minuterie (#49) ; 5.4 : type AC (D11), schémas industrie (#50, #51).
- CI ≈ 4 min ; revue Sourcery, ou code-reviewer s'il est indisponible. main protégée (PR, CI verte, branche à jour).
  Échec passager de Pages : relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job.

## Objectif en cours : V1 présentable (fixé par le porteur le 2026-12-19)
L'app prête à être testée par 3 ou 4 vrais débutants, en bâtiment ET en industrie. Dans l'ordre :
1. Schémas interactifs de logique câblée (prédire, voir le courant, compléter). Fait : écran et bâtiment (#49), schémas
   de l'industrie dessinés (#50 : direct, inversion, étoile-triangle, temporisations). Reste : l'industrie à l'écran ;
   `js/logique.js` ne connaît pas encore le contact thermique, les temporisés au travail ni les pôles du contacteur.
2. Finition pour le débutant : lexique des sigles, « erreur de sécurité » dit en clair, exemple guidé au premier
   calcul, journal d'erreurs (2.4).
3. Parcours bâtiment et industrie complets, du socle aux derniers modules, sans module trop mince ; liste de ce qui
   manque côté industrie.
4. Les deux parcours joués par avocat-debutant, du premier lancement à la fin d'un module ; corriger ce qui bloque.
En attente : présentable à un formateur (P3 de l'audit pédagogique), faute de formateur pour l'instant.

## En attente de tes décisions (doutes mineurs : `docs/doutes-contenu.md`)
- Étendre D5 aux distracteurs de reconnaissance ? · Lot 4 : consignation en étapes à chaque intervention ?
- Goût : noms des rangs et insignes ; séance qui ne compte pas avant 24 h ; « Belle séance. » à 6/8 ; « À vérifier »
  et « Objectifs à relire avec le formateur » montrés au débutant.
- Au formateur : arrêt seul ou étiquette = « danger » ? sectionneur ouvert en charge ? seuils proportionnels ? contact
  de précoupure de Q1 et ordre KM2 puis KM1 (étoile-triangle) : dessinés en attendant, avec †. Type AC tranché (D11).
- Photos : recherche suspendue le 2026-12-19, 7 photos gardées, les autres appareils en dessin (`docs/photos-a-prendre.md`).

## Garde-fou : gelé le 2026-12-08, sauf défaut bloquant. Défauts mineurs connus
- non vus : alias git qui fait un add, sonde dans `$(…)`, « Validé par : la tutrice jeanne martin » ; à tort : commit
  refusé si un autre fichier hors index porte une validation, « pas encore validée » compté comme validation.

## Repères
- V1 bâtiment close le 2026-12-15 (`outils/v1.mjs`, O8). Reportés : B2, #13, `controler()` et champs inconnus ;
  sauvegarde au plafond 175 Ko (IndexedDB attend 2.4). Ensuite : lots 6 (sans formateur) et 7 (finition, XP).
- Ouvert : pratique différée (non) ; « Acquis » sans aide (oui) ; bonus « sans faute » (lot 7) ; `#annonce` (Y3).
