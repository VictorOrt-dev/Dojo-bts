# Propositions d'ergonomie et de style (à choisir par le porteur)

Section « Délégation » de `CLAUDE.md` : ce qui change ce que voit l'apprenant (animation, écran réorganisé, nouveau
composant, parcours) n'est jamais appliqué sans ton choix. Chaque proposition part d'un blocage constaté par
`avocat-debutant`, joué en débutant seul sur iPhone SE et iPhone 13, en clair et en sombre. Les captures « après » sont des
maquettes : la page est modifiée dans le navigateur, le code de l'app ne l'est pas. Tout reste dans la charte
« Étincelle », sauf mention **Charte à modifier**.

Effort : **petit** (moins d'une demi-journée, tests compris), **moyen** (une journée), **gros** (plusieurs jours).

Les améliorations d'ergonomie sans changement de style sont, elles, appliquées par délégation et listées dans le bilan de
chaque étape. Celles du 2026-12-16 (charte, étape 3) :
- le verdict n'est plus caché sous la barre du haut après une réponse ;
- la note « nouvel essai » dit que l'erreur de sécurité revient en révision ;
- « La bonne réponse : » remplace « Il fallait reconnaître : » ;
- le titre du rapport de module n'est plus cassé en colonnes de mots ;
- « Choisis une source » remplace « Touche une source » ;
- les 4 piliers se lisent comme 4.

## Sécurité d'abord

### P1 · Après une erreur de sécurité, le risque en entier (statut : appliquée par délégation le 2026-12-24, D14, sur toutes les corrections)

- **Problème constaté** : la correction coupe le risque à 26 mots (correction en deux temps, essentiel ≤ 70 mots). Sur
  l'écran « Erreur de sécurité », la coupe tombe souvent juste avant la conséquence humaine :
  - « non cadenassé… » cache « quelqu'un peut le refermer pendant que tu as les mains dans l'armoire » ;
  - « le détecteur peut ne rien indiquer… » cache « Tu le touches, tu es électrisé. »
  Le débutant retient « ça ne se voit pas », pas « ça électrise ».
- **Proposition** : sur une erreur de sécurité seulement, afficher le risque en entier dans l'essentiel (et le retirer
  de « En savoir plus »). Les autres corrections gardent la coupe.
- **Règle touchée** : l'essentiel peut dépasser 70 mots sur une erreur de sécurité (à noter dans `docs/decisions.md`). La
  charte n'est pas modifiée.
- **Effort** : petit (`js/quiz.js`, puis la même chose dans le cas de panne et le banc).

![P1 avant/après](propositions-ux/p1.png)

### P2 · L'étiquette « Danger » sur la réponse choisie (statut : proposée)

- **Problème constaté** : collée sous la réponse (« Interrupteur / Danger »), elle se lit comme une propriété de
  l'appareil (« un interrupteur, c'est dangereux »), pas comme « ta confusion est dangereuse ».
- **Proposition** : « Confusion dangereuse », même couleur, même icône.
- **Charte à modifier** : section 6, état « danger », libellé « Danger ».
- **Effort** : petit.

![P2 avant/après](propositions-ux/p2.png)

### P3 · Rappel de l'habilitation sous une erreur de sécurité qui porte sur un geste (statut : proposée)

- **Problème constaté** : des questions se lisent comme une marche à suivre (« entre quels points fais-tu la VAT ? »),
  et ni la question ni la correction ne rappellent que ce geste est réservé à une personne habilitée. L'app le dit au
  premier lancement et en fin de socle, plus ensuite.
- **Proposition** : une ligne fixe sous la correction d'une erreur de sécurité : « Ce geste s'apprend en formation, avec
  un formateur, et exige l'habilitation électrique. » Encadré `--danger`, sans icône de plus.
- **Nouveau composant** : dans la charte (couleurs et rayon existants). Il faut décider quelles questions « portent sur un
  geste » : toutes celles du domaine sécurité (simple), ou une marque par question (au formateur).
