// Logique câblée (V1 présentable · 1) : ce que fait un schéma du lot 5 quand on manœuvre ses appareils. Logique pure, ni
// DOM ni stockage. Le schéma devient un réseau de conductances : fils et contacts fermés presque parfaits, récepteurs
// (lampe, bobine) de conductance 1, et une fuite infime de chaque nœud vers la référence, pour qu'un fil en l'air ait une
// valeur. Chaque phase est mise à 1 tour à tour, les autres sources (autres phases, N, PE, 0 V) à 0 : superposition.
// Un tronçon est « courant » s'il est traversé par un courant franc, « tension » s'il porte le potentiel d'une phase sans
// courant (amont d'un interrupteur ouvert, neutre coupé en amont), sinon null. Ce dernier cas ne prouve rien sur le
// terrain : c'est seulement ce que prévoit le schéma.
// Ce n'est pas le solveur du banc (js/circuit.js, figé) : ici, ni ohms ni volts, seulement qui conduit et qui porte la phase.

import { bornes, COULEUR_INTERACTION, COULEUR_TENSION, xml } from './symboles.js';
import { equipotentielles, dessinerSchema, jonctions } from './schemas.js';

/** @typedef {import('./schemas.js').Schema} Schema */

const G_FIL = 1e4;
const G_RECEPTEUR = 1;
const G_FUITE = 1e-6;
/** Courant franc : au-dessus, le récepteur fonctionne et le tronçon montre le courant (1 = une lampe seule entre L et N). */
const SEUIL_COURANT = 0.3;
/** Potentiel d'une phase : au-dessus, le tronçon est sous tension. */
const SEUIL_TENSION = 0.01;
const MAX_ITERATIONS = 10;
/** Sources de référence (0) ; tout autre potentiel nommé est une phase. */
const REFERENCES = new Set(['N', 'PE', '0V']);

// Organes de chaque symbole : [borne, borne, nature]. NO : fermé au travail ; NF : fermé au repos ; NOR : NO temporisé à
// l'ouverture (reste fermé après la chute, jusqu'à la fin de la temporisation) ; NOT / NFT : temporisés au travail (NO
// qui se ferme, NF qui s'ouvre, une fois la temporisation écoulée, bobine toujours alimentée) ; M : contact à mémoire
// (télérupteur) ; C : toujours fermé (sectionneur en service, éléments du relais thermique) ; R : récepteur ; B : bobine
// (récepteur qui actionne les contacts de même repère). Le contact thermique (95-96) est un NF actionné à la main :
// « actionner F1 », c'est faire déclencher le relais thermique. Borne « * » : point interne (étoile d'un moteur).
// Contact à fermeture d'un sectionneur (précoupure, Q1 13-14) : fermé comme ses pôles, le sectionneur étant en service.
const POLES = nature => [['1', '2', nature], ['3', '4', nature], ['5', '6', nature]];
const ORGANES = {
  'contact-no': [['13', '14', 'NO']], 'contact-no-43': [['43', '44', 'NO']], 'bp-marche': [['13', '14', 'NO']], commutateur: [['13', '14', 'NO']],
  'contact-nf': [['21', '22', 'NF']], 'bp-arret': [['11', '12', 'NF']], 'arret-urgence': [['11', '12', 'NF']],
  'contact-thermique': [['95', '96', 'NF']],
  inverseur: [['11', '12', 'NF'], ['11', '14', 'NO']],
  'no-temporise-repos': [['67', '68', 'NOR']],
  'no-temporise-travail': [['67', '68', 'NOT']], 'nf-temporise-travail': [['55', '56', 'NFT']],
  lampe: [['1', '2', 'R']], voyant: [['X1', 'X2', 'R']],
  bobine: [['A1', 'A2', 'B']], 'bobine-repos': [['A1', 'A2', 'B']], 'bobine-travail': [['A1', 'A2', 'B']],
  telerupteur: [['A1', 'A2', 'B'], ['1', '2', 'M']], minuterie: [['A1', 'A2', 'B'], ['1', '2', 'NOR']],
  contacteur: POLES('NO'), 'sectionneur-fusible': POLES('C'), 'relais-thermique': POLES('C'),
  'moteur-triphase': [['U1', '*', 'R'], ['V1', '*', 'R'], ['W1', '*', 'R']],
  'moteur-6-bornes': [['U1', 'U2', 'R'], ['V1', 'V2', 'R'], ['W1', 'W2', 'R']]
};
const CONTACTS = new Set(['NO', 'NF', 'NOR', 'NOT', 'NFT', 'M']);
/** Organes qui conduisent comme un fil quand ils sont fermés. */
const conducteur = (/** @type {string} */ n) => CONTACTS.has(n) || n === 'C';
const MOTEURS = new Set(['moteur-triphase', 'moteur-6-bornes']);
/** Organes d'un appareil, la précoupure d'un sectionneur comptée comme toujours fermée. */
const organesDe = (/** @type {Schema} */ def, /** @type {{ repere: string, symbole: string }} */ ap) => {
  const sectionneur = def.appareils.some(a => a.repere === ap.repere && a.symbole === 'sectionneur-fusible');
  return (ORGANES[ap.symbole] ?? []).map(([b1, b2, n]) => [b1, b2, sectionneur && n === 'NO' ? 'C' : n]);
};

