# Parcours industrie : ce qui manque (relevé du 2026-12-23, mis à jour le 2026-12-24)

Demandé par le porteur le 2026-12-23 (objectif « V1 présentable », point 3). Relevé sur le code de main après #57 :
`js/modules-donnees.js`, `data/*.json`, registre des statuts. Mêmes critères que la V1 bâtiment (`outils/v1.mjs`) :
8 questions de reconnaissance, 2 dépannages dont un de niveau I ou II, 1 fiche mémo.

## Où en est chaque module

| Module | Reconnaissance | Dépannage (cas + banc) | Mémos | Logique câblée | Au seuil V1 ? |
|---|---|---|---|---|---|
| I01 · Commande TBT, capteurs et automates | 9 | 5 + 3 (dont 4 de niveau I) | 3 | 2 (direct, temporisations) | oui |
| I02 · Moteur asynchrone, départ moteur et variateur | 12 | 5 + 5 (dont 1 de niveau I), + 2 scénarios (dont le variateur) | 3 | 2 (inversion, étoile-triangle) | oui |
| I03 · Réseaux triphasés et dimensionnement | 8 | 2 (dont 1 de niveau II) | 2 | 0 | oui (2026-12-24) |
| I04 · Poste HTA/BT et transformateur | 8 | 4 (dont 1 de niveau I) | 2 | 0 | oui (2026-12-24) |

## Seuil V1 : atteint par les quatre modules (2026-12-24)

- **I03** : 8 questions (tension simple ou composée, marquage d'un câble, ordre des phases, puissance, groupement, chute de
  tension en charge, neutre équilibré, harmoniques) et le cas `desequilibre-phases-atelier` (niveau II).
- **I04** : 3 questions (voyants de présence de tension, verrouillage du panneau d'une cellule, plaque du transformateur).

## Modules trop minces, même au seuil (« sans module trop mince »)

- **I03** (8 questions, 10 calculs, 2 cas) : aucune pratique interactive : ni banc, ni schéma, ni
  logique câblée. Piste : un schéma unifilaire de TGBT industriel (dessiné comme les schémas de
  `data/schemas-industrie.json`).
- **I04 n'a aucune pratique interactive.** L'ordre des manœuvres d'un poste et ses serrures, objectif du module,
  se prêteraient à un exercice en 4 étapes (prédire, observer, comprendre, compléter) sur une séquence de clés.
  Il faudrait un nouveau type d'organe (serrure), donc toucher à `js/logique.js`. Pas de schéma unifilaire du poste.
- **I02** : le variateur a sa pratique interactive depuis le 2026-12-24 (« Coupé n'est pas déchargé », P21). Pas de
  schéma de raccordement du variateur, pas de banc.
- **I01 : l'automate n'a pas de pratique interactive** (questions, calculs, cas, fiche). Pas d'exercice de câblage
  d'un capteur sur une entrée d'automate.
- **Mesures d'isolement de l'industrie** : tranché par le porteur le 2026-12-24, elles restent dans S07. I01 et I02 y
  renvoient (« À voir aussi »), sans les compter.

## Logique câblée de l'industrie : limites connues (déjà dans `docs/doutes-contenu.md`)

- Verrouillage mécanique non modélisé (seul le verrouillage électrique agit), pas d'inertie du moteur, pas de
  réarmement du relais thermique.
- Le contact de précoupure Q1 13-14 est toujours fermé à l'écran : on ne manœuvre pas le sectionneur.

## Statuts

Sur les 100 contenus rattachés à I01 à I04 : 82 « à vérifier », 18 « en relecture », aucun validé.
C'est le chantier de « présentable à un formateur », en attente faute de formateur.

## Suite (ordre du porteur, 2026-12-24)

1. Un exercice pratique pour l'automate (I01) : maquette avant de coder (`docs/propositions-ux.md`, P20). Celui du
   variateur (I02, P21) est fait.
2. Après la V1 : schémas unifilaires du TGBT (I03) et du poste HTA/BT (I04), puis l'exercice des serrures (I04).
