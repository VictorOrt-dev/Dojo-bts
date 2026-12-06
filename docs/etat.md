# État du projet : mis à jour le 2026-12-06

Mis à jour en fin de session (skill `clore-session`), 40 lignes au plus. Récapitulatif détaillé pour un nouvel
arrivant : https://claude.ai/artifact/G6pxZQu2cE2WmCHkvQwVGY (5 décembre 2026).

## En production
- main = `1d8de75` (servi : `1d8de75b7652`), 1 014 vérifications, 0 échec, production vérifiée : 21/21. En ligne :
  lot 1 ; lot 2 : 2.1 (quatre dimensions), 2.2 (sécurité non compensable), 2.3 (qualité des réussites, 6 décembre).
- Contenu : 14 modules, 178 éléments (86 reco, 37 calculs, 30 cas, 17 pannes de banc, 8 isolement), 26 mémos,
  4 bancs. Registre : 242 contenus, 0 validé, 30 en relecture, 212 à vérifier. `competenceReferentiel` vide.
- main protégée sur GitHub depuis le 6 décembre (règle « Protection de main », sans exception) : pull request
  obligatoire, « Tests automatisés » verts, branche à jour avec main, ni suppression ni push forcé.
- Déploiement GitHub Pages en échec passager (« try again later ») aux deux dernières fusions : relancer tout le
  workflow sur main (`workflow_dispatch`), jamais le seul job (erreur « Multiple artifacts »).

## En attente de l'accord du porteur
- Rien.

## Prochaine étape proposée (ne pas commencer sans accord)
- 2.4 · journal d'erreurs et métacognition (confiance / résultat, lacunes) ; borné ici, en IndexedDB au lot 3.
- Remarques mineures de Sourcery sur la 2.3, vérifiées dans le code (ses 6 alertes `innerHTML` : faux positifs) :
  - socle : revenu par « Revoir le pilier », les 3 réponses du quiz comptent « avec aide » (erreur prudente) → 2.4 ;
  - accueil : la réussite avec aide n'y est signalée qu'une fois les autres critères remplis (la fiche le dit) → 2.4 ;
  - import d'une sauvegarde : un transfert y est accepté sans réussite ni mode pratique (`controler()`) → correctif ;
  - deux onglets ouverts s'écrasent l'un l'autre (déjà le cas avant la 2.3) → lot 3.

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
- Formateur : valider `docs/decisions.md` (D1 : qualité des réussites) et les autres règles automatiques, relire les
  242 contenus, remplir le référentiel.
