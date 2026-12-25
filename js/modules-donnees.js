// Les 14 modules du plan pédagogique (docs/modules-proposition.md, validé le 26/11/2026) : socle commun (S), parcours
// Habitat (H) et Industrie (I). Données statiques (import synchrone) : la progression et la migration en dépendent.
// Contenu marqué « relecture » dans les données : nouveau (décembre 2026), affiché « En relecture » jusqu'à validation.
// competenceReferentiel : laissé vide, à remplir avec le formateur (aucun intitulé du référentiel n'est inventé).

export const PARCOURS = [
  { id: 'socle', nom: 'Socle commun', court: 'Socle', desc: 'Ce que tout électricien doit savoir, en partant de zéro.' },
  { id: 'habitat', nom: 'Bâtiment', court: 'Bâtiment', desc: 'Le logement, de son tableau à ses usages récents.' },
  { id: 'industrie', nom: 'Industrie', court: 'Industrie', desc: "L'armoire et la production : plus complet, plus complexe." }
];

export const MODULES = [
  {
    id: "S01",
    parcours: "socle",
    titre: "Bases de l'électricité",
    prerequis: [],
    objectifs: [
      "Je sais distinguer tension, courant et résistance, et dire ce que mesure un multimètre.",
      "Je sais appliquer la loi d'Ohm et calculer une puissance et une énergie.",
      "Je sais reconnaître phase, neutre et conducteur de protection par leur rôle et leur couleur."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-decouverte-tension",
      "reco-decouverte-courant",
      "reco-decouverte-phase",
      "reco-decouverte-terre",
      "reco-decouverte-multimetre",
      "reco-couleur-neutre",
      "sym-terre-protection",
      "reco-ohmmetre-hors-tension"
    ],
    calcul: [
      "ohm",
      "puissance",
      "tension-attendue",
      "kilovolts"
    ],
    panne: [
      "radiateur-resistance-coupee",
      "multimetre-fusible-borne-a"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "bases-electricite",
      "loi-ohm-puissance"
    ]
  },
  {
    id: "S02",
    parcours: "socle",
    titre: "Risque électrique, mesure et habilitation",
    prerequis: [
      "S01"
    ],
    objectifs: [
      "Je sais expliquer les effets du courant sur le corps humain et le rôle du seuil de 30 mA.",
      "Je sais choisir un appareil de mesure ou un VAT adapté à la catégorie de mesure du lieu.",
      "Je sais situer une installation dans son domaine de tension et dire ce qu'une habilitation autorise ou non."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-vat-appareil",
      "reco-cat-marquage",
      "reco-cat-tgbt",
      "reco-cat-fusibles",
      "reco-epi-vat",
      "reco-domaine-hta",
      "reco-habilitation-b1v",
      "reco-habilitation-bs"
    ],
    calcul: [
      "courant-corps"
    ],
    panne: [
      "victime-electrisation",
      "habilitation-prise"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "vat-cat",
      "domaines-tension",
      "effets-courant"
    ]
  },
  {
    id: "S03",
    parcours: "socle",
    titre: "Consignation et vérification d'absence de tension",
    prerequis: [
      "S02"
    ],
    objectifs: [
      "Je sais dérouler une consignation dans l'ordre, de la séparation à la vérification d'absence de tension.",
      "Je sais condamner et signaler un appareil de séparation.",
      "Je sais reconnaître une situation où la consignation ne suffit pas (double alimentation, appareil sans pouvoir de coupure)."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-cadenas-pancarte",
      "sym-sectionneur",
      "reco-sectionneur-charge",
      "reco-consignation-identification",
      "reco-vat-essai-source",
      "reco-vat-points",
      "reco-double-alimentation",
      "reco-condamnation-bloqueur"
    ],
    calcul: [],
    panne: [
      "consignation-contacteur",
      "vat-procedure",
      "double-source"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "consignation"
    ]
  },
  {
    id: "S04",
    parcours: "socle",
    titre: "Appareils de protection et de coupure",
    prerequis: [
      "S01"
    ],
    objectifs: [
      "Je sais distinguer fusible, disjoncteur, interrupteur et sectionneur par leur fonction.",
      "Je sais lire le calibre et la courbe d'un disjoncteur et en déduire son seuil de déclenchement.",
      "Je sais expliquer pourquoi un défaut ne doit couper que le départ concerné (sélectivité)."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-fusible",
      "mat-disjoncteur-modulaire",
      "sym-disjoncteur",
      "reco-fusible-am",
      "reco-fusible-fondu",
      "reco-selectivite",
      "reco-pouvoir-coupure",
      "reco-contacteur-court-circuit"
    ],
    calcul: [
      "magnetique-courbe",
      "reglage-ir"
    ],
    panne: [
      "selectivite-tgbt",
      "tgbt-reenclenchement",
      "sectionneur-courroie"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "appareils-coupure",
      "courbes-calibres"
    ]
  },
  {
    id: "S05",
    parcours: "socle",
    titre: "Schémas de liaison à la terre et différentiels",
    prerequis: [
      "S02",
      "S04"
    ],
    objectifs: [
      "Je sais reconnaître un schéma TT, TN ou IT et ce qui se passe au premier défaut.",
      "Je sais choisir le type et la sensibilité d'un différentiel.",
      "Je sais rechercher la cause d'un déclenchement différentiel."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-differentiel",
      "reco-tn-c-ddr",
      "reco-ddr-type-f",
      "reco-slt-tt",
      "reco-tn-defaut-masse",
      "reco-ddr-sensibilite-prises",
      "reco-ddr-recherche-depart",
      "reco-ddr-bouton-test"
    ],
    calcul: [
      "contact-tt",
      "lmax-tn"
    ],
    panne: [
      "differentiel-perceuse",
      "neutre-partage-ddr",
      "it-premier-defaut",
      "differentiel-variateurs"
    ],
    banc: [],
    isolement: [],
    depannage: [
      "differentiel-heures-creuses"
    ],
    memos: [
      "slt",
      "differentiels"
    ]
  },
  {
    id: "S06",
    parcours: "socle",
    titre: "Schéma électrique : symbole, appareil, fonction",
    prerequis: [
      "S01"
    ],
    objectifs: [
      "Je sais reconnaître les symboles normalisés d'un schéma et l'appareil réel qui correspond à chacun.",
      "Je sais dire à quoi sert chaque appareil dans l'installation.",
      "Je sais retrouver un contact ou une bobine par le repérage de ses bornes.",
      "Je sais suivre un conducteur d'un folio à l'autre et jusqu'au bornier."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-contact-no",
      "sym-contact-nf",
      "sym-bobine",
      "sym-voyant",
      "sym-bp-no",
      "sym-bp-nf",
      "reco-no-bornes",
      "reco-nf-bornes",
      "reco-contacteur-bobine",
      "reco-renvoi-folio",
      "reco-repere-bornier",
      "reco-moteur-81346"
    ],
    calcul: [],
    panne: [
      "schema-auto-maintien"
    ],
    banc: [
      "cable-pupitre"
    ],
    isolement: [],
    depannage: [],
    memos: [
      "contacts-no-nf",
      "lecture-schema"
    ]
  },
  {
    id: "S07",
    parcours: "socle",
    titre: "Mesure d'isolement et vérifications d'installation",
    prerequis: [
      "S03",
      "S05"
    ],
    objectifs: [
      "Je sais préparer et réaliser une mesure d'isolement au mégohmmètre et interpréter le résultat.",
      "Je sais vérifier la continuité du conducteur de protection et mesurer une prise de terre.",
      "Je sais tester un différentiel et juger si son déclenchement est conforme."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-megohmmetre-prep",
      "reco-isolement-tension",
      "reco-isolement-seuil",
      "reco-ddr-essai",
      "reco-terre-mesureur",
      "reco-terre-tt-100",
      "reco-continuite-200ma",
      "reco-ddr-temps-300ms"
    ],
    calcul: [
      "continuite-pe",
      "test-ddr",
      "terre-mesuree",
      "isolement-attendu"
    ],
    panne: [
      "barrette-terre",
      "isolement-moteur-lavage",
      "verif-continuite-pe",
      "verif-differentiel"
    ],
    banc: [],
    isolement: [
      "iso-prises-neuves",
      "iso-eclairage-clou",
      "iso-moteur-variateur",
      "iso-commande-24v",
      "iso-neutre-terre",
      "iso-cable-vieillissant",
      "iso-alternateur-humide",
      "iso-moteur-vernis"
    ],
    depannage: [],
    memos: [
      "isolement",
      "verifications-installation"
    ]
  },
  {
    id: "H01",
    parcours: "habitat",
    titre: "Tableau et circuits du logement",
    prerequis: [
      "S04",
      "S05"
    ],
    objectifs: [
      "Je sais lire et organiser le tableau d'un logement : protection de tête, différentiels, un disjoncteur par circuit.",
      "Je sais associer chaque circuit à la section de ses conducteurs et au calibre de sa protection.",
      "Je sais vérifier que la chute de tension d'un circuit reste acceptable."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-c16",
      "reco-prises-25",
      "reco-tableau-differentiel",
      "reco-eclairage-15",
      "reco-cuisson-6",
      "reco-prises-nombre",
      "reco-sdb-prise",
      "reco-lave-linge"
    ],
    calcul: [
      "chute-mono"
    ],
    panne: [
      "prises-surcharge-bureau",
      "cuisson-calibre-surdimensionne"
    ],
    banc: [
      "interrupteur-hs",
      "neutre-prise",
      "radiateur-isolement"
    ],
    isolement: [],
    depannage: [],
    memos: [
      "tableau-logement"
    ]
  },
  {
    id: "H02",
    parcours: "habitat",
    titre: "Éclairage et commandes",
    prerequis: [
      "H01",
      "S06"
    ],
    objectifs: [
      "Je sais câbler et dépanner un circuit d'éclairage (simple allumage, va-et-vient, télérupteur) en coupant la phase.",
      "Je sais diagnostiquer une lampe qui reste allumée, faiblement éclairée ou qui ne s'allume plus."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-commande-lampe",
      "reco-led-allumee",
      "reco-driver-led",
      "reco-telerupteur-materiel",
      "reco-va-et-vient",
      "reco-telerupteur-poussoirs",
      "reco-lampe-toujours-allumee",
      "reco-va-et-vient-navette"
    ],
    calcul: [],
    panne: [
      "retour-lampe-neutre",
      "telerupteur-couloir",
      "va-et-vient-commun-inverse"
    ],
    banc: [
      "lampe-h2",
      "bobine-kl",
      "cable-s3",
      "neutre-boite",
      "contact-kl"
    ],
    isolement: [],
    depannage: [],
    logique: ["logique-simple-allumage", "logique-va-et-vient", "logique-telerupteur", "logique-minuterie"],
    memos: [
      "eclairage"
    ]
  },
  {
    id: "H03",
    parcours: "habitat",
    titre: "Recharge de véhicules et photovoltaïque",
    prerequis: [
      "H01",
      "S07"
    ],
    objectifs: [
      "Je sais expliquer les risques propres aux bornes de recharge et aux installations photovoltaïques.",
      "Je sais choisir la protection différentielle adaptée à ces usages."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-irve-qualification",
      "reco-irve-ddr",
      "reco-pv-continu",
      "reco-irve-circuit",
      "reco-irve-courant",
      "reco-pv-sectionneur",
      "reco-pv-onduleur",
      "reco-irve-prise-renforcee"
    ],
    calcul: [],
    panne: [
      "irve-prise-rallonge",
      "pv-onduleur-remplacement"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "irve-pv"
    ]
  },
  {
    id: "I01",
    parcours: "industrie",
    titre: "Commande TBT, capteurs et automates",
    prerequis: [
      "S06"
    ],
    objectifs: [
      "Je sais expliquer le fonctionnement d'une commande par auto-maintien et d'un arrêt d'urgence.",
      "Je sais vérifier une alimentation 24 V et la chute de tension d'un circuit de commande.",
      "Je sais raccorder et contrôler un détecteur sur une entrée ou une sortie d'automate."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-alim-dc",
      "sym-transfo",
      "sym-diode-roue-libre",
      "mat-arret-urgence",
      "reco-au-categorie",
      "reco-au-deux-canaux",
      "reco-auto-maintien",
      "reco-voyant-couleur",
      "reco-capteur-3fils"
    ],
    calcul: [
      "alim-24v",
      "chute-24v",
      "sortie-api",
      "boucle-4-20"
    ],
    panne: [
      "commande-hs",
      "capteur-convoyeur",
      "capteur-pnp-npn",
      "sorties-grillees",
      "demarrage-intempestif-24v"
    ],
    banc: [
      "fu1-fondu",
      "bobine-coupee",
      "maintien-coupe"
    ],
    isolement: [],
    depannage: [],
    logique: ["logique-demarrage-direct", "logique-temporisations", "logique-automate-capteur"],
    // Simple renvoi vers des mesures d'isolement de S07 : elles comptent dans S07, pas ici.
    renvois: ["iso-commande-24v"],
    memos: [
      "commande-24v",
      "capteurs-api",
      "arret-urgence"
    ]
  },
  {
    id: "I02",
    parcours: "industrie",
    titre: "Moteur asynchrone, départ moteur et variateur",
    prerequis: [
      "S04",
      "I01"
    ],
    objectifs: [
      "Je sais identifier les fonctions d'un départ moteur : sectionner, protéger, commander.",
      "Je sais exploiter la plaque signalétique d'un moteur pour son couplage, son courant et le réglage de sa protection.",
      "Je sais diagnostiquer un démarrage direct ou étoile-triangle qui ne fonctionne pas.",
      "Je sais intervenir sur un variateur en tenant compte de l'énergie résiduelle."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-moteur",
      "mat-contacteur",
      "mat-relais-thermique",
      "mat-disjoncteur-moteur",
      "sym-thermique",
      "reco-thermique-bornes",
      "reco-reglage-molette",
      "reco-contacteur-protection",
      "reco-reglage-thermique",
      "reco-sens-rotation",
      "reco-plaque-poles",
      "reco-variateur-ddr"
    ],
    calcul: [
      "intensite",
      "couplage",
      "charge-moteur",
      "glissement",
      "energie-condensateur"
    ],
    panne: [
      "moteur-grogne",
      "moteur-sens-inverse",
      "variateur-surtension",
      "energie-residuelle-variateur",
      "pompe-thermique-rearme"
    ],
    banc: [
      "contact-95-96",
      "fusible-l2",
      "tempo-hs",
      "enroulement-desequilibre",
      "basculement-colle"
    ],
    isolement: [],
    depannage: [
      "convoyeur-thermique-roulement",
      "variateur-ventilateur"
    ],
    logique: ["logique-inversion-sens", "logique-etoile-triangle"],
    renvois: ["iso-moteur-variateur", "iso-alternateur-humide", "iso-moteur-vernis"],
    memos: [
      "depart-moteur",
      "moteur-asynchrone",
      "variateurs"
    ]
  },
  {
    id: "I03",
    parcours: "industrie",
    titre: "Réseaux triphasés et dimensionnement",
    prerequis: [
      "S01",
      "S04"
    ],
    objectifs: [
      "Je sais relier tensions simples et composées et calculer les puissances en triphasé.",
      "Je sais calculer une chute de tension et le courant admissible corrigé d'un câble.",
      "Je sais expliquer les conséquences d'un déséquilibre ou d'un neutre coupé."
    ],
    competenceReferentiel: "",
    reco: [
      "reco-tension-composee",
      "reco-cable-5g",
      "reco-ordre-phases",
      "reco-puissance-tension",
      "reco-iz-groupement",
      "reco-chute-en-charge",
      "reco-neutre-equilibre",
      "reco-neutre-harmoniques"
    ],
    calcul: [
      "tensions-reseau",
      "tensions-industrie",
      "triphase",
      "chute-tri",
      "compensation",
      "boucherot",
      "desequilibre",
      "neutre-coupe",
      "iz-correction",
      "icc-aval"
    ],
    panne: [
      "neutre-tgbt",
      "desequilibre-phases-atelier"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "triphase",
      "chute-tension"
    ]
  },
  {
    id: "I04",
    parcours: "industrie",
    titre: "Poste HTA/BT et transformateur",
    prerequis: [
      "S03",
      "I03"
    ],
    objectifs: [
      "Je sais calculer le rapport, le courant nominal et le courant de court-circuit d'un transformateur.",
      "Je sais décrire l'ordre des manœuvres d'un poste et le rôle des verrouillages.",
      "Je sais interpréter le déclenchement d'une protection de transformateur."
    ],
    competenceReferentiel: "",
    reco: [
      "sym-sectionneur-terre",
      "reco-couplage-dyn11",
      "reco-dgpt2",
      "reco-fusible-percuteur",
      "reco-icc-transfo",
      "reco-voyants-presence-tension",
      "reco-cellule-panneau-terre",
      "reco-plaque-transfo"
    ],
    calcul: [
      "rapport-transfo",
      "prise-transfo",
      "transfo",
      "hta-courant"
    ],
    panne: [
      "poste-general-bt",
      "hta-enclenchement",
      "hta-dgpt2",
      "hta-manoeuvre-serrures"
    ],
    banc: [],
    isolement: [],
    depannage: [],
    memos: [
      "transformateur",
      "poste-hta"
    ]
  }
];
