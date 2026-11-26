# Proposition de modules · à valider

> **Statut : proposition (phase 2).** Aucun code n'est modifié. Ce document attend ton accord (et celui de ton formateur)
> avant la phase 3. Rien n'est supprimé : chaque élément existant est rattaché à un module, et à un seul.

## Ce que ce document contient, et ce qu'il ne contient pas

- **12 modules**, chacun avec 2 à 4 objectifs rédigés en « Je sais… », ses prérequis, la liste de tous les
  éléments qui lui sont rattachés (par identifiant), les comptes par mode et ses trous de couverture.
- Le **graphe des prérequis** et l'ordre de première découverte qui en découle.
- Le **mode « Schéma électrique »** : symbole, appareil réel et fonction, avec le catalogue des 24 appareils et
  25 nouveaux dessins.
- Le **tableau de couverture** module × mode, avec les seuils prévus pour la phase 4.
- Les **éléments non rattachés** et les **rattachements discutables**.
- Les **décisions à prendre** avant la phase 3.

Ce qu'il ne contient pas :

- **Aucun intitulé de compétence du référentiel du BTS MS.** Chaque module aura un champ `competenceReferentiel` vide,
  à remplir avec ton formateur.
- **Aucun nouveau contenu technique.** Les objectifs « Je sais… » décrivent ce que le contenu existant entraîne déjà ;
  ils sont à relire avec ton formateur (formulation, découpage, niveau d'exigence).

Le rattachement a été vérifié par un script : 70 questions de reconnaissance, 37 types de calcul,
30 cas de panne, 14 pannes de banc, 8 mesures d'isolement et 26 fiches mémo,
soit 185 éléments, chacun rattaché une fois, sans identifiant inconnu, et sans cycle dans les prérequis.
Le catalogue du mode Schéma est vérifié de la même façon (images présentes, questions et modules existants).

## 1. Vue d'ensemble

| Module | Titre | Prérequis | Reco. | Calculs | Cas | Banc | Isolement | Fiches | Appareils (mode Schéma) | Niveaux |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| M01 | Bases de l'électricité | — | 7 | 4 | 0 | 0 | 0 | 2 | 1 | I |
| M02 | Risque électrique, mesure et habilitation | M01 | 7 | 1 | 0 | 0 | 0 | 3 | 0 | I, II, III |
| M03 | Consignation et vérification d'absence de tension | M02 | 3 | 0 | 3 | 0 | 0 | 1 | 1 | I, II, III |
| M04 | Appareils de protection et de coupure | M01 | 5 | 2 | 2 | 0 | 0 | 2 | 2 | I, II, III |
| M05 | Schémas de liaison à la terre et différentiels | M02, M04 | 3 | 2 | 4 | 0 | 0 | 2 | 1 | I, II, III |
| M06 | Schéma électrique : symbole, appareil, fonction | M01 | 12 | 0 | 0 | 1 | 0 | 2 | 3 | I, II, III |
| M07 | Commande TBT, capteurs et automates | M06 | 9 | 4 | 5 | 3 | 0 | 3 | 6 | I, II, III |
| M08 | Moteur asynchrone, départ moteur et variateur | M04, M07 | 12 | 5 | 5 | 5 | 0 | 3 | 6 | I, II, III |
| M09 | Réseaux triphasés et dimensionnement | M01, M04 | 0 | 11 | 1 | 0 | 0 | 2 | 0 | I, II, III |
| M10 | Installations terminales : éclairage, prises, IRVE, photovoltaïque | M03, M05 | 6 | 0 | 2 | 5 | 0 | 2 | 4 | I, II, III |
| M11 | Mesure d'isolement et vérifications d'installation | M03, M05 | 1 | 4 | 4 | 0 | 8 | 2 | 0 | I, II, III |
| M12 | Poste HTA/BT et transformateur | M03, M09 | 5 | 4 | 4 | 0 | 0 | 2 | 0 | I, II, III |
| | **Total** | | **70** | **37** | **30** | **14** | **8** | **26** | **24** | |

Les niveaux I, II et III existants deviennent une **difficulté à l'intérieur de chaque module** : la première découverte
d'un module va du niveau I au niveau III.

## 2. Graphe des prérequis

```mermaid
graph TD
  M01["M01 · Bases de l'électricité"]
  M02["M02 · Risque électrique, mesure et habilitation"]
  M03["M03 · Consignation et vérification d'absence de tension"]
  M04["M04 · Appareils de protection et de coupure"]
  M05["M05 · Schémas de liaison à la terre et différentiels"]
  M06["M06 · Schéma électrique : symbole, appareil, fonction"]
  M07["M07 · Commande TBT, capteurs et automates"]
  M08["M08 · Moteur asynchrone, départ moteur et variateur"]
  M09["M09 · Réseaux triphasés et dimensionnement"]
  M10["M10 · Installations terminales : éclairage, prises, IRVE, photovoltaïque"]
  M11["M11 · Mesure d'isolement et vérifications d'installation"]
  M12["M12 · Poste HTA/BT et transformateur"]
  M01 --> M02
  M02 --> M03
  M01 --> M04
  M02 --> M05
  M04 --> M05
  M01 --> M06
  M06 --> M07
  M04 --> M08
  M07 --> M08
  M01 --> M09
  M04 --> M09
  M03 --> M10
  M05 --> M10
  M03 --> M11
  M05 --> M11
  M03 --> M12
  M09 --> M12
```

En texte (« A → B » : A est un prérequis de B) :

- M01 → **M02** Risque électrique, mesure et habilitation
- M02 → **M03** Consignation et vérification d'absence de tension
- M01 → **M04** Appareils de protection et de coupure
- M02 + M04 → **M05** Schémas de liaison à la terre et différentiels
- M01 → **M06** Schéma électrique : symbole, appareil, fonction
- M06 → **M07** Commande TBT, capteurs et automates
- M04 + M07 → **M08** Moteur asynchrone, départ moteur et variateur
- M01 + M04 → **M09** Réseaux triphasés et dimensionnement
- M03 + M05 → **M10** Installations terminales : éclairage, prises, IRVE, photovoltaïque
- M03 + M05 → **M11** Mesure d'isolement et vérifications d'installation
- M03 + M09 → **M12** Poste HTA/BT et transformateur

**Ordre de première découverte** (tri topologique) : M01 → M02 → M03 → M04 → M05 → M06 → M07 → M08 → M09 → M10 → M11 → M12.

Trois chemins partent des bases : la **sécurité** (M02 → M03), la **protection et les réseaux** (M04 → M05, M09) et
le **schéma et la commande** (M06 → M07). Ils se croisent ensuite : M05 demande la sécurité et la protection, M08 la
protection et la commande, M10 et M11 la consignation et les différentiels, M12 la consignation et les réseaux.
La révision, elle, mélange les modules déjà ouverts (pratique entrelacée, phase 3).

## 3. Les modules en détail

### M01 · Bases de l'électricité

- **Prérequis** : aucun (porte d'entrée ; le socle des 4 piliers y prépare)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais distinguer tension, courant et résistance, et dire ce que mesure un multimètre.
  - Je sais appliquer la loi d'Ohm et calculer une puissance et une énergie.
  - Je sais reconnaître phase, neutre et conducteur de protection par leur rôle et leur couleur.

**Reconnaissance (7)** : `reco-decouverte-tension` (I), `reco-decouverte-courant` (I), `reco-decouverte-phase` (I), `reco-decouverte-terre` (I), `reco-decouverte-multimetre` (I), `reco-couleur-neutre` (I), `sym-terre-protection` (I)

**Calculs (4)** : `ohm` (I), `puissance` (I), `tension-attendue` (I), `kilovolts` (I)

**Fiches mémo (2)** : `bases-electricite`, `loi-ohm-puissance`

**Appareils du mode Schéma électrique (1)** : Borne de terre (PE) (4 questions générées).

**Trous** : aucun cas de panne ni panne de banc : le critère « au moins un cas ou une panne réussi » est impossible à remplir ; rien au niveau II ; rien au niveau III.

### M02 · Risque électrique, mesure et habilitation

- **Prérequis** : M01 (Bases de l'électricité)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais expliquer les effets du courant sur le corps humain et le rôle du seuil de 30 mA.
  - Je sais choisir un appareil de mesure ou un VAT adapté à la catégorie de mesure du lieu.
  - Je sais situer une installation dans son domaine de tension et dire ce qu'une habilitation autorise ou non.

**Reconnaissance (7)** : `reco-vat-appareil` (I), `reco-cat-marquage` (II), `reco-cat-tgbt` (II), `reco-cat-fusibles` (III), `reco-epi-vat` (II), `reco-domaine-hta` (I), `reco-habilitation-b1v` (II)

**Calculs (1)** : `courant-corps` (I)

**Fiches mémo (3)** : `vat-cat`, `domaines-tension`, `effets-courant`

**Trous** : 7 questions de reconnaissance, sur 8 attendues (il en manque 1) ; aucun cas de panne ni panne de banc : le critère « au moins un cas ou une panne réussi » est impossible à remplir.

### M03 · Consignation et vérification d'absence de tension

- **Prérequis** : M02 (Risque électrique, mesure et habilitation)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais dérouler une consignation dans l'ordre, de la séparation à la vérification d'absence de tension.
  - Je sais condamner et signaler un appareil de séparation.
  - Je sais reconnaître une situation où la consignation ne suffit pas (double alimentation, appareil sans pouvoir de coupure).

**Reconnaissance (3)** : `reco-cadenas-pancarte` (I), `sym-sectionneur` (II), `reco-sectionneur-charge` (III)

**Cas de panne (3)** : `consignation-contacteur` (I), `vat-procedure` (I), `double-source` (II)

**Fiches mémo (1)** : `consignation`

**Appareils du mode Schéma électrique (1)** : Sectionneur porte-fusibles (4 questions générées).

**Trous** : 3 questions de reconnaissance + 4 générées par le mode Schéma, sur 8 attendues (il en manque 1) ; aucun calcul.

### M04 · Appareils de protection et de coupure

- **Prérequis** : M01 (Bases de l'électricité)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais distinguer fusible, disjoncteur, interrupteur et sectionneur par leur fonction.
  - Je sais lire le calibre et la courbe d'un disjoncteur et en déduire son seuil de déclenchement.
  - Je sais expliquer pourquoi un défaut ne doit couper que le départ concerné (sélectivité).

**Reconnaissance (5)** : `sym-fusible` (I), `mat-disjoncteur-modulaire` (I), `sym-disjoncteur` (II), `reco-c16` (II), `reco-prises-25` (II)

**Calculs (2)** : `magnetique-courbe` (I), `reglage-ir` (III)

**Cas de panne (2)** : `selectivite-tgbt` (III), `tgbt-reenclenchement` (III)

**Fiches mémo (2)** : `appareils-coupure`, `courbes-calibres`

**Appareils du mode Schéma électrique (2)** : Disjoncteur modulaire, Fusible (cartouche) (8 questions générées).

**Trous** : aucun au regard des seuils prévus.

### M05 · Schémas de liaison à la terre et différentiels

- **Prérequis** : M02 (Risque électrique, mesure et habilitation), M04 (Appareils de protection et de coupure)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais reconnaître un schéma TT, TN ou IT et ce qui se passe au premier défaut.
  - Je sais choisir le type et la sensibilité d'un différentiel.
  - Je sais rechercher la cause d'un déclenchement différentiel.

**Reconnaissance (3)** : `sym-differentiel` (I), `reco-tn-c-ddr` (III), `reco-ddr-type-f` (III)

**Calculs (2)** : `contact-tt` (II), `lmax-tn` (III)

**Cas de panne (4)** : `differentiel-perceuse` (I), `neutre-partage-ddr` (II), `it-premier-defaut` (III), `differentiel-variateurs` (III)

**Fiches mémo (2)** : `slt`, `differentiels`

**Appareils du mode Schéma électrique (1)** : Interrupteur différentiel (4 questions générées).

**Trous** : 3 questions de reconnaissance + 4 générées par le mode Schéma, sur 8 attendues (il en manque 1).

### M06 · Schéma électrique : symbole, appareil, fonction

- **Prérequis** : M01 (Bases de l'électricité)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais reconnaître les symboles normalisés d'un schéma et l'appareil réel qui correspond à chacun.
  - Je sais dire à quoi sert chaque appareil dans l'installation.
  - Je sais retrouver un contact ou une bobine par le repérage de ses bornes.
  - Je sais suivre un conducteur d'un folio à l'autre et jusqu'au bornier.

**Reconnaissance (12)** : `sym-contact-no` (I), `sym-contact-nf` (I), `sym-bobine` (I), `sym-voyant` (I), `sym-bp-no` (II), `sym-bp-nf` (II), `reco-no-bornes` (II), `reco-nf-bornes` (II), `reco-contacteur-bobine` (II), `reco-renvoi-folio` (II), `reco-repere-bornier` (II), `reco-moteur-81346` (III)

**Banc (1)** : `cable-pupitre` (III)

**Fiches mémo (2)** : `contacts-no-nf`, `lecture-schema`

**Appareils du mode Schéma électrique (3)** : Bouton-poussoir marche, Bouton-poussoir arrêt, Voyant lumineux (12 questions générées).

**Trous** : aucun calcul.

### M07 · Commande TBT, capteurs et automates

- **Prérequis** : M06 (Schéma électrique : symbole, appareil, fonction)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais expliquer le fonctionnement d'une commande par auto-maintien et d'un arrêt d'urgence.
  - Je sais vérifier une alimentation 24 V et la chute de tension d'un circuit de commande.
  - Je sais raccorder et contrôler un détecteur sur une entrée ou une sortie d'automate.

**Reconnaissance (9)** : `sym-alim-dc` (I), `sym-transfo` (I), `sym-diode-roue-libre` (II), `mat-arret-urgence` (I), `reco-au-categorie` (III), `reco-au-deux-canaux` (III), `reco-auto-maintien` (III), `reco-voyant-couleur` (II), `reco-capteur-3fils` (II)

**Calculs (4)** : `alim-24v` (I), `chute-24v` (II), `sortie-api` (I), `boucle-4-20` (III)

**Cas de panne (5)** : `commande-hs` (I), `capteur-convoyeur` (II), `capteur-pnp-npn` (II), `sorties-grillees` (III), `demarrage-intempestif-24v` (III)

**Banc (3)** : `fu1-fondu` (I), `bobine-coupee` (I), `maintien-coupe` (I)

**Fiches mémo (3)** : `commande-24v`, `capteurs-api`, `arret-urgence`

**Appareils du mode Schéma électrique (6)** : Arrêt d'urgence, Transformateur de commande, Alimentation 24 V continu, Détecteur de proximité inductif, Relais auxiliaire, Module antiparasite (diode de roue libre) (22 questions générées).

**Trous** : aucun au regard des seuils prévus.

### M08 · Moteur asynchrone, départ moteur et variateur

- **Prérequis** : M04 (Appareils de protection et de coupure), M07 (Commande TBT, capteurs et automates)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais identifier les fonctions d'un départ moteur : sectionner, protéger, commander.
  - Je sais exploiter la plaque signalétique d'un moteur pour son couplage, son courant et le réglage de sa protection.
  - Je sais diagnostiquer un démarrage direct ou étoile-triangle qui ne fonctionne pas.
  - Je sais intervenir sur un variateur en tenant compte de l'énergie résiduelle.

**Reconnaissance (12)** : `sym-moteur` (I), `mat-contacteur` (I), `mat-relais-thermique` (II), `mat-disjoncteur-moteur` (II), `sym-thermique` (II), `reco-thermique-bornes` (II), `reco-reglage-molette` (II), `reco-contacteur-protection` (III), `reco-reglage-thermique` (III), `reco-sens-rotation` (I), `reco-plaque-poles` (II), `reco-variateur-ddr` (II)

**Calculs (5)** : `intensite` (II), `couplage` (II), `charge-moteur` (II), `glissement` (II), `energie-condensateur` (II)

**Cas de panne (5)** : `moteur-grogne` (II), `moteur-sens-inverse` (I), `variateur-surtension` (III), `energie-residuelle-variateur` (II), `pompe-thermique-rearme` (III)

**Banc (5)** : `contact-95-96` (II), `fusible-l2` (II), `tempo-hs` (II), `enroulement-desequilibre` (II), `basculement-colle` (III)

**Fiches mémo (3)** : `depart-moteur`, `moteur-asynchrone`, `variateurs`

**Appareils du mode Schéma électrique (6)** : Disjoncteur moteur, Contacteur, Relais thermique, Moteur asynchrone triphasé, Temporisateur, Variateur de vitesse (22 questions générées).

**Trous** : aucun au regard des seuils prévus.

### M09 · Réseaux triphasés et dimensionnement

- **Prérequis** : M01 (Bases de l'électricité), M04 (Appareils de protection et de coupure)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais relier tensions simples et composées et calculer les puissances en triphasé.
  - Je sais calculer une chute de tension et le courant admissible corrigé d'un câble.
  - Je sais expliquer les conséquences d'un déséquilibre ou d'un neutre coupé.

**Calculs (11)** : `tensions-reseau` (I), `tensions-industrie` (II), `triphase` (II), `chute-mono` (II), `chute-tri` (III), `compensation` (III), `boucherot` (III), `desequilibre` (III), `neutre-coupe` (III), `iz-correction` (II), `icc-aval` (III)

**Cas de panne (1)** : `neutre-tgbt` (III)

**Fiches mémo (2)** : `triphase`, `chute-tension`

**Trous** : 0 question de reconnaissance, sur 8 attendues (il en manque 8).

### M10 · Installations terminales : éclairage, prises, IRVE, photovoltaïque

- **Prérequis** : M03 (Consignation et vérification d'absence de tension), M05 (Schémas de liaison à la terre et différentiels)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais câbler et dépanner un circuit d'éclairage (simple allumage, télérupteur) en coupant la phase.
  - Je sais expliquer les risques propres aux bornes de recharge et aux installations photovoltaïques.
  - Je sais diagnostiquer une lampe qui reste allumée ou faiblement éclairée.

**Reconnaissance (6)** : `reco-commande-lampe` (I), `reco-led-allumee` (III), `reco-irve-qualification` (I), `reco-irve-ddr` (II), `reco-pv-continu` (II), `reco-driver-led` (I)

**Cas de panne (2)** : `retour-lampe-neutre` (II), `telerupteur-couloir` (I)

**Banc (5)** : `lampe-h2` (I), `bobine-kl` (I), `cable-s3` (II), `neutre-boite` (II), `contact-kl` (III)

**Fiches mémo (2)** : `eclairage`, `irve-pv`

**Appareils du mode Schéma électrique (4)** : Télérupteur, Interrupteur simple allumage, Prise de courant 2P+T, Lampe (point lumineux) (10 questions générées).

**Trous** : aucun calcul.

### M11 · Mesure d'isolement et vérifications d'installation

- **Prérequis** : M03 (Consignation et vérification d'absence de tension), M05 (Schémas de liaison à la terre et différentiels)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais préparer et réaliser une mesure d'isolement au mégohmmètre et interpréter le résultat.
  - Je sais vérifier la continuité du conducteur de protection et mesurer une prise de terre.
  - Je sais tester un différentiel et juger si son déclenchement est conforme.

**Reconnaissance (1)** : `reco-megohmmetre-prep` (II)

**Calculs (4)** : `continuite-pe` (II), `test-ddr` (II), `terre-mesuree` (II), `isolement-attendu` (II)

**Cas de panne (4)** : `barrette-terre` (II), `isolement-moteur-lavage` (II), `verif-continuite-pe` (I), `verif-differentiel` (II)

**Isolement (8)** : `iso-prises-neuves` (I), `iso-eclairage-clou` (I), `iso-moteur-variateur` (II), `iso-commande-24v` (II), `iso-neutre-terre` (III), `iso-cable-vieillissant` (III), `iso-alternateur-humide` (II), `iso-moteur-vernis` (III)

**Fiches mémo (2)** : `isolement`, `verifications-installation`

**Trous** : 1 question de reconnaissance, sur 8 attendues (il en manque 7).

### M12 · Poste HTA/BT et transformateur

- **Prérequis** : M03 (Consignation et vérification d'absence de tension), M09 (Réseaux triphasés et dimensionnement)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais calculer le rapport, le courant nominal et le courant de court-circuit d'un transformateur.
  - Je sais décrire l'ordre des manœuvres d'un poste et le rôle des verrouillages.
  - Je sais interpréter le déclenchement d'une protection de transformateur.

**Reconnaissance (5)** : `sym-sectionneur-terre` (III), `reco-couplage-dyn11` (III), `reco-dgpt2` (II), `reco-fusible-percuteur` (II), `reco-icc-transfo` (III)

**Calculs (4)** : `rapport-transfo` (II), `prise-transfo` (II), `transfo` (III), `hta-courant` (III)

**Cas de panne (4)** : `poste-general-bt` (I), `hta-enclenchement` (II), `hta-dgpt2` (III), `hta-manoeuvre-serrures` (III)

**Fiches mémo (2)** : `transformateur`, `poste-hta`

**Trous** : 5 questions de reconnaissance, sur 8 attendues (il en manque 3).


## 4. Le mode « Schéma électrique »

**L'idée** : relier, pour chaque appareil, ce que l'électricien voit sur le schéma (le **symbole**), ce qu'il voit dans
l'armoire (l'**aspect réel**) et ce que l'appareil fait dans l'installation (sa **fonction**), avec son **repère** et ses
bornes. C'est un mode à part, ouvert **d'un bouton sur l'accueil**, à côté de Reconnaissance, Calculs, Cas, Banc.

**Ce qu'on y trouve** :

- **Un quiz** dont les questions sont tirées du catalogue ci-dessous, pas écrites une à une :
  1. symbole → nom (« Que représente ce symbole ? ») ;
  2. symbole → aspect réel (« Quel appareil correspond à ce symbole ? », 4 dessins au choix), et l'inverse ;
  3. aspect réel → fonction (« À quoi sert cet appareil dans l'installation ? ») ;
  4. repère et bornes (« Quelles bornes pour sa bobine ? », « Quelle lettre sur le schéma ? »).
- **Un catalogue consultable** : une fiche par appareil, symbole et dessin côte à côte, fonction, repère, bornes.
- Un filtre par module, et la correction habituelle (le pourquoi, le risque).

**Rattachement** : chaque appareil appartient à un module, et ses questions générées comptent pour ce module (le
disjoncteur pour M04, le contacteur pour M08…). Le module M06, renommé « Schéma électrique : symbole, appareil,
fonction », est la porte d'entrée du mode et garde la lecture de schéma (bornes, renvois de folio, bornier).

**Deux pièges de quiz évités** : la bobine se dessine de la même façon pour un contacteur et pour un relais
auxiliaire, et le cercle barré d'une croix est à la fois un voyant et une lampe. Ces paires ne seront jamais
proposées l'une contre l'autre dans une même question.

### Catalogue proposé (24 appareils)

Les images marquées ★ sont nouvelles (dessinées pour cette proposition, dans `docs/schema-electrique/`, hors de l'app
jusqu'à ta validation). Les autres existent déjà dans l'app. Les fonctions marquées **à relire** sont de nouveaux textes.

| Appareil | Symbole | Aspect réel | Module | Fonction | Questions existantes |
|---|:---:|:---:|---|---|---|
| **Disjoncteur modulaire** | <img src="../img/reco/sym-disjoncteur.svg" width="96" alt="symbole"> | <img src="../img/reco/mat-disjoncteur-modulaire.svg" width="96" alt="aspect réel"> | M04 | Protège un circuit contre les surcharges (déclencheur thermique) et les courts-circuits (déclencheur magnétique). Se réarme après déclenchement. | `sym-disjoncteur`, `mat-disjoncteur-modulaire`, `reco-c16` |
| **Fusible (cartouche)** | <img src="../img/reco/sym-fusible.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-fusible.svg" width="96" alt="aspect réel"> ★ | M04 | Protège contre les courts-circuits en fondant ; les fusibles gG protègent aussi contre les surcharges, les aM (accompagnement moteur) seulement contre les courts-circuits. Se remplace par un fusible de même calibre et de même classe. | `sym-fusible` |
| **Sectionneur porte-fusibles** | <img src="../img/reco/sym-sectionneur.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-sectionneur.svg" width="96" alt="aspect réel"> ★ | M03 | Assure la séparation (isolement) d'un circuit, avec une distance d'ouverture garantie. Il se manœuvre à vide et se cadenasse en position ouverte pour la consignation. | `sym-sectionneur`, `reco-sectionneur-charge` |
| **Interrupteur différentiel** | <img src="../img/reco/sym-differentiel.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-differentiel.svg" width="96" alt="aspect réel"> ★ | M05 | Protège les personnes contre les contacts indirects (30 mA pour les prises et circuits terminaux) et l'installation contre les incendies dus aux fuites. | `sym-differentiel`, `reco-ddr-type-f` |
| **Disjoncteur moteur** | <img src="schema-electrique/sym-disjoncteur-moteur.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-disjoncteur-moteur.svg" width="96" alt="aspect réel"> | M08 | Protège le moteur contre les courts-circuits (magnétique) et les surcharges (thermique). La molette se règle sur l'intensité nominale de la plaque moteur. | `mat-disjoncteur-moteur` |
| **Contacteur** | <img src="schema-electrique/sym-contacteur-poles.svg" width="96" alt="symbole"> ★<br><img src="../img/reco/sym-bobine.svg" width="96" alt="bobine"> | <img src="../img/reco/mat-contacteur.svg" width="96" alt="aspect réel"> | M08 | Établit et coupe à distance l'alimentation d'un récepteur (moteur…), commandé par sa bobine. Il ne protège pas : il faut l'associer à un disjoncteur moteur ou à un relais thermique. | `sym-bobine`, `mat-contacteur`, `reco-contacteur-bobine` |
| **Relais thermique** | <img src="../img/reco/sym-thermique.svg" width="96" alt="symbole"> | <img src="../img/reco/mat-relais-thermique.svg" width="96" alt="aspect réel"> | M08 | Protège le moteur contre les surcharges : réglé sur l'In du moteur, il ouvre son contact 95-96 placé dans le circuit de commande, ce qui fait retomber le contacteur. Il ne protège pas contre les courts-circuits. | `sym-thermique`, `mat-relais-thermique`, `reco-thermique-bornes`, `reco-reglage-molette` |
| **Moteur asynchrone triphasé** | <img src="../img/reco/sym-moteur.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-moteur.svg" width="96" alt="aspect réel"> ★ | M08 | Convertit l'énergie électrique triphasée en énergie mécanique de rotation. | `sym-moteur`, `reco-plaque-poles` |
| **Bouton-poussoir marche** | <img src="../img/reco/sym-bp-no.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-bp-marche.svg" width="96" alt="aspect réel"> ★ | M06 | Donne l'ordre de marche : il ferme le circuit tant qu'on appuie, le contact d'auto-maintien prend ensuite le relais. | `sym-bp-no` |
| **Bouton-poussoir arrêt** | <img src="../img/reco/sym-bp-nf.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-bp-arret.svg" width="96" alt="aspect réel"> ★ | M06 | Coupe le circuit de commande quand on appuie : la bobine du contacteur retombe et l'auto-maintien est perdu. | `sym-bp-nf` |
| **Arrêt d'urgence** | <img src="schema-electrique/sym-arret-urgence.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-arret-urgence.svg" width="96" alt="aspect réel"> | M07 | Arrête la machine le plus vite possible en cas de danger. Une fois déverrouillé, la machine ne doit pas redémarrer seule : il faut une action volontaire séparée. | `mat-arret-urgence`, `reco-au-categorie` |
| **Voyant lumineux** | <img src="../img/reco/sym-voyant.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-voyant.svg" width="96" alt="aspect réel"> ★ | M06 | Signale un état à l'opérateur : machine en marche, défaut thermique, présence tension… | `sym-voyant`, `reco-voyant-couleur` |
| **Transformateur de commande** | <img src="../img/reco/sym-transfo.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-transfo-commande.svg" width="96" alt="aspect réel"> ★ | M07 | Change le niveau d'une tension alternative et isole galvaniquement les deux circuits (transformateur de commande, d'isolement, de distribution). | `sym-transfo` |
| **Alimentation 24 V continu** | <img src="../img/reco/sym-alim-dc.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-alim-24v.svg" width="96" alt="aspect réel"> ★ | M07 | Fournit la tension continue de la commande. Sa sortie 0 V est souvent reliée au PE : un défaut à la masse fait alors fondre un fusible au lieu de provoquer une commande intempestive. | `sym-alim-dc` |
| **Détecteur de proximité inductif** | <img src="schema-electrique/sym-detecteur-inductif.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-capteur.svg" width="96" alt="aspect réel"> | M07 | Détecte sans contact la présence d'une pièce métallique devant sa face sensible et envoie un signal à l'automate ou au relais (sortie PNP ou NPN, contact NO ou NF). **à relire** | `reco-capteur-3fils` |
| **Relais auxiliaire** | <img src="../img/reco/sym-bobine.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-relais.svg" width="96" alt="aspect réel"> ★ | M07 | Relaie un ordre de commande : sa bobine, alimentée en basse tension de commande, fait basculer plusieurs contacts de faible calibre. Il ne commute pas la puissance d'un moteur. **à relire** | — |
| **Temporisateur** | <img src="schema-electrique/sym-temporisateur.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-temporisateur.svg" width="96" alt="aspect réel"> ★ | M08 | Retarde le basculement d'un contact après l'alimentation de sa bobine (temporisation travail) ou après sa coupure (temporisation repos) : par exemple le passage d'étoile à triangle. **à relire** | — |
| **Variateur de vitesse** | <img src="schema-electrique/sym-variateur.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-variateur.svg" width="96" alt="aspect réel"> | M08 | Fait varier la vitesse d'un moteur asynchrone en réglant la fréquence et la tension qu'il lui fournit ; il assure aussi le démarrage et l'arrêt progressifs. **à relire** | `reco-variateur-ddr` |
| **Module antiparasite (diode de roue libre)** | <img src="../img/reco/sym-diode.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-diode.svg" width="96" alt="aspect réel"> ★ | M07 | Protège le contact ou la sortie transistor de l'automate qui pilote la bobine : sans elle, l'étincelle de rupture use le contact et la surtension détruit une sortie statique. | `sym-diode-roue-libre` |
| **Borne de terre (PE)** | <img src="../img/reco/sym-terre-protection.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-borne-terre.svg" width="96" alt="aspect réel"> ★ | M01 | Relie la carcasse métallique au circuit de protection : sans elle, un défaut d'isolement met la carcasse sous tension. | `sym-terre-protection` |
| **Télérupteur** | _à fournir_ | <img src="schema-electrique/mat-telerupteur.svg" width="96" alt="aspect réel"> ★ | M10 | Commande un éclairage depuis plusieurs boutons-poussoirs : chaque impulsion sur sa bobine change l'état de son contact, qui garde sa position sans alimentation permanente. **à relire** | — |
| **Interrupteur simple allumage** | <img src="schema-electrique/sym-interrupteur.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-interrupteur.svg" width="96" alt="aspect réel"> ★ | M10 | Ouvre ou ferme le circuit d'un point lumineux ; il coupe la phase, jamais le neutre. **à relire** | — |
| **Prise de courant 2P+T** | <img src="schema-electrique/sym-prise.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-prise.svg" width="96" alt="aspect réel"> ★ | M10 | Alimente un appareil mobile ; sa broche de terre relie la masse métallique de l'appareil au conducteur de protection. **à relire** | `reco-prises-25` |
| **Lampe (point lumineux)** | <img src="../img/reco/sym-voyant.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-lampe.svg" width="96" alt="aspect réel"> ★ | M10 | Récepteur d'éclairage. Une lampe à LED contient l'électronique qui alimente ses diodes en courant continu. **à relire** | — |

### Ce qui est nouveau, et à relire

- **17 dessins d'appareils** : fusible, sectionneur, differentiel, moteur, bp-marche, bp-arret, voyant, transfo-commande, alim-24v, relais, temporisateur, diode, borne-terre, telerupteur, interrupteur, prise, lampe.
  Ils sont stylisés (même style que les dessins existants), sans texte qui donnerait la réponse.
- **8 symboles** : disjoncteur-moteur, contacteur-poles, arret-urgence, detecteur-inductif, temporisateur, variateur, interrupteur, prise.
  Dessinés d'après la IEC 60617, **à vérifier un par un avec ton formateur** et vos documents de cours : un symbole
  faux dans un quiz de symboles serait pire que pas de symbole.
- **Le symbole du télérupteur n'est pas dessiné** : je préfère que ton formateur indique celui que vous utilisez.
- **8 fonctions rédigées** (marquées « à relire » dans le tableau).
- **Les repères et bornes** des appareils sans question existante (Détecteur de proximité inductif, Relais auxiliaire, Temporisateur, Variateur de vitesse, Télérupteur, Interrupteur simple allumage, Prise de courant 2P+T, Lampe (point lumineux)) sont à compléter avec ton formateur.

## 5. Couverture module × mode

Seuils prévus pour la phase 4 (configurables) : au moins 8 questions de reconnaissance, et au moins un cas de
panne ou une panne de banc par module.

| Module | Reco. | Schéma (générées) | Calculs | Cas | Banc | Isolement | Reco. + schéma ≥ 8 | Cas ou banc ≥ 1 |
|---|---:|---:|---:|---:|---:|---:|:---:|:---:|
| M01 | 7 | 4 | 4 | 0 | 0 | 0 | oui | **non** |
| M02 | 7 | 0 | 1 | 0 | 0 | 0 | **non** | **non** |
| M03 | 3 | 4 | 0 | 3 | 0 | 0 | **non** | oui |
| M04 | 5 | 8 | 2 | 2 | 0 | 0 | oui | oui |
| M05 | 3 | 4 | 2 | 4 | 0 | 0 | **non** | oui |
| M06 | 12 | 12 | 0 | 0 | 1 | 0 | oui | oui |
| M07 | 9 | 22 | 4 | 5 | 3 | 0 | oui | oui |
| M08 | 12 | 22 | 5 | 5 | 5 | 0 | oui | oui |
| M09 | 0 | 0 | 11 | 1 | 0 | 0 | **non** | oui |
| M10 | 6 | 10 | 0 | 2 | 5 | 0 | oui | oui |
| M11 | 1 | 0 | 4 | 4 | 0 | 8 | **non** | oui |
| M12 | 5 | 0 | 4 | 4 | 0 | 0 | **non** | oui |

**Constat** : sans le mode Schéma, 9 modules sur 12 ne passeraient pas l'audit de la phase 4
(35 questions de reconnaissance manquantes). **Avec ses 86 questions générées, il en reste
7**, et il manque **21 questions**
(M02 : 1, M03 : 1, M05 : 1, M09 : 8, M11 : 7, M12 : 3),
et M01 et M02 n'ont ni cas ni panne de banc.
Ce n'est pas un défaut du découpage : 70 questions pour 12 modules font environ 6 par module, et la
reconnaissance (symboles, matériel) se prête mal à certains modules (M09 est un module de calcul).

## 6. Éléments non rattachés et rattachements discutables

**Non rattachés : aucun élément noté.** Restent hors modules, parce qu'ils ne sont pas du contenu à maîtriser mais des
outils qui puisent dans les modules :

- le **socle des 4 piliers** (`js/socle.js`) : prélude à M01 ; ses erreurs renvoient déjà vers des questions de M01 ;
- le **test de positionnement** : il fixera le module de départ au lieu du niveau de départ ;
- l'**examen d'entraînement** : il tirera dans les modules maîtrisés ou en cours (phase 3) ;
- le **lexique** : transversal.

**Rattachements discutables** (à trancher avec le formateur, un seul module par élément) :

| Élément | Proposé dans | Autre choix possible | Pourquoi |
|---|---|---|---|
| `sym-terre-protection` | M01 | M05 | symbole du PE : base ou schéma de liaison à la terre |
| `sym-sectionneur`, `reco-sectionneur-charge` | M03 | M04 | appareil de coupure, mais c'est l'appareil de la séparation en consignation |
| `reco-prises-25` | M04 | M09 | calibre d'une protection, ou dimensionnement d'un câble |
| `sym-transfo` | M07 | M12 | transformateur de commande (24 V), ou de poste |
| `reco-icc-transfo` | M12 | M09 | courant de court-circuit : transformateur, ou dimensionnement |
| `kilovolts` | M01 | M12 | conversion de base, appliquée au domaine HTA |
| `reco-domaine-hta`, `reco-habilitation-b1v` | M02 | M12 | habilitation et domaines de tension, ou poste HTA |
| `differentiel-variateurs`, `reco-variateur-ddr` | M05 et M08 | l'un ou l'autre | fuites des variateurs : différentiel ou variateur |
| `energie-condensateur`, `energie-residuelle-variateur` | M08 | M03 | énergie résiduelle : variateur, ou consignation |
| `fu1-fondu`, `bobine-coupee` | M07 | M08 | circuit de commande du départ moteur |
| `cable-pupitre` | M06 | M07 | suivre un conducteur sur le schéma, ou commande |
| `isolement-moteur-lavage` | M11 | M08 | mesure d'isolement sur un moteur |

## 7. Décisions à prendre avant la phase 3 (ARRÊT)

1. **Le découpage** : 12 modules, leurs titres, leurs objectifs et les rattachements discutables ci-dessus.
2. **Le mode Schéma électrique** : la liste des 24 appareils (à compléter ou réduire selon ce que vous voyez en
   cours), les 25 nouveaux dessins, les symboles à vérifier, les fonctions « à relire », le symbole du
   télérupteur et les repères manquants.
3. **Le seuil « 8 questions de reconnaissance par module »** (phase 4). Trois possibilités :
   - (a) compter **reconnaissance, schéma et calculs** ensemble (au moins 8 questions rapides) : il ne
     resterait que M03 (7), M11 (5) sous le seuil ;
   - (b) compter reconnaissance et schéma seulement, et écrire les 21 questions qui manquent ;
   - (c) baisser provisoirement le seuil.

   **Ma recommandation** : (a), et je propose ensuite les éléments manquants module par module, marqués « à relire »
   (exacts au regard de la NF C 15-100 et de la NF C 18-510) et validés par toi avant d'entrer dans l'app. Tant qu'ils ne
   sont pas écrits, l'audit **signale** les modules sous le seuil sans bloquer la mise en ligne. Sinon il bloquerait
   toute mise en ligne, correctifs compris.
4. **Les modules sans cas ni panne de banc** (M01, M02) : le critère de maîtrise « au moins un cas ou
   une panne réussi » ne peut pas s'y appliquer. **Ma recommandation** : ne l'appliquer qu'aux modules qui en ont, et
   proposer plus tard un cas par module manquant (« à relire »).
5. **Les niveaux I, II et III** : ils restent la difficulté à l'intérieur des modules, et le parcours par niveaux
   (R1, C1, P1…) est remplacé par l'ordre des modules. Le passage aux modules demandera une seconde migration des
   sauvegardes (rien de ce qui est acquis ne sera perdu) : c'est une stratégie que je détaillerai avant de l'appliquer, comme convenu.
