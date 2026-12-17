// Dessin des schémas électriques à partir de leur description (lot 5 · 5.2). Logique pure : chaînes SVG, ni DOM ni
// stockage. Les appareils viennent de la bibliothèque (js/symboles.js) ; les conducteurs sont des lignes brisées.
// Points de jonction ajoutés seuls (un bout de conducteur posé sur un autre conducteur, ou trois bouts au même point) ;
// un croisement sans bout commun n'est pas une liaison (IEC 61082-1).
// equipotentielles() calcule ce qui est relié à quoi : les tests vérifient ainsi que le schéma est électriquement juste.

import { dessiner, bornes, texte, traits, folio, STYLE, POLICE } from './symboles.js';

/**
 * @typedef {{ repere: string, symbole: string, x: number, y: number, poles?: number, marquages?: boolean, retourne?: boolean, libres?: string[] }} Appareil
 * @typedef {{ nom: string, x: number, y: number }} Potentiel
 * @typedef {{ id: string, titre: string, representation?: string, largeur: number, hauteur: number, colonnes?: number, folio?: string,
 *   appareils: Appareil[], conducteurs: number[][][], potentiels?: Potentiel[], textes?: { x: number, y: number, t: string }[],
 *   traits?: { x: number, y: number, n: number, sens?: string }[] }} Schema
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
    const touche = def.conducteurs.some((c, j) => j !== i && c.some((_, k) => k > 0 && surSegment(p[0], p[1], c[k - 1], c[k])));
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
 * Défauts de dessin : bout de conducteur en l'air, borne non raccordée (sauf `libres`), segment ni horizontal ni vertical.
 * @param {Schema} def
 * @returns {string[]}
 */
export function anomalies(def) {
  const liste = [];
  const bs = toutesBornes(def);
  const ancrages = new Set([...bs.map(b => cle(b.x, b.y)), ...(def.potentiels ?? []).map(p => cle(p.x, p.y))]);
  const bouts = def.conducteurs.flatMap(c => [c[0], c[c.length - 1]].map(p => cle(p[0], p[1])));
  const sommets = new Set(def.conducteurs.flatMap(c => c.map(p => cle(p[0], p[1]))));
  def.conducteurs.forEach((c, i) => {
    c.forEach((p, k) => { if (k && p[0] !== c[k - 1][0] && p[1] !== c[k - 1][1]) liste.push(`conducteur ${i} : segment en biais`); });
    for (const p of [c[0], c[c.length - 1]]) {
      const k = cle(p[0], p[1]);
      const surAutre = def.conducteurs.some((d, j) => j !== i && d.some((q, m) => cle(q[0], q[1]) === k || (m > 0 && surSegment(p[0], p[1], d[m - 1], d[m]))));
      if (!ancrages.has(k) && !surAutre && bouts.filter(b => b === k).length < 2) liste.push(`conducteur ${i} : bout en l'air en ${k}`);
    }
  });
  // Textes : estimés à 0,55 × taille par caractère (police sans empattement), dans le cadre et au-dessus du cartouche.
  for (const t of def.textes ?? []) {
    if (t.x + t.t.length * 6 * 0.55 > def.largeur - 6 || t.y > def.hauteur - CARTOUCHE - 2 || t.y < 30) liste.push(`texte hors du cadre : « ${t.t.slice(0, 30)}… »`);
  }
  const libres = new Set(def.appareils.flatMap(a => (a.libres ?? []).map(id => `${a.repere}:${id}`)));
  for (const b of bs) if (!sommets.has(cle(b.x, b.y)) && !libres.has(b.nom)) liste.push(`${b.nom} non raccordée`);
  return liste;
}

/**
 * Le schéma complet en SVG autonome, dans son folio (colonnes numérotées, cartouche). Noir sur blanc.
 * @param {Schema} def
 * @param {{ couleur?: boolean, actif?: string, echelle?: number }} [o] actif : repère de l'appareil mis en évidence
 */
export function dessinerSchema(def, { couleur = false, actif = '', echelle = 2 } = {}) {
  const { largeur: l, hauteur: h } = def;
  const corps = [
    ...def.conducteurs.map(c => `<polyline points="${c.map(p => p.join(',')).join(' ')}"/>`),
    ...jonctions(def).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#000" stroke="none"/>`)
  ].join('');
  const appareils = def.appareils.map(a => dessiner(a.symbole, { x: a.x, y: a.y, repere: a.repere, poles: a.poles, marquages: a.marquages ?? true, actif: a.repere === actif, retourne: a.retourne })).join('');
  const etiquettes = (def.potentiels ?? []).map(p => texte(p.x - 3, p.y + 2.5, p.nom, { taille: 7, ancre: 'end', gras: true })).join('');
  const notes = (def.textes ?? []).map(t => texte(t.x, t.y, t.t, { taille: 6 })).join('');
  const obliques = (def.traits ?? []).map(t => traits(t)).join('');
  const cadre = folio({ largeur: l, hauteur: h, colonnes: def.colonnes ?? 6, titre: `${def.titre} · ${def.representation ?? 'schéma développé'}`,
    folio: def.folio ?? '1', marge: 4, lignes: ['En relecture, non validé par un formateur.'] });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="schema${couleur ? ' couleur' : ''}" viewBox="0 0 ${l} ${h}" width="${l * echelle}" height="${h * echelle}" font-family="${POLICE}" data-schema="${def.id}">` +
    `<style>${STYLE}</style><rect width="${l}" height="${h}" fill="#fff"/>${cadre}` +
    `<g class="conducteurs" fill="none" stroke="#000" stroke-width="1.2">${corps}</g>${appareils}${etiquettes}${notes}${obliques}</svg>\n`;
}