const cle = (x, y) => `${+x.toFixed(2)},${+y.toFixed(2)}`;

/**
 * État d'un schéma, d'une manœuvre à la suivante : bobines alimentées, mémoires (télérupteur), temporisations en cours.
 * @typedef {{ bobines?: Record<string, boolean>, memoires?: Record<string, boolean>, tempos?: Record<string, boolean>, echus?: Record<string, boolean> }} Etat
 * echus : temporisations au travail écoulées (bobine restée alimentée depuis).
 * @typedef {{ points: number[][], etat: 'courant' | 'tension' | null, sens: number }} Troncon
 * @typedef {{ repere: string, symbole: string, bornes: string[], nature: string, ferme: boolean, etat: 'courant' | 'tension' | null }} Organe
 */

/** Le point (px, py) est-il à l'intérieur du segment (a, b) ? Même règle que js/schemas.js. */
function surSegment(px, py, a, b) {
  const [ax, ay] = a, [bx, by] = b;
  if (ax === bx && px === ax) return py > Math.min(ay, by) && py < Math.max(ay, by);
  if (ay === by && py === ay) return px > Math.min(ax, bx) && px < Math.max(ax, bx);
  return false;
}

/** Résolution de A·x = b par élimination de Gauss avec pivot partiel (systèmes de quelques dizaines de nœuds). */
function resoudre(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let l = c + 1; l < n; l++) if (Math.abs(A[l][c]) > Math.abs(A[p][c])) p = l;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let l = c + 1; l < n; l++) {
      const f = A[l][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[l][k] -= f * A[c][k];
      b[l] -= f * b[c];
    }
  }
  const x = new Array(n).fill(0);
  for (let l = n - 1; l >= 0; l--) {
    let s = b[l];
    for (let k = l + 1; k < n; k++) s -= A[l][k] * x[k];
    x[l] = s / A[l][l];
  }
  return x;
}

/**
 * Réseau du schéma : nœuds (sommets des conducteurs), tronçons de fil (coupés aux jonctions en T), organes des appareils.
 * @param {Schema} def
 */