- **Effort** : petit (toutes les erreurs de sécurité) ; moyen (marque par question).

![P3 avant/après](propositions-ux/p3.png)

## Petit écran (iPhone SE)

### P4 · « Refaire » et « Question suivante » côte à côte quand l'écran est bas (statut : proposée)

- **Problème constaté** : sur iPhone SE, les deux boutons collés (≈ 190 px), l'en-tête et les onglets laissent environ
  250 px de lecture sur 568.
- **Proposition** : sous 700 px de haut, les deux boutons sur une ligne (« Refaire » à gauche, en principal). On gagne
  environ 60 px de lecture.
- **Charte** : les boutons gardent 48 px, leur relief et leurs couleurs ; seule leur disposition change.
- **Effort** : petit.

![P4 avant/après](propositions-ux/p4.png)

### P5 · Les réponses visibles plus tôt avant de répondre (statut : proposée)

- **Problème constaté** : avant de répondre, on ne voit que la réponse A, même sur iPhone 13. Sur SE, la première
  question fait 1,8 hauteur d'écran.
- **Proposition a (petite)** : sous 700 px de haut, image plus basse (22 % de l'écran), légende « Planche · Matériel »
  et puce de domaine masquées. Gain d'environ 120 px : on voit l'énoncé, pas encore les réponses (maquette).
- **Proposition b (moyenne, écran réorganisé)** : l'énoncé au-dessus de l'image, et l'image en vignette qu'on touche
  pour l'agrandir. Les réponses A et B arrivent sans défiler.
- **Effort** : petit (a) ; moyen (b).

![P5 avant/après (a)](propositions-ux/p5.png)

## Lisibilité des indicateurs

### P6 · L'accueil dit combien d'erreurs de sécurité sont à revoir (statut : proposée)

- **Problème constaté** : après les séances, l'accueil affiche « 6 erreurs passées à revoir aujourd'hui, tous modules
  mélangés ». L'erreur de sécurité de S01 n'apparaît que sous « Tout voir », celle de S03 n'est pas rappelée.
- **Proposition** : « 6 erreurs à revoir aujourd'hui, dont 2 de sécurité ». Le chiffre « sécurité » en `--danger-texte`.
  À vérifier avant : que la révision du jour contient bien ces erreurs critiques.
- **Effort** : petit à moyen.

### P7 · Indicateurs qui se contredisent (statut : proposée, rejoint la décision ouverte « indicateurs », lot 7)

- **Problème constaté** :
  - « Belle séance. » au-dessus de « 1 erreur de sécurité à corriger » (rapport S03) ;
  - « 0/2 séances réussies » après une séance à 8/8 questions vues ;
  - « Séances 4 » mais « Modules 0 » ;
  - un anneau « 4/2 » pour l'objectif du jour ;
  - « la prochaine séance compte dans 24 h », sans explication.
- **Proposition** :
  - anneau plein avec « 4 séances (objectif : 2) » ;
  - pas de « Belle séance. » quand une erreur de sécurité reste à corriger (« Séance faite. Une erreur de sécurité à
    reprendre. ») ;
  - une phrase sous « 24 h » : « Une notion s'ancre mieux après une nuit : la séance de demain comptera pour la
    maîtrise. »
- **Effort** : petit (libellés) ; le ton de « Belle séance. » est déjà une décision de goût ouverte.

### P8 · Deux boutons du rapport qui semblent dire la même chose (statut : proposée)

- **Problème constaté** : « Séance suivante du module » et « Refaire une séance de ce module » se ressemblent pour un
  débutant. Sur SE, les trois boutons du rapport sont hors écran.
- **Proposition** :
  - « Continuer le module » (la suite conseillée) ;
  - « Rejouer ces questions » (même activité) ;
  - les boutons remontés juste sous le score.
- **Effort** : petit (libellés) ; petit à moyen (ordre).

## Correction de « Je ne sais pas encore »

### P9 · Une correction plus courte quand on découvre (statut : proposée)

- **Problème constaté** : la correction S03 de « Je ne sais pas encore » fait 293 mots, soit 4,1 écrans sur SE, avec le
  mémo déplié d'office et du jargon (MALT-CC, NF C 18-510, HTA, onduleur).
- **Proposition** : mémo replié sauf sa première ligne (« Comprendre la notion : … + »), et les sigles reliés au lexique.
- **Effort** : moyen.

## Socle

### P10 · « Commencer mon parcours » trop bas sur petit écran (statut : proposée)

- **Problème constaté** : le bouton de fin du socle est à 1,9 écran du haut sur iPhone SE.
- **Proposition** : le bouton remonté sous le résultat du mini-quiz, ou rendu collant comme « Question suivante ».
- **Effort** : petit.

## Accueil de la maquette (parcours d'avocat-debutant, 2026-12-16)

Appliqué par délégation : « À reprendre » passe sous la carte vedette (le bouton « Commencer la séance » restait sous la
barre d'onglets sur iPhone 13 après une séance quittée) ; « Socle commun 0/7 » au lieu de « Socle 0/7 » (le socle des
4 piliers n'est pas le parcours « Socle commun »).

### P11 · Une seule porte après une séance quittée (statut : proposée)

- **Problème constaté** : après 4 questions, l'accueil montre « À reprendre · 4/8 déjà fait », la carte vedette
  « Commencer la séance » (qui repart à 01/08, avec un bandeau pour reprendre) et « À réviser ». Les compteurs se
  contredisent (4/8, 4/12, une barre de 12 points).
- **Proposition** : quand la série quittée est celle du module de la carte vedette, la carte devient « Reprendre la
  séance (4/8) » ; « À reprendre » disparaît de l'accueil pour ce module.
- **Effort** : moyen (carte vedette, reprise, tests de `accueil` et `reprise`).

### P12 · Sigles et états des nœuds (statut : proposée)

- **Problème constaté** : « S01 », « XP » et l'anneau « 1/5 » ne sont expliqués nulle part sur l'accueil ; les nœuds
  disent « À venir » alors que ces modules s'ouvrent déjà (« Tu peux commencer quand même ») ; la description « Je sais
  distinguer… » s'affiche sous un module jamais commencé.
- **Proposition** : « Module S01 » sur la carte vedette ; « Plus tard » ou « À découvrir » sous les nœuds (à mesurer sur
  52 px) ; « Objectif : » devant la description. Ces trois libellés touchent la maquette : à toi de choisir.
- **Effort** : petit.

### P13 · « Séances réussies » sans l'écart de 24 h (statut : en partie appliquée par délégation le 2026-12-24 : l'heure exacte est dite après la première séance réussie)

- **Problème constaté** : l'objectif du jour pousse à faire 2 séances aujourd'hui, mais la maîtrise demande 2 séances
  réussies à 24 h d'écart, ce que seule la fiche du module dit. Il fera ses deux séances et verra 1/2.
- **Proposition** : « 0/2 séances réussies (à 24 h d'écart) » sur la carte vedette ; à mesurer sur iPhone SE (le bouton
  doit rester visible).
- **Effort** : petit (libellé dans `texteManque`, partagé avec la fiche du module).

### P14 · La carte du banc mise en avant trop tôt, deux « Tout voir » (statut : proposée)

- **Problème constaté** : la carte du banc est sur l'accueil alors que le banc se dit « Conseillé après un premier cas de
  panne réussi » ; le grand débutant voit deux « Tout voir » de suite qui ne font pas la même chose (déplier, ouvrir la
  carte des modules).
- **Proposition** : carte du banc seulement après un premier cas de panne réussi ; « Voir la carte » pour le lien de
  « Ton parcours ».
- **Effort** : petit.

## Logique câblée de l'industrie (parcours d'avocat-debutant, 2026-12-23, iPhone 13)

Captures : `scratchpad/avocat-industrie/` de la session (non versionnées). Appliqué par délégation : le risque montré est
celui du choix fautif ; « Relais thermique · simuler une surcharge » ; l'étiquette 24V ne déborde plus dans l'onglet
Puissance ; les notes du schéma passent après les propositions.

### P15 · Observer : le schéma hors de l'écran quand on appuie (statut : proposée)

- **Problème constaté** : sur les schémas de l'industrie, les boutons commencent vers 1 030 px et le schéma finit vers
  800 px (écran de 664 px). Le pouce sur S2, on ne voit que la phrase d'état : la promesse « Appuie, et regarde le
  courant » n'est pas tenue.
- **Proposition** : une rangée de commandes collée en bas de l'écran (comme « l'action collée »), ou les boutons
  au-dessus du schéma.
- **Effort** : moyen (écran Observer, tests `logique-ecran`, petits écrans).

### P16 · Prédire : une phrase de cause quand on se trompe (statut : proposée)

- **Problème constaté** : « Pas encore. C'était : En étoile, puis en triangle. » sans pourquoi ; l'explication n'arrive
  qu'à l'étape Comprendre.
- **Proposition** : un champ `pourquoi` par proposition de Prédire (contenu à rédiger et relire), montré au verdict.
- **Effort** : petit pour l'écran, moyen pour le contenu (8 exercices).

### P17 · Bornes et point à compléter trop petits (statut : proposée, **charte des schémas à modifier**)

- **Problème constaté** : chiffres des bornes vers 6 px CSS, repères vers 10 px sur les grands schémas ; le « 1 » du point
  à compléter est barré par le fil.
- **Proposition** : le point à compléter plus gros et décalé du fil ; un bouton « agrandir le schéma » (plein écran,
  zoom) plutôt que des caractères plus gros, qui casseraient la mise en page IEC.
- **Effort** : moyen.

### P18 · Bilan « 00/02 » après une réussite corrigée (statut : appliquée par délégation le 2026-12-24)

- **Problème constaté** : un exercice terminé juste après un « Refaire » finit sur « 00/02 · Reprends les explications ».
- **Proposition** : « Réussi après correction : refais-le du premier coup pour qu'il compte. » (vaut pour tout le
  bilan de la logique câblée, bâtiment compris).
