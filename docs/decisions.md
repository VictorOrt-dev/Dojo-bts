# Décisions pédagogiques à valider par le formateur

Règles automatiques proposées pendant la refonte et appliquées dans l'app à titre provisoire. Seul un formateur peut
les valider : une règle validée porte son nom et la date (AAAA-MM-JJ), comme le statut « Validé » des contenus
(`CLAUDE.md`, invariant 5). Un audit, un script ou une IA ne valide jamais. Pour changer une règle, le formateur note
sa décision ici ; le changement de code suit, sur une branche, avec l'accord du porteur.

Aucun formateur n'est prévu à court terme (le porteur, 2026-12-06) : les règles restent appliquées à titre provisoire.
Une règle tranchée par le porteur le dit, mais elle n'est pas pour autant validée par un formateur. Toute nouvelle
règle pédagogique s'ajoute ici, au même format (skill `bilan-etape`).

## D0 · Seuils de validation et de révision (phases 1 et 3)

**Statut : en place, conservés par l'invariant 4 de `CLAUDE.md` ; non validés par un formateur.** Seuils :
`js/seuils.js` ; règles : `js/validation.js`, `js/progression.js` ; révision : `js/leitner.js`.

- **Niveau** (reconnaissance, calculs) : tout le contenu du niveau vu au moins une fois, et au moins 80 % sur 2 séances
  complètes du niveau (10 questions, tous domaines, hors révision), espacées d'au moins 24 h.
- **Cas de panne** (niveau) : au moins la moitié des cas du niveau réussis sans faute, sur au moins 2 jours différents.
- **Banc** (étape du parcours) : au moins 3 pannes différentes réparées sans alerte de sécurité, indices compris.
- **Module** : tout son contenu de questions rapides vu ; au moins 80 % sur 2 séances du module espacées d'au moins
  24 h (une séance compte dès 3 questions) ; une mise en pratique réussie sans aide s'il en a (D1, D4) ; aucune erreur
  de sécurité en attente (D2). Un module maîtrisé repasse « à revoir » après 2 erreurs de révision.
- **Révision espacée** : 5 boîtes, délais de 0, 1, 3, 7 et 15 jours ; une erreur renvoie en boîte 1 ; l'élément sort
  de la révision après la boîte 5.
- **Positionnement** : un niveau est atteint à 3 bonnes réponses sur 4, chaque mode par ses propres questions ; il fixe
  le point de départ et ne valide aucun niveau.
- **Examen d'entraînement** : « Très solide » dès 80 %, « Solide, à consolider » dès 60 %, sinon « À retravailler ».
- **Migration des acquis v2 → v3** (option A) : choisie par le porteur le 2026-12-03.
- **Questions au formateur** : 80 % et 2 séances espacées de 24 h suffisent-ils, y compris pour un module de 4 ou
  5 questions qu'on finit par reconnaître par cœur (audit du 6 décembre, D3) ? Les délais de révision conviennent-ils
  à un débutant ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D1 · Qualité des réussites (lot 2 · étape 2.3)

**Statut : en attente de validation par le formateur.** Proposée le 2026-12-05, fusionnée avec l'accord du porteur
le 2026-12-06. Règles : `js/reussites.js` ; enregistrement : `js/banc.js`, `js/socle.js` ; effet sur la maîtrise :
`js/progression.js` ; tests : `tests/reussites.mjs`.

### « Avec aide »

