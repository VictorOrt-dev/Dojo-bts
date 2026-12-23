// Planche de la bibliothèque de symboles (lot 5 · 5.1) : tous les symboles de js/symboles.js sur un folio, pour la
// relecture. Le fichier publié (docs/symboles/planche-symboles.svg) est régénéré à l'identique (vérifié par la suite
// « symboles »).
//
//   node outils/planche-symboles.mjs               réécrit docs/symboles/planche-symboles.svg
//   node outils/planche-symboles.mjs --png <f>     et en fait une capture PNG (Playwright, densité 2)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYMBOLES, STYLE, POLICE, COULEUR_INTERACTION, COULEUR_TENSION, dessiner, renvoi, tableContacts, folio, texte, traits } from '../js/symboles.js';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FICHIER = 'docs/symboles/planche-symboles.svg';

// État d'un schéma interactif (écran Logique câblée), montré par deux démonstrations : couleur dans la feuille de style.
const STYLE_ETAT = [`.schema.couleur .courant,.schema.couleur .chevron{stroke:${COULEUR_INTERACTION}}`, `.schema.couleur .tension{stroke:${COULEUR_TENSION}}`].join('\n');

const COL = 150, MARGE = 10, COLONNES = 10, LARGEUR = COLONNES * COL + 2 * MARGE, CELLULE = 150;

// Repère d'exemple montré à gauche de chaque symbole.
const EXEMPLES = {
  fusible: 'F1', 'sectionneur-fusible': 'Q1', sectionneur: 'Q1', disjoncteur: 'Q2', 'disjoncteur-moteur': 'Q1',
  contacteur: 'KM1', 'relais-thermique': 'F2', 'moteur-triphase': 'M1', 'moteur-6-bornes': 'M1', 'interrupteur-differentiel': 'Q1', transformateur: 'T1',
  'contact-no': 'KM1', 'contact-nf': 'KM1', inverseur: 'KA1', 'no-temporise-travail': 'KA2', 'no-temporise-repos': 'KA2', 'nf-temporise-travail': 'KA2', 'nf-temporise-repos': 'KA2',
  'bp-marche': 'S2', 'bp-arret': 'S1', 'arret-urgence': 'S0', commutateur: 'S3', 'contact-thermique': 'F2',
  bobine: 'KM1', 'bobine-travail': 'KA2', 'bobine-repos': 'KA2', voyant: 'H1', lampe: 'E1', resistance: 'R1', diode: 'V1',
  borne: 'X1:3',
  'disjoncteur-branchement': 'Q0', 'id-30ma-ac': 'Q1', 'id-30ma-a': 'Q1', 'disjoncteur-divisionnaire': 'Q2', telerupteur: 'KL1',
  'contacteur-jour-nuit': 'KM1', parafoudre: 'F1'
};

/** Coupe un libellé en lignes d'au plus `max` caractères. */
function couper(libelle, max = 26) {
  const lignes = [''];
  for (const mot of libelle.split(' ')) {
    const l = lignes.length - 1;
    if (lignes[l] && (lignes[l] + ' ' + mot).length > max) lignes.push(mot); else lignes[l] = lignes[l] ? `${lignes[l]} ${mot}` : mot;
  }
  return lignes;
}

/** Place un dessin (coordonnées locales, boîte [x0, y0, x1, y1]) centré dans la zone du haut d'une cellule. */
function centrer(dessin, [x0, y0, x1, y1], cx, cy) {
  const k = Math.min(2, 118 / (x1 - x0), 82 / (y1 - y0));
  const tx = cx - k * (x0 + x1) / 2, ty = cy - k * (y0 + y1) / 2;
  return `<g transform="translate(${+tx.toFixed(2)} ${+ty.toFixed(2)}) scale(${+k.toFixed(3)})">${dessin}</g>`;
}

function legende(x, y, titre, sousTitre, doute) {
  const lignes = couper(titre + (doute ? ' †' : ''));
  return lignes.map((l, i) => texte(x, y + i * 12, l, { taille: 10, ancre: 'middle' })).join('') +
    (sousTitre ? texte(x, y + lignes.length * 12 + 1, sousTitre, { taille: 9, ancre: 'middle', gras: true }) : '');
}

