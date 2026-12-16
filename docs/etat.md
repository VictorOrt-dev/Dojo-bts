# État du projet : mis à jour le 2026-12-16

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- Commit de main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lots 1 et 2 (2.1 à 2.3) ; relecture sécurité (#10, #11) ; D5 (#14, #16) ; D4 (#17) ; outils tiers (#18) ; D2
  (#19, #21) ; BP1 à BP8 (#20) ; D6 (#24) ; délégation (#22, #25) ; V1 bâtiment complète (#26 à #33) ; lot 4 (#35 à #40).
- CI (B1, B3 : PR #12, #15) : un job « Tests automatisés », suites en parallèle (≈ 4 min). Sourcery : lu avant fusion (BP4).
- main protégée (« Protection de main », sans exception) : pull request, « Tests automatisés » verts, branche à jour
  avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ; si les
  trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## En attente de tes décisions (délégation du 11 décembre : voir CLAUDE.md ; doutes mineurs : `docs/doutes-contenu.md`)
- 2.4 journal d'erreurs : reporté (recommandé) ? · étendre D5 aux distracteurs de reconnaissance ?
- Goût (parcours d'avocat-debutant, V1 · 9) : noms des rangs et insignes ; séance proposée qui ne compte pas avant 24 h
  et « Belle séance. » à 6/8 ; « À vérifier » et « Objectifs à relire avec le formateur » montrés au débutant.
- Lot 4 : consignation en un bouton au banc et dans le dépannage : la décomposer en étapes à chaque intervention ? · un
  dépannage joué fait proposer S05 avant le socle (déblocage souple) : exiger les prérequis pour le débutant ?
- Au formateur : arrêt seul ou étiquette = « danger » ? sectionneur ouvert en charge ? seuils proportionnels ?

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. Défauts mineurs connus
- non vus : alias git qui fait un add (`git -c alias.x=add x f`), sonde dans `$(…)`, « Validé par : la tutrice jeanne
  martin » ; à tort : `git commit -m x f` refusé si un autre fichier hors index porte une validation, « pas encore
  validée par un formateur » compté comme validation (seul « non » est lu comme une négation).

## V1 · bâtiment complet : close le 2026-12-15 (10 modules sur 10, verrouillé par la suite `outillage`, O8)
- Critères (`outils/v1.mjs`) : ≥ 8 questions, ≥ 2 dépannages dont un de niveau I-II, ≥ 1 mémo, de S01 à S07 et H01 à H03.
- Faits : H01, H03, socle, H02, relecture sécurité, deux onglets (`relire()`), parcours d'avocat-debutant (10 modules).
- Reportés : 2.4, B2, exemples guidés, #13 ; `controler()` qui garderait les champs inconnus (PR #20, BP8). Pistes de
  contenu : lexique (TGBT, BR, MALT-CC, courbe, MONO, TRI…) ; dire « erreur de sécurité » dans la correction.

## Feuille de route (directive de pilotage) : en cours, lot 4
- Lot 3 : onglets faits (V1 · 8) ; IndexedDB attend le journal d'erreurs (2.4) : sauvegarde au plafond 175 Ko (≈ 5 Mo).
- Lot 4 · 4.1 relecture sécurité du banc (#35) ; 4.2 moteur pur en 7 étapes (#36, D7) ; 4.3 écran (nouvel écran, choix du
  porteur le 15), 2 scénarios en relecture ; 4.4 XP, suivi, mémos, pratique S05 et I02 (#38, D8), sauvegarde v4 (retour en v3 :
  app en lecture seule) ; parcours d'avocat-debutant (#40). Lot 5 · schémas SVG : attend ta charte de style. Lot 6 · sans formateur : la sécurité vient de l'app. Lot 7 · finition.

## Décisions ouvertes (au porteur, sauf mention)
- Pratique différée pour maîtriser un module ? (recommandé : non) · « Acquis » des dimensions sans aide ? (oui) · XP et
  insignes (lot 7 ; bonus « sans faute » acquis après indices, tranché le 11 ; indicateurs contradictoires) ; `#annonce` (Y3).