export function reseau(def) {
  const index = new Map();
  const noeud = k => { if (!index.has(k)) index.set(k, index.size); return index.get(k); };
  const bouts = def.conducteurs.flatMap(c => [c[0], c[c.length - 1]]);
  const fils = [];
  for (const c of def.conducteurs) {
    for (let k = 1; k < c.length; k++) {
      const [a, b] = [c[k - 1], c[k]];
      // Un bout d'un autre conducteur posé sur ce segment le coupe (jonction en T).
      const coupes = bouts.filter(p => surSegment(p[0], p[1], a, b))
        .sort((p, q) => Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]) - Math.abs(q[0] - a[0]) - Math.abs(q[1] - a[1]));
      const suite = [a, ...coupes, b];
      for (let m = 1; m < suite.length; m++) {
        const [p, q] = [suite[m - 1], suite[m]];
        if (cle(p[0], p[1]) !== cle(q[0], q[1])) fils.push({ a: noeud(cle(p[0], p[1])), b: noeud(cle(q[0], q[1])), points: [p, q] });
      }
    }
  }
  const organes = [];
  for (const [rang, ap] of def.appareils.entries()) {
    const pos = new Map(bornes(ap.symbole, { x: ap.x, y: ap.y, poles: ap.poles, retourne: ap.retourne }).map(b => [b.id, cle(b.x, b.y)]));
    pos.set('*', `${rang}:*`);
    for (const [b1, b2, nature] of organesDe(def, ap)) {
      organes.push({ rang, repere: ap.repere, symbole: ap.symbole, bornes: [b1, b2], nature, a: noeud(pos.get(b1)), b: noeud(pos.get(b2)) });
    }
  }
  const sources = (def.potentiels ?? []).map(p => ({ nom: p.nom, n: noeud(cle(p.x, p.y)), phase: !REFERENCES.has(p.nom) }));
  return { taille: index.size, fils, organes, sources };
}

/** Potentiels de tous les nœuds quand la phase `phase` vaut 1 et les autres sources 0. */
function potentiels(taille, aretes, sources, phase) {
  const fixe = new Map(sources.map(s => [s.n, s.n === phase ? 1 : 0]));
  const libres = [...Array(taille).keys()].filter(n => !fixe.has(n));
  const rang = new Map(libres.map((n, i) => [n, i]));
  const A = libres.map(() => new Array(libres.length).fill(0));
  const b = new Array(libres.length).fill(0);
  libres.forEach((_, i) => { A[i][i] += G_FUITE; });
  for (const { a, b: z, g } of aretes) {
    for (const [u, v] of [[a, z], [z, a]]) {
      if (!rang.has(u)) continue;
      const i = rang.get(u);
      A[i][i] += g;
      if (rang.has(v)) A[i][rang.get(v)] -= g; else b[i] += g * fixe.get(v);
    }
  }
  const x = resoudre(A, b);
  const V = new Array(taille).fill(0);
  for (const [n, v] of fixe) V[n] = v;
  libres.forEach((n, i) => { V[n] = x[i]; });
  return V;
}

/** Groupes de nœuds reliés par des conducteurs ou des contacts fermés, sans passer par un récepteur. */
function relies(taille, aretes) {
  const parent = [...Array(taille).keys()];
  const racine = k => { while (parent[k] !== k) k = parent[k] = parent[parent[k]]; return k; };
  for (const { a, b, g } of aretes) if (g === G_FIL) parent[racine(a)] = racine(b);
  return racine;
}

/**
 * Ce que fait le schéma quand les appareils `actionnes` (repères des poussoirs et interrupteurs) sont manœuvrés, à
 * partir de l'état `avant` (rendu par l'appel précédent). Les bobines actionnent les contacts de même repère ; le
 * télérupteur bascule à chaque front montant de sa bobine ; un contact temporisé à l'ouverture reste fermé après la
 * chute de sa bobine jusqu'à avancerTemps().
 * @param {Schema} def
 * @param {{ actionnes?: string[], avant?: Etat }} [o]
 */