- **Règle** : une réussite obtenue après avoir reçu une aide avant de conclure.
- **Où l'aide existe** : au banc de mesure, au moins un indice demandé pendant la panne ; au socle des 4 piliers, la
  bonne réponse au mini-quiz posé juste après la leçon (la leçon vient d'être lue).
- **Ailleurs** (reconnaissance, calculs, cas de panne, mesure d'isolement, examen blanc), aucune aide n'existe avant
  la réponse : la correction et la fiche mémo n'apparaissent qu'après. Ces réussites sont autonomes.
- **Effet** : pour maîtriser un module, la mise en pratique (cas de panne, panne de banc ou mesure d'isolement) doit
  être réussie sans aide. Une réussite avec indices valide toujours l'étape « Banc » du parcours, et son XP ne change
  pas (au banc, chaque indice retire déjà 5 XP, avant comme après l'étape 2.3) ; la fiche du module l'affiche
  « Réussi avec aide ».
- **Questions au formateur** : un seul indice suffit-il pour parler d'aide, ou faut-il distinguer les niveaux
  d'indice ? La bonne réponse au quiz juste après la leçon est-elle bien une réussite « avec aide » ?
- **Tranché par le porteur le 2026-12-06** : refaire la même panne juste après l'avoir réussie avec des indices ne doit
  plus suffire pour la maîtrise. Voir D4.

### « 24 h plus tard » (réussite différée)

- **Règle** : une réussite sans aide alors que la tentative précédente sur le même exercice date d'au moins 24 h :
  la notion est retenue, pas seulement gardée en mémoire immédiate.
- **Tentative précédente** : date enregistrée depuis l'étape 2.3 ; pour un exercice plus ancien, date déduite de la
  révision espacée ; inconnue sinon (la réussite n'est alors pas comptée comme différée).
- **Effet** : comptée et affichée dans le Carnet (« Qualité des réussites ») ; n'entre pas dans la maîtrise d'un
  module (décision ouverte, `docs/etat.md`).
- **Questions au formateur** : 24 h est-il le bon délai ? C'est celui des séances espacées (`js/seuils.js`). Faut-il
  un délai plus long (une semaine) pour parler de rétention ?

### « Situation jamais vue » (transfert)

- **Règle** : une réussite sans aide, du premier coup, sur une situation pratique jamais tentée auparavant : un cas
  de panne, une panne de banc ou une mesure d'isolement sans aucun essai enregistré.
- **Exclusions** : la panne du guide du banc, montrée pas à pas, n'est jamais une situation nouvelle. Une question
  de reconnaissance ou un calcul n'est jamais un transfert.
- **Effet** : date enregistrée et affichée dans le Carnet ; n'entre pas dans la maîtrise d'un module.
- **Questions au formateur** : « jamais tentée » suffit-il, ou faut-il une situation d'un autre module ou d'un autre
  contexte (bâtiment, industrie) que celui où la notion a été apprise ?

### Non-rétroactivité

Les réussites enregistrées avant l'étape 2.3 comptent comme autonomes (l'aide n'était pas notée). Les réussites
différées et les transferts ne sont comptés qu'à partir de l'étape 2.3.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D2 · Sécurité non compensable (lot 2 · étape 2.2)

**Statut : en place, conservée par l'invariant 4 ; non validée par un formateur.** Proposée le 2026-12-05. Règles :
`js/securite.js` ; effet sur la maîtrise : `js/progression.js` ; tests : `tests/securite.mjs`.

- **Erreur critique** : une mauvaise réponse à une question de reconnaissance du domaine « securite » (pas « Je ne
  sais pas encore », ni une question passée à l'examen, ni le mini-quiz du socle) ; au moins un choix « danger » dans
  un cas de panne ; au moins une alerte de sécurité au banc ou pendant une mesure d'isolement ; en logique câblée, un
  câblage dangereux choisi au premier essai de l'étape « Compléter » (décision du porteur, 2026-12-22 ; le nouvel essai
  qui suit, « Refaire », ne compte pas). Les calculs n'en produisent jamais.
- **Effacement** : seule une réussite de ce même exercice efface l'erreur ; une erreur ordinaire la garde.
- **Effet** : tant qu'une erreur critique attend sur un exercice du module, les autres réussites ne la compensent pas.
  Avant la maîtrise, elle l'empêche ; après, le module repasse « à revoir », sans retirer ni rang, ni insigne, ni XP.
- **Questions au formateur** : la liste des erreurs critiques est-elle juste (une erreur de calcul sur le courant
  dans le corps, par exemple, ne l'est pas) ? Une seule réussite suffit-elle pour effacer une erreur de sécurité, ou
  faut-il une réussite différée ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D3 · Quatre dimensions de la compétence (lot 2 · étape 2.1)

**Statut : en place ; classement automatique non validé par un formateur.** Règles : `js/dimensions.js` ; tests :
`tests/dimensions.mjs`.

- **Classement par règle** : reconnaissance → connaissances théoriques ; calculs → calculs et interprétation ; cas de
  panne, banc et mesure d'isolement → diagnostic et raisonnement ; « sécurité et méthode » en plus pour les contenus
  du domaine « securite ». Un champ `dimensions` dans les données remplacera la règle pour un contenu, une fois son
  classement validé ; aucun contenu ne le porte.
- **Suivi** (Carnet) : éléments vus, acquis (réussis au moins une fois, sans erreur à réviser), en révision.
- **Effet** : aucun sur la maîtrise des modules, les rangs et les insignes.
- **Questions au formateur** : le classement par type d'exercice est-il juste, ou certains contenus relèvent-ils
  d'une autre dimension ? « Acquis » doit-il ne compter que les réussites sans aide (décision ouverte, `docs/etat.md`) ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D4 · Pas de maîtrise sur une panne refaite juste après les indices

**Statut : tranchée par le porteur le 2026-12-06, appliquée le 2026-12-11 ; non validée par un formateur.** Origine :
audit du 6 décembre 2026 (`docs/audits/2026-12-06.md`, D2).

- **Constat** : une panne réussie avec indices, refaite quelques minutes plus tard sans indice, compte aujourd'hui
  comme une réussite sans aide et donne la maîtrise du module ; le test Q3 de `tests/reussites.mjs` le vérifie.
- **Règle décidée** : pour la maîtrise d'un module, la mise en pratique réussie sans aide doit être une autre panne du
  module, ou bien la même, réussie au moins 24 h après l'aide reçue.
- **Interprétation appliquée** (le porteur a précisé : « même vus sur une tentative ratée ») : « une autre panne » =
  une mise en pratique du module (cas, panne de banc, mesure) sur laquelle aucune aide n'a été reçue ; les 24 h se
  comptent depuis la dernière tentative avec aide sur cette même panne, réussie ou ratée. Seules les mises en pratique
  sont concernées : le mini-quiz du socle et les questions gardent leurs règles (D1).
- **Appliquée le 2026-12-11** :
  - seuil `SEUILS.module.aideHeures` (24 h, `js/seuils.js`) ; règle dans `js/reussites.js` (`aideRecente`, `qualifier`) ;
  - chaque exercice de mise en pratique garde la date de la dernière aide reçue (champ `aide`, contrôlé par
    `js/sauvegarde.js`, sans changer de version ni migrer) : une réussite sans aide dans les 24 h compte « avec aide » ;
  - le rapport du banc l'explique (« Réparée sans indice, mais tu as vu les indices de cette panne il y a moins de
    24 h… ») et le Carnet le précise sous « Avec aide » ;
  - sauvegardes existantes : sans date d'aide, rien ne change ; non rétroactif.
  - D2 bis (même jour, remarques de Sourcery sur la PR #19) : au banc, l'aide est notée dès l'indice affiché, même si
    l'apprenant quitte le banc sans débrief (hors guide du banc, qui ne compte rien) ; chaque nouvel indice fait repartir
    les 24 h ; une date d'aide dans le futur (horloge reculée, sauvegarde importée) est ignorée.
- **Test** : le porteur autorise la modification de l'assertion Q3 qui vérifie l'ancienne règle (2026-12-06) ; elle
  vérifie maintenant la nouvelle (`tests/reussites.mjs`, Q2 bis et Q3).
- **Question au formateur** : 24 h suffisent-elles, ou faut-il une autre panne dans tous les cas ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D5 · Une réponse qui expose à une pièce sous tension, ou surrègle une protection, compte comme « danger »

**Statut : tranchée par le porteur le 2026-12-06, appliquée le 2026-12-09 aux choix listés ci-dessous ; non validée par un formateur.**
Origine : relecture sécurité du 6 décembre 2026 (`docs/audits/2026-12-06-securite.md`, synthèse, point 5).

- **Constat** : la frontière entre « mauvais » et « danger » n'était écrite nulle part. Plusieurs gestes qui exposent à
  une pièce sous tension sont classés « mauvais », donc sans alerte de sécurité ni erreur critique (D2).
- **Règle décidée** : un choix qui expose la personne à une pièce sous tension (toucher, ouvrir, intervenir sans
  absence de tension vérifiée) est « danger » : sécurité non compensable, erreur critique au sens de D2.
- **Appliquée le 2026-12-09** (relecture sécurité, paquet 2, accepté par le porteur) : 12 choix passés de « mauvais » à
  « danger », dans `data/pannes.json` :
  - vat-procedure : étape 1 « Le disjoncteur du banc de test, en aval de ce départ » ; étape 2 « Vérifier entre phases
    et neutre, sans tester le VAT avant » et « Vérifier au multimètre en V~, calibre 600 V, sur chaque pôle » ;
  - telerupteur-couloir : étape 2 « Couper seulement le disjoncteur des lampes, sans VAT » ;
  - consignation-contacteur : étape 1 « Oui, à condition de couper aussi le 24 V de commande » et « Oui, après un appui
    sur l'arrêt d'urgence de la pompe » ; étape 3 « Mesurer en aval de KM2 » et « Mesurer L1-L2 : si 0 V, les trois
    phases sont coupées » ;
  - energie-residuelle-variateur : étape 1 « Oui, puisque la VAT en amont du variateur est bonne » ; étape 2 « Vérifier
    l'absence de tension entre les phases d'entrée » ;
  - tgbt-reenclenchement : étape 3 « Refermer d'abord pour vérifier que c'était bien ce point-là » ;
  - hta-manoeuvre-serrures : étape 3 « Décharger les bornes avec une perche de terre, sans faire la VAT ».
- **Élargie par le porteur le 2026-12-09** (relecture sécurité, erreurs mineures) : surrégler ou neutraliser une
  protection (relais thermique, différentiel) est aussi « danger », comme l'était déjà « Monter le réglage du relais
  thermique pour laisser démarrer » (moteur-grogne). Appliquée le même jour, dans `data/pannes.json` :
  - pompe-thermique-rearme : étape 4 « Monter le réglage du relais de 20 % pour qu'il tienne » ;
  - et, par cohérence avec un choix déjà « danger » du même cas, it-premier-defaut : étape 3 « Rien : avec un seul
    défaut, l'installation est sûre indéfiniment » (même croyance que l'étape 1) ;
  - ajoutés par le porteur le 2026-12-10 (remarques de Sourcery sur la PR #11), même règle pour une protection HTA et
    celle d'un variateur : hta-enclenchement : étape 3 « Régler au jugé à 10 In, ça devrait passer » ;
    variateur-surtension : étape 2 « Désactiver la détection de surtension du bus ».
- **Effet** : choisir l'un de ces gestes déclenche l'alerte de sécurité et compte comme erreur critique (D2). Les
  sauvegardes existantes ne changent pas.
- **Question au formateur** : la frontière est-elle juste ? Un geste qui expose à un risque d'arc sans contact (en HTA,
  dans la zone de voisinage) relève-t-il aussi de « danger » ? Et le surréglage d'une protection, qui expose surtout à
  l'incendie ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

### Ajouts du 2026-12-11 (en attente du porteur et du formateur)

- **Étendue par Claude le 2026-12-11** (délégation ; à trancher par le formateur) : laisser intervenir dans une
  machine que rien n'empêche de redémarrer (arrêt seul, étiquette sans cadenas) est aussi « danger », comme l'était
  déjà « Oui, après un appui sur l'arrêt d'urgence de la pompe » (consignation-contacteur). Appliquée aux contenus
  nouveaux : sectionneur-courroie, étape 1 « Appuyer sur Arrêt, et c'est suffisant » ; étape 2 « Coller une étiquette
  « Ne pas manœuvrer » ». Question au formateur : un sectionneur ouvert en charge (arc, sans contact) relève-t-il
  aussi de « danger » ? Il y est classé (étape 1 « Vas-y : le sectionneur coupe tout »). Au banc (lot 4 · 4.1,
  2026-12-15), en attendant la réponse : consigner un départ à sectionneur pendant qu'un collègue maintient Marche est
  refusé, sans danger compté ; un moteur qui tourne est arrêté avant la consignation, et c'est annoncé.
- **Question ouverte (relecture sécurité du bâtiment, 2026-12-11)** : D5 ne vaut que pour les cas de panne. Une question
  de reconnaissance n'a pas de verdict « danger » : choisir un distracteur qui décrit un geste dangereux (VAT au
  multimètre, ohmmètre sur une prise sous tension, calibre surdimensionné, « aucun danger tant que la gaine tient ») ne
  déclenche ni alerte ni erreur critique, alors que le même geste l'est dans un cas (vat-procedure,
  pompe-thermique-rearme). Étendre D5 aux distracteurs de reconnaissance, ou l'assumer : à trancher par le porteur.

## D6 · Contenu ajouté à un module : la maîtrise déjà acquise reste

**Statut : tranchée par le porteur le 2026-12-11 (option a), appliquée le 2026-12-11 ; non validée par un formateur.**
Origine : ajout de questions de reconnaissance à S03, S04, S05 et H02 (point D3 de l'audit). La maîtrise se recalcule à
chaque ouverture et exige d'avoir vu toutes les questions du module : sans cette règle, un apprenant qui avait maîtrisé
ces modules les voyait repasser « en cours », et les modules qui en dépendent, pas encore commencés, se reverrouiller.

- **Règle** : un module dont les critères de maîtrise sont remplis sur son contenu d'avant un ajout (questions vues,
  deux séances réussies espacées, mise en pratique sans aide, sans erreur critique antérieure : D2) au moment où
  l'apprenant reçoit l'ajout reste maîtrisé : il devient « maîtrisé (acquis antérieur) », daté de sa deuxième séance.
  Les questions ajoutées sont « à découvrir » : la fiche du module l'annonce (« Maîtrisé (acquis antérieur). 4 questions
  nouvelles à découvrir. »). Aucun module ne se reverrouille.
- **Sinon**, la maîtrise demande tout le contenu actuel du module, nouvelles questions comprises : ce qui est fait après
  l'ajout (une mise en pratique, une question d'avant) ne complète pas le contenu d'avant (revue de la PR #24).
- **Mise en œuvre** : chaque ajout est inscrit, daté, dans `js/ajouts-modules.js` (jamais modifié ni retiré). Il est
  appliqué une seule fois, à la première ouverture de la version qui l'apporte (`appliquerAjouts` de `js/progression.js`,
  appelé par `contenu.js` › `assurerMigration`, comme la migration v2 → v3) : la maîtrise est enregistrée dans la
  sauvegarde (`acquis`, `depuis`), et ne dépend plus du journal des séances. Nouveau champ de sauvegarde `ajoutsModules`
  (nombre d'ajouts déjà pris en compte). Tests : U24 de `tests/progression.mjs`.
- **Étendue le 2026-12-11 (V1 · 4, application de la règle, sans nouveau choix)** : un ajout peut aussi porter des cas
  de panne, des pannes de banc ou des mesures. Le premier cas d'un module qui n'avait aucune mise en pratique (H03) ne la
  rend pas exigible pour la maîtrise d'avant ; seules les questions ajoutées sont « à découvrir ».
- **Maîtrise écrite dès qu'elle est acquise (correctif demandé par le porteur le 2026-12-24)** : juste après une mise en
  ligne, un téléphone peut garder 10 min une partie des anciens fichiers. Si la liste d'ajouts arrivait avant le module, l'ajout
  était compté comme pris en compte et la maîtrise perdue pour de bon ; dans l'ordre inverse, elle disparaissait le temps du
  mélange. Désormais `acquis` et `depuis` sont écrits à l'annonce de la maîtrise (`fete-module.js`) et à l'ouverture de
  l'accueil ou de la carte (`contenu.js`) : la maîtrise ne dépend plus des fichiers reçus, ni du journal des séances (60 au
  plus). L'affichage ne change pas : « Maîtrisé », et « acquis antérieur » seulement une fois du contenu ajouté. Mêmes champs
  qu'avant : un retour en arrière ne perd rien. Tests : `tests/melange.mjs`.
