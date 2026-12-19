# Plan pédagogique : de zéro à crack de l'électricité

> **Statut : proposition validée le 26 novembre 2026** (découpage, mode Schéma électrique, seuils, niveaux).
> **Orientation** : devenir un vrai crack de l'électricité en partant de zéro, au **bâtiment** (habitat, tertiaire léger)
> puis à l'**industrie** (plus complet, plus complexe). L'app ne vise plus l'ensemble du BTS MS : l'électricité en est la
> plus grosse part et c'est elle que le terrain attend. Prochaine étape : la phase 3, après validation de la **stratégie
> de migration** (section 9), qui est le seul point encore ouvert.

## L'orientation en une image

- **Socle commun (S01 à S07)** : ce que tout électricien doit savoir, en partant de zéro. Bases, risque électrique,
  consignation, protections, schémas de liaison à la terre, lecture de schéma, mesures et vérifications.
- **Parcours Habitat (H01 à H03)** : le logement, de son tableau à ses usages récents. Tableau et circuits, éclairage et
  commandes, recharge de véhicules et photovoltaïque.
- **Parcours Industrie (I01 à I04)** : l'armoire et la production. Commande et automatismes, moteurs et variateurs,
  réseaux triphasés et dimensionnement, poste HTA/BT.

On commence toujours par le socle. Habitat et Industrie s'ouvrent ensuite ; l'Industrie va plus loin (niveau III).

## Ce que ce document contient, et ce qu'il ne contient pas

- **14 modules** en trois parcours, chacun avec 2 à 4 objectifs rédigés en « Je sais… », ses prérequis, la liste de tous les
  éléments qui lui sont rattachés (par identifiant), les comptes par mode et ses trous de couverture.
- Le **graphe des prérequis** et l'ordre de première découverte qui en découle.
- Le **mode « Schéma électrique »** : symbole, appareil réel et fonction, avec le catalogue des 24 appareils et
  25 nouveaux dessins.
- Le **tableau de couverture** module × mode, avec les seuils prévus pour la phase 4.
- Les **éléments non rattachés** et les **rattachements discutables**.
- Le **contenu à créer**, en priorité pour le parcours Habitat.
- Les **décisions validées** et la **stratégie de migration** à valider avant la phase 3.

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

| Module | Parcours | Titre | Prérequis | Reco. | Calculs | Cas | Banc | Isolement | Fiches | Appareils (mode Schéma) | Niveaux |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| S01 | Socle | Bases de l'électricité | — | 7 | 4 | 0 | 0 | 0 | 2 | 1 | I |
| S02 | Socle | Risque électrique, mesure et habilitation | S01 | 7 | 1 | 0 | 0 | 0 | 3 | 0 | I, II, III |
| S03 | Socle | Consignation et vérification d'absence de tension | S02 | 3 | 0 | 3 | 0 | 0 | 1 | 1 | I, II, III |
| S04 | Socle | Appareils de protection et de coupure | S01 | 3 | 2 | 2 | 0 | 0 | 2 | 2 | I, II, III |
| S05 | Socle | Schémas de liaison à la terre et différentiels | S02, S04 | 3 | 2 | 4 | 0 | 0 | 2 | 1 | I, II, III |
| S06 | Socle | Schéma électrique : symbole, appareil, fonction | S01 | 12 | 0 | 0 | 1 | 0 | 2 | 3 | I, II, III |
| S07 | Socle | Mesure d'isolement et vérifications d'installation | S03, S05 | 1 | 4 | 4 | 0 | 8 | 2 | 0 | I, II, III |
| H01 | Habitat | Tableau et circuits du logement | S04, S05 | 2 | 1 | 0 | 0 | 0 | 0 | 1 | II |
| H02 | Habitat | Éclairage et commandes | H01, S06 | 3 | 0 | 2 | 5 | 0 | 1 | 3 | I, II, III |
| H03 | Habitat | Recharge de véhicules et photovoltaïque | H01, S07 | 3 | 0 | 0 | 0 | 0 | 1 | 0 | I, II |
| I01 | Industrie | Commande TBT, capteurs et automates | S06 | 9 | 4 | 5 | 3 | 0 | 3 | 6 | I, II, III |
| I02 | Industrie | Moteur asynchrone, départ moteur et variateur | S04, I01 | 12 | 5 | 5 | 5 | 0 | 3 | 6 | I, II, III |
| I03 | Industrie | Réseaux triphasés et dimensionnement | S01, S04 | 0 | 10 | 1 | 0 | 0 | 2 | 0 | I, II, III |
| I04 | Industrie | Poste HTA/BT et transformateur | S03, I03 | 5 | 4 | 4 | 0 | 0 | 2 | 0 | I, II, III |
| | | **Total** | | **70** | **37** | **30** | **14** | **8** | **26** | **24** | |