export function simuler(def, { actionnes = [], avant = {} } = {}) {
  const r = reseau(def);
  const manuels = new Set(actionnes);
  const pilotes = new Set(r.organes.filter(o => o.nature === 'B').map(o => o.repere));
  const temporises = [...new Set(r.organes.filter(o => o.nature === 'NOR').map(o => o.repere))];
  const bAvant = avant.bobines ?? {}, mAvant = avant.memoires ?? {}, tAvant = avant.tempos ?? {}, eAvant = avant.echus ?? {};
  const phases = r.sources.filter(s => s.phase);
  let bobines = { ...bAvant };
  let resultat;
  const anomalies = [];
  // Bobines alimentées à un moment de la manœuvre : un télérupteur bascule une fois et garde sa position,
  // une temporisation à la chute part même si la bobine retombe aussitôt (pas de battement inventé).
  const vues = new Set();
  // Deux sources reliées sans récepteur : court-circuit (une phase) ou neutre relié au PE. Vérifié aussi à chaque
  // étape du basculement des bobines : deux contacteurs fermés ensemble, même un instant, sont un court-circuit.
  const courts = (/** @type {{ a: number, b: number, g: number }[]} */ aretes) => {
    const racine = relies(r.taille, aretes);
    r.sources.forEach((s, i) => r.sources.slice(i + 1).forEach(t => {
      if (racine(s.n) !== racine(t.n)) return;
      const code = s.phase || t.phase ? 'court-circuit' : 'neutre-pe';
      if (!anomalies.includes(code)) anomalies.push(code);
    }));
    return racine;
  };
  for (let i = 0; ; i++) {
    pilotes.forEach(k => { if (bobines[k]) vues.add(k); });
    const memoires = Object.fromEntries([...pilotes].map(k => [k, !!mAvant[k] !== (vues.has(k) && !bAvant[k])]));
    const tempos = Object.fromEntries(temporises.map(k => [k, !bobines[k] && (!!bAvant[k] || !!tAvant[k] || vues.has(k))]));
    const actif = k => (pilotes.has(k) ? !!bobines[k] : manuels.has(k));
    const ecoule = k => actif(k) && !!eAvant[k];
    const ferme = o => ({ NO: actif(o.repere), NF: !actif(o.repere), NOR: actif(o.repere) || tempos[o.repere], M: memoires[o.repere],
      NOT: ecoule(o.repere), NFT: !ecoule(o.repere) })[o.nature];
    const organes = r.organes.map(o => ({ ...o, ferme: CONTACTS.has(o.nature) ? ferme(o) : true }));
    const aretes = [...r.fils.map(f => ({ a: f.a, b: f.b, g: G_FIL })),
      ...organes.filter(o => o.ferme).map(o => ({ a: o.a, b: o.b, g: conducteur(o.nature) ? G_FIL : G_RECEPTEUR }))];
    const Vs = phases.map(p => potentiels(r.taille, aretes, r.sources, p.n));
    const courant = (a, b, g) => Vs.reduce((m, V) => (Math.abs(g * (V[a] - V[b])) > Math.abs(m) ? g * (V[a] - V[b]) : m), 0);
    const sousTension = n => Vs.some(V => V[n] > SEUIL_TENSION);
    const etat = (a, b, g) => (Math.abs(courant(a, b, g)) > SEUIL_COURANT ? 'courant' : sousTension(a) || sousTension(b) ? 'tension' : null);
    const suivantes = Object.fromEntries([...pilotes].map(k => [k, organes.some(o => o.repere === k && o.nature === 'B' &&
      Math.abs(courant(o.a, o.b, G_RECEPTEUR)) > SEUIL_COURANT)]));
    courts(aretes);
    resultat = { aretes, organes, courant, sousTension, etat, memoires, tempos, Vs };
    if ([...pilotes].every(k => suivantes[k] === !!bobines[k])) break;
    if (i >= MAX_ITERATIONS) { anomalies.push('battement'); break; }
    // Un contacteur qui retombe s'ouvre en dernier : ses pôles se chevauchent avec ceux d'un contacteur qui colle au même
    // instant (étoile et triangle sans interverrouillage). Le NF d'interverrouillage l'empêche : l'un retombe, puis l'autre colle.
    courts([...aretes, ...organes.filter(o => o.symbole === 'contacteur' && o.nature === 'NO' && suivantes[o.repere] && !bobines[o.repere])
      .map(o => ({ a: o.a, b: o.b, g: G_FIL }))]);
    bobines = suivantes;
  }
  const { aretes, organes, courant, sousTension, etat, memoires, tempos, Vs } = resultat;
  const racine = courts(aretes);
  const pe = r.sources.find(s => s.nom === 'PE');
  if (pe && aretes.some(a => (a.a === pe.n || a.b === pe.n) && Math.abs(courant(a.a, a.b, a.g)) > SEUIL_COURANT)) anomalies.push('courant-pe');
  const troncons = r.fils.map(f => {
    const I = courant(f.a, f.b, G_FIL);
    const e = etat(f.a, f.b, G_FIL);
    return { points: f.points, etat: e, sens: e === 'courant' ? Math.sign(I) : 0 };
  });
  const sorties = organes.map(o => ({ rang: o.rang, repere: o.repere, symbole: o.symbole, bornes: o.bornes, nature: o.nature, ferme: o.ferme,
    etat: o.ferme ? etat(o.a, o.b, conducteur(o.nature) ? G_FIL : G_RECEPTEUR) : sousTension(o.a) || sousTension(o.b) ? 'tension' : null }));
  // Un récepteur à plusieurs enroulements (moteur) ne fonctionne que si tous sont parcourus par le courant : sur deux
  // phases seulement, il est sous tension mais ne démarre pas (marche en monophasé : il chauffe).
  /** @type {Record<string, typeof sorties>} */
  const parRepere = {};
  sorties.filter(o => o.nature === 'R').forEach(o => { (parRepere[o.repere] ??= []).push(o); });
  const recepteurs = Object.fromEntries(Object.entries(parRepere).map(([k, l]) => [k, {
    allume: l.every(o => o.etat === 'courant'), sousTension: l.some(o => o.etat !== null) }]));
  const bobines2 = Object.fromEntries(sorties.filter(o => o.nature === 'B').map(o => [o.repere, o.etat === 'courant']));
  // Moteur : sens de rotation donné par l'ordre des phases sur U1, V1, W1 (permutation paire : sens direct) ; couplage
  // en étoile si les fins d'enroulements U2, V2, W2 sont reliées entre elles, sinon en triangle.
  const moteurs = Object.fromEntries(def.appareils.flatMap((ap, rang) => {
    if (!MOTEURS.has(ap.symbole)) return [];
    const enroulements = r.organes.filter(o => o.rang === rang);
    const ordre = enroulements.map(o => Vs.findIndex((V, i) => V[o.a] > 0.5 && Vs.every((W, j) => j === i || W[o.a] < V[o.a])));
    // Deux bornes sur la même phase : le moteur est parcouru par le courant mais sans champ tournant, il ne démarre pas.
    const tourne = !!recepteurs[ap.repere]?.allume && new Set(ordre).size === 3 && !ordre.includes(-1);
    const inversions = ordre.reduce((n, x, i) => n + ordre.slice(i + 1).filter(y => y < x).length, 0);
    const sens = tourne ? (inversions % 2 ? 'inverse' : 'direct') : null;
    const fins = enroulements.map(o => racine(o.b));
    const couplage = !tourne || ap.symbole !== 'moteur-6-bornes' ? null : fins.every(f => f === fins[0]) ? 'etoile' : 'triangle';
    return [[ap.repere, { tourne, sens, couplage }]];
  }));
  /** @type {Etat} */
  const suivant = { bobines: bobines2, memoires, tempos, echus: Object.fromEntries(Object.keys(eAvant).filter(k => bobines2[k]).map(k => [k, true])) };
  return { troncons, organes: sorties, recepteurs, moteurs, bobines: bobines2, memoires, tempos, anomalies, etat: suivant };
}

