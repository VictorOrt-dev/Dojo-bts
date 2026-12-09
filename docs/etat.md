# État du projet : mis à jour le 2026-12-09

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif détaillé pour un nouvel
arrivant : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- Commit de main, version en ligne, contenu, registre et pull requests : donnés à l'ouverture de chaque session par
  `node outils/tableau-de-bord.mjs`. Ce fichier ne recopie plus ces valeurs, qui se périmaient à chaque fusion.
- En ligne : lot 1 ; lot 2 : 2.1, 2.2, 2.3 (qualité des réussites, production vérifiée : 21/21). Référentiel vide.
- Relecture sécurité en ligne : critiques (8 déc.), 31 importantes et D5 (PR #6 à #8), mineures (PR #10). « À vérifier ».
- main protégée sur GitHub (règle « Protection de main », sans exception) : pull request, « Tests automatisés » verts,
  branche à jour avec main, ni suppression ni push forcé. Échec passager de Pages : deux nouvelles tentatives automatiques ;
  si les trois échouent, relancer tout le workflow sur main (`workflow_dispatch`), jamais le seul job (« Multiple artifacts »).

## Garde-fou : gelé par le porteur le 2026-12-08, sauf défaut bloquant. 4 défauts mineurs connus
- un alias git qui fait un add (`git -c alias.x=add x f`) n'est pas vu ; la sonde lancée dans `$(…)` non plus ;
- « Validé par : la tutrice jeanne martin » (nom en minuscules derrière un titre, dans un champ) ne compte pas ;
- `git commit -m x f` (chemins nommés) refusé à tort si un autre fichier porte hors index une validation du formateur.

## Prochaine étape proposée (ne pas commencer sans accord)
- Relecture sécurité (`docs/audits/2026-12-06-securite.md`) : décisions du porteur sur les mineures (verdicts, D5 élargie,
  isolement, calculs, habilitation, sources) sur la branche securite-decisions, en attente de « accord pour fusionner ».
- D2 (tranché par le porteur) : faux acquis après indices → une autre panne du module ou un écart de 24 h (Q3 changera).
- Mentions « à vérifier » : une notice au début, une pastille discrète, un bouton « Signaler un doute ».
- Puis 2.4 · journal d'erreurs et métacognition, avec les remarques de Sourcery sur la 2.3 (socle « Revoir le pilier »,
  accueil « avec aide ») ; correctif à part : import d'une sauvegarde (`controler()`). Exemples guidés : plus tard.

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), scénario en 7 étapes : symptôme → risques → hypothèses → contrôles →
  résultats → interprétation → conclusion. Y traiter (relecture sécurité) : Marche relâché sans le montrer ; consignation
  en un bouton ; relais thermique en 20 s à 1,15 Ir, enroulement de 15 kW à 2,1 Ω, défaut terre du variateur à 0,3 MΩ.
- Lot 5 · schémas en SVG (à cadrer).
- Lot 6 · pas de formateur avant longtemps : la sécurité vient de l'app elle-même (relectures, avertissements) ; rien ne
  passe en « validé ». Lot 7 · finition (autonomie et rétention récompensées, série par séance, tests plus rapides).

## Décisions ouvertes (au porteur, sauf mention)
- Mise en pratique différée pour maîtriser un module ? (recommandé : non pour l'instant)
- « Acquis » des dimensions : seulement les réussites sans aide ? (recommandé : oui, en 2.4 ou au lot 7)
- XP et insignes pour l'autonomie, la rétention et le transfert (lot 7) ; annonce des insignes par `#annonce` (modifie Y3).