- **Hors règle** : un module « à revoir » (erreurs de révision ou erreur critique après la maîtrise) le reste ; un acquis
  antérieur (migration v2 → v3) le reste aussi, sans rien enregistrer de plus.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D7 · Dépannage en 7 étapes : ce qui fait réussir une intervention (lot 4 · 4.2)

**Statut : proposée par Claude le 2026-12-15 (délégation) ; dans l'app depuis l'étape 4.3 ; non validée par un
formateur.** Moteur : `js/depannage.js` ; tests : `tests/depannage.mjs`.

- **Démarche imposée** : symptôme → risques → hypothèses → contrôles → résultats → interprétation → conclusion. Aucun
  contrôle avant d'avoir lu le symptôme et nommé les risques.
- **Sécurité, non compensable** : un risque réel oublié, un contrôle hors tension fait sans consignation, ou un geste
  dangereux comptent comme danger ; une intervention avec un danger n'est jamais réussie, même avec la bonne cause.
- **Preuve** : la cause doit être prouvée, soit par un contrôle qui la confirme directement (cartouche à OL hors de son
  support), soit parce que toutes les autres hypothèses plausibles sont écartées par des contrôles faits. La bonne cause
  devinée sans preuve n'est pas une réussite.
- **Raisonnement** : un faux risque coché, une hypothèse mal jugée, une lecture fausse des résultats sont des erreurs
  expliquées, qui n'empêchent pas la réussite ; les hypothèses plausibles restent toujours à tester (la bonne piste
  n'est jamais perdue). Un contrôle qui n'écarte ni ne confirme rien de neuf est signalé « inutile », avec son temps.