/** Le temps passe : les contacts temporisés au repos retombent, ceux des bobines alimentées temporisés au travail basculent. */
export function avancerTemps(/** @type {Etat} */ etat) {
  return { ...etat, tempos: {}, echus: Object.fromEntries(Object.keys(etat.bobines ?? {}).filter(k => etat.bobines?.[k]).map(k => [k, true])) };
}

/**
 * Dangers du câblage, sans le faire fonctionner : contact de commande sur le neutre (la commande doit couper la phase),
 * PE relié à autre chose qu'une borne de terre. Mêmes règles que les vérifications Z3 des schémas du lot 5.
 * @param {Schema} def
 * @returns {string[]}
 */
export function dangers(def) {
  const contacts = new Set(def.appareils.flatMap(a => organesDe(def, a).filter(([, , n]) => CONTACTS.has(n))
    .flatMap(([b1, b2]) => [`${a.repere}:${b1}`, `${a.repere}:${b2}`])));
  const terres = new Set([...def.appareils.filter(a => a.symbole === 'borne').map(a => `${a.repere}:X`),
    ...def.appareils.filter(a => MOTEURS.has(a.symbole)).map(a => `${a.repere}:PE`)]);
  const liste = [];
  for (const g of equipotentielles(def)) {
    if (g.includes('=N') && g.some(b => contacts.has(b))) liste.push('coupure-neutre');
    if (g.includes('=PE') && g.some(b => !b.startsWith('=') && !terres.has(b))) liste.push('pe-actif');
  }
  return [...new Set(liste)];
}

