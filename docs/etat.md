# État du projet : mis à jour le 2026-12-24

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lots 1 et 2 (2.1 à 2.3) ; relecture sécurité ; D2, D4, D5, D6 ; délégation ; V1 bâtiment (#26 à #33) ; lot 4
  (#35 à #42) ; charte « Étincelle » (#43 à #45) ; 7 photos de matériel (#46) ; lot 5 · 5.1 à 5.3, symboles et schémas
  du bâtiment (#47) ; logique câblée du bâtiment (#49) et de l'industrie (#53) ; 5.4 : type AC, schémas industrie (#50, #51) ; finition (#56).
- CI ≈ 4 min ; revue Sourcery, ou code-reviewer s'il est indisponible. main protégée (PR, CI verte, branche à jour).
  Échec passager de Pages : relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job.

## Objectif en cours : V1 présentable (fixé par le porteur le 2026-12-19)
L'app prête à être testée par 3 ou 4 vrais débutants, en bâtiment ET en industrie. Dans l'ordre :
1. Schémas interactifs de logique câblée : fait (bâtiment #49, industrie #53 : 4 + 4 exercices en relecture ; limites
   dans `docs/doutes-contenu.md` : verrouillage mécanique, inertie, réarmement du thermique).
2. Finition pour le débutant : fait (#56, #59) : lexique (46 termes, dont 8 de l'industrie), « Erreur de sécurité »
   touchable et dite en clair, logique câblée à l'accueil, exemple guidé au premier calcul (P19), « Mes erreurs » et confiance (2.4,
   D12), barre cachée en séance et sortie confirmée (P22 ; geste « retour » à essayer sur un vrai iPhone).
3. Parcours complets, sans module trop mince : fait, en relecture (2026-12-24) : I03 et I04 au seuil V1, exercice du variateur
   (I02, P21, D13, #63), exercice de l'automate (I01, P20, D15, #66). **Le parcours industrie est prêt à être joué en entier.**
4. À faire, par l'autre session : les deux parcours joués par avocat-debutant, du premier lancement à la fin d'un module ;
   corriger ce qui bloque.
Après la V1 : schémas du TGBT et du poste HTA/BT, exercice des serrures (`docs/parcours-industrie-manques.md`) ; présentable à un formateur (P3), faute de formateur.

## En attente de tes décisions (doutes mineurs : `docs/doutes-contenu.md`)
- D15 : aligner `logique-temporisations` (24 V relié au 0 V, compté « Erreur de sécurité ») ? · Étendre D5 aux distracteurs de reconnaissance ? · Lot 4 : consignation en étapes à chaque intervention ?
- Goût (`docs/propositions-ux.md`) : P15 à P18, logique câblée ; rangs et insignes ; séance qui ne compte pas avant
  24 h ; « Belle séance. » à 6/8 ; « À vérifier » et « Objectifs à relire… » montrés au débutant.
- Au formateur : arrêt seul ou étiquette = « danger » ? sectionneur ouvert en charge ? seuils proportionnels ? précoupure
  de Q1, KM2 puis KM1 en étoile-triangle (avec †) ? modéliser le verrouillage mécanique ? Type AC tranché (D11).
- Photos : recherche suspendue le 2026-12-19, 7 photos gardées, les autres appareils en dessin (`docs/photos-a-prendre.md`).

## Garde-fou : gelé le 2026-12-08, sauf défaut bloquant. Défauts mineurs connus
- non vus : alias git qui fait un add, sonde dans `$(…)`, « Validé par : la tutrice jeanne martin » ; à tort : commit
  refusé si un autre fichier hors index porte une validation, « pas encore validée » compté comme validation.

## Repères
- V1 bâtiment close le 2026-12-15 (`outils/v1.mjs`, O8). Reportés : B2, #13, `controler()` et champs inconnus ; sauvegarde au plafond 175 Ko (IndexedDB : à décider, le journal pèse 30 Ko au plus). Ensuite : lots 6 (sans formateur) et 7 (finition, XP).
- Ouvert : pratique différée (non) ; « Acquis » sans aide (oui) ; bonus « sans faute » (lot 7) ; `#annonce` (Y3).
