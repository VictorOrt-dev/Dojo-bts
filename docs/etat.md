# État du projet : mis à jour le 2026-12-10

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif pour un nouvel arrivant :
https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- Commit de main, version en ligne, contenu, registre, pull requests : `node outils/tableau-de-bord.mjs`, lancé à
  l'ouverture de chaque session (ce fichier ne recopie plus ces valeurs, qui se périmaient à chaque fusion).
- En ligne : lot 1 ; lot 2 : 2.1, 2.2, 2.3 (qualité des réussites, production vérifiée : 21/21). Référentiel vide.
- Relecture sécurité en ligne : critiques, importantes (D5 sur 12 choix), mineures sans ambiguïté (PR #10), textes
  « à vérifier ». Audit B1 en ligne le 10 décembre (PR #12, production 15/15) : `npm run verifier` en parallèle
  (≈ 3 min), CI en série jusqu'à B3. Mesure de taille intermittente sous charge : attendre la fin des animations.
- main protégée (« Protection de main », sans exception) : pull request, « Tests automatisés » verts, branche à jour
  avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ; si les
  trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## En attente de ton accord
- PR #11 `securite-decisions` (décisions du porteur sur les erreurs mineures) : tests verts sur sa branche, mais en
  retard sur main depuis B1. À mettre à jour avec main avant la fusion (README.md et docs/etat.md à réconcilier).

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. 4 défauts mineurs connus
- un alias git qui fait un add (`git -c alias.x=add x f`) n'est pas vu ; la sonde lancée dans `$(…)` non plus ;
- « Validé par : la tutrice jeanne martin » (nom en minuscules derrière un titre, dans un champ) ne compte pas ;
- `git commit -m x f` (chemins nommés) refusé à tort si un autre fichier porte hors index une validation du formateur.

## Prochaine étape proposée (ne pas commencer sans accord)
- D2 (tranché par le porteur) : faux acquis après indices → une autre panne du module ou un écart de 24 h (Q3 changera).
- Mentions « à vérifier » : une notice au début, une pastille discrète, un bouton « Signaler un doute ».
- Puis 2.4 · journal d'erreurs et métacognition, avec les remarques de Sourcery sur la 2.3 (socle « Revoir le pilier »,
  accueil « avec aide ») ; correctif à part : import d'une sauvegarde (`controler()`). Exemples guidés : plus tard.
- Audit outils : B2 (journal de la CI comme référence de main), puis B3 (CI répartie en jobs, chaque suite couverte).

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), 7 étapes du symptôme à la conclusion ; y traiter le banc qui relâche Marche
  sans le montrer (point 27). Lot 5 · schémas SVG. Lot 6 · sans formateur : la sécurité vient de l'app. Lot 7 · finition.

## Décisions ouvertes (au porteur, sauf mention)
- Mise en pratique différée pour maîtriser un module ? (recommandé : non) · « Acquis » des dimensions : seulement sans
  aide ? (recommandé : oui, 2.4 ou lot 7) · XP et insignes : autonomie, rétention, transfert (lot 7) ; `#annonce` (Y3).
