// Logique câblée (V1 présentable · 1) : ce que fait un schéma du lot 5 quand on manœuvre ses appareils. Logique pure, ni
// DOM ni stockage. Le schéma devient un réseau de conductances : fils et contacts fermés presque parfaits, récepteurs
// (lampe, bobine) de conductance 1, et une fuite infime de chaque nœud vers la référence, pour qu'un fil en l'air ait une
// valeur. Chaque phase est mise à 1 tour à tour, les autres sources (autres phases, N, PE, 0 V) à 0 : superposition.
// Un tronçon est « courant » s'il est traversé par un courant franc, « tension » s'il porte le potentiel d'une phase sans
// courant (amont d'un interrupteur ouvert, neutre coupé en amont), sinon null. Ce dernier cas ne prouve rien sur le
// terrain : c'est seulement ce que prévoit le schéma.
// Ce n'est pas le solveur du banc (js/circuit.js, figé) : ici, ni ohms ni volts, seulement qui conduit et qui porte la phase.

import { bornes } from './symboles.js';
import { equipotentielles } from './schemas.js';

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
// l'ouverture (reste fermé après la chute, jusqu'à la fin de la temporisation) ; M : contact à mémoire (télérupteur) ;
// R : récepteur ; B : bobine (récepteur qui actionne les contacts de même repère).
const ORGANES = {
  'contact-no': [['13', '14', 'NO']], 'bp-marche': [['13', '14', 'NO']],
  'contact-nf': [['21', '22', 'NF']], 'bp-arret': [['11', '12', 'NF']], 'arret-urgence': [['11', '12', 'NF']],
  inverseur: [['11', '12', 'NF'], ['11', '14', 'NO']],
  'no-temporise-repos': [['67', '68', 'NOR']],
  lampe: [['1', '2', 'R']], voyant: [['X1', 'X2', 'R']],
  bobine: [['A1', 'A2', 'B']], 'bobine-repos': [['A1', 'A2', 'B']],
  telerupteur: [['A1', 'A2', 'B'], ['1', '2', 'M']], minuterie: [['A1', 'A2', 'B'], ['1', '2', 'NOR']]
};
const CONTACTS = new Set(['NO', 'NF', 'NOR', 'M']);

const cle = (x, y) => `${+x.toFixed(2)},${+y.toFixed(2)}`;

