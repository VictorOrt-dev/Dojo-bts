// Dessin des schémas électriques à partir de leur description (lot 5 · 5.2). Logique pure : chaînes SVG, ni DOM ni
// stockage. Les appareils viennent de la bibliothèque (js/symboles.js) ; les conducteurs sont des lignes brisées.
// Points de jonction ajoutés seuls (un bout de conducteur posé sur un autre conducteur, ou trois bouts au même point) ;
// un croisement sans bout commun n'est pas une liaison (IEC 61082-1).
// equipotentielles() calcule ce qui est relié à quoi : les tests vérifient ainsi que le schéma est électriquement juste.

import { dessiner, bornes, symbole, texte, traits, folio, xml, STYLE, POLICE } from './symboles.js';

/**
 * @typedef {{ repere: string, symbole: string, x: number, y: number, poles?: number, marquages?: boolean, retourne?: boolean, libres?: string[], repereADroite?: boolean }} Appareil
 * @typedef {{ nom: string, x: number, y: number }} Potentiel
 * @typedef {{ id: string, titre: string, representation?: string, largeur: number, hauteur: number, colonnes?: number, folio?: string,
 *   appareils: Appareil[], conducteurs: number[][][], potentiels?: Potentiel[], textes?: { x: number, y: number, t: string }[],
 *   traits?: { x: number, y: number, n: number, sens?: string }[], murs?: number[][][],
 *   verrous?: { x1: number, x2: number, y: number }[] }} Schema
 */

/** Hauteur du cartouche d'un schéma (une ligne de mention) et marge du folio. */
const CARTOUCHE = 4 + 34;

const cle = (x, y) => `${+x.toFixed(2)},${+y.toFixed(2)}`;

/** Le point (px, py) est-il à l'intérieur du segment (a, b), extrémités exclues ? Segments horizontaux ou verticaux. */
/** @param {number} px @param {number} py @param {number[]} a @param {number[]} b */
function surSegment(px, py, a, b) {
  const [ax, ay] = a, [bx, by] = b;
  if (ax === bx && px === ax) return py > Math.min(ay, by) && py < Math.max(ay, by);
  if (ay === by && py === ay) return px > Math.min(ax, bx) && px < Math.max(ax, bx);
  return false;
}

/** Bornes de tous les appareils, avec leur position absolue et leur nom « repère:borne ». */
function toutesBornes(def) {
  return def.appareils.flatMap(a => bornes(a.symbole, { x: a.x, y: a.y, poles: a.poles, retourne: a.retourne }).map(b => ({ ...b, nom: `${a.repere}:${b.id}` })));
}

/** Points de jonction à dessiner : bout de conducteur sur l'intérieur d'un autre, ou trois bouts réunis. */
export function jonctions(def) {
  const bouts = def.conducteurs.flatMap((c, i) => [{ p: c[0], i }, { p: c[c.length - 1], i }]);
  const points = new Map();
  for (const { p, i } of bouts) {
    const touche = def.conducteurs.some((c, j) => j !== i && c.some((q, k) => (k > 0 && surSegment(p[0], p[1], c[k - 1], c[k])) ||
      (k > 0 && k < c.length - 1 && cle(q[0], q[1]) === cle(p[0], p[1]))));
    const k = cle(p[0], p[1]);
    const n = bouts.filter(b => cle(b.p[0], b.p[1]) === k).length;
    if (touche || n >= 3) points.set(k, p);
  }
  return [...points.values()];
}

/**
 * Équipotentielles : chaque ensemble réunit les bornes (« S1:13 ») et les potentiels nommés (« =L ») reliés entre eux.
 * @param {Schema} def
 * @returns {string[][]} ensembles triés, du plus petit nom au plus grand
 */
export function equipotentielles(def) {
  const parent = new Map();
  const racine = k => { while (parent.get(k) !== k) k = parent.get(k); return k; };
  const ajouter = k => { if (!parent.has(k)) parent.set(k, k); };
  const unir = (a, b) => { ajouter(a); ajouter(b); parent.set(racine(a), racine(b)); };
  def.conducteurs.forEach((c, i) => {
    c.forEach((p, k) => { ajouter(cle(p[0], p[1])); if (k) unir(cle(p[0], p[1]), cle(c[k - 1][0], c[k - 1][1])); });
    for (const p of [c[0], c[c.length - 1]]) {
      def.conducteurs.forEach((d, j) => {
        if (j !== i && d.some((_, k) => k > 0 && surSegment(p[0], p[1], d[k - 1], d[k]))) unir(cle(p[0], p[1]), cle(d[0][0], d[0][1]));
      });
    }
  });
  for (const b of toutesBornes(def)) { ajouter(b.nom); if (parent.has(cle(b.x, b.y))) unir(b.nom, cle(b.x, b.y)); }
  for (const p of def.potentiels ?? []) { ajouter(`=${p.nom}`); if (parent.has(cle(p.x, p.y))) unir(`=${p.nom}`, cle(p.x, p.y)); }
  const groupes = new Map();
  for (const k of parent.keys()) {
    if (/^-?[\d.]+,-?[\d.]+$/.test(k)) continue;
    const r = racine(k);
    groupes.set(r, [...(groupes.get(r) ?? []), k]);
  }
  return [...groupes.values()].map(g => g.sort()).sort((a, b) => a[0].localeCompare(b[0]));
}