/** Appareils qu'on manœuvre à la main : ceux dont un contact n'est piloté par aucune bobine. */
export function commandes(/** @type {Schema} */ def) {
  const pilotes = new Set(def.appareils.filter(a => (ORGANES[a.symbole] ?? []).some(([, , n]) => n === 'B')).map(a => a.repere));
  return [...new Set(def.appareils.filter(a => !pilotes.has(a.repere) && organesDe(def, a).some(([, , n]) => CONTACTS.has(n)))
    .map(a => a.repere))];
}

// ---------- Exercices : comparer un câblage au schéma juste, dessiner l'état ----------

/**
 * Le schéma modifié par une variante : appareils ou conducteurs remplacés, conducteurs ajoutés.
 * @param {Schema} def @param {{ appareils?: Schema['appareils'], conducteurs?: number[][][], ajouter?: number[][][] }} [v]
 */
export function variante(def, { appareils, conducteurs, ajouter = [] } = {}) {
  return { ...def, appareils: appareils ?? def.appareils, conducteurs: [...(conducteurs ?? def.conducteurs), ...ajouter] };
}

/** Ce que voit l'utilisateur au fil des manœuvres : toutes les combinaisons de commandes, puis chaque commande
 * appuyée et relâchée à tour de rôle, puis le temps écoulé ; enfin, depuis le repos, chaque commande essayée après
 * chacune des autres (l'arrêt pendant la marche, le thermique qui déclenche en marche), et chaque commande tenue le
 * temps d'une temporisation au travail. */
// shortcut: clé = identité du schéma, jamais modifié après evaluer() ; à revoir si un éditeur modifie un schéma en place.
const ESSAIS = new WeakMap();
function essais(def) {
  if (ESSAIS.has(def)) return ESSAIS.get(def);
  const c = commandes(def);
  const combinaisons = [...Array(1 << c.length).keys()].map(m => simuler(def, { actionnes: c.filter((_, i) => (m >> i) & 1) }));
  const temps = /** @type {'temps'} */ ('temps');
  /** @type {(string[] | 'temps')[][]} */
  const sequences = [[...c.flatMap(k => [[k], []]), temps, []], ...c.flatMap(j => c.filter(k => k !== j).map(k => [[j], [], [k], []])),
    ...c.map(k => [[k], temps, [k], []])];
  const tout = [...combinaisons, ...sequences.flatMap(m => derouler(def, m))];
  ESSAIS.set(def, tout);
  return tout;
}

/**
 * Verdict d'un câblage proposé, comparé au schéma juste : « danger » s'il est dangereux même quand il fonctionne
 * (commande sur le neutre, PE actif, court-circuit, récepteur éteint resté sous tension…), « juste » s'il fait la même
 * chose dans toutes les manœuvres, sinon « faux » (un battement est un défaut de fonctionnement, pas un danger).
 * raisons : codes des dangers et anomalies relevés.
 * exemple : le premier état où un danger se voit (à montrer), sinon l'état de repos.
 * commandeProtegee : commande 24 V protégée, installation consignée ; un court-circuit seul y est une erreur ordinaire (D15).
 * @param {Schema} juste @param {Schema} propose @param {{ commandeProtegee?: boolean }} [options]
 * @returns {{ verdict: 'juste' | 'faux' | 'danger', raisons: string[], exemple: ReturnType<typeof simuler> }}
 */