- **Questions au formateur** : faut-il exiger la bonne lecture des résultats pour réussir ? Un faux risque coché
  (prudence excessive) doit-il rester une erreur ?

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D8 · Dépannage en 7 étapes : XP, suivi et mise en pratique d'un module (lot 4 · 4.4)

**Statut : proposée par Claude le 2026-12-15 (délégation), tranchée par le porteur le 2026-12-16 ; non validée par un
formateur.** Écran :
`js/depannage-ecran.js` ; règle : `js/progression.js` ; tests : `tests/depannage-ecran.mjs`, `tests/progression.mjs`.

- **Réussi** veut dire réussi selon D7 : cause prouvée, sans aucun geste dangereux. Les erreurs de raisonnement
  n'empêchent pas la réussite, elles sont expliquées.
- **Mise en pratique d'un module** : un dépannage réussi du module compte comme un cas, une panne de banc ou une mesure
  d'isolement. Le différentiel en heures creuses va dans S05, le convoyeur dans I02 (ajouts D6 datés du 2026-12-15 :
  une maîtrise déjà acquise n'est jamais retirée).
- **Sécurité non compensable** : un geste dangereux est une erreur critique, comme au banc et en mesure d'isolement.
- **XP** : 30 pour un dépannage réussi, plus 20 sans erreur de raisonnement ni contrôle inutile ; rien en cas d'échec
  ou de geste dangereux.