Les niveaux I, II et III existants deviennent une **difficulté à l'intérieur de chaque module** : la première découverte
d'un module va du niveau I au niveau III.

## 2. Graphe des prérequis

```mermaid
graph TD
  subgraph socle["Socle"]
    S01["S01 · Bases de l'électricité"]
    S02["S02 · Risque électrique, mesure et habilitation"]
    S03["S03 · Consignation et vérification d'absence de tension"]
    S04["S04 · Appareils de protection et de coupure"]
    S05["S05 · Schémas de liaison à la terre et différentiels"]
    S06["S06 · Schéma électrique : symbole, appareil, fonction"]
    S07["S07 · Mesure d'isolement et vérifications d'installation"]
  end
  subgraph habitat["Habitat"]
    H01["H01 · Tableau et circuits du logement"]
    H02["H02 · Éclairage et commandes"]
    H03["H03 · Recharge de véhicules et photovoltaïque"]
  end
  subgraph industrie["Industrie"]
    I01["I01 · Commande TBT, capteurs et automates"]
    I02["I02 · Moteur asynchrone, départ moteur et variateur"]
    I03["I03 · Réseaux triphasés et dimensionnement"]
    I04["I04 · Poste HTA/BT et transformateur"]
  end
  S01 --> S02
  S02 --> S03
  S01 --> S04
  S02 --> S05
  S04 --> S05
  S01 --> S06
  S03 --> S07
  S05 --> S07
  S04 --> H01
  S05 --> H01
  H01 --> H02
  S06 --> H02
  H01 --> H03
  S07 --> H03
  S06 --> I01
  S04 --> I02
  I01 --> I02
  S01 --> I03
  S04 --> I03
  S03 --> I04
  I03 --> I04
```

En texte (« A → B » : A est un prérequis de B) :

- S01 → **S02** Risque électrique, mesure et habilitation
- S02 → **S03** Consignation et vérification d'absence de tension
- S01 → **S04** Appareils de protection et de coupure
- S02 + S04 → **S05** Schémas de liaison à la terre et différentiels
- S01 → **S06** Schéma électrique : symbole, appareil, fonction
- S03 + S05 → **S07** Mesure d'isolement et vérifications d'installation
- S04 + S05 → **H01** Tableau et circuits du logement
- H01 + S06 → **H02** Éclairage et commandes
- H01 + S07 → **H03** Recharge de véhicules et photovoltaïque
- S06 → **I01** Commande TBT, capteurs et automates
- S04 + I01 → **I02** Moteur asynchrone, départ moteur et variateur
- S01 + S04 → **I03** Réseaux triphasés et dimensionnement
- S03 + I03 → **I04** Poste HTA/BT et transformateur

**Ordre de première découverte** (tri topologique) : S01 → S02 → S03 → S04 → S05 → S06 → S07 → H01 → H02 → H03 → I01 → I02 → I03 → I04.

Dans le socle, trois chemins partent des bases : la **sécurité** (S02 → S03), les **protections** (S04 → S05) et le
**schéma** (S06). Le parcours **Habitat** demande les protections et les différentiels (H01), puis le schéma (H02) ou les
vérifications (H03). Le parcours **Industrie** demande le schéma (I01), les protections (I02, I03) et la consignation (I04).
La révision, elle, mélange les modules déjà ouverts (pratique entrelacée, phase 3).

## 3. Les modules en détail

### S01 · Bases de l'électricité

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

### S02 · Risque électrique, mesure et habilitation

