# Après la V1 : détails et idées mis de côté

**La V1 est gelée depuis le 2026-12-25 (porteur).** Jusqu'à l'essai par les débutants, seuls sont corrigés un défaut bloquant
(l'apprenant ne peut plus avancer, ou perd sa progression) et un défaut de sécurité (une phrase ou un geste qui peut faire
croire à tort qu'on est en sécurité). Tout le reste s'écrit ici, sans être codé.

Demandé par le porteur le 2026-12-24 : les détails et les nouvelles idées trouvés par `avocat-debutant` attendent ici.
Rien n'est codé. Ce qui change ce que voit l'apprenant passe par `docs/propositions-ux.md` avant d'être fait.

## Parcours bâtiment, 2026-12-24 (iPhone 13 simulé)

### Détails
- Carnet : « 15 contenus à valider » quand la page en liste 14.
- Banc : l'écran du multimètre (« 0 V~ ») passe par-dessus le titre « Appareil de mesure ».
- Banc : l'alerte de l'ohmmètre dit « explication au-dessus », alors que l'explication est hors de l'écran.
- Calcul : « Ta réponse : 0,05 mA » quand on a tapé 0,046.
- « Mes erreurs » : « Que représente ce symbole ? » sans montrer le symbole.
- Révision : « boîte 2/5 » n'est pas expliqué ; un écran de plus après « Commencer la révision ».
- Rapport : « Pas d'XP cette fois » sans dire pourquoi.
- Calculs : jusqu'à 10 fois le même type de suite (S02, H01) ; la calculatrice n'est pas annoncée.
- Cas de panne : l'alerte de sécurité d'une étape n'est plus visible à la fin, quand on dit de la relire.
- Pas de « Je ne sais pas encore » dans Schéma électrique, les cas et la logique câblée.
- Un symbole non reconnu peut s'afficher « Danger » (lié à la question ouverte sur D5).
- Banc logement : des fils traversent les textes du schéma.

### Idées
- Un guide du banc sur le tableau d'un logement (il se joue sur le départ moteur).
- Les erreurs de « Schéma électrique » dans « Mes erreurs ».
- Le compteur « Mes erreurs » du Carnet sans les « À découvrir ».
- P24 (`docs/propositions-ux.md`), mise ici par le porteur : en logique câblée, seules les erreurs de « Compléter » vont dans
  « Mes erreurs ». Le dire au bilan, ou noter aussi « Prédire » et « Comprendre ».

### Pas encore joué
- S05, S06, S07, H02 et H03 : joués en entier le 2026-12-25 (plus bas), S06 et H03 hors ligne.
- Un vrai iPhone : le geste « retour » et le conseil d'installation dans Safari.

## Parcours industrie, 2026-12-24 (iPhone 13 simulé, deux débutants : I01 et I02, puis I03 et I04)

### Détails
- Mots sans définition : cellule, sectionneur de terre, percuteur, ucc, harmonique, aérotherme, tétrapolaire, chargé
  d'exploitation, « Déphasage 330° ».
- Calcul du courant admissible : une réponse 1,7 fois trop grande reçoit un conseil sur la tension simple et composée.
- Chute de tension en triphasé calculée comme en monophasé (3,91 %) : l'erreur type n'est pas reconnue.
- Calcul raté : la formule passe derrière « En savoir plus » quand l'app reconnaît l'erreur (« Revoir l'exemple » la redonne).
- I04 : deux énoncés identiques de suite ; « Prises de réglage » arrive avant « Rapport d'un transformateur ».
- I04 : une seule pratique suffit pour maîtriser le module, sans ouvrir le cas des serrures.
- Mesure d'isolement : les conclusions proposées montrent « 0,3 MΩ » avant la mesure.
- Cas des serrures : deux gestes dangereux, un seul gardé dans « Mes erreurs ».
- I02 : « 30 contenus à valider » quand la page en liste 29.
- Fiche des schémas TT, TN, IT difficile à lire en S01 ; fiche hors sujet pour la question différentiel et variateur.
- Logique câblée : la pastille d'une étape devient verte même après une réponse fausse ; la fiche du module ne dit pas quels
  exercices sont faits.
- « 1 / 450 tr/min » coupé en deux lignes ; « Marron (BN) » et « Le brun (BN) » ; « Bobine de KM1 remplacé ».
- Rapport d'un cas : ne dit pas si cette pratique compte pour le module.
- Banc départ moteur : des traits traversent « 95 » et « 11 » (« 67 68 » est corrigé sur l'étoile-triangle).
- Banc d'éclairage, bobine du télérupteur : une mesure faite S3 relâché (0 V, normal) compte comme l'étape demandée.
- Fiches d'I01 : denses pour un débutant (shunter, circuit flottant, PNP et NPN sont maintenant au lexique).

### Idées
- Aligner les repères KM2 et KM3 (et F1, F2) entre le banc et la logique câblée ; aujourd'hui, le bon d'intervention prévient.
- P25 et P26 : faits le 2026-12-25.

### Pas encore joué
- « Temporisations travail et repos », le cas de niveau III d'I02 et les pannes de banc restantes : joués le 2026-12-25 (plus bas).
- La fin d'I02 a été jouée sur une sauvegarde reconstruite ; pour I03 et I04, les modules d'avant étaient marqués maîtrisés.

## Derniers modules et exercices, 2026-12-25 (S05 à S07, H02, H03, temporisations, cas de niveau III, bancs)

Aucun blocage. Les défauts de sécurité trouvés sont corrigés ; restent :

### Détails
- Temporisations, « Au 0 V » : le schéma est dessiné alimenté alors que le texte dit que la protection a coupé.
- Temporisations : le texte d'état ne dit jamais « KA1 temporisation » ; une note est coupée en deux puces.
- Banc étoile-triangle, `enroulement-desequilibre` : temps de référence de 74 min, or le moteur seul demande 240 min.
- Banc étoile-triangle, `basculement-colle` : la pastille d'état suffit à trouver la panne sans mesurer.
- Banc étoile-triangle : l'indice redemande une mesure de KT déjà faite Marche relâchée.
- Banc départ moteur : « Réarmer une troisième fois » après un seul réarmement ; `fusible-l2`, l'indice revient au début.
- Banc d'éclairage : indice S1 après la déconsignation ; « bobine alimentée en continu » ; tableau de logement : l'indice et le
  bouton du radiateur ne disent pas la même chose, mot « Marche », « 3 circuits » au lieu de 4, « remplacé remplacé ».
- Banc : pas de bouton pour refaire la même panne ; l'ancienne panne reste dans l'adresse.
- Rapport du banc : « il faut une panne sans indice » alors que la pratique est déjà acquise ; rapport de logique câblée :
  « refais-le pour le gagner » alors qu'il est gagné.
- `variateur-surtension` : la suite du cas ne tient pas compte de la roue libre choisie avant.
- Calcul d'isolement en MΩ·km : conseil sur U et V sans rapport. Fiche S07 : deux lignes identiques.
- `reco-irve-prise-renforcee` : la question dit « chaque nuit », l'explication « occasionnelle ».
- Va-et-vient en logique câblée : lettres A et C des bornes à expliquer.
- La fenêtre de nouveau rang ne rappelle pas « ne vaut pas habilitation » ; aucun écran de fin n'oriente vers une formation.

### À surveiller à l'essai
- Écran vide : cause trouvée et filet posé le 2026-12-25 (README, « Plus jamais d'écran vide »). À lire dans les bilans des
  testeurs : combien de « Fichier non chargé » sur de vrais téléphones ?
- Premier lancement sur un réseau très lent : le message « L'app met du temps à s'ouvrir » peut réapparaître un instant derrière le
  choix du profil, puis il part seul.
- Non joués : un vrai iPhone, le geste « retour » d'iOS, VoiceOver.
