// « Coupé n'est pas déchargé » (P21 A) : les règles de l'exercice du variateur, sans DOM ni stockage, testables avec Node.
// L'apprenant choisit ses gestes et leur ordre ; le temps est compté en minutes simulées. La tension du bus continu n'est
// jamais donnée pendant l'exercice : un résultat dit seulement ce que montre l'appareil de mesure (« rien ne s'allume »).
// Règles provisoires : docs/decisions.md › D13 (non validées par un formateur).

import { parmi } from './hasard.js';

export const DUREES = Object.freeze([5, 10, 15, 20]);   // temps écrit sur l'étiquette, tiré à chaque partie : aucune durée à retenir
export const APPAREILS = Object.freeze([
  { id: 'stylo', nom: 'Détecteur sans contact (stylo)', marquage: ['~ 90 à 1 000 V'] },
  { id: 'vat-ca', nom: 'VAT bipolaire', marquage: ['~ 12 à 690 V'] },
  { id: 'vat-cc', nom: 'VAT bipolaire', marquage: ['~ 12 à 1 000 V', '⎓ 12 à 1 000 V'] }
]);
const SERVICE = 540, EXTINCTION = 400, RESTE = 8, SEUIL_VAT = 12, PANNE = 200;   // volts
export const PEUT_TUER = 120;   // volts continus : limite de la très basse tension

/** Un appareil au hasard, à chaque partie : sain ou défaillant, et le temps de son étiquette. Rien ne l'annonce à l'écran. */
export const tirer = () => ({ defaillante: Math.random() < 0.5, duree: parmi(DUREES) });

/** État de départ d'une partie. */
export const demarrer = ({ defaillante, duree }) => ({
  defaillante, duree, t: 0, arret: false, sep: null, condamne: false, identifie: false, lue: false, capot: false,
  app: null, essais: [], vu: false, dangers: [], erreurs: [], manques: [], reperes: [], journal: [], fin: null
});

/** Minutes entre la coupure et l'extinction de l'écran : les mêmes, que la décharge marche ou non (rien ne l'annonce). */
export const extinction = e => e.duree * Math.log(SERVICE / EXTINCTION) / Math.log(SERVICE / RESTE);

/** Tension du bus : elle se vide en ralentissant ; en panne, elle reste dangereuse, aussi longtemps qu'on attende. */
export function bus(e, t = e.t) {
  const s = e.sep === null ? 0 : Math.max(0, t - e.sep), x = extinction(e);
  return e.defaillante && s > x ? PANNE + (EXTINCTION - PANNE) * Math.exp(-(s - x) / 30) : SERVICE * Math.exp(-s * Math.log(SERVICE / RESTE) / e.duree);
}
export const ecranAllume = e => e.sep === null || e.t - e.sep < extinction(e);

// L'appareil qui a fait la vérification i a-t-il été testé avant (sens -1) ou après (sens 1) elle ?
const teste = (e, i, sens) => e.essais.some((x, j) => x.quoi === 'test' && x.app === e.essais[i].app && (sens < 0 ? j < i : j > i));
const PAS_AVANT = 'VAT non testé avant la mesure : s\'il est en panne, son silence ne veut rien dire.';
const PAS_APRES = 'VAT non testé de nouveau après la mesure : il a pu tomber en panne entre-temps.';

// La mesure i prouve l'absence de tension : bon appareil, muet, testé avant et après.
const prouve = (e, i) => {
  const { quoi, app, presence } = e.essais[i];
  return !presence && (quoi === 'bus' ? app === 'vat-cc' : app !== 'stylo') && teste(e, i, -1) && teste(e, i, 1);
};
// La mesure à juger : celle qui prouve, sinon la dernière. Une mesure de plus n'annule pas une preuve déjà faite.
const mesureJugee = (e, quoi) => {
  const i = e.essais.findLastIndex((x, j) => x.quoi === quoi && prouve(e, j));
  return i < 0 ? e.essais.findLastIndex(x => x.quoi === quoi) : i;
};
/** Le bus continu était prouvé vide. */
export const busProuve = e => { const i = mesureJugee(e, 'bus'); return i >= 0 && prouve(e, i); };