- **Suivi** : révision espacée après un échec, mémos « Différentiels » et « Départ moteur » proposés après un échec,
  dimension « Diagnostic » (et « Sécurité » pour les deux scénarios, du domaine sécurité), ligne au Carnet.
- **Tranché par le porteur le 2026-12-16** : un dépannage avec des erreurs de raisonnement compte comme mise en
  pratique s'il n'y a aucune erreur « danger » (aucun geste dangereux). C'est la règle déjà appliquée par « réussi »
  (D7) ; tests : `tests/depannage-ecran.mjs` (réussi avec erreurs de raisonnement, échec avec geste dangereux),
  `tests/progression.mjs` (un dépannage réussi met S05 en pratique, un raté non).

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D9 · Grand débutant : la séance proposée suit l'ordre du parcours

**Statut : tranchée par le porteur le 2026-12-16, appliquée le 2026-12-16 ; non validée par un formateur.** Origine :
parcours d'avocat-debutant du dépannage (PR #40) : après un dépannage de S05, l'accueil proposait S05 à un grand
débutant qui n'avait fait ni le socle ni S01. Règle : `js/progression.js` (`prochaineSeance`), `js/entrainement.js`
(carte en tête) ; tests : `tests/progression.mjs`, `tests/accueil.mjs`.

