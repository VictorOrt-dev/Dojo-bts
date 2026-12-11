# État du projet : mis à jour le 2026-12-11

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- Commit de main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lots 1 et 2 (2.1 à 2.3) ; relecture sécurité (PR #10, #11) ; D5 accueil (#14, #16) ; D4 statuts visibles
  (#17) ; outils tiers (#18) ; D2 faux acquis (#19, #21) ; BP1 à BP8 (#20) ; S03, S04, S05, H02 à 8 questions et D6, la
  maîtrise acquise reste (#24) ; délégation du 11 décembre (#22, #25).
- CI (B1, B3 : PR #12, #15) : un job « Tests automatisés », suites en parallèle (≈ 4 min). Sourcery : lu avant fusion (BP4).
- main protégée (« Protection de main », sans exception) : pull request, « Tests automatisés » verts, branche à jour
  avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ; si les
  trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## En attente de tes décisions (délégation du 11 décembre : voir CLAUDE.md ; doutes mineurs : `docs/doutes-contenu.md`)
- Rien.

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. Défauts mineurs connus
- non vus : alias git qui fait un add (`git -c alias.x=add x f`), sonde dans `$(…)`, « Validé par : la tutrice jeanne
  martin » ; à tort : `git commit -m x f` refusé si un autre fichier hors index porte une validation, « pas encore
  validée par un formateur » compté comme validation (seul « non » est lu comme une négation).

## V1 · bâtiment complet (validée par le porteur le 2026-12-11 ; enchaînée seule, délégation)
- But : un débutant seul va de S01 à H03 et maîtrise chaque module. Critères (`outils/v1.mjs`, audit, tableau de bord) :
  ≥ 8 questions, ≥ 2 dépannages (cas ou banc) dont un de niveau I-II, ≥ 1 mémo, pour S01 à S07 et H01 à H03.
- Étapes : 1 mesure · 2 journal d'erreurs (2.4) · 3 H01 · 4 H03 · 5 socle (S01, S02, S04, S06, S07) · 6 H02 · 7 relecture
  sécurité du bâtiment · 8 deux onglets sans écrasement (lot 3) · 9 parcours d'avocat-debutant · 10 clôture (tests V1).
- Choix du porteur : industrie visible telle quelle ; dépannage = cas et bancs enrichis (pas de nouvel écran) ; pas
  d'insigne de fin de V1. Hors V1 : IndexedDB, moteur de dépannage (lot 4), schémas SVG (lot 5), XP et insignes (lot 7).
- Reportés : B2, exemples guidés, #13 ; `controler()` qui garderait les champs inconnus (PR #20, BP8).

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), 7 étapes. Y traiter (relecture sécurité) : Marche relâché sans le montrer ;
  consignation en un bouton ; relais thermique en 20 s à 1,15 Ir, enroulement de 15 kW à 2,1 Ω, défaut terre du
  variateur à 0,3 MΩ. Lot 5 · schémas SVG. Lot 6 · sans formateur : la sécurité vient de l'app. Lot 7 · finition.

## Décisions ouvertes (au porteur, sauf mention)
- Pratique différée pour maîtriser un module ? (recommandé : non) · « Acquis » des dimensions sans aide ? (oui) · XP et
  insignes (lot 7 ; tranché le 11 : le bonus « sans faute » reste acquis après indices) ; `#annonce` (Y3).
