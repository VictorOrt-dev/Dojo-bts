// Circuit « tableau d'un logement » du banc : logique de diagnostic, séparée de l'interface.
// Tout passe par ctx = { etat, lire(a, b, mode, etatTemporaire?) } (le solveur de circuit.js) ; les fonctions renvoient
// des données (courants, texte, voyants), jamais du HTML. On peut donc y brancher d'autres façons de mesurer (points
// touchés sur le schéma, guide pas à pas) sans toucher à la boucle de jeu.

const ALLUME = 150;   // V : au-delà, le récepteur fonctionne

/** Défaut d'isolement présent (résistance de fuite altérée par la panne, et radiateur pas encore remplacé). */
export const defautActif = etat => etat.modifies?.has('fuite') ?? false;

/** Commandes propres au circuit : la fuite n'existe que tant que le défaut est là. */
export const commande = (c, e) => (c === 'defaut' ? defautActif(e) : false);

/** État des récepteurs : la lampe du séjour, le radiateur de la chambre. */
export function recepteurs({ etat, lire }) {
  if (etat.relais) return { lampe: false, radiateur: false };
  return {
    lampe: !etat.ouverts.has('lampe') && lire('r', 'hn', 'hz').valeur > ALLUME,
    radiateur: lire('pp', 'pn', 'hz').valeur > ALLUME
  };
}

/** Voyants du tableau de bord, en données : { libelle, valeur, etat: 'ok' | 'neutre' | 'alerte' }. */
export function voyants(ctx) {
  const { etat } = ctx;
  const r = recepteurs(ctx);
  return [
    { libelle: 'AGCP Q0', valeur: etat.consigne ? 'consigné' : 'fermé', etat: etat.consigne ? 'neutre' : 'ok' },
    { libelle: 'Différentiel 30 mA', valeur: etat.relais ? 'déclenché' : 'enclenché', etat: etat.relais ? 'alerte' : 'ok' },
    { libelle: 'Interrupteur du séjour', valeur: etat.tl ? 'position allumé' : 'position éteint', etat: etat.tl ? 'ok' : 'neutre' },
    { libelle: 'Lampe du séjour', valeur: r.lampe ? 'allumée' : 'éteinte', etat: r.lampe ? 'ok' : 'neutre' },
    { libelle: 'Radiateur', valeur: r.radiateur ? 'chauffe' : 'froid', etat: r.radiateur ? 'ok' : 'neutre' }
  ];
}

/** Réarmement du différentiel : il redéclenche aussitôt si le défaut est toujours là. Renvoie un texte, ou null. */
export function apresRearmer(etat) {
  if (defautActif(etat) && !etat.consigne) {
    etat.relais = true;
    return 'Le différentiel redéclenche aussitôt : un courant fuit vers la terre quelque part en aval.';
  }
  return null;
}

/**
 * Essai : on allume le séjour (interrupteur basculé) et on regarde le radiateur. via 'collegue' : l'occupant laisse
 * l'éclairage allumé pour qu'on puisse mesurer. Renvoie { courants: [phase prises, neutre prises], texte }.
 */
export function essai(ctx, via = 'essai') {
  const { etat } = ctx;
  if (etat.relais) return { courants: [0, 0], texte: 'Rien ne fonctionne : le différentiel 30 mA du tableau est déclenché. Il faut le réarmer.' };
  if (defautActif(etat)) {
    etat.relais = true;
    etat.tl = false;
    return { courants: [0, 0], texte: 'Le différentiel déclenche aussitôt : un courant fuit vers la terre quelque part en aval.' };
  }
  etat.tl = via !== 'collegue' || etat.marche;
  const r = recepteurs(ctx);
  const i = r.radiateur ? 4.35 : 0;
  if (r.lampe && r.radiateur && etat.ouverts.size === 0 && etat.modifies.size === 0) {
    etat.resolu = true;
    return { courants: [i, i], texte: 'Le séjour s\'allume et le radiateur chauffe, sans déclenchement : l\'installation fonctionne.' };
  }
  const lampe = r.lampe ? 'la lampe du séjour s\'allume' : 'la lampe du séjour reste éteinte';
  const radiateur = r.radiateur ? 'le radiateur chauffe' : 'le radiateur reste froid';
  return { courants: [i, i], texte: `Interrupteur basculé : ${lampe} ; ${radiateur}.` };
}
