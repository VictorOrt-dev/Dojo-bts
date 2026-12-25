# État du projet : mis à jour le 2026-12-25

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lots 1 et 2 (2.1 à 2.3) ; relecture sécurité ; D2, D4, D5, D6 ; délégation ; V1 bâtiment (#26 à #33) ; lot 4
  (#35 à #42) ; charte « Étincelle » (#43 à #45) ; 7 photos de matériel (#46) ; lot 5 · 5.1 à 5.3, symboles et schémas
  du bâtiment (#47) ; logique câblée du bâtiment (#49) et de l'industrie (#53) ; 5.4 : type AC, schémas industrie (#50, #51) ; finition (#56).
- CI ≈ 8 min (les suites « aucun bouton mort » en ajoutent 3) ; revue Sourcery, ou code-reviewer s'il est indisponible. main protégée (PR, CI verte, branche à jour).
  Échec passager de Pages : relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job.

## V1 présentable : GELÉE le 2026-12-25 (porteur)
**Seuls les défauts bloquants ou de sécurité sont corrigés ; tout le reste s'écrit dans `docs/apres-v1.md`, sans être codé.**
L'app doit être testée par 3 ou 4 vrais débutants, en bâtiment ET en industrie. Fait :
1. Schémas interactifs de logique câblée (#49, #53) ; limites dans `docs/doutes-contenu.md`.
2. Finition pour le débutant (#56, #59) : lexique, « Erreur de sécurité » dite en clair, exemple guidé (P19), « Mes erreurs »
   (2.4, D12), barre cachée en séance et sortie confirmée (P22 ; geste « retour » à essayer sur un vrai iPhone).
3. Parcours complets, en relecture : I03 et I04 (seuil V1), variateur (P21, D13, #63), automate (P20, D15, #66).
4. Tous les modules, exercices et pannes de banc joués par avocat-debutant (#65, #68, puis 2026-12-25), et corrigés.
5. Révision du jour (P25, D17) et choix Bâtiment / Industrie à la fin du socle (P26) ; suites « aucun bouton mort ».
6. Plus d'écran vide (`js/secours.js`), réponses trop prudentes = erreurs ordinaires (D18), « Mon bilan de test » dans le Carnet.
**Étape suivante : l'essai. Rien avant les retours des testeurs, sauf défaut bloquant ou de sécurité (porteur, 2026-12-25).**
Après la V1 : schémas du TGBT et du poste HTA/BT, exercice des serrures (`docs/parcours-industrie-manques.md`) ; `docs/apres-v1.md`.

## En attente de tes décisions (doutes mineurs : `docs/doutes-contenu.md`)
- Étendre D5 aux distracteurs de reconnaissance ? · Lot 4 : consignation en étapes à chaque intervention ?
- Goût (`docs/propositions-ux.md`) : P15 à P17, logique câblée ; rangs et insignes ; séance qui ne compte pas avant 24 h ;
  « Belle séance. » à 6/8 ; « À vérifier » et « Objectifs à relire… » montrés au débutant.
- Au formateur : arrêt seul ou étiquette = « danger » ? sectionneur ouvert en charge ? seuils proportionnels ? précoupure
  de Q1, KM2 puis KM1 en étoile-triangle (avec †) ? modéliser le verrouillage mécanique ? Type AC tranché (D11).
- Photos : recherche suspendue le 2026-12-19, 7 photos gardées, les autres appareils en dessin (`docs/photos-a-prendre.md`).

## Garde-fou : gelé le 2026-12-08, sauf défaut bloquant. Défauts mineurs connus
- non vus : alias git qui fait un add, sonde dans `$(…)`, « Validé par : la tutrice jeanne martin » ; à tort : commit
  refusé si un autre fichier hors index porte une validation, « pas encore validée » compté comme validation.

## Repères
- V1 bâtiment close le 2026-12-15 (`outils/v1.mjs`, O8). Reportés : B2, #13, `controler()` et champs inconnus ; sauvegarde au plafond 175 Ko (IndexedDB : à décider, le journal pèse 30 Ko au plus). Ensuite : lots 6 (sans formateur) et 7 (finition, XP).
- Ouvert : pratique différée (non) ; « Acquis » sans aide (oui) ; bonus « sans faute » (lot 7) ; `#annonce` (Y3).