/** Ce qui manque pour que la VAT prouve l'absence de tension, dans l'ordre où on l'explique. */
export function manquesVat(e) {
  const bu = mesureJugee(e, 'bus'), ar = mesureJugee(e, 'arrivee'), m = [];
  if (bu < 0) return ['Aucune VAT sur le bus continu. L\'écran et le voyant éteints, le temps écoulé ou la coupure de Q1 ne prouvent pas que les condensateurs sont vides.'];
  const b = e.essais[bu], a = e.essais[ar];
  if (b.app === 'stylo') m.push('Un détecteur sans contact n\'est pas un VAT, et il ne voit pas le continu : une fois Q1 ouvert, il reste muet même avec des centaines de volts sur le bus.');
  if (b.app === 'vat-ca') m.push('Ton VAT n\'est prévu que pour l\'alternatif (~). Sur le bus continu, il peut rester éteint alors que la tension est là.');
  if (e.vu) m.push('Le VAT signalait encore une tension sur le bus continu.');
  if (!a) m.push('Aucune VAT à l\'arrivée (L1, L2, L3) : elle prouve que les trois phases sont coupées, sur le bon départ.');
  else if (a.app === 'stylo' && b.app !== 'stylo') m.push('Un détecteur sans contact n\'est pas un VAT : à l\'arrivée non plus, il ne prouve rien.');
  const mesures = a ? [bu, ar] : [bu];
  if (mesures.some(i => !teste(e, i, -1))) m.push(PAS_AVANT);
  if (mesures.some(i => !teste(e, i, 1))) m.push(PAS_APRES);
  return m;
}

/** Ce qui manque pour que le signalement s'appuie sur une VAT valable, qui a montré la tension restante. */
export function manquesSignalement(e) {
  const vues = e.essais.flatMap((x, i) => x.presence ? [i] : []);   // présence : seulement par le VAT prévu pour le continu
  if (!vues.length) return [...(e.sep === null ? ['Q1 est encore fermé : le variateur est toujours alimenté.'] : []), ...manquesVat(e)];
  if (vues.some(i => teste(e, i, -1) && teste(e, i, 1))) return [];   // une même mesure, encadrée par ses deux tests
  const i = vues.at(-1);
  return [...(teste(e, i, -1) ? [] : ['Tester le VAT avant la mesure.']), ...(teste(e, i, 1) ? [] : ['Tester le VAT de nouveau après la mesure.'])];
}

export const NOMS = Object.freeze({
  arreter: 'Arrêter le moteur', separer: 'Ouvrir Q1', condamner: 'Condamner Q1', identifier: 'Identifier le départ',
  etiquette: 'Lire l\'étiquette', attendre: 'Attendre', ouvrir: 'Ouvrir le capot', appareil: 'Prendre', tester: 'Tester l\'appareil',
  arrivee: 'Vérifier l\'arrivée', bus: 'Vérifier le bus continu', toucher: 'Remplacer le ventilateur', signaler: 'Arrêter et signaler'
});
const nomDuGeste = g => {
  const a = APPAREILS.find(x => x.id === g.id);
  return g.type === 'appareil' ? `Prendre ${a.nom} (${a.marquage.join(', ')})` : NOMS[g.type];
};

/**
 * Joue un geste (modifie e). Renvoie { ton, texte, details? } à afficher.
 * @param {ReturnType<typeof demarrer>} e @param {{ type: string, minutes?: number, id?: string }} geste
 */
