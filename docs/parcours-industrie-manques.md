# Parcours industrie : ce qui manque (relevé du 2026-12-23, rien n'est codé)

Demandé par le porteur le 2026-12-23 (objectif « V1 présentable », point 3). Relevé sur le code de main après #57 :
`js/modules-donnees.js`, `data/*.json`, registre des statuts. Mêmes critères que la V1 bâtiment (`outils/v1.mjs`) :
8 questions de reconnaissance, 2 dépannages dont un de niveau I ou II, 1 fiche mémo.

## Où en est chaque module

| Module | Reconnaissance | Dépannage (cas + banc) | Mémos | Logique câblée | Au seuil V1 ? |
|---|---|---|---|---|---|
| I01 · Commande TBT, capteurs et automates | 9 | 5 + 3 (dont 4 de niveau I) | 3 | 2 (direct, temporisations) | oui |
| I02 · Moteur asynchrone, départ moteur et variateur | 12 | 5 + 5 (dont 1 de niveau I), + 1 scénario | 3 | 2 (inversion, étoile-triangle) | oui |
| I03 · Réseaux triphasés et dimensionnement | **0** | **1** (niveau III) | 2 | 0 | **non** |
| I04 · Poste HTA/BT et transformateur | **5** | 4 (dont 1 de niveau I) | 2 | 0 | **non** |

## Ce qui manque pour atteindre le seuil

1. **I03, reconnaissance : 8 questions** (aucune aujourd'hui). Pistes : lire une tension simple et une tension
   composée sur un appareil, repérer L1, L2, L3, N, PE dans un TGBT, contrôleur d'ordre des phases, section et mode
   de pose d'un câble.
2. **I03, dépannage : 1 de plus, de niveau I ou II.** Le seul cas (`neutre-tgbt`) est de niveau III. Pistes : une
   chute de tension en bout de câble trop long, un déséquilibre de charge entre phases. (La phase manquante existe
   déjà en I02 : cas `moteur-grogne`, panne de banc `fusible-l2`.)
3. **I04, reconnaissance : 3 questions** (5 sur 8). Pistes : cellule d'arrivée, cellule de protection du
   transformateur, serrure de verrouillage, plaque du transformateur.

## Modules trop minces, même au seuil (« sans module trop mince »)

- **I03 n'est fait que de calculs** (10 calculs, 1 cas). Aucune pratique interactive : ni banc, ni schéma, ni
  logique câblée. Piste : un schéma unifilaire de TGBT industriel (dessiné comme les schémas de
  `data/schemas-industrie.json`).
- **I04 n'a aucune pratique interactive.** L'ordre des manœuvres d'un poste et ses serrures, objectif du module,
  se prêteraient à un exercice en 4 étapes (prédire, observer, comprendre, compléter) sur une séquence de clés.
  Il faudrait un nouveau type d'organe (serrure), donc toucher à `js/logique.js`. Pas de schéma unifilaire du poste.
- **I02 : le variateur n'a pas de pratique interactive** (il est vu en question, cas, calcul et fiche). Pas de schéma
  de raccordement du variateur, pas de banc.
- **I01 : l'automate n'a pas de pratique interactive** (questions, calculs, cas, fiche). Pas d'exercice de câblage
  d'un capteur sur une entrée d'automate.
- **Mesures d'isolement de l'industrie rattachées au socle** : `iso-moteur-variateur`, `iso-moteur-vernis`,
  `iso-commande-24v`, `iso-alternateur-humide` sont dans S07, aucune dans I01 ou I02, comme le prévoit le plan
  (`docs/modules-proposition.md`). Les déplacer ne crée rien mais retire 4 scénarios à S07 (un élément n'appartient
  qu'à un module) et change la progression de S07 des apprenants : à ne faire que si tu le choisis.

## Logique câblée de l'industrie : limites connues (déjà dans `docs/doutes-contenu.md`)

- Verrouillage mécanique non modélisé (seul le verrouillage électrique agit), pas d'inertie du moteur, pas de
  réarmement du relais thermique.
- Le contact de précoupure Q1 13-14 est toujours fermé à l'écran : on ne manœuvre pas le sectionneur.

## Statuts

Sur les 87 contenus rattachés à I01 à I04 : 82 « à vérifier », 5 « en relecture », aucun validé.
C'est le chantier de « présentable à un formateur », en attente faute de formateur.

## Ordre proposé (à toi de choisir)

1. I03 : 8 questions et 1 dépannage de niveau I ou II (atteint le seuil ; contenu seul, rien à coder).
2. I04 : 3 questions (atteint le seuil).
3. Décider si les mesures d'isolement de l'industrie passent de S07 à I01 et I02.
4. Schéma unifilaire du TGBT (I03) et du poste HTA/BT (I04), puis l'exercice des serrures (I04, nouvelle fonction).