/**
 * État d'un schéma, d'une manœuvre à la suivante : bobines alimentées, mémoires (télérupteur), temporisations en cours.
 * @typedef {{ bobines?: Record<string, boolean>, memoires?: Record<string, boolean>, tempos?: Record<string, boolean> }} Etat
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
  for (const ap of def.appareils) {
    const pos = new Map(bornes(ap.symbole, { x: ap.x, y: ap.y, poles: ap.poles, retourne: ap.retourne }).map(b => [b.id, cle(b.x, b.y)]));
    for (const [b1, b2, nature] of ORGANES[ap.symbole] ?? []) {
      organes.push({ repere: ap.repere, symbole: ap.symbole, bornes: [b1, b2], nature, a: noeud(pos.get(b1)), b: noeud(pos.get(b2)) });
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
  const bAvant = avant.bobines ?? {}, mAvant = avant.memoires ?? {}, tAvant = avant.tempos ?? {};
  const phases = r.sources.filter(s => s.phase);
  let bobines = { ...bAvant };
  let resultat;
  const anomalies = [];
  for (let i = 0; ; i++) {
    const memoires = Object.fromEntries([...pilotes].map(k => [k, !!mAvant[k] !== (!!bobines[k] && !bAvant[k])]));
    const tempos = Object.fromEntries([...pilotes].map(k => [k, !bobines[k] && (!!bAvant[k] || !!tAvant[k])]));
    const actif = k => (pilotes.has(k) ? !!bobines[k] : manuels.has(k));
    const ferme = o => ({ NO: actif(o.repere), NF: !actif(o.repere), NOR: actif(o.repere) || tempos[o.repere], M: memoires[o.repere] })[o.nature];
    const organes = r.organes.map(o => ({ ...o, ferme: CONTACTS.has(o.nature) ? ferme(o) : true }));
    const aretes = [...r.fils.map(f => ({ a: f.a, b: f.b, g: G_FIL })),
      ...organes.filter(o => o.ferme).map(o => ({ a: o.a, b: o.b, g: CONTACTS.has(o.nature) ? G_FIL : G_RECEPTEUR }))];
    const Vs = phases.map(p => potentiels(r.taille, aretes, r.sources, p.n));
    const courant = (a, b, g) => Vs.reduce((m, V) => (Math.abs(g * (V[a] - V[b])) > Math.abs(m) ? g * (V[a] - V[b]) : m), 0);
    const sousTension = n => Vs.some(V => V[n] > SEUIL_TENSION);
    const etat = (a, b, g) => (Math.abs(courant(a, b, g)) > SEUIL_COURANT ? 'courant' : sousTension(a) || sousTension(b) ? 'tension' : null);
    const suivantes = Object.fromEntries([...pilotes].map(k => [k, organes.some(o => o.repere === k && o.nature === 'B' &&
      Math.abs(courant(o.a, o.b, G_RECEPTEUR)) > SEUIL_COURANT)]));
    resultat = { aretes, organes, courant, sousTension, etat, memoires, tempos };
    if ([...pilotes].every(k => suivantes[k] === !!bobines[k])) break;
    if (i >= MAX_ITERATIONS) { anomalies.push('battement'); break; }
    bobines = suivantes;
  }
  const { aretes, organes, courant, sousTension, etat, memoires, tempos } = resultat;
  // Deux sources reliées sans récepteur : court-circuit (une phase) ou neutre relié au PE.
  const racine = relies(r.taille, aretes);
  r.sources.forEach((s, i) => r.sources.slice(i + 1).forEach(t => {
    if (racine(s.n) !== racine(t.n)) return;
    const code = s.phase || t.phase ? 'court-circuit' : 'neutre-pe';
    if (!anomalies.includes(code)) anomalies.push(code);
  }));
  const pe = r.sources.find(s => s.nom === 'PE');
  if (pe && aretes.some(a => (a.a === pe.n || a.b === pe.n) && Math.abs(courant(a.a, a.b, a.g)) > SEUIL_COURANT)) anomalies.push('courant-pe');
  const troncons = r.fils.map(f => {
    const I = courant(f.a, f.b, G_FIL);
    const e = etat(f.a, f.b, G_FIL);
    return { points: f.points, etat: e, sens: e === 'courant' ? Math.sign(I) : 0 };
  });
  const sorties = organes.map(o => ({ repere: o.repere, symbole: o.symbole, bornes: o.bornes, nature: o.nature, ferme: o.ferme,
    etat: o.ferme ? etat(o.a, o.b, CONTACTS.has(o.nature) ? G_FIL : G_RECEPTEUR) : sousTension(o.a) || sousTension(o.b) ? 'tension' : null }));
  const recepteurs = Object.fromEntries(sorties.filter(o => o.nature === 'R').map(o => [o.repere, {
    allume: o.etat === 'courant', sousTension: o.etat !== null }]));
  const bobines2 = Object.fromEntries(sorties.filter(o => o.nature === 'B').map(o => [o.repere, o.etat === 'courant']));
  /** @type {Etat} */
  const suivant = { bobines: bobines2, memoires, tempos };
  return { troncons, organes: sorties, recepteurs, bobines: bobines2, memoires, tempos, anomalies, etat: suivant };
}

/** Fin des temporisations en cours : les contacts temporisés à l'ouverture retombent. */
export function avancerTemps(/** @type {Etat} */ etat) {
  return { ...etat, tempos: {} };
}

/**
 * Dangers du câblage, sans le faire fonctionner : contact de commande sur le neutre (la commande doit couper la phase),
 * PE relié à autre chose qu'une borne de terre. Mêmes règles que les vérifications Z3 des schémas du lot 5.
 * @param {Schema} def
 * @returns {string[]}
 */
export function dangers(def) {
  const contacts = new Set(def.appareils.flatMap(a => (ORGANES[a.symbole] ?? []).filter(([, , n]) => CONTACTS.has(n))
    .flatMap(([b1, b2]) => [`${a.repere}:${b1}`, `${a.repere}:${b2}`])));
  const terres = new Set(def.appareils.filter(a => a.symbole === 'borne').map(a => `${a.repere}:X`));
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
  return [...new Set(def.appareils.filter(a => !pilotes.has(a.repere) && (ORGANES[a.symbole] ?? []).some(([, , n]) => CONTACTS.has(n)))
    .map(a => a.repere))];
}