const reperes = s => [s.repere.fr, s.repere.iec && s.repere.iec.split(', ').map(c => `-${c}`).join(', ')].filter(Boolean).join(' · ');

function cellule(i, y, dessin, boite, titre, sousTitre, doute) {
  const cx = MARGE + i * COL + COL / 2;
  return centrer(dessin, boite, cx, y + 48) + legende(cx, y + 104, titre, sousTitre, doute);
}

function celluleSymbole(s, i, y) {
  const rep = EXEMPLES[s.id] ?? '';
  const [x0, y0, x1, y1] = s.boite(s.poles ?? 1);
  const boite = [x0 - (rep ? rep.length * 5 + 6 : 0), y0 - 2, x1 + 4, y1 + 2];
  return cellule(i, y, dessiner(s.id, { repere: rep }), boite, s.nom, reperes(s), !!s.doute);
}

function section(titre, y) {
  return texte(MARGE + 8, y + 15, titre, { taille: 12, gras: true });
}

/** La planche complète, en SVG autonome (noir sur blanc ; la couleur n'apparaît que dans la démonstration). */
export function planche() {
  let y = MARGE + 16 + 8, corps = '';
  corps += texte(MARGE + 8, y + 16, 'Bibliothèque de symboles des schémas électriques', { taille: 16, gras: true });
  corps += texte(MARGE + 8, y + 32, 'Symboles IEC 60617 · repérage : usage français · IEC 81346-2 (préfixe « - ») · marquage des bornes IEC 60445 / IEC 60947 · schéma développé IEC 61082-1', { taille: 10 });
  corps += texte(MARGE + 8, y + 46, 'Pôles et conducteurs verticaux, bornes sur une grille de 10 ; contacts dessinés au repos (appareil non alimenté, non actionné). Colonnes numérotées en haut : référence des renvois « folio.colonne ».', { taille: 10 });
  y += 58;

  const familles = [['puissance', 'Circuit de puissance'], ['commande', 'Circuit de commande'], ['architecture', 'Bâtiment : schéma architectural (plan)'],
    ['unifilaire', 'Bâtiment : tableau en unifilaire'], ['conventions', 'Repérage et conventions']];
  for (const [famille, titre] of familles) {
    corps += section(titre, y); y += 22;
    const liste = SYMBOLES.filter(s => s.famille === famille);
    const cellules = liste.map((s, i) => ({ f: yy => celluleSymbole(s, i % COLONNES, yy) }));
    cellules.push(...demonstrations(famille, liste.length));
    for (let i = 0; i < cellules.length; i += COLONNES) {
      cellules.slice(i, i + COLONNES).forEach(c => { corps += c.f(y); });
      y += CELLULE;
    }
  }

  const notes = [
    'Symboles et repères en relecture, non validés par un formateur. † : point à vérifier (docs/doutes-contenu.md).',
    'Couleur réservée à l’interaction, désactivable : sans couleur, l’élément actif se reconnaît à son trait épaissi.',
    'Schéma interactif : courant en bleu plein, chevrons dans le sens du courant ; sous tension sans courant en orange foncé, en tirets.'
  ];
  const hauteur = y + 70;
  const cadre = folio({ largeur: LARGEUR, hauteur, colonnes: COLONNES, titre: 'Bibliothèque de symboles · lot 5 · 5.1', folio: '1', marge: MARGE, lignes: notes });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="schema" viewBox="0 0 ${LARGEUR} ${hauteur}" width="${LARGEUR}" height="${hauteur}" font-family="${POLICE}">\n` +
    `<style>\n${STYLE}\n${STYLE_ETAT}\n</style>\n<rect width="${LARGEUR}" height="${hauteur}" fill="#fff"/>\n${cadre}\n${corps}\n</svg>\n`;
}

// Démonstrations des conventions qui ne sont pas des symboles isolés, rangées après les symboles de leur famille.
const LIGNE = (x1, y1, x2, y2) => `<g stroke="#000" stroke-width="1.5"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/></g>`;
const DEMOS = {
  unifilaire: [
    { titre: 'Trois conducteurs', sous: 'un trait par conducteur', dessin: LIGNE(0, -20, 0, 20) + traits({ n: 3 }), boite: [-20, -22, 20, 22] },
    { titre: 'Cinq conducteurs', sous: 'un trait et le nombre', dessin: LIGNE(0, -20, 0, 20) + traits({ n: 5 }), boite: [-20, -22, 20, 22] }
  ],
  conventions: [
    {
      titre: 'Croisement sans liaison', sous: 'pas de point',
      dessin: '<g stroke="#000" stroke-width="1.5"><line x1="-15" y1="0" x2="15" y2="0"/><line x1="0" y1="-15" x2="0" y2="15"/></g>', boite: [-20, -16, 20, 16]
    },
    {
      titre: 'Jonction en T', sous: 'point de liaison',
      dessin: '<g stroke="#000" stroke-width="1.5"><line x1="-15" y1="0" x2="15" y2="0"/><line x1="0" y1="0" x2="0" y2="15"/></g>' + dessiner('jonction'), boite: [-20, -16, 20, 16]
    },
    {
      titre: 'Renvoi vers le folio 2, colonne 3', sous: '/folio.colonne',
      dessin: '<g stroke="#000" stroke-width="1.5"><line x1="-20" y1="0" x2="0" y2="0"/></g>' + renvoi({ vers: '2.3' }), boite: [-22, -10, 42, 10]
    },
    {
      titre: 'Bobine et table de ses contacts', sous: 'où trouver chaque contact',
      dessin: dessiner('bobine', { repere: 'KM1' }) + tableContacts({ y: 44, no: [{ bornes: '1-2', ou: '1.2' }, { bornes: '3-4', ou: '1.2' }, { bornes: '5-6', ou: '1.2' }, { bornes: '13-14', ou: '2.4' }], nf: [{ bornes: '21-22', ou: '2.6' }] }),
      boite: [-36, -2, 30, 90]
    },
    {
      titre: 'Élément actif, couleur activée', sous: 'interaction seulement',
      dessin: `<g class="schema couleur">${dessiner('contact-no', { repere: 'KM1', actif: true })}</g>`, boite: [-30, -2, 10, 42]
    },
    {
      titre: 'Élément actif, couleur désactivée', sous: 'trait épaissi',
      dessin: `<g class="schema">${dessiner('contact-no', { repere: 'KM1', actif: true })}</g>`, boite: [-30, -2, 10, 42]
    },
    {
      titre: 'Courant qui circule', sous: 'bleu plein, chevrons : le sens',
      dessin: '<g class="schema couleur"><defs><marker id="planche-sens" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path class="chevron" d="M1 0.8 L4.6 3 L1 5.2" fill="none" stroke-width="1.4"/></marker></defs>' +
        '<polyline class="courant" points="-20,0 0,0 20,0" fill="none" stroke-width="3" marker-mid="url(#planche-sens)"/></g>', boite: [-22, -8, 22, 8]
    },
    {
      titre: 'Sous tension, sans courant', sous: 'orange foncé, tirets : danger',
      dessin: '<g class="schema couleur"><polyline class="tension" points="-20,0 20,0" fill="none" stroke-width="1.6" stroke-dasharray="3 3"/></g>', boite: [-22, -8, 22, 8]
    }
  ]
};

function demonstrations(famille, n) {
  return (DEMOS[famille] ?? []).map((c, k) => ({ f: y => cellule((n + k) % COLONNES, y, c.dessin, c.boite, c.titre, c.sous, false) }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const svg = planche();
  fs.mkdirSync(path.join(RACINE, path.dirname(FICHIER)), { recursive: true });
  fs.writeFileSync(path.join(RACINE, FICHIER), svg);
  console.log(`${FICHIER} : ${SYMBOLES.length} symboles.`);
  const i = process.argv.indexOf('--png');
  if (i > 0) {
    const { createRequire } = await import('node:module');
    const { chromium } = createRequire(import.meta.url)('playwright');
    const navigateur = await chromium.launch();
    const [, , l, h] = svg.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
    const page = await navigateur.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: 2 });
    await page.setContent(`<!doctype html><body style="margin:0;background:#fff">${svg}</body>`);
    await page.screenshot({ path: process.argv[i + 1], fullPage: true });
    await navigateur.close();
    console.log(`Capture : ${process.argv[i + 1]}`);
  }
}
