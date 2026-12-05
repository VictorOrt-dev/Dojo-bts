# État du projet : mis à jour le 2026-12-05

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif détaillé pour un nouvel
arrivant : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production

- main = `9683543` (lot 2 · 2.2), servi en version `9683543bc09c`, vérifié en production. 966 vérifications, 0 échec.
- Lot 1 terminé (1.1 à 1.4 bis). Lot 2 : 2.1 (quatre dimensions) et 2.2 (sécurité non compensable) en ligne.
- Contenu : 14 modules, 178 éléments (86 reco, 37 calculs, 30 cas, 17 pannes de banc, 8 isolement), 26 mémos,
  4 bancs. Registre : 242 contenus, 0 validé, 30 en relecture, 212 à vérifier. `competenceReferentiel` vide.

## En attente de l'accord du porteur (rien de fusionné)

- `lot2-etape-2.3` (`5f72489` : deux tests de la 2.2 fiabilisés ; `c22d484` : qualité des réussites avec aide,
  autonome, différée, transfert). 984 vérifications, 0 échec. Après l'accord : fusion, CI, vérification de production.
- `outillage-claude` : CLAUDE.md, ce fichier, 5 skills, garde-fous (+27 vérifications). Actifs dès que la branche
  est extraite ; les nouvelles sessions cloud partent de main, donc pour elles seulement après la fusion.

## Prochaine étape proposée (ne pas commencer sans accord)

- 2.4 · journal d'erreurs et métacognition (confiance déclarée / résultat réel, lacunes récurrentes) ; journal de
  taille bornée dans la sauvegarde actuelle, déplacé en IndexedDB au lot 3.

## Feuille de route (directive de pilotage)

- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), scénario en 7 étapes : symptôme → risques → hypothèses → contrôles →
  résultats → interprétation → conclusion. Lot 5 · schémas en SVG (à cadrer).
- Lot 6 · contenus relus et validés par un formateur, rattachés au référentiel. Lot 7 · finition (récompenser
  autonomie et rétention, série par séance complète, tests plus rapides).

## Décisions ouvertes (au porteur, sauf mention)

- Exiger une mise en pratique différée pour maîtriser un module ? (recommandé : non pour l'instant)
- Étape « Banc » du parcours : exiger une panne sans indice ? (recommandé : non, la maîtrise le demande déjà)
- « Acquis » des dimensions : seulement les réussites sans aide ? (recommandé : oui, en 2.4 ou au lot 7)
- XP et insignes pour l'autonomie, la rétention et le transfert (lot 7) ; annonce des insignes par `#annonce` (modifie Y3).
- Formateur : valider les règles automatiques, relire les 242 contenus, remplir le référentiel.