- **Prérequis** : S01 (Bases de l'électricité)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais expliquer les effets du courant sur le corps humain et le rôle du seuil de 30 mA.
  - Je sais choisir un appareil de mesure ou un VAT adapté à la catégorie de mesure du lieu.
  - Je sais situer une installation dans son domaine de tension et dire ce qu'une habilitation autorise ou non.

**Reconnaissance (7)** : `reco-vat-appareil` (I), `reco-cat-marquage` (II), `reco-cat-tgbt` (II), `reco-cat-fusibles` (III), `reco-epi-vat` (II), `reco-domaine-hta` (I), `reco-habilitation-b1v` (II)

**Calculs (1)** : `courant-corps` (I)

**Fiches mémo (3)** : `vat-cat`, `domaines-tension`, `effets-courant`

**Trous** : 7 questions de reconnaissance, sur 8 attendues (il en manque 1) ; aucun cas de panne ni panne de banc : le critère « au moins un cas ou une panne réussi » est impossible à remplir.

### S03 · Consignation et vérification d'absence de tension

- **Prérequis** : S02 (Risque électrique, mesure et habilitation)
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

### S04 · Appareils de protection et de coupure

- **Prérequis** : S01 (Bases de l'électricité)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais distinguer fusible, disjoncteur, interrupteur et sectionneur par leur fonction.
  - Je sais lire le calibre et la courbe d'un disjoncteur et en déduire son seuil de déclenchement.
  - Je sais expliquer pourquoi un défaut ne doit couper que le départ concerné (sélectivité).

**Reconnaissance (3)** : `sym-fusible` (I), `mat-disjoncteur-modulaire` (I), `sym-disjoncteur` (II)

**Calculs (2)** : `magnetique-courbe` (I), `reglage-ir` (III)

**Cas de panne (2)** : `selectivite-tgbt` (III), `tgbt-reenclenchement` (III)

**Fiches mémo (2)** : `appareils-coupure`, `courbes-calibres`

**Appareils du mode Schéma électrique (2)** : Disjoncteur modulaire, Fusible (cartouche) (8 questions générées).

**Trous** : aucun au regard des seuils prévus.

### S05 · Schémas de liaison à la terre et différentiels

- **Prérequis** : S02 (Risque électrique, mesure et habilitation), S04 (Appareils de protection et de coupure)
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

### S06 · Schéma électrique : symbole, appareil, fonction

- **Prérequis** : S01 (Bases de l'électricité)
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

### S07 · Mesure d'isolement et vérifications d'installation

- **Prérequis** : S03 (Consignation et vérification d'absence de tension), S05 (Schémas de liaison à la terre et différentiels)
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

### H01 · Tableau et circuits du logement

- **Prérequis** : S04 (Appareils de protection et de coupure), S05 (Schémas de liaison à la terre et différentiels)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais lire et organiser le tableau d'un logement : protection de tête, différentiels, un disjoncteur par circuit.
  - Je sais associer chaque circuit à la section de ses conducteurs et au calibre de sa protection.
  - Je sais vérifier que la chute de tension d'un circuit reste acceptable.

**Reconnaissance (2)** : `reco-c16` (II), `reco-prises-25` (II)

**Calculs (1)** : `chute-mono` (II)

**Appareils du mode Schéma électrique (1)** : Prise de courant 2P+T (3 questions générées).

**Trous** : 2 questions de reconnaissance + 3 générées par le mode Schéma, sur 8 attendues (il en manque 3) ; aucun cas de panne ni panne de banc : le critère « au moins un cas ou une panne réussi » est impossible à remplir ; rien au niveau I ; rien au niveau III.

### H02 · Éclairage et commandes

- **Prérequis** : H01 (Tableau et circuits du logement), S06 (Schéma électrique : symbole, appareil, fonction)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais câbler et dépanner un circuit d'éclairage (simple allumage, va-et-vient, télérupteur) en coupant la phase.
  - Je sais diagnostiquer une lampe qui reste allumée, faiblement éclairée ou qui ne s'allume plus.

**Reconnaissance (3)** : `reco-commande-lampe` (I), `reco-led-allumee` (III), `reco-driver-led` (I)

**Cas de panne (2)** : `retour-lampe-neutre` (II), `telerupteur-couloir` (I)

**Banc (5)** : `lampe-h2` (I), `bobine-kl` (I), `cable-s3` (II), `neutre-boite` (II), `contact-kl` (III)

**Fiches mémo (1)** : `eclairage`

**Appareils du mode Schéma électrique (3)** : Télérupteur, Interrupteur simple allumage, Lampe à incandescence (7 questions générées).

**Trous** : aucun calcul.

### H03 · Recharge de véhicules et photovoltaïque

- **Prérequis** : H01 (Tableau et circuits du logement), S07 (Mesure d'isolement et vérifications d'installation)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais expliquer les risques propres aux bornes de recharge et aux installations photovoltaïques.
  - Je sais choisir la protection différentielle adaptée à ces usages.

**Reconnaissance (3)** : `reco-irve-qualification` (I), `reco-irve-ddr` (II), `reco-pv-continu` (II)

**Fiches mémo (1)** : `irve-pv`

**Trous** : 3 questions de reconnaissance, sur 8 attendues (il en manque 5) ; aucun cas de panne ni panne de banc : le critère « au moins un cas ou une panne réussi » est impossible à remplir ; aucun calcul ; rien au niveau III.

### I01 · Commande TBT, capteurs et automates

- **Prérequis** : S06 (Schéma électrique : symbole, appareil, fonction)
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

### I02 · Moteur asynchrone, départ moteur et variateur

- **Prérequis** : S04 (Appareils de protection et de coupure), I01 (Commande TBT, capteurs et automates)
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

### I03 · Réseaux triphasés et dimensionnement

- **Prérequis** : S01 (Bases de l'électricité), S04 (Appareils de protection et de coupure)
- **competenceReferentiel** : _(vide, à remplir avec le formateur)_
- **Objectifs** (à relire) :
  - Je sais relier tensions simples et composées et calculer les puissances en triphasé.
  - Je sais calculer une chute de tension et le courant admissible corrigé d'un câble.
  - Je sais expliquer les conséquences d'un déséquilibre ou d'un neutre coupé.

**Calculs (10)** : `tensions-reseau` (I), `tensions-industrie` (II), `triphase` (II), `chute-tri` (III), `compensation` (III), `boucherot` (III), `desequilibre` (III), `neutre-coupe` (III), `iz-correction` (II), `icc-aval` (III)

**Cas de panne (1)** : `neutre-tgbt` (III)

**Fiches mémo (2)** : `triphase`, `chute-tension`

**Trous** : 0 question de reconnaissance, sur 8 attendues (il en manque 8).

### I04 · Poste HTA/BT et transformateur

- **Prérequis** : S03 (Consignation et vérification d'absence de tension), I03 (Réseaux triphasés et dimensionnement)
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
disjoncteur pour S04, la prise pour H01, le contacteur pour I02…). Le module S06, renommé « Schéma électrique : symbole, appareil,
fonction », est la porte d'entrée du mode et garde la lecture de schéma (bornes, renvois de folio, bornier).

**Deux pièges de quiz évités** : la bobine se dessine de la même façon pour un contacteur et pour un relais
auxiliaire, et le cercle barré d'une croix est à la fois un voyant et une lampe. Ces paires ne seront jamais
proposées l'une contre l'autre dans une même question.

### Catalogue proposé (24 appareils)

Les images marquées ★ sont nouvelles (dessinées pour cette proposition, dans `docs/schema-electrique/`, hors de l'app
jusqu'à ta validation). Les autres existent déjà dans l'app. Les fonctions marquées **à relire** sont de nouveaux textes.

| Appareil | Symbole | Aspect réel | Module | Fonction | Questions existantes |
|---|:---:|:---:|---|---|---|
| **Disjoncteur modulaire** | <img src="../img/reco/sym-disjoncteur.svg" width="96" alt="symbole"> | <img src="../img/reco/mat-disjoncteur-modulaire.svg" width="96" alt="aspect réel"> | S04 | Protège un circuit contre les surcharges (déclencheur thermique) et les courts-circuits (déclencheur magnétique). Se réarme après déclenchement. | `sym-disjoncteur`, `mat-disjoncteur-modulaire`, `reco-c16` |
| **Fusible (cartouche)** | <img src="../img/reco/sym-fusible.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-fusible.svg" width="96" alt="aspect réel"> ★ | S04 | Protège contre les courts-circuits en fondant ; les fusibles gG protègent aussi contre les surcharges, les aM (accompagnement moteur) seulement contre les courts-circuits. Se remplace par un fusible de même calibre et de même classe. | `sym-fusible` |
| **Sectionneur porte-fusibles** | <img src="../img/reco/sym-sectionneur.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-sectionneur.svg" width="96" alt="aspect réel"> ★ | S03 | Assure la séparation (isolement) d'un circuit, avec une distance d'ouverture garantie. Il se manœuvre à vide et se cadenasse en position ouverte pour la consignation. | `sym-sectionneur`, `reco-sectionneur-charge` |
| **Interrupteur différentiel** | <img src="../img/reco/sym-differentiel.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-differentiel.svg" width="96" alt="aspect réel"> ★ | S05 | Protège les personnes contre les contacts indirects (30 mA pour les prises et circuits terminaux) et l'installation contre les incendies dus aux fuites. | `sym-differentiel`, `reco-ddr-type-f` |
| **Disjoncteur moteur** | <img src="schema-electrique/sym-disjoncteur-moteur.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-disjoncteur-moteur.svg" width="96" alt="aspect réel"> | I02 | Protège le moteur contre les courts-circuits (magnétique) et les surcharges (thermique). La molette se règle sur l'intensité nominale de la plaque moteur. | `mat-disjoncteur-moteur` |
| **Contacteur** | <img src="schema-electrique/sym-contacteur-poles.svg" width="96" alt="symbole"> ★<br><img src="../img/reco/sym-bobine.svg" width="96" alt="bobine"> | <img src="../img/reco/mat-contacteur.svg" width="96" alt="aspect réel"> | I02 | Établit et coupe à distance l'alimentation d'un récepteur (moteur…), commandé par sa bobine. Il ne protège pas : il faut l'associer à un disjoncteur moteur ou à un relais thermique. | `sym-bobine`, `mat-contacteur`, `reco-contacteur-bobine` |
| **Relais thermique** | <img src="../img/reco/sym-thermique.svg" width="96" alt="symbole"> | <img src="../img/reco/mat-relais-thermique.svg" width="96" alt="aspect réel"> | I02 | Protège le moteur contre les surcharges : réglé sur l'In du moteur, il ouvre son contact 95-96 placé dans le circuit de commande, ce qui fait retomber le contacteur. Il ne protège pas contre les courts-circuits. | `sym-thermique`, `mat-relais-thermique`, `reco-thermique-bornes`, `reco-reglage-molette` |
| **Moteur asynchrone triphasé** | <img src="../img/reco/sym-moteur.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-moteur.svg" width="96" alt="aspect réel"> ★ | I02 | Convertit l'énergie électrique triphasée en énergie mécanique de rotation. | `sym-moteur`, `reco-plaque-poles` |
| **Bouton-poussoir marche** | <img src="../img/reco/sym-bp-no.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-bp-marche.svg" width="96" alt="aspect réel"> ★ | S06 | Donne l'ordre de marche : il ferme le circuit tant qu'on appuie, le contact d'auto-maintien prend ensuite le relais. | `sym-bp-no` |
| **Bouton-poussoir arrêt** | <img src="../img/reco/sym-bp-nf.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-bp-arret.svg" width="96" alt="aspect réel"> ★ | S06 | Coupe le circuit de commande quand on appuie : la bobine du contacteur retombe et l'auto-maintien est perdu. | `sym-bp-nf` |
| **Arrêt d'urgence** | <img src="schema-electrique/sym-arret-urgence.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-arret-urgence.svg" width="96" alt="aspect réel"> | I01 | Arrête la machine le plus vite possible en cas de danger. Une fois déverrouillé, la machine ne doit pas redémarrer seule : il faut une action volontaire séparée. | `mat-arret-urgence`, `reco-au-categorie` |
| **Voyant lumineux** | <img src="../img/reco/sym-voyant.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-voyant.svg" width="96" alt="aspect réel"> ★ | S06 | Signale un état à l'opérateur : machine en marche, défaut thermique, présence tension… | `sym-voyant`, `reco-voyant-couleur` |
| **Transformateur de commande** | <img src="../img/reco/sym-transfo.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-transfo-commande.svg" width="96" alt="aspect réel"> ★ | I01 | Change le niveau d'une tension alternative et isole galvaniquement les deux circuits (transformateur de commande, d'isolement, de distribution). | `sym-transfo` |
| **Alimentation 24 V continu** | <img src="../img/reco/sym-alim-dc.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-alim-24v.svg" width="96" alt="aspect réel"> ★ | I01 | Fournit la tension continue de la commande. Sa sortie 0 V est souvent reliée au PE : un défaut à la masse fait alors fondre un fusible au lieu de provoquer une commande intempestive. | `sym-alim-dc` |
| **Détecteur de proximité inductif** | <img src="schema-electrique/sym-detecteur-inductif.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-capteur.svg" width="96" alt="aspect réel"> | I01 | Détecte sans contact la présence d'une pièce métallique devant sa face sensible et envoie un signal à l'automate ou au relais (sortie PNP ou NPN, contact NO ou NF). **à relire** | `reco-capteur-3fils` |
| **Relais auxiliaire** | <img src="../img/reco/sym-bobine.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-relais.svg" width="96" alt="aspect réel"> ★ | I01 | Relaie un ordre de commande : sa bobine, alimentée en basse tension de commande, fait basculer plusieurs contacts de faible calibre. Il ne commute pas la puissance d'un moteur. **à relire** | — |
| **Temporisateur** | <img src="schema-electrique/sym-temporisateur.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-temporisateur.svg" width="96" alt="aspect réel"> ★ | I02 | Retarde le basculement d'un contact après l'alimentation de sa bobine (temporisation travail) ou après sa coupure (temporisation repos) : par exemple le passage d'étoile à triangle. **à relire** | — |
| **Variateur de vitesse** | <img src="schema-electrique/sym-variateur.svg" width="96" alt="symbole"> ★ | <img src="../img/reco/mat-variateur.svg" width="96" alt="aspect réel"> | I02 | Fait varier la vitesse d'un moteur asynchrone en réglant la fréquence et la tension qu'il lui fournit ; il assure aussi le démarrage et l'arrêt progressifs. **à relire** | `reco-variateur-ddr` |
| **Module antiparasite (diode de roue libre)** | <img src="../img/reco/sym-diode.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-diode.svg" width="96" alt="aspect réel"> ★ | I01 | Protège le contact ou la sortie transistor de l'automate qui pilote la bobine : sans elle, l'étincelle de rupture use le contact et la surtension détruit une sortie statique. | `sym-diode-roue-libre` |
| **Borne de terre (PE)** | <img src="../img/reco/sym-terre-protection.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-borne-terre.svg" width="96" alt="aspect réel"> ★ | S01 | Relie la carcasse métallique au circuit de protection : sans elle, un défaut d'isolement met la carcasse sous tension. | `sym-terre-protection` |
| **Télérupteur** | _à fournir_ | <img src="schema-electrique/mat-telerupteur.svg" width="96" alt="aspect réel"> ★ | H02 | Commande un éclairage depuis plusieurs boutons-poussoirs : chaque impulsion sur sa bobine change l'état de son contact, qui garde sa position sans alimentation permanente. **à relire** | — |
| **Interrupteur simple allumage** | <img src="schema-electrique/sym-interrupteur.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-interrupteur.svg" width="96" alt="aspect réel"> ★ | H02 | Ouvre ou ferme le circuit d'un point lumineux ; il coupe la phase, jamais le neutre. **à relire** | — |
| **Prise de courant 2P+T** | <img src="schema-electrique/sym-prise.svg" width="96" alt="symbole"> ★ | <img src="schema-electrique/mat-prise.svg" width="96" alt="aspect réel"> ★ | H01 | Alimente un appareil mobile ; sa broche de terre relie la masse métallique de l'appareil au conducteur de protection. **à relire** | `reco-prises-25` |
| **Lampe à incandescence** | <img src="../img/reco/sym-voyant.svg" width="96" alt="symbole"> | <img src="schema-electrique/mat-lampe.svg" width="96" alt="aspect réel"> ★ | H02 | Éclaire la pièce : son filament, chauffé par le courant jusqu'à briller, est une résistance qui augmente en chauffant. **à relire** | — |

### Ce qui est nouveau, et à relire

- **17 dessins d'appareils** : fusible, sectionneur, differentiel, moteur, bp-marche, bp-arret, voyant, transfo-commande, alim-24v, relais, temporisateur, diode, borne-terre, telerupteur, interrupteur, prise, lampe.
  Ils sont stylisés (même style que les dessins existants), sans texte qui donnerait la réponse.
- **8 symboles** : disjoncteur-moteur, contacteur-poles, arret-urgence, detecteur-inductif, temporisateur, variateur, interrupteur, prise.
  Dessinés d'après la IEC 60617, **à vérifier un par un avec ton formateur** et vos documents de cours : un symbole
  faux dans un quiz de symboles serait pire que pas de symbole.
- **Le symbole du télérupteur n'est pas dessiné** : je préfère que ton formateur indique celui que vous utilisez.
- **8 fonctions rédigées** (marquées « à relire » dans le tableau).
- **Les repères et bornes** des appareils sans question existante (Détecteur de proximité inductif, Relais auxiliaire, Temporisateur, Variateur de vitesse, Télérupteur, Interrupteur simple allumage, Prise de courant 2P+T, Lampe à incandescence) sont à compléter avec ton formateur.

## 5. Couverture module × mode

Seuils validés pour la phase 4 (configurables) : au moins 8 **questions rapides** par module (reconnaissance,
questions générées par le mode Schéma et calculs, ensemble), et au moins un cas de panne ou une panne de banc pour les
modules qui en ont. Tant que le contenu manque, l'audit signale sans bloquer.

| Module | Reco. | Schéma (générées) | Calculs | Questions rapides | Cas | Banc | Isolement | Rapides ≥ 8 | Cas ou banc |
|---|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|
| S01 | 7 | 4 | 4 | **15** | 0 | 0 | 0 | oui | aucun |
| S02 | 7 | 0 | 1 | **8** | 0 | 0 | 0 | oui | aucun |
| S03 | 3 | 4 | 0 | **7** | 3 | 0 | 0 | **non** | oui |
| S04 | 3 | 8 | 2 | **13** | 2 | 0 | 0 | oui | oui |
| S05 | 3 | 4 | 2 | **9** | 4 | 0 | 0 | oui | oui |
| S06 | 12 | 12 | 0 | **24** | 0 | 1 | 0 | oui | oui |
| S07 | 1 | 0 | 4 | **5** | 4 | 0 | 8 | **non** | oui |
| H01 | 2 | 3 | 1 | **6** | 0 | 0 | 0 | **non** | aucun |
| H02 | 3 | 7 | 0 | **10** | 2 | 5 | 0 | oui | oui |
| H03 | 3 | 0 | 0 | **3** | 0 | 0 | 0 | **non** | aucun |
| I01 | 9 | 22 | 4 | **35** | 5 | 3 | 0 | oui | oui |
| I02 | 12 | 22 | 5 | **39** | 5 | 5 | 0 | oui | oui |
| I03 | 0 | 0 | 10 | **10** | 1 | 0 | 0 | oui | oui |
| I04 | 5 | 0 | 4 | **9** | 4 | 0 | 0 | oui | oui |

**Constat** : 4 modules sont sous le seuil
(S03 : il manque 1, S07 : il manque 3, H01 : il manque 2, H03 : il manque 5),
et S01, S02, H01, H03 n'ont encore ni cas ni panne de banc. Le parcours **Habitat**
est le plus en retard (H01 et H03) : c'est la priorité du contenu à créer (section 7).

## 6. Éléments non rattachés et rattachements discutables

**Non rattachés : aucun élément noté.** Restent hors modules, parce qu'ils ne sont pas du contenu à maîtriser mais des
outils qui puisent dans les modules :

- le **socle des 4 piliers** (`js/socle.js`) : prélude à S01 ; ses erreurs renvoient déjà vers des questions de S01 ;
- le **test de positionnement** : il fixera le module de départ au lieu du niveau de départ ;
- l'**examen d'entraînement** : il tirera dans les modules maîtrisés ou en cours (phase 3) ;
- le **lexique** : transversal.

**Rattachements discutables** (à trancher avec le formateur, un seul module par élément) :

| Élément | Proposé dans | Autre choix possible | Pourquoi |
|---|---|---|---|
| `sym-terre-protection` | S01 | S05 | symbole du PE : base ou schéma de liaison à la terre |
| `sym-sectionneur`, `reco-sectionneur-charge` | S03 | S04 | appareil de coupure, mais c'est l'appareil de la séparation en consignation |
| `reco-prises-25` | S04 | I03 | calibre d'une protection, ou dimensionnement d'un câble |
| `sym-transfo` | I01 | I04 | transformateur de commande (24 V), ou de poste |
| `reco-icc-transfo` | I04 | I03 | courant de court-circuit : transformateur, ou dimensionnement |
| `kilovolts` | S01 | I04 | conversion de base, appliquée au domaine HTA |
| `reco-domaine-hta`, `reco-habilitation-b1v` | S02 | I04 | habilitation et domaines de tension, ou poste HTA |
| `differentiel-variateurs`, `reco-variateur-ddr` | S05 et I02 | l'un ou l'autre | fuites des variateurs : différentiel ou variateur |
| `energie-condensateur`, `energie-residuelle-variateur` | I02 | S03 | énergie résiduelle : variateur, ou consignation |
| `fu1-fondu`, `bobine-coupee` | I01 | I02 | circuit de commande du départ moteur |
| `cable-pupitre` | S06 | I01 | suivre un conducteur sur le schéma, ou commande |
| `isolement-moteur-lavage` | S07 | I02 | mesure d'isolement sur un moteur |

## 7. Contenu à créer (rien n'est écrit : chaque élément sera proposé « à relire »)

Le parcours **Habitat** est le plus maigre : c'est la priorité. Thèmes à couvrir, à confirmer avec ton formateur ; tout
nouveau contenu sera exact au regard de la NF C 15-100 et de la NF C 18-510, marqué « à relire », et validé par toi avant
d'entrer dans l'app.

**H01 · Tableau et circuits du logement** (aujourd'hui 2 questions, 1 calcul, aucun cas) :
- l'arrivée : disjoncteur de branchement, gaine technique (GTL), tableau de communication ;
- le tableau : interrupteurs différentiels en tête de rangée, type de différentiel selon les circuits, un disjoncteur par circuit ;
- les circuits : section des conducteurs et calibre de protection par type de circuit (éclairage, prises, circuits spécialisés) ;
- les pièces d'eau : volumes et liaison équipotentielle ; le parafoudre ;
- lire le schéma unifilaire d'un tableau ;
- **un nouveau circuit au banc : « tableau de logement »**, avec ses pannes typiques (différentiel qui déclenche, circuit
  mal protégé, neutres mélangés entre deux différentiels).

**H02 · Éclairage et commandes** : va-et-vient (absent aujourd'hui), minuterie, détecteur de présence, variateur d'éclairage.

**H03 · Recharge et photovoltaïque** : circuit dédié de la borne, coupure côté continu du photovoltaïque, onduleur ; au moins un cas de panne.

**Socle** : S01 et S02 n'ont ni cas ni panne de banc (proposer un cas « premier dépannage » et un cas « habilitation ») ;
S03 et S05 manquent de questions.

**Industrie, pour aller plus loin** (« plus complet et complexe ») : automate (entrées, sorties, lecture d'un programme
simple), inversion de sens et démarreur progressif, freinage, sélectivité et courant de court-circuit, compensation ;
un quatrième circuit au banc (inverseur de sens de marche).

## 8. Décisions validées (26 novembre 2026)

1. **Le découpage** en modules, réorganisé en trois parcours (socle, habitat, industrie), et les rattachements proposés.
2. **Le mode Schéma électrique** : 24 appareils, nouveaux dessins, symboles et fonctions à relire avec le formateur.
3. **Le seuil de la phase 4** : au moins 8 questions rapides par module (reconnaissance, schéma et calculs ensemble) ; tant
   que le contenu manque, l'audit **signale** sans bloquer la mise en ligne.
4. **Le critère « au moins un cas ou une panne réussi »** ne s'applique qu'aux modules qui en ont.
5. **Les niveaux I, II et III** deviennent la difficulté à l'intérieur des modules ; le parcours par niveaux (R1, C1, P1…)
   et le « parcours en 3 blocs » de l'accueil sont **remplacés** par la carte des modules (un seul chemin visible).
6. **Le positionnement de l'app** : électricité du bâtiment et de l'industrie, de zéro à expert ; examen renommé
   « examen d'entraînement » ; plus de promesse « éprouvé » tant que le contenu n'est pas relu. *(Déjà en ligne.)*

## 9. Stratégie de migration des sauvegardes (phase 3) · ARRÊT

Comme convenu, je la propose avant de l'appliquer. Objectif : **rien de ce qui est acquis ne recule, rien n'est perdu**.

**Gardé tel quel** : XP, rang, insignes, séries de jours, révision espacée (boîtes et dates), réponses par élément (essais,
réussites, jours de réussite), journal des séances par niveau, acquis de l'ancienne règle, test de positionnement, profil.
Les identifiants des questions, calculs, cas et pannes ne changent pas : chaque réponse retombe d'elle-même dans son module.

**Ajouté** (sauvegarde version 3) : par module, le journal de ses séances (date, score, total) et son état (« maîtrisé »
depuis telle date, ou « à revoir ») ; et le parcours choisi (habitat, industrie, ou les deux).

**Règles de conversion** :

1. **Vu** : calculé directement à partir des réponses enregistrées. Tout ce qui a été vu reste vu, dans son module.
2. **Maîtrise** : les anciennes séances étaient faites par niveau et mélangeaient plusieurs modules ; on ne sait pas
   quelles questions elles contenaient, donc on ne peut pas les répartir honnêtement. Proposition (A) : un module dont
   **tout le contenu a déjà été vu** et dont **tous les niveaux concernés étaient validés** (règle de la phase 1 ou
   ancienne règle) passe « maîtrisé (acquis antérieur) ». Les autres sont « en cours » : ce qui est vu le reste, il
   reste les 2 séances du module. Variante (B), plus simple mais moins juste : tout repart « en cours ».
   **Ma recommandation : (A).**
3. **Cas et banc** : les réussites déjà enregistrées comptent pour le critère « au moins un cas ou une panne réussi ».
4. **Déblocage** : un module est ouvert si ses prérequis sont maîtrisés, **ou** s'il a déjà été commencé (au moins un
   élément vu), **ou** si le test de positionnement l'a placé au-dessus. Rien de ce que tu as commencé ne se reverrouille.
5. **Parcours choisi** : « les deux » par défaut pour une sauvegarde existante ; une carte sur l'accueil propose de
   choisir (habitat, industrie, les deux), sans bloquer.
6. **Technique** : migration v1 → v2 → v3 en chaîne (les anciennes sauvegardes exportées restent importables), appliquée
   une seule fois, contrôlée champ par champ comme aujourd'hui ; tests : v1 → v3, v2 → v3, idempotence, et « rien de
   perdu » (les réponses, la révision et les XP identiques avant et après).

**Ce que j'attends de toi** : valider (A) ou (B), et le parcours par défaut « les deux ». Ensuite je lance la phase 3.