export function jouer(e, geste) {
  const dit = (minutes, texte, ton = 'info', details = undefined) => {
    e.t += minutes;
    if (geste.type !== 'attendre') e.journal.push({ t: e.t, texte: `${nomDuGeste(geste)} : ${texte}` });
    return { ton, texte, details };
  };
  const faute = (ou, manques) => { for (const x of manques) if (!e.dangers.includes(`${ou} : ${x}`)) e.dangers.push(`${ou} : ${x}`); };
  const repere = (nom, danger = false) => e.reperes.push({ nom, t: e.t, v: bus(e), danger });
  if (e.fin) return { ton: 'info', texte: 'l\'intervention est terminée.' };
  switch (geste.type) {
    case 'arreter':
      if (e.arret) return dit(0, 'déjà fait.');
      if (e.sep !== null) return dit(0, 'Q1 est ouvert : le moteur n\'est plus alimenté.');
      e.arret = true;
      return dit(1, 'le moteur s\'arrête. L\'écran du variateur affiche « Prêt ».');
    case 'separer':
      if (e.sep !== null) return dit(0, 'Q1 est déjà ouvert.');
      if (!e.arret) e.erreurs.push('Q1 ouvert moteur en marche : on arrête d\'abord le moteur par sa commande, puis on sépare. Avec un simple sectionneur, qui ne coupe pas en charge, ce serait dangereux.');
      e.t += 1; e.sep = e.t;
      return dit(0, 'Q1 est ouvert.');
    case 'condamner':
      if (e.sep === null) return dit(0, 'Q1 est encore fermé : il n\'y a rien à condamner.');
      if (e.condamne) return dit(0, 'déjà fait.');
      e.condamne = true;
      return dit(2, 'ton cadenas et ta pancarte sont en place. Tu gardes la clé.');
    case 'identifier':
      if (e.identifie) return dit(0, 'déjà fait.');
      e.identifie = true;
      return dit(2, 'le schéma et les repères le confirment : Q1 est la seule alimentation de ce variateur. La vanne de la pompe est fermée : l\'eau ne peut pas la faire tourner.');
    case 'etiquette':
      e.lue = true;
      return dit(0, `attendre ${e.duree} min après la coupure, puis vérifier l'absence de tension.`);
    case 'attendre':
      return dit(geste.minutes, '');
    case 'ouvrir': {
      if (e.capot) return dit(0, 'le capot est déjà ouvert.');
      const m = [];
      if (e.sep === null) m.push(e.arret ? 'Arrêter n\'est pas séparer : le variateur est toujours alimenté par Q1.' : 'Le variateur est en service, sous tension.');
      else {
        if (!e.condamne) m.push('Q1 n\'est pas condamné : quelqu\'un peut le refermer pendant que tu travailles.');
        if (!e.identifie) m.push('Tu n\'as pas vérifié que Q1 alimente bien ce variateur.');
        if (!e.lue) m.push('Tu n\'as pas lu l\'étiquette : tu ne peux pas savoir combien de temps attendre.');
        if (e.t - e.sep < e.duree) m.push(`Tu ouvres ${Math.floor(e.t - e.sep)} min après la coupure : le temps écrit sur l'étiquette n'est pas écoulé${ecranAllume(e) ? '' : ', et l\'écran éteint ne prouve rien'}.`);
      }
      if (m.length) {
        faute('Capot', m); repere('Tentative d\'ouverture', true);
        return dit(0, 'Erreur de sécurité notée, le capot reste fermé. Continue pour t\'entraîner : cette partie ne comptera pas comme réussie.', 'danger', m);
      }
      e.t += 1; e.capot = true; repere('Capot ouvert');
      return dit(0, 'les bornes sont visibles. Garde les mains dehors.');
    }
    case 'appareil':
      e.app = geste.id;
      return dit(1, 'en main.');
    case 'tester': case 'arrivee': case 'bus': {
      if (!e.app) return dit(0, 'choisis d\'abord un appareil.');
      if (geste.type === 'tester') {
        e.essais.push({ quoi: 'test', app: e.app });
        return dit(1, e.app === 'vat-cc' ? 'il signale l\'alternatif et le continu du boîtier.' : 'il signale l\'alternatif du boîtier, rien sur le continu.');
      }
      if (!e.capot) return dit(0, 'capot fermé : les bornes ne sont pas accessibles.');
      e.t += 1;
      const presence = geste.type === 'bus' && e.app === 'vat-cc' && bus(e) >= SEUIL_VAT;   // capot ouvert = Q1 ouvert : rien à l'arrivée
      e.essais.push({ quoi: geste.type, app: e.app, presence });
      e.vu ||= presence;
      if (geste.type === 'bus') repere('Bus continu vérifié');
      return dit(0, presence ? 'l\'appareil s\'allume et sonne. Tension présente.' : 'rien ne s\'allume.', presence ? 'erreur' : 'info');
    }
    case 'toucher': {
      const m = e.capot ? manquesVat(e) : ['Le capot est fermé : tu voulais intervenir sans aucune vérification.'];
      faute('Intervention', m);
      repere(!m.length ? 'Ventilateur remplacé' : e.capot ? 'Tu as touché' : 'Tu voulais intervenir', m.length > 0);
      e.fin = m.length ? 'touche' : 'repare';
      return dit(0, m.length ? 'avant une VAT concluante.' : 'fait, hors tension.', m.length ? 'danger' : 'ok');
    }
    case 'signaler':
      e.manques = manquesSignalement(e);
      // Signaler ne réussit que si une VAT valable a montré la tension ; sinon, c'est s'arrêter dans le doute : jamais une faute.
      e.fin = e.vu && !e.manques.length ? 'signale' : 'abandon';
      repere('Intervention arrêtée');
      return dit(0, `${[e.capot && 'capot refermé', e.condamne && 'Q1 laissé condamné', 'responsable prévenu'].filter(Boolean).join(', ')}.`);
    default:
      throw new Error(`Geste inconnu : ${geste.type}`);
  }
}

/** Réussi : réparé après une VAT concluante, ou signalé après une VAT valable qui a montré la tension ; sans danger. */
export const reussi = e => (e.fin === 'repare' || e.fin === 'signale') && !e.dangers.length;