export function evaluer(juste, propose, { commandeProtegee = false } = {}) {
  const [a, b] = [essais(juste), essais(propose)];
  const raisons = new Set(dangers(propose));
  let exemple = null;
  b.forEach((r, i) => {
    const avant = raisons.size;
    // Un battement ou un chevauchement que le schéma juste a aussi (deux marches opposées appuyées ensemble, que seul le
    // verrouillage mécanique empêche) n'est pas une faute du câblage ; ni l'état qui en sort.
    const instable = !!a[i]?.anomalies.length;
    const propres = r.anomalies.filter(x => !a[i]?.anomalies.includes(x));
    propres.forEach(x => raisons.add(x));
    // Un moteur à l'arrêt resté sous tension a sa propre règle (moteur bloqué), pas celle de la lampe.
    for (const [rep, e] of Object.entries(r.recepteurs)) {
      if (!r.moteurs[rep] && !e.allume && e.sousTension && !(a[i]?.recepteurs[rep]?.sousTension)) raisons.add('eteint-sous-tension');
    }
    // Une machine qui tourne quand le schéma juste l'arrête (arrêt sans effet, démarrage tout seul) : danger.
    // Un moteur sous tension qui ne tourne pas (une phase manque) chauffe : danger aussi.
    for (const [rep, m] of Object.entries(r.moteurs)) {
      if (m.tourne && a[i] && !instable && !a[i].moteurs[rep]?.tourne) raisons.add('marche-intempestive');
      if (!m.tourne && r.recepteurs[rep]?.sousTension) raisons.add('moteur-bloque');
    }
    if (!exemple && (raisons.size > avant || propres.length || Object.entries(r.recepteurs).some(([k, e]) => !r.moteurs[k] && !e.allume && e.sousTension))) exemple = r;
  });
  exemple ??= b[0];
  if ([...raisons].some(x => x !== 'battement' && !(commandeProtegee && x === 'court-circuit'))) return { verdict: 'danger', raisons: [...raisons], exemple };
  const vu = l => JSON.stringify(l.map(r => [...Object.entries(r.recepteurs).map(([k, e]) => `${k}:${e.allume}`),
    ...Object.entries(r.moteurs).map(([k, m]) => `${k}:${m.sens}:${m.couplage}`)].sort()));
  return { verdict: !raisons.size && a.length === b.length && vu(a) === vu(b) ? 'juste' : 'faux', raisons: [...raisons], exemple };
}

/**
 * Ce que fait le récepteur `cible` après chaque manœuvre (liste d'appareils actionnés, ou « temps » : fin des
 * temporisations), à partir du repos : « allume », « eteinte » ou « court-circuit ». Pour un moteur : « arret », ou
 * « tourne » suivi du sens et du couplage (« tourne-direct », « tourne-direct-etoile »…).
 * @param {Schema} def @param {(string[] | 'temps')[]} manoeuvres @param {string} cible
 */
export function tracer(def, manoeuvres, cible) {
  return derouler(def, manoeuvres).map(r => {
    if (r.anomalies.includes('court-circuit')) return 'court-circuit';
    const m = r.moteurs[cible];
    if (m) return m.tourne ? ['tourne', m.sens, m.couplage].filter(Boolean).join('-') : 'arret';
    return r.recepteurs[cible]?.allume ? 'allume' : 'eteinte';
  });
}

/**
 * Résultat de simuler() après chaque manœuvre, à partir du repos (mêmes manœuvres que tracer()).
 * @param {Schema} def @param {(string[] | 'temps')[]} manoeuvres
 */
export function derouler(def, manoeuvres) {
  let etat = {};
  let actionnes = [];
  return manoeuvres.map(m => {
    if (m === 'temps') etat = avancerTemps(etat); else actionnes = m;
    const r = simuler(def, { actionnes, avant: etat });
    etat = r.etat;
    return r;
  });
}