- **Rien n'est verrouillé** : un module commencé hors parcours reste ouvert, accessible dans « Tout voir » et la carte
  des modules (déblocage souple inchangé).
- **La carte en tête de l'accueil** suit toujours l'ordre du parcours pour le grand débutant : le socle d'abord, tant
  qu'il n'est pas fait, même après une séance faite hors parcours, et avant une série à reprendre ou la révision du
  jour (interprétation : « toujours » ; ces cartes restent sous « Tout voir »). Cela remplace la décision du 10 décembre
  (« la séance reprend la tête dès qu'une séance est faite »).
- **« Ta prochaine séance »** ne propose au grand débutant que des modules dont les prérequis sont maîtrisés (ou ouverts
  par le test de positionnement) : à revoir, en cours, puis nouveau, dans l'ordre du parcours. Les autres profils :
  inchangé.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D10 · Reconnaissance : une erreur de sécurité se refait aussitôt (charte « Étincelle », étape 3)

**Statut : proposée le 2026-12-16, en attente de l'accord du porteur ; non validée par un formateur.** Origine : la
charte de style (`docs/charte-style.md`, feuille de correction) : en cas d'erreur de sécurité, le verdict « Erreur de
sécurité » vient d'abord et le bouton devient « Refaire ». Règle : `js/quiz.js` (`repondre`) ; tests :
`tests/charte-page.mjs`.

- **Erreur de sécurité** = la règle déjà en place (`estCritique('reco', …)`, D2) : une mauvaise réponse, hors « Je ne
  sais pas encore », à une question du domaine sécurité. Rien de neuf dans ce qui est compté.
- **L'erreur compte, comme avant** : score, bornier, révision, erreur critique (D2). « Refaire » ne l'efface pas.
- **« Refaire »** (bouton principal) repose la même question, réponses mélangées. Ce nouvel essai ne compte pas : ni
  score, ni XP, ni suivi ; « Je ne sais pas encore » n'y est pas proposé.
- **« Question suivante »** reste offert en second bouton (interprétation : un débutant seul n'est jamais bloqué).

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D11 · Différentiels 30 mA du logement : type A exigé pour certains circuits, type AC admis ailleurs (lot 5 · 5.4)

**Statut : tranchée par le porteur le 2026-12-22, complétée le 2026-12-23 ; non validée par un formateur.** Origine : le doute « type AC encore
admis ? » relevé par relecteur-technique sur l'unifilaire du tableau (`docs/doutes-contenu.md`, 2026-12-17). Appliquée
dans `data/schemas-batiment.json` (`tableau-logement`) et les fiches des symboles `id-30ma-ac` et `id-30ma-a`
(`js/symboles.js`) ; tests : `tests/schemas.mjs` (Z6).

- **Type AC** : reste admis dans le logement pour les circuits classiques (éclairage, prises). Le chauffe-eau y va aussi :
  la règle ne réserve le type A qu'à la plaque, au lave-linge et à la recharge de véhicule électrique.
- **Type A** : au moins un interrupteur différentiel 30 mA de type A pour la plaque de cuisson, le lave-linge et la
  recharge de véhicule électrique.
- **Nombre** : au moins 2 interrupteurs différentiels 30 mA, 8 circuits au plus chacun.
- **Sources** (données par le porteur) : NF C 15-100-10, version en vigueur ; guides d'installation Legrand, Hager et
  Schneider Electric.
- **Reste de mémoire (†)** : le calibre des 30 mA (40 A sur le schéma).

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D12 · Refaire une erreur la corrige, sans rapporter d'XP ; confiance demandée sur la pratique (lot 2 · 2.4)

**Statut : demandée par le porteur le 2026-12-24 ; non validée par un formateur.** Origine : « se tromper exprès ne doit
rien rapporter ». Appliquée dans `js/xp.js`, `js/gamification.js`, `js/journal.js` et `js/refaire.js` ; tests :
`tests/journal.mjs`.

- **Avant** : une erreur corrigée rapportait × 1,5, plus qu'une réussite ordinaire ; un cas, un banc, un dépannage ou
  une mesure refaits juste après un échec rapportaient leur plein tarif, bonus « sans faute » compris.
- **Règle** : tant qu'une erreur est en attente sur un exercice, le réussir la corrige et rapporte 0 XP, quel que soit
  le chemin (« Refaire », révision, séance, liste). La réussite d'après reprend le tarif normal (× 1, puis × 0,5 une
  fois acquis). Le × 1,5 reste réservé à une notion découverte. Inchangés : bonus de séance, de module, examen.
- **Une question ou un calcul refait seul** ne rapporte pas d'XP (sauf tarif gardé, ci-dessous) et ne compte pas comme séance.
- **« Je ne sais pas encore »** (question ou calcul), décidé par le porteur le 2026-12-24 : la bonne réponse d'après
  rapporte le tarif normal (× 1), quel que soit le chemin, **une seule fois par exercice**. L'app le dit : « Tu as bien
  fait de le dire : aucun point perdu ».
  - Une vraie erreur garde la règle ci-dessus : dit alors qu'une erreur attend déjà, ou suivi d'une erreur avant la bonne
    réponse, « Je ne sais pas encore » ne rapporte rien ; l'app ne promet rien dans ces cas.
  - Une seule fois, pour qu'il ne paie pas de le toucher en boucle sur une question déjà sue.
  - Le mini-quiz du socle, qui affichait déjà « Aucun point perdu », suit la même règle, et ne le
    dit plus que si c'est vrai.
  - Une question « passée » à l'examen reste une erreur, comme l'écran l'annonce.
  - Champ de sauvegarde : `nsp` sur l'exercice (« du » : tarif à verser ; « verse » : déjà versé). Une version plus
    ancienne de l'app l'ignore et l'efface : la réussite d'après rapporterait alors 0 XP, sans autre perte.
- **Maîtrise, révision, erreurs de sécurité** : rien ne change ; la réussite compte, seul le gain d'XP disparaît.
- **Confiance** : demandée une fois par intervention (cas, banc, dépannage), avant le verdict. « Sûr, mais faux » est mis
  en avant au bilan et dans « Mes erreurs » ; il ne retire ni score ni XP.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D13 · Variateur : « Coupé n'est pas déchargé », ce qui compte comme réussi (P21, module I02)

**Statut : demandée par le porteur le 2026-12-24, maquette approuvée ; non validée par un formateur.** Appliquée dans
`js/variateur.js` et `js/variateur-ecran.js` ; tests : `tests/variateur.mjs`, `tests/variateur-ecran.mjs`.

- **Tirage** : à chaque partie (refaire et « Mes erreurs » compris), l'appareil est sain ou sa décharge est en panne, et
  l'étiquette porte 5, 10, 15 ou 20 min. Rien ne l'annonce ; un seul exercice, au lieu des deux de la maquette, que le
  tirage rendait identiques.
- **La tension du bus continu n'est jamais donnée pendant l'exercice**, lecteur d'écran compris : seulement ce que montre
  l'appareil de mesure. La courbe est au bilan. Le temps est accéléré, et l'écran le dit.
- **VAT concluante** : bus continu (VAT prévu pour le continu) **et** arrivée, sans tension, appareil testé avant et après.
  Une mesure de plus n'annule pas une preuve déjà faite, sauf si un VAT signale une tension.
- **Réussi** : réparer après une VAT concluante ; ou signaler après une VAT valable, testée avant
  et après, qui a montré la tension. Jamais avec une erreur de sécurité dans la partie.
- **Erreur de sécurité** (progression et « Mes erreurs ») : toucher sans VAT concluante ; ouvrir le capot sans avoir séparé,
  condamné, identifié, lu l'étiquette ou attendu son temps. Elle est enregistrée au moment du geste : quitter ne l'efface pas.
  « Mes erreurs » garde le premier geste dangereux de la partie ; le bilan les dit tous.
- **Signaler sans VAT valable** : ni réussite, ni faute, rien n'est enregistré ; l'écran dit ce qui manquait.
- **Décharge en panne** : la tension reste dangereuse aussi longtemps qu'on attende (simplifié, un vrai bus finirait par se
  vider en heures) : attendre ne doit jamais passer pour une réparation.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D14 · Correction : le risque en entier ; la pratique proposée pendant l'attente des 24 h

