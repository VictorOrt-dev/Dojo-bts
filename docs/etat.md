# État du projet : mis à jour le 2026-12-10

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif pour un nouvel arrivant :
https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- Commit de main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs`, lancé à
  l'ouverture de chaque session (ce fichier ne recopie plus ces valeurs, qui se périmaient à chaque fusion).
- En ligne : lot 1 ; lot 2 : 2.1, 2.2, 2.3 (qualité des réussites, production vérifiée : 21/21). Référentiel vide.
- Relecture sécurité : critiques, importantes (D5 sur 12 choix), mineures sans ambiguïté (PR #10). Audit B1 (PR #12) :
  tests en parallèle (≈ 3 min), CI en série jusqu'à B3 ; toute mesure de taille attend la fin des animations.
- main protégée (« Protection de main », sans exception) : pull request, « Tests automatisés » verts, branche à jour
  avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ; si les
  trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## En attente de tes décisions
- PR #11 `securite-decisions` : à jour avec main, tests verts. Sourcery : 4 fausses alertes, 3 remarques réelles : à 50 V
  « pieds dans l'eau » avec 1 000 à 5 000 Ω de peau sèche, courant sous-estimé (ajouté par la PR) ; D5 élargie, mais
  restent « mauvais » : régler au jugé à 10 In (hta-enclenchement), désactiver la détection de surtension (variateur).

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. 4 défauts mineurs connus
- un alias git qui fait un add (`git -c alias.x=add x f`) n'est pas vu ; la sonde lancée dans `$(…)` non plus ;
- « Validé par : la tutrice jeanne martin » (nom en minuscules derrière un titre, dans un champ) ne compte pas ;
- `git commit -m x f` (chemins nommés) refusé à tort si un autre fichier porte hors index une validation du formateur.

## Prochaine étape choisie par le porteur : le débutant (audit du 6 décembre), plan court à valider avant de coder
- D5 : accueil simplifié (une carte, un bouton visible sans défiler, un seul compteur). D4 : notice « à vérifier » une
  fois, pastille discrète, bouton « Signaler un doute ». D2 : faux acquis après indices (une autre panne ou 24 h).
- Puis 2.4 · journal d'erreurs (remarques de Sourcery sur la 2.3) ; correctif à part : import (`controler()`).
  Reportés : audit outils B2 (CI comme référence de main) et B3 (CI en jobs) ; exemples guidés.

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), 7 étapes. Y traiter (relecture sécurité) : Marche relâché sans le montrer ;
  consignation en un bouton ; relais thermique en 20 s à 1,15 Ir, enroulement de 15 kW à 2,1 Ω, défaut terre du
  variateur à 0,3 MΩ. Lot 5 · schémas SVG. Lot 6 · sans formateur : la sécurité vient de l'app. Lot 7 · finition.

## Décisions ouvertes (au porteur, sauf mention)
- Mise en pratique différée pour maîtriser un module ? (recommandé : non) · « Acquis » des dimensions : seulement sans
  aide ? (recommandé : oui, 2.4 ou lot 7) · XP et insignes : autonomie, rétention, transfert (lot 7) ; `#annonce` (Y3).