/**
 * Défauts de dessin : bout de conducteur en l'air, borne ou potentiel non raccordé (sauf bornes `libres`), segment en biais,
 * nul, superposé ou qui revient sur lui-même, conducteur vide, liaison sans point de jonction, symbole à texte retourné,
 * texte hors du cadre.
 * @param {Schema} def
 * @returns {string[]}
 */
export function anomalies(def) {
  const liste = [];
  const courts = def.conducteurs.map((c, i) => (c.length < 2 ? `conducteur ${i} : moins de deux points` : '')).filter(Boolean);
  if (courts.length) return courts;
  const bs = toutesBornes(def);
  const ancrages = new Set([...bs.map(b => cle(b.x, b.y)), ...(def.potentiels ?? []).map(p => cle(p.x, p.y))]);
  const bouts = def.conducteurs.flatMap(c => [c[0], c[c.length - 1]].map(p => cle(p[0], p[1])));
  const sommets = new Set(def.conducteurs.flatMap(c => c.map(p => cle(p[0], p[1]))));
  def.conducteurs.forEach((c, i) => {
    c.forEach((p, k) => {
      if (k && p[0] !== c[k - 1][0] && p[1] !== c[k - 1][1]) liste.push(`conducteur ${i} : segment en biais`);
      if (k && p[0] === c[k - 1][0] && p[1] === c[k - 1][1]) liste.push(`conducteur ${i} : segment de longueur nulle`);
    });
    for (const p of [c[0], c[c.length - 1]]) {
      const k = cle(p[0], p[1]);
      const surAutre = def.conducteurs.some((d, j) => j !== i && d.some((q, m) => cle(q[0], q[1]) === k || (m > 0 && surSegment(p[0], p[1], d[m - 1], d[m]))));
      if (!ancrages.has(k) && !surAutre && bouts.filter(b => b === k).length < 2) liste.push(`conducteur ${i} : bout en l'air en ${k}`);
    }
  });
  // Textes : estimés à 0,55 × taille par caractère (police sans empattement), dans le cadre et au-dessus du cartouche.
  for (const t of def.textes ?? []) {
    if (t.x < 6 || t.x + t.t.length * 6 * 0.55 > def.largeur - 6 || t.y > def.hauteur - CARTOUCHE - 2 || t.y < 30) liste.push(`texte hors du cadre : « ${t.t.slice(0, 30)}… »`);
  }
  // Deux segments colinéaires qui se recouvrent : le dessin les montrerait reliés, le calcul non.
  const segments = def.conducteurs.flatMap((c, i) => c.slice(1).map((p, k) => ({ i, a: c[k], b: p })));
  segments.forEach((u, m) => segments.slice(m + 1).forEach(v => {
    const recouvre = (axe, autre) => u.a[axe] === u.b[axe] && v.a[axe] === v.b[axe] && u.a[axe] === v.a[axe] &&
      Math.min(Math.max(u.a[autre], u.b[autre]), Math.max(v.a[autre], v.b[autre])) > Math.max(Math.min(u.a[autre], u.b[autre]), Math.min(v.a[autre], v.b[autre]));
    if (recouvre(0, 1) || recouvre(1, 0)) liste.push(u.i === v.i ? `conducteur ${u.i} : segment qui revient sur lui-même` : `conducteurs ${u.i} et ${v.i} : segments superposés`);
  }));
  for (const p of def.potentiels ?? []) if (!sommets.has(cle(p.x, p.y))) liste.push(`potentiel ${p.nom} non raccordé`);
  // Sommet intérieur commun à deux conducteurs, sans bout : le calcul les relie, le dessin (sans point) dit le contraire.
  const interieurs = new Map();
  def.conducteurs.forEach((c, i) => c.slice(1, -1).forEach(p => { const k = cle(p[0], p[1]); interieurs.set(k, new Set([...(interieurs.get(k) ?? []), i])); }));
  for (const [k, is] of interieurs) if (is.size > 1 && !bouts.includes(k)) liste.push(`liaison sans point de jonction en ${k}`);
  // Le texte d'un symbole retourné sortirait en miroir.
  for (const a of def.appareils) {
    const s = symbole(a.symbole);
    if (a.retourne && s?.trace(s.poles ? Math.max(1, a.poles ?? s.poles) : 1).includes('<text')) liste.push(`${a.repere} : symbole à texte retourné (illisible en miroir)`);
  }
  const libres = new Set(def.appareils.flatMap(a => (a.libres ?? []).map(id => `${a.repere}:${id}`)));
  for (const b of bs) if (!sommets.has(cle(b.x, b.y)) && !libres.has(b.nom)) liste.push(`${b.nom} non raccordée`);
  return liste;
}