**Statut : appliquée par délégation le 2026-12-24 (parcours bâtiment d'`avocat-debutant`) ; non validée par un formateur.**
Appliquée dans `js/tuteur.js`, `js/progression.js` et `js/carte.js` ; tests : `tests/debutant-batiment.mjs`,
`tests/unitaires.mjs` (U4), `tests/non-regression.mjs`.

- **Le risque s'affiche toujours en entier**, dans l'essentiel. Il était résumé à 26 mots : sur 78 contenus sur 163, la coupe
  tombait juste avant la conséquence pour l'humain (« Tu le touches, tu es électrisé »).
- **Aucune phrase coupée** : le pourquoi vise toujours 22 mots, mais sa première phrase est gardée entière (plus de « … »).
- **L'essentiel n'est plus plafonné à 70 mots.** Plafonds tenus par les tests : 50 mots pour la réponse et le pourquoi, 53 pour
  le risque, 95 pour l'ensemble ; 112 pour les calculs (`boucle-4-20`).
- **Pratique pendant l'attente** : quand tout le module est vu et que la séance suivante ne compte pas encore, l'accueil et la
  fiche du module proposent la mise en pratique. Les seuils (2 séances à 24 h d'écart, pratique) ne changent pas.
- **Heure exacte** : « la prochaine séance compte à partir de demain à 18 h 05 », au lieu de « dans 24 h » quelle que soit l'heure.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D15 · Un court-circuit dans une commande 24 V protégée et consignée est une erreur ordinaire

**Statut : décidée par le porteur le 2026-12-24 ; non validée par un formateur.** Appliquée dans `js/automate-ecran.js`
(exercice « Du capteur à la sortie », P20) et `js/logique.js` ; tests : `tests/automate.mjs`, `tests/automate-ecran.mjs`,
`tests/logique.mjs`, `tests/logique-ecran.mjs`, `tests/securite.mjs`.

- **Règle** : relier le 24 V au 0 V dans une commande 24 V **protégée**, installation **consignée**, est une erreur ordinaire
  (« Pas encore. »). Le court-circuit et ses conséquences restent expliqués.
- **Reste une erreur de sécurité** : un court-circuit en 230 V ou en 400 V, ou, quelle que soit la tension, un câblage qui
  expose quelqu'un (démarrage intempestif, bouton d'arrêt ou arrêt d'urgence sans effet…).
  L'arrêt automatique par un détecteur de production n'en fait pas partie : il ne protège personne, et l'exercice le dit.
- **L'exercice le dit** : la question annonce l'installation consignée et la commande protégée ; l'explication rappelle qu'en
  230 V ou en 400 V, c'est toujours une erreur de sécurité, et en 24 V aussi si quelqu'un est en danger.
- **« Temporisations travail et repos »** (`logique-temporisations`), aligné à la demande du porteur le 2026-12-24 : la question dit
  « Commande 24 V protégée, installation consignée par une personne habilitée » ; relier le 24 V au 0 V y est une erreur
  ordinaire, toujours expliquée. C'est le seul exercice déclaré `commandeProtegee`, et seul le court-circuit y est adouci.
- **Erreur déjà en attente** sur cet exercice : elle devient ordinaire à la lecture de la sauvegarde (`js/sauvegarde.js`) et reste
  dans « Mes erreurs ». Aucune autre erreur de sécurité ne change (`tests/securite.mjs`, une erreur posée sur chaque contenu).

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D16 · Débrancher ou rebrancher l'électronique sans consigner est une erreur de sécurité

**Statut : appliquée par délégation le 2026-12-24 (parcours industrie d'`avocat-debutant`) ; non validée par un formateur.**
Appliquée dans `js/isolement.js` ; tests : `tests/debutant-industrie.mjs`.

- **Avant** : dans une mesure d'isolement, l'app laissait débrancher le variateur, l'automate ou le régulateur d'une
  installation en service, sans rien dire, puis affichait « Mesure de pro ».
- **Règle** : le geste est refusé, son vrai danger est expliqué, et il compte comme les autres alertes de sécurité de la mesure
  (bonne conclusion, « mais pas en sécurité »).
- **Variateur** : la décharge des condensateurs est rappelée dès la consignation, avant de débrancher.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D17 · Révision du jour : 5 éléments au plus, la sécurité toujours en premier (P25)

**Statut : décidée par le porteur le 2026-12-25 ; non validée par un formateur.** Appliquée dans `js/revision-jour.js` et
`js/entrainement.js` ; tests : `tests/revision-jour.mjs`.

- **Avant** : l'accueil annonçait le total (« 13 erreurs passées à revoir ») et cachait le module suivant.
- **Règle** : 5 éléments au plus par jour, dont un seul exercice pratique, les plus anciens d'abord. Le total reste dans « Mes
  erreurs », et tout peut se revoir d'un coup depuis « À réviser ».
- **Sécurité** : une erreur de sécurité à revoir passe avant tout le reste, même quand la dose du jour est faite.
- **Limite** : une erreur de sécurité de la logique câblée ne passe pas par la révision ; la fiche de son module la montre.
- **Inchangé** : les délais des boîtes, les 24 h, les seuils. Les erreurs au-delà de la dose attendent le lendemain.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —

## D18 · Une réponse fausse mais plus prudente que la norme est une erreur ordinaire

**Statut : décidée par le porteur le 2026-12-25 ; non validée par un formateur.** Appliquée dans `js/prudentes.js`, `js/quiz.js`,
`js/examen.js` et `js/sauvegarde.js` ; tests : `tests/securite.mjs`.

- **Avant** : toute mauvaise réponse à une question du domaine sécurité comptait « Erreur de sécurité », même « 10 Ω au plus »
  pour une terre admise à 100 Ω.
- **Règle** : une réponse fausse, mais plus sévère que la norme, ne met personne en danger : « Pas encore. », en révision.
- **Réponses citées par le porteur** : « 10 Ω », « 40 ms », « 100 MΩ ». **Ajoutées par application de la règle** : « 1 Ω » (même
  question de terre), « CAT IV 1000 V » (catégorie au TGBT).
- **Dans le doute**, une réponse reste une erreur de sécurité : « 10 A, au minimum » (continuité), « Dès 5 mA »,
  « 1 000 V », « Rouge » (`docs/doutes-contenu.md`).
- **Erreur déjà en attente** : elle devient ordinaire à la lecture de la sauvegarde seulement si le journal montre un choix plus
  prudent et qu'il n'y a eu qu'un échec depuis la dernière réussite ; choix dangereux ou inconnu, elle reste de sécurité.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —
