# État du projet : mis à jour le 2026-12-05

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif détaillé pour un nouvel
arrivant : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- App : lot 2 · 2.2 (`9683543`, servi en `9683543bc09c`), vérifiée en production. Lot 1 terminé ; 2.1 et 2.2 en ligne.
- `outillage-claude` (CLAUDE.md, ce fichier, 5 skills, garde-fous) fusionné dans main le 5 décembre avec l'accord du
  porteur : app inchangée, seule la version servie change. 996 vérifications, 0 échec (dont 30 de garde-fous).
- Contenu : 14 modules, 178 éléments (86 reco, 37 calculs, 30 cas, 17 pannes de banc, 8 isolement), 26 mémos,
  4 bancs. Registre : 242 contenus, 0 validé, 30 en relecture, 212 à vérifier. `competenceReferentiel` vide.

## En attente de l'accord du porteur (rien de fusionné)
- `lot2-etape-2.3` (`5f72489` : deux tests de la 2.2 fiabilisés ; `c22d484` : qualité des réussites avec aide,
  autonome, différée, transfert). 984 vérifications, 0 échec. Après l'accord : fusion, CI, vérification de production.

## Problème à traiter : tests instables de la suite `securite` (présents sur main)
- Sur main (`9683543`), 12 lancements de `node tests/lancer.mjs securite` : 3 échecs, l'app étant juste (et 1 échec
  sur 3 suites complètes de `outillage-claude`). « examen blanc » (2 fois) : la question rendue critique plus haut
  dans le test, tirée puis passée à l'examen, garde son erreur, or le test exige « aucune ». « fiche S03 » (1 fois) :
  le test lit la pastille de la fiche précédente, pas encore remplacée à l'écran.
- Correction proposée, déjà écrite sur `lot2-etape-2.3` (`5f72489`), sans rien relâcher : comparer chaque question
  passée à son état d'avant l'examen ; attendre la fiche du module demandé. D'ici là, un échec en CI se relance.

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