- **Effort** : petit.

Pour l'étape de finition (V1 présentable · 2) : le lexique ne connaît ni étoile, triangle, couplage, enroulement,
auto-maintien, verrouillage, temporisation au travail / au repos, « coller » et « retomber », ni les repères KM, KA, S,
F, Q, M et les bornes U1, U2 ; l'écran n'est pas relié depuis l'accueil (seulement Schéma électrique et les fiches).

## Exemple guidé au premier calcul (V1 présentable · 2, 2026-12-23)

### P19 · « Je te montre, puis à toi » au premier calcul d'un type (statut : retenue le 2026-12-23, forme B, appliquée)

- **Problème constaté** : l'audit du 6 décembre (D9, « montrer avant d'évaluer ») l'a relevé. Au premier calcul d'un
  type (loi d'Ohm, courant à travers le corps…), le débutant reçoit l'énoncé et le clavier, sans exemple. Il n'a que
  « Je ne sais pas encore », qui montre la réponse *après*.
- **Proposition** : un exemple résolu avec d'autres valeurs, montré une seule fois, avant le premier calcul de chaque
  type. Le texte vient du calcul lui-même : sa règle (première phrase de l'explication), son calcul posé et son piège.
  Aucun contenu nouveau à relire. L'exemple ne compte ni dans le score ni dans les XP. Deux formes possibles :
  - **A · Exemple au-dessus** : un encadré « Je te montre d'abord. » (règle, calcul posé) au-dessus de l'énoncé, puis
    « À toi, avec d'autres valeurs ». Un seul écran, mais le clavier passe sous la barre d'onglets : il faut défiler.
  - **B · Deux temps** (recommandée) : un écran « Je te montre. » qui dévoile la règle, puis le calcul posé, puis le
    piège (« Étape suivante »), et enfin « À toi : d'autres valeurs », qui ouvre l'exercice comme aujourd'hui. Une
    idée par écran, comme le socle ; deux ou trois touchers de plus, une seule fois par type.
- **Captures** : `0-aujourdhui.png`, `A-exemple-au-dessus.png`, `B1-je-te-montre-etape1.png`, `B3-je-te-montre-fin.png`
  (maquette injectée dans le vrai écran, iPhone 13, envoyées au porteur).
- **Effort** : moyen (écran des calculs, « déjà vu » par type lu dans les statistiques, tests, reprise d'une série).
- **Choix du porteur (2026-12-23)** : forme B, avec « Je connais déjà, passer » sur l'écran « Je te montre » et un lien
  discret « Revoir l'exemple » pendant le calcul, qui rouvre les étapes sans perdre la saisie. Montré automatiquement
  une seule fois par type, hors score. Appliqué (README › « Exemple guidé au premier calcul d'un type »).

## Exercices pratiques de l'industrie (demandés par le porteur le 2026-12-24, rien n'est codé)

I01 et I02 n'ont aucune pratique interactive sur l'automate ni sur le variateur (`docs/parcours-industrie-manques.md`).
Une proposition par module, avec une autre forme possible. Contenu « en relecture », relu par relecteur-technique.

### P20 · Automate (I01) : « Du capteur à la sortie » (statut : A retenue par le porteur, maquette approuvée, codée le 2026-12-24)

- **Problème constaté** : l'apprenant lit que « le voyant d'entrée dit si le signal arrive », il ne le voit jamais.
- **A · Dans « Logique câblée », en 4 étapes** (recommandée) : un détecteur 3 fils PNP, une entrée, une sortie, un relais,
  un convoyeur. La règle du programme est écrite en une phrase (« pièce détectée : convoyeur arrêté »).
  1. *Prédire* : une pièce passe devant le détecteur, quels voyants s'allument ?
  2. *Observer* : on fait passer la pièce ; les voyants du détecteur, de l'entrée et de la sortie changent en direct.
  3. *Comprendre* : le trajet du +24 V jusqu'à l'entrée, puis de la sortie au relais ; où couper la chaîne en deux
     pour chercher une panne.
  4. *Compléter* : choisir où va le fil noir, et quel détecteur (PNP ou NPN) convient à cette entrée.
- **B · Une panne sur le banc de mesure** : même circuit, une panne cachée (fil noir coupé, détecteur NPN, 0 V des
  entrées débranché), à trouver aux voyants et au multimètre. Plus proche du terrain, mais plus long à faire.
- **Effort** : A moyen (trois organes à ajouter à `js/logique.js`, un schéma à dessiner) ; B gros (un cinquième banc).

### P21 · Variateur (I02) : « Coupé n'est pas déchargé » (statut : A retenue par le porteur, maquette approuvée, codée le 2026-12-24)

- **Problème constaté** : l'objectif « intervenir en tenant compte de l'énergie résiduelle » ne se pratique nulle part.
- **A · La consignation d'un variateur, avec le temps qui passe** (recommandée) : le variateur est en service, son capot
  est fermé. L'apprenant choisit ses gestes dans l'ordre : arrêter, séparer, condamner, identifier, attendre, ouvrir,
  vérifier l'absence de tension en amont **et** sur le bus continu. Un cadran montre, après coup, la tension du bus qui
  descend. Ouvrir trop tôt, ou se fier à l'afficheur éteint : erreur de sécurité, expliquée, comptée dans I02.
  Le temps d'attente est celui de l'étiquette de l'appareil, jamais une valeur à apprendre par cœur.
- **B · Régler un variateur d'après la plaque du moteur** : recopier courant, fréquence et vitesse, choisir les rampes,
  puis lancer : le courant et la tension du bus réagissent (rampe trop courte : défaut « surtension »). Plus ludique,
  moins utile à la sécurité.
- **Effort** : A moyen (déroulé par gestes, comme le Dépannage en 7 étapes ; horloge simulée, comme le banc) ; B gros.

P21 A et P20 A codées (règles : `docs/decisions.md`, D13 et D15).

### P24 · « Mes erreurs » et les étapes « Prédire » et « Comprendre » (statut : après la V1, décidé par le porteur le 2026-12-24)

- **Problème constaté** (avocat-debutant, exercice de l'automate, vrai aussi pour toute la logique câblée) : seule l'étape
  « Compléter » va dans « Mes erreurs ». Se tromper à « Prédire » ou à « Comprendre » n'y laisse rien, et « Erreur corrigée »
  peut s'afficher à 3 sur 4.
- **Proposition** : A · le dire au bilan (« Seul le câblage va dans Mes erreurs ») ; B · noter aussi ces deux étapes.
- **Effort** : A petit ; B moyen (règle à inscrire dans `docs/decisions.md`).

### P23 · « Objectif du jour atteint. Bien joué. » après une intervention ratée (statut : retenue par le porteur le 2026-12-24, appliquée)

- **Problème constaté** (avocat-debutant, exercice du variateur) : la deuxième séance du jour déclenche ce bandeau même
  quand elle finit sur une erreur de sécurité. « Bien joué » s'affiche alors par-dessus « intervention ratée ».
- **Proposition** : après une erreur de sécurité, garder le bandeau sans « Bien joué » : « Objectif du jour atteint : 2 séances. »
  Vaut pour tous les exercices pratiques (`js/celebration.js`).
- **Appliqué** : le bandeau perd aussi son de réussite ; l'objectif reste compté. Une mesure d'isolement juste, mais avec
  une alerte de sécurité, dit « Bonne conclusion, mais pas en sécurité. » au lieu de « Bonne conclusion. ».
- **Non concernés** : les séances de questions, de calculs et l'examen blanc, où une question de sécurité ratée garde « Bien joué. »
  (la décision porte sur les interventions). À étendre si le porteur le souhaite.
- **Effort** : petit.

## Séances de questions et de calculs (lot 2 · 2.4, 2026-12-24)

### P22 · Cacher aussi la barre du bas pendant une séance (statut : retenue par le porteur le 2026-12-24, appliquée)

- **Problème constaté** : le porteur la croyait déjà cachée pendant une séance ; elle ne l'est que pour un cas, un banc
  et un dépannage depuis l'étape 2.4. En séance, un toucher sur un onglet fait sortir (la série se reprend ensuite).
- **Appliqué** : cachée aussi en reconnaissance, en calcul, en isolement, en logique câblée, et sur les écrans qui ont le
  même en-tête de séance (examen, schéma, positionnement). « Retour » et le geste « retour » du téléphone demandent
  confirmation si la séance est commencée, et disent si elle se reprend ou non.
- **Effort** : petit (une règle CSS et ses tests).

## Parcours industrie joué en entier (avocat-debutant, 2026-12-24)

### P25 · Le lendemain, la révision cache la prochaine séance (statut : appliquée le 2026-12-25, choix du porteur : ligne « Ensuite » ET dose de 5, D17)

- **Problème constaté** : après une bonne journée, l'accueil ne montre que « 13 erreurs passées à revoir ». « Ensuite : I02 »
  n'apparaît nulle part : le débutant croit reculer. C'est l'un des endroits où il aurait abandonné.
- **Proposition** : garder une seule carte en tête (D5), avec une ligne dessous : « Ensuite : I02 · Moteur asynchrone ».
  Autre voie : couper la révision en paquets de 5.
- **Effort** : petit.

### P26 · Annoncer l'industrie dès le début (statut : appliquée le 2026-12-25, choix du porteur : Bâtiment, Industrie, Je ne sais pas encore)

- **Problème constaté** : ni l'accueil ni la fin du socle ne disent qu'un parcours Industrie existe. Il se choisit dans
  l'onglet Parcours, où la question « Que veux-tu apprendre ? » est maintenant posée (appliqué par délégation).
- **Proposition** : poser cette même question à la fin du socle, trois boutons : Les deux, Habitat, Industrie.
- **Effort** : petit.