/**
 * Le schéma complet en SVG autonome, dans son folio (colonnes numérotées, cartouche). Noir sur blanc.
 * @param {Schema} def
 * @param {{ couleur?: boolean, actif?: string | (string | number)[], echelle?: number, cadre?: boolean, travail?: number[], calque?: string }} [o]
 *   actif : repère(s) ou rang(s) des appareils mis en évidence ; cadre : folio, cartouche et notes (sans : vue recadrée, pour l'écran
 *   de logique câblée) ; travail : rangs des appareils dessinés actionnés ; calque : SVG posé sur les conducteurs.
 */
export function dessinerSchema(def, { couleur = false, actif = '', echelle = 2, cadre = true, travail = [], calque = '' } = {}) {
  const [l, h] = [Number(def.largeur), Number(def.hauteur)];
  // Sans folio : la vue se resserre sur les conducteurs et les bornes (marges pour les repères et les noms des potentiels).
  const pts2 = [...def.conducteurs.flat(), ...toutesBornes(def).map(b => [b.x, b.y])];
  const [xs, ys] = [pts2.map(p => Number(p[0])), pts2.map(p => Number(p[1]))];
  const vb = cadre ? [0, 0, l, h] : [Math.min(...xs) - 30, Math.min(...ys) - 12, Math.max(...xs) - Math.min(...xs) + 60, Math.max(...ys) - Math.min(...ys) + 24];
  const pts = c => c.map(p => p.map(Number).join(',')).join(' ');
  const murs = (def.murs ?? []).map(m => `<polyline points="${pts(m)}"/>`).join('');
  const corps = [
    ...def.conducteurs.map(c => `<polyline points="${pts(c)}"/>`),
    ...jonctions(def).map(([x, y]) => `<circle cx="${Number(x)}" cy="${Number(y)}" r="1.8" fill="#000" stroke="none"/>`)
  ].join('');
  // Sur un plan, un appareil se lit par sa canalisation, pas par un repère : le repère ne sert qu'aux calculs.
  const actifs = [actif].flat();
  const appareils = def.appareils.map((a, i) => dessiner(a.symbole, { x: a.x, y: a.y, repere: symbole(a.symbole)?.famille === 'architecture' ? '' : a.repere, poles: a.poles, marquages: a.marquages ?? true, actif: actifs.includes(a.repere) || actifs.includes(i), retourne: a.retourne, travail: travail.includes(i), repereADroite: a.repereADroite })).join('');
  const etiquettes = (def.potentiels ?? []).map(p => texte(p.x - 3, p.y + 2.5, p.nom, { taille: 7, ancre: 'end', gras: true })).join('');
  const notes = !cadre ? '' : (def.textes ?? []).map(t => texte(t.x, t.y, t.t, { taille: 6 })).join('');
  const obliques = (def.traits ?? []).map(t => traits(t)).join('');
  // Verrouillage mécanique entre deux appareils : liaison en tirets, triangle au milieu (forme à vérifier dans IEC 60617).
  const verrous = (def.verrous ?? []).map(v => {
    const [x1, x2, y] = [Number(v.x1), Number(v.x2), Number(v.y)], m = (x1 + x2) / 2;
    return `<path d="M${x1} ${y}H${x2}" stroke-dasharray="3 2"/><path d="M${m - 4} ${y - 4}H${m + 4}L${m} ${y + 3}Z"/>`;
  }).join('');
  const folioDessine = !cadre ? '' : folio({ largeur: l, hauteur: h, colonnes: def.colonnes ?? 6, titre: `${def.titre} · ${def.representation ?? 'schéma développé'}`,
    folio: def.folio ?? '1', marge: 4, lignes: ['En relecture, non validé par un formateur.'] });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="schema${couleur ? ' couleur' : ''}" viewBox="${vb.join(' ')}" width="${vb[2] * echelle}" height="${vb[3] * echelle}" font-family="${POLICE}" data-schema="${xml(def.id)}">` +
    `<style>${STYLE}</style><rect width="${l}" height="${h}" fill="#fff"/>${folioDessine}` +
    (murs ? `<g class="murs" fill="none" stroke="#000" stroke-width="3">${murs}</g>` : '') +
    `<g class="conducteurs" fill="none" stroke="#000" stroke-width="1.2">${corps}</g>${calque}${appareils}${etiquettes}${notes}${obliques}` +
    (verrous ? `<g class="verrous" fill="none" stroke="#000" stroke-width="1">${verrous}</g>` : '') + `</svg>\n`;
}