const MARQUE = `<defs><marker id="sens-courant" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M1 0.8 L4.6 3 L1 5.2" fill="none" stroke="${COULEUR_INTERACTION}" stroke-width="1.4"/></marker></defs>`;
const pts = l => l.map(p => p.join(',')).join(' ');

/**
 * Le schéma dans l'état calculé par simuler() : vue recadrée sans folio, courant en trait plein bleu avec chevrons
 * dans le sens du courant, tension sans courant en tirets orange foncé, contacts actionnés dessinés au travail, récepteurs
 * qui fonctionnent mis en évidence. halo : repère de l'appareil à manœuvrer (cadre ambre) ; points : repères
 * numérotés (exercice « compléter »).
 * @param {Schema} def @param {ReturnType<typeof simuler> | null} res
 * @param {{ halo?: string, points?: { t: string, x: number, y: number }[] }} [o]
 */
export function dessinerLogique(def, res, { halo = '', points = [] } = {}) {
  const tr = res?.troncons ?? [];
  const blanc = tr.filter(x => x.etat).map(x => `<polyline points="${pts(x.points)}" stroke="#fff" stroke-width="3.4"/>`).join('');
  const bleu = tr.filter(x => x.etat).map(x => {
    const [p, q] = x.sens < 0 ? [x.points[1], x.points[0]] : x.points;
    if (x.etat === 'tension') return `<polyline class="tension" points="${pts([p, q])}" stroke="${COULEUR_TENSION}" stroke-width="1.6" stroke-dasharray="3 3"/>`;
    const long = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) >= 14;
    return `<polyline class="courant" points="${pts(long ? [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q] : [p, q])}" stroke-width="3"${long ? ' marker-mid="url(#sens-courant)"' : ''}/>`;
  }).join('');
  const points1 = jonctions(def).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#000" stroke="none"/>`).join('');
  const cible = def.appareils.find(a => a.repere === halo);
  const cadreHalo = cible ? `<rect class="halo" x="${cible.x - 24}" y="${cible.y - 6}" width="40" height="52" rx="8" fill="#FFB020" fill-opacity=".28" stroke="#E08A00" stroke-width="1.2" stroke-dasharray="2 2"/>` : '';
  const pastilles = points.map(p => `<circle cx="${Number(p.x)}" cy="${Number(p.y)}" r="5.5" fill="${COULEUR_INTERACTION}" stroke="none"/><text x="${Number(p.x)}" y="${Number(p.y) + 2.3}" font-size="6.5" font-weight="700" fill="#fff" stroke="none" text-anchor="middle">${xml(p.t)}</text>`).join('');
  const organes = res?.organes ?? [];
  // C : sectionneur en service, dessiné fermé, puisque le courant le traverse.
  const travail = [...new Set(organes.filter(o => (o.nature === 'C' || CONTACTS.has(o.nature)) && (o.nature === 'NF' || o.nature === 'NFT' ? !o.ferme : o.ferme) &&
    !(o.symbole === 'inverseur' && o.nature === 'NF')).map(o => o.rang))];
  // Bleu = courant (légende) : un contact ouvert d'un contacteur collé reste noir.
  const enService = new Set(organes.filter(o => (o.nature === 'R' || o.nature === 'B') && o.etat === 'courant').map(o => o.repere));
  const actifs = organes.filter(o => enService.has(o.repere) && o.etat === 'courant').map(o => o.rang);
  const calque = `${cadreHalo}<g class="etat" fill="none" stroke="${COULEUR_INTERACTION}">${blanc.replaceAll('stroke="#fff"', 'stroke="#fff" class="fond"')}${bleu}</g>${points1}${pastilles}`;
  const svg = dessinerSchema({ ...def, textes: [] }, { couleur: true, echelle: 1, cadre: false, travail, actif: actifs, calque });
  // Nom accessible : le lecteur d'écran ne lit pas les repères un à un, l'état est donné en texte à côté.
  return svg.replace('<svg ', `<svg role="img" aria-label="Schéma : ${xml(def.titre ?? def.id)}" `).replace('<rect width', `${MARQUE}<rect width`);
}
