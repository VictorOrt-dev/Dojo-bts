# État du projet : mis à jour le 2026-12-11

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY

## En production
- Commit de main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs` (à l'ouverture).
- En ligne : lot 1 ; lot 2 : 2.1, 2.2, 2.3 ; relecture sécurité (PR #10, #11 : courant dans le corps, différentiel,
  25 V et 12 V) ; D5, accueil du débutant (PR #14, #16 : une seule carte en tête, la plus urgente : série quittée, sinon
  révision, sinon séance ou socle ; le reste sous « Tout voir », annoncé ; la fin du socle compte une séance) ; D4
  (PR #17 : notice « à vérifier » une fois, pastille discrète, « Signaler un doute », liste copiable du Carnet) ; outils
  tiers Ponytail, Graphify, Agent skills (PR #18, `.claude/OUTILS-TIERS.md` ; rappel et MCP de Graphify exclus) ; D2,
  faux acquis après indices (PR #19, #21 : l'aide compte 24 h dès l'indice affiché) ; bonnes pratiques BP1 à BP8 (PR #20).
- CI (B1, B3 : PR #12, #15) : un job « Tests automatisés », suites en parallèle (≈ 4 min). Sourcery : lu avant fusion (BP4).
- main protégée (« Protection de main », sans exception) : pull request, « Tests automatisés » verts, branche à jour
  avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ; si les
  trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## En attente de tes décisions (délégation du 10 décembre : voir CLAUDE.md ; doutes mineurs : `docs/doutes-contenu.md`)
- Rien. Tranché le 11 : D2 (Carnet 2 → 3, Q3 de `tests/reussites.mjs`), BP1 à BP8, garde S01 (`tests/socle.mjs:71`).

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. 5 défauts mineurs connus
- un alias git qui fait un add (`git -c alias.x=add x f`) n'est pas vu ; la sonde lancée dans `$(…)` non plus ;
- « Validé par : la tutrice jeanne martin » (nom en minuscules derrière un titre, dans un champ) ne compte pas ;
- `git commit -m x f` (chemins nommés) refusé à tort si un autre fichier porte hors index une validation du formateur ;
- « pas encore validée par un formateur » compte comme une validation (seul « non » est lu comme une négation).

## Après D2 (faux acquis après indices : une autre panne ou 24 h, D4 de `docs/decisions.md`)
- À suivre : 2.4 · journal d'erreurs ; correctif : import (`controler()`). Reportés : B2, exemples guidés, `attendreAnimations` (#13).
- Lot 3 : deux onglets ouverts s'écrasent (Sourcery, PR #19) ; `controler()` qui garderait les champs inconnus (PR #20, BP8).

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), 7 étapes. Y traiter (relecture sécurité) : Marche relâché sans le montrer ;
  consignation en un bouton ; relais thermique en 20 s à 1,15 Ir, enroulement de 15 kW à 2,1 Ω, défaut terre du
  variateur à 0,3 MΩ. Lot 5 · schémas SVG. Lot 6 · sans formateur : la sécurité vient de l'app. Lot 7 · finition.

## Décisions ouvertes (au porteur, sauf mention)
- Mise en pratique différée pour maîtriser un module ? (recommandé : non) · « Acquis » des dimensions : seulement sans
  aide ? (recommandé : oui, 2.4 ou lot 7) · XP et insignes : autonomie, rétention, transfert (lot 7) ; `#annonce` (Y3).
- Lot 7 (porteur, 11 déc.) : le bonus « sans faute » (+20 XP) reste acquis sur une panne refaite juste après ses indices.
