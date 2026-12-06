# État du projet : mis à jour le 2026-12-06

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif détaillé pour un nouvel
arrivant : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- Lot 2 · 2.3 (qualité des réussites : avec aide, autonome, différée, transfert) fusionné le 6 décembre avec l'accord
  du porteur, sur `03a27b7` (outillage Claude, vérifié en production : 15/15). 1 014 vérifications, 0 échec.
- Lot 1 terminé ; lot 2 : 2.1 (quatre dimensions), 2.2 (sécurité non compensable) et 2.3 en ligne.
- Contenu : 14 modules, 178 éléments (86 reco, 37 calculs, 30 cas, 17 pannes de banc, 8 isolement), 26 mémos,
  4 bancs. Registre : 242 contenus, 0 validé, 30 en relecture, 212 à vérifier. `competenceReferentiel` vide.
- Tests instables de la suite `securite` (3 échecs sur 12 lancements de l'ancien main, l'app étant juste) : corrigés
  par `5f72489`, fusionné avec la 2.3. La vérification « examen blanc » est reformulée et plus stricte, pas retirée.
- Règles automatiques en attente du formateur : `docs/decisions.md` (D1 : qualité des réussites).

## En attente de l'accord du porteur
- Rien.

## Prochaine étape proposée (ne pas commencer sans accord)
- 2.4 · journal d'erreurs et métacognition (confiance / résultat, lacunes) ; borné ici, en IndexedDB au lot 3.

## Feuille de route (directive de pilotage)
- Lot 3 · persistance : interface de stockage, IndexedDB pour l'historique et le journal, onglets sans écrasement.
- Lot 4 · moteur de dépannage pur (Node), scénario en 7 étapes : symptôme → risques → hypothèses → contrôles →
  résultats → interprétation → conclusion. Lot 5 · schémas en SVG (à cadrer).
- Lot 6 · contenus relus et validés par un formateur, rattachés au référentiel. Lot 7 · finition (récompenser
  autonomie et rétention, série par séance complète, tests plus rapides).

## Décisions ouvertes (au porteur, sauf mention)
- Protection de la branche main sur GitHub (dernier verrou contre un push direct) : à activer par le porteur.
- Exiger une mise en pratique différée pour maîtriser un module ? (recommandé : non pour l'instant)
- Étape « Banc » du parcours : exiger une panne sans indice ? (recommandé : non, la maîtrise le demande déjà)
- « Acquis » des dimensions : seulement les réussites sans aide ? (recommandé : oui, en 2.4 ou au lot 7)
- XP et insignes pour l'autonomie, la rétention et le transfert (lot 7) ; annonce des insignes par `#annonce` (modifie Y3).
- Formateur : valider `docs/decisions.md` et les autres règles automatiques, relire les 242 contenus, remplir le
  référentiel.
