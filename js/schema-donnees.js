// Catalogue du mode « Schéma électrique » : pour chaque appareil, son symbole, son aspect réel et sa fonction dans
// l'installation (plan validé le 26/11/2026, docs/modules-proposition.md § 4).
// fonctionDe : la fonction reprend le « rôle » d'une question existante (data/reconnaissance.json) ;
// fonction : texte nouveau, marqué « en relecture » ; symboleARelire : symbole dessiné d'après l'IEC 60617, à vérifier
// avec le formateur. jumeau : appareils qui partagent le même symbole (jamais proposés l'un contre l'autre).

const I = f => `img/reco/${f}.svg`;

export const APPAREILS = [
  { id: 'disjoncteur-modulaire', nom: 'Disjoncteur modulaire', module: 'S04', symbole: I('sym-disjoncteur'), materiel: I('mat-disjoncteur-modulaire'), fonctionDe: 'mat-disjoncteur-modulaire' },
  { id: 'fusible', nom: 'Fusible (cartouche)', module: 'S04', symbole: I('sym-fusible'), materiel: I('mat-fusible'), fonctionDe: 'sym-fusible' },
  { id: 'sectionneur', nom: 'Sectionneur porte-fusibles', module: 'S03', symbole: I('sym-sectionneur'), materiel: I('mat-sectionneur'), fonctionDe: 'sym-sectionneur' },
  { id: 'differentiel', nom: 'Interrupteur différentiel', module: 'S05', symbole: I('sym-differentiel'), materiel: I('mat-differentiel'), fonctionDe: 'sym-differentiel' },
  { id: 'disjoncteur-moteur', nom: 'Disjoncteur moteur', module: 'I02', symbole: I('sym-disjoncteur-moteur'), symboleARelire: true, materiel: I('mat-disjoncteur-moteur'), fonctionDe: 'mat-disjoncteur-moteur' },
  { id: 'contacteur', nom: 'Contacteur', module: 'I02', symbole: I('sym-contacteur-poles'), symboleARelire: true, materiel: I('mat-contacteur'), fonctionDe: 'mat-contacteur' },
  { id: 'relais-thermique', nom: 'Relais thermique', module: 'I02', symbole: I('sym-thermique'), materiel: I('mat-relais-thermique'), fonctionDe: 'mat-relais-thermique' },
  { id: 'moteur', nom: 'Moteur asynchrone triphasé', module: 'I02', symbole: I('sym-moteur'), materiel: I('mat-moteur'), fonctionDe: 'sym-moteur' },
  { id: 'bp-marche', nom: 'Bouton-poussoir marche', module: 'S06', symbole: I('sym-bp-no'), materiel: I('mat-bp-marche'), fonctionDe: 'sym-bp-no' },
  { id: 'bp-arret', nom: 'Bouton-poussoir arrêt', module: 'S06', symbole: I('sym-bp-nf'), materiel: I('mat-bp-arret'), fonctionDe: 'sym-bp-nf' },
  { id: 'arret-urgence', nom: 'Arrêt d\'urgence', module: 'I01', symbole: I('sym-arret-urgence'), symboleARelire: true, materiel: I('mat-arret-urgence'), fonctionDe: 'mat-arret-urgence' },
  { id: 'voyant', nom: 'Voyant lumineux', module: 'S06', symbole: I('sym-voyant'), materiel: I('mat-voyant'), fonctionDe: 'sym-voyant', jumeau: 'lampe' },
  { id: 'transfo-commande', nom: 'Transformateur de commande', module: 'I01', symbole: I('sym-transfo'), materiel: I('mat-transfo-commande'), fonctionDe: 'sym-transfo' },
  { id: 'alim-24v', nom: 'Alimentation 24 V continu', module: 'I01', symbole: I('sym-alim-dc'), materiel: I('mat-alim-24v'), fonctionDe: 'sym-alim-dc' },
  { id: 'detecteur-inductif', nom: 'Détecteur de proximité inductif', module: 'I01', symbole: I('sym-detecteur-inductif'), symboleARelire: true, materiel: I('mat-capteur'),
    fonction: 'Détecte sans contact la présence d\'une pièce métallique devant sa face sensible et envoie un signal à l\'automate ou au relais (sortie PNP ou NPN, contact NO ou NF).' },
  { id: 'relais-auxiliaire', nom: 'Relais auxiliaire', module: 'I01', symbole: I('sym-bobine'), materiel: I('mat-relais'), jumeau: 'contacteur',
    fonction: 'Relaie un ordre de commande : sa bobine, alimentée en basse tension de commande, fait basculer plusieurs contacts de faible calibre. Il ne commute pas la puissance d\'un moteur.' },
  { id: 'temporisateur', nom: 'Temporisateur', module: 'I02', symbole: I('sym-temporisateur'), symboleARelire: true, materiel: I('mat-temporisateur'),
    fonction: 'Retarde le basculement d\'un contact après l\'alimentation de sa bobine (temporisation travail) ou après sa coupure (temporisation repos), par exemple le passage d\'étoile à triangle.' },
  { id: 'variateur', nom: 'Variateur de vitesse', module: 'I02', symbole: I('sym-variateur'), symboleARelire: true, materiel: I('mat-variateur'),
    fonction: 'Fait varier la vitesse d\'un moteur asynchrone en réglant la fréquence et la tension qu\'il lui fournit ; il assure aussi le démarrage et l\'arrêt progressifs.' },
  { id: 'diode-roue-libre', nom: 'Module antiparasite (diode de roue libre)', module: 'I01', symbole: I('sym-diode'), materiel: I('mat-diode'), fonctionDe: 'sym-diode-roue-libre' },
  { id: 'borne-terre', nom: 'Borne de terre (PE)', module: 'S01', symbole: I('sym-terre-protection'), materiel: I('mat-borne-terre'), fonctionDe: 'sym-terre-protection' },
  { id: 'telerupteur', nom: 'Télérupteur', module: 'H02', symbole: null, materiel: I('mat-telerupteur'),
    fonction: 'Commande un éclairage depuis plusieurs boutons-poussoirs : chaque impulsion sur sa bobine change l\'état de son contact, qui garde sa position sans alimentation permanente.' },
  { id: 'interrupteur', nom: 'Interrupteur simple allumage', module: 'H02', symbole: I('sym-interrupteur'), symboleARelire: true, materiel: I('mat-interrupteur'),
    fonction: 'Ouvre ou ferme le circuit d\'un point lumineux ; il coupe la phase, jamais le neutre.' },
  { id: 'prise', nom: 'Prise de courant 2P+T', module: 'H01', symbole: I('sym-prise'), symboleARelire: true, materiel: I('mat-prise'),
    fonction: 'Alimente un appareil mobile ; sa broche de terre relie la masse métallique de l\'appareil au conducteur de protection.' },
  { id: 'lampe', nom: 'Lampe à incandescence', module: 'H02', symbole: I('sym-voyant'), materiel: I('mat-lampe'), jumeau: 'voyant',
    fonction: 'Éclaire la pièce : son filament, chauffé par le courant jusqu\'à briller, est une résistance qui augmente en chauffant.' }
];
