# Doutes de contenu non critiques

Section « Délégation » de `CLAUDE.md` : chaque doute de contenu non critique (texte imprécis, nuance manquante,
référence à vérifier) s'ajoute ici au lieu de bloquer l'étape en cours. Ils seront traités au lot 6. Un doute critique en
sécurité, lui, s'arrête et se pose au porteur tout de suite. Rien ici ne vaut validation : les valeurs citées « de
mémoire » restent à vérifier dans la norme.

| Date | Contenu | Doute | Gravité | Source |
|---|---|---|---|---|
| 2026-12-10 | `panne:hta-enclenchement`, étape 3, « Régler au jugé à 10 In, ça devrait passer » (verdict « danger ») | L'explication montrée sous « Pourquoi c'est dangereux » décrit une erreur de méthode (sélectivité, retenue d'harmonique 2) sans nommer le danger pour les personnes : défaut éliminé plus tard par la protection du distributeur, arc dans la cellule. Par ailleurs, 10 In n'est pas forcément au-dessus du plan de protection (appel à l'enclenchement de 8 à 12 In) : le danger tient surtout au réglage au jugé. | mineure | relecteur-technique, PR #11 |
| 2026-12-10 | `panne:variateur-surtension`, étape 2, « Désactiver la détection de surtension du bus » (verdict « danger ») | L'explication ne parle que de la casse du variateur. Il manque le risque pour la personne : condensateurs qui éclatent, module de puissance qui explose (projections), incendie de l'armoire. | mineure | relecteur-technique, PR #11 |
| 2026-12-10 | `panne:variateur-surtension`, étapes 2 et 3 | Ne pas confondre la détection de surtension (protection) avec le régulateur de tension du bus (Vdc max), que beaucoup de notices demandent de couper quand on raccorde une résistance de freinage (étape 3). Un débutant pourrait y voir une contradiction. | mineure, confiance faible | relecteur-technique, PR #11 |
| 2026-12-10 | `calcul:courant-corps` | Valeurs de l'IEC 60479-1 citées de mémoire (tableaux 1 et 2 de l'édition 2005, courbe c1) : à vérifier dans l'édition 2018. Les seuils de fibrillation sont donnés pour le trajet main gauche-pieds ; le trajet main-main a un facteur de courant cardiaque d'environ 0,4 (nuance, pas une erreur : 300 à 570 mA restent dangereux). | mineure | relecteur-technique, PR #11 |
| 2026-12-10 | `calcul:courant-corps`, champ `norme` | Origine exacte des 25 V et 12 V dans la NF C 15-100 (conditions BB2 et BB3, sections 701 et 702) à vérifier sur l'édition en vigueur ; le 12 V correspond plutôt à la TBTS du volume 0 des salles d'eau et des piscines qu'à une tension limite de contact. | mineure | relecteur-technique, PR #11 |
| 2026-12-10 | `memo:effets-courant` | La fiche dit que le différentiel « compare l'aller et le retour » ; elle pourrait ajouter qu'un contact d'une main à l'autre entre deux phases ne fuit pas vers la terre, donc que le différentiel ne le voit pas (le calcul `courant-corps` le dit désormais). Pas une erreur. | suggestion | relecteur-technique, PR #11 |
