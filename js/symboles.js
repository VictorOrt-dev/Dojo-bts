// Bibliothèque de symboles des schémas électriques (lot 5 · 5.1). Logique pure : des chaînes SVG, ni DOM ni stockage.
// Symboles IEC 60617, repérage IEC 81346-2 et usage français, conventions du schéma développé (IEC 61082-1) :
// circuits de puissance et de commande verticaux, colonnes numérotées, renvois, bornes repérées.
// Charte propre aux schémas (hors charte « Étincelle ») : noir sur blanc, traits nets, aucune décoration.
// La couleur ne sert qu'à l'interaction : elle n'apparaît que sous la classe « couleur » de la racine du schéma ;
// sans elle, l'élément actif se reconnaît à son trait épaissi. Deux couleurs : le bleu (élément actif, courant qui
// circule) et l'orange foncé, en tirets, pour un conducteur sous tension sans courant (décision du porteur, 2026-12-22).
// Contenu technique « en relecture » : non validé par un formateur (points douteux : champ `doute`).

/** Pas de la grille : toutes les bornes tombent dessus (un symbole se raccorde sans ajustement). */
export const PAS = 10;
/** Écart entre deux pôles d'un appareil multipolaire (deux pas). */
export const ECART_POLES = 20;
/** Épaisseur du trait des symboles ; l'élément actif sans couleur passe à TRAIT_ACTIF. */
export const TRAIT = 1.5;
export const TRAIT_ACTIF = 3;
/** Couleur de l'interaction (bleu : distinct du noir et du rouge, lisible des daltoniens) : élément actif, courant. */
export const COULEUR_INTERACTION = '#0057B8';
/** Sous tension sans courant (orange foncé, toujours en tirets : se distingue du courant sans la couleur ; contraste
 * 5,2:1 sur le fond blanc). « Pas de courant » ne veut pas dire « pas de danger ». */
export const COULEUR_TENSION = '#C2410C';
export const POLICE = 'Arial, Helvetica, sans-serif';

/** Feuille de style des schémas : noir sur blanc ; couleur seulement sous `.couleur` (désactivable). */
export const STYLE = [
  `.schema{background:#fff}`,
  `.schema .sym{stroke:#000}`,
  `.schema .sym.actif{stroke-width:${TRAIT_ACTIF}}`,
  `.schema.couleur .sym.actif{stroke:${COULEUR_INTERACTION}}`,
  `.schema.couleur .sym.actif text{fill:${COULEUR_INTERACTION}}`,
  // Le PE d'un moteur en marche ne porte aucun courant : jamais mis en évidence avec lui.
  `.schema .sym.actif path.pe{stroke:#000;stroke-width:${TRAIT}}`,
  `.schema .sym.actif text.pe{fill:#000}`
].join('\n');

const n = v => +v.toFixed(2);
const L = (x1, y1, x2, y2) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
const P = (d, attr = '') => `<path d="${d}"${attr}/>`;
const TIRETS = ' stroke-dasharray="3 2" stroke-width="1"';
const PLEIN = ' fill="#000" stroke="none"';

/** Échappe un texte inséré dans le SVG (repères et marquages viennent des données). */
export function xml(texte) {
  return String(texte ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

/** Texte noir, sans trait. `ancre` : start, middle ou end. */
export function texte(x, y, contenu, { taille = 6, ancre = 'start', gras = false } = {}) {
  return `<text x="${n(x)}" y="${n(y)}" font-size="${taille}" text-anchor="${ancre}"${gras ? ' font-weight="700"' : ''} fill="#000" stroke="none">${xml(contenu)}</text>`;
}

// ---------- Pièces communes d'un pôle vertical (bornes en y = 0 et y = 40) ----------
// Contact fixe en haut (0 → 14), contact mobile pivotant en bas (26 → 40), comme les symboles déjà publiés (img/reco).

const fixes = dx => L(dx, 0, dx, 14) + L(dx, 26, dx, 40);
const lameNO = dx => L(dx, 26, dx - 9, 12);
const lameNF = dx => L(dx, 14, dx + 6, 14) + L(dx, 26, dx + 8, 11);
const MILIEU_NO = { x: -4.5, y: 19 };
// État travail (logique câblée) : lame NO posée sur le contact fixe, lame NF écartée, inverseur basculé vers 14.
const lameNOFermee = dx => L(dx, 26, dx - 5, 14) + L(dx - 6, 14, dx, 14);
const LAME_NF_OUVERTE = L(0, 26, 10, 17);
const INVERSEUR_REPOS = L(0, 14, 6, 14) + L(0, 26, 8, 11);
const INVERSEUR_TRAVAIL = L(0, 14, 6, 14) + L(0, 26, -9, 13);
const MILIEU_NF = { x: 4, y: 18.5 };

// Qualificatifs de fonction posés sur le contact fixe (IEC 60617, appareillage de connexion).
const QUALIF = {
  contacteur: dx => P(`M${dx} 8a3 3 0 0 1 0 6`),
  disjoncteur: dx => L(dx - 3, 11, dx + 3, 17) + L(dx + 3, 11, dx - 3, 17),
  sectionneur: dx => L(dx - 4, 14, dx + 4, 14)
};

// Organes de commande, au bout de la liaison mécanique (tirets), centrés en (x, y).
const ORGANE = {
  poussoir: (x, y) => P(`M${x + 4} ${y - 5}H${x}V${y + 5}H${x + 4}`),
  coupDePoing: (x, y) => P(`M${x} ${y - 6}A6 6 0 0 0 ${x} ${y + 6}Z`),
  rotation: (x, y) => P(`M${x} ${y + 5}H${x + 3}V${y - 5}H${x + 6}`),
  thermique: (x, y) => P(`M${x - 4} ${y + 3}H${x - 1}V${y - 3}H${x + 3}V${y + 3}H${x + 6}`)
};

/** Liaison mécanique en tirets entre (x1, y) et (x2, y). */
const liaison = (x1, x2, y) => P(`M${n(x1)} ${n(y)}H${n(x2)}`, TIRETS);

/** Ouverture positive (IEC 60947-5-1) : flèche dans un cercle, posée sur la liaison. */
const ouverturePositive = (x, y) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#fff"/>` + P(`M${x - 2.5} ${y + 2.5}L${x + 2.5} ${y - 2.5}M${x + 2.5} ${y - 2.5}h-2.5M${x + 2.5} ${y - 2.5}v2.5`, ' stroke-width="1"');

/** Parachute (temporisation) accroché à la lame en (mx, my). `cote` : -1 à gauche, +1 à droite. */
function parachute(mx, my, cote) {
  const cx = mx + 9 * cote;
  return L(mx, my, cx, my - 5) + L(mx, my, cx, my + 5) + P(`M${n(cx)} ${n(my - 5)}A5 5 0 0 ${cote < 0 ? 0 : 1} ${n(cx)} ${n(my + 5)}`);
}

/** Point d'un cercle (centre cx, cy, rayon r) dans la direction du point (x, y). */
function versCercle(x, y, cx, cy, r) {
  const d = Math.hypot(x - cx, y - cy);
  return { x: cx + (r * (x - cx)) / d, y: cy + (r * (y - cy)) / d };
}

/** Moteur triphasé : cercle de centre (20, cy), départs U1 V1 W1 en haut, PE à droite, fins U2 V2 W2 en bas si `six`. */
function moteur(cy, six) {
  const haut = [0, 40].map(x => { const p = versCercle(x, 14, 20, cy, 20); return P(`M${x} 0V14L${n(p.x)} ${n(p.y)}`); }).join('');
  const bas = six ? [0, 40].map(x => { const p = versCercle(x, 66, 20, cy, 20); return P(`M${x} 80V66L${n(p.x)} ${n(p.y)}`); }).join('') + L(20, cy + 20, 20, 80) : '';
  return `<circle cx="20" cy="${cy}" r="20"/>` + L(20, 0, 20, cy - 20) + haut + bas + P(`M60 0V${cy}H40`, ' class="pe"') +
    texte(20, cy + 1, 'M', { taille: 12, ancre: 'middle' }) + texte(20, cy + 12, '3~', { taille: 8, ancre: 'middle' });
}

/** Bornes d'un appareil multipolaire : pôle i en x = i·ECART_POLES, marquages 1-2, 3-4, 5-6. */
const bornesPoles = poles => Array.from({ length: poles }, (_, i) => [
  { id: String(2 * i + 1), x: i * ECART_POLES, y: 0 },
  { id: String(2 * i + 2), x: i * ECART_POLES, y: 40 }
]).flat();

const pour = (poles, f) => Array.from({ length: poles }, (_, i) => f(i * ECART_POLES)).join('');

/** Pôles de puissance : contact NO + qualificatif, liaison mécanique si plusieurs pôles. */
function polesPuissance(qualif, poles) {
  return pour(poles, dx => fixes(dx) + lameNO(dx) + QUALIF[qualif](dx)) +
    (poles > 1 ? liaison(MILIEU_NO.x, (poles - 1) * ECART_POLES + MILIEU_NO.x, MILIEU_NO.y) : '');
}

// Extrémité droite de chaque organe placé en x = -18 : la liaison mécanique part de là.
const BOUT_ORGANE = { poussoir: -14, rotation: -12, thermique: -12 };

/** Contact auxiliaire NO ou NF commandé par un organe placé à gauche (x = -18). */
function contactCommande(type, organe) {
  const m = type === 'NO' ? MILIEU_NO : MILIEU_NF;
  return fixes(0) + (type === 'NO' ? lameNO(0) : lameNF(0)) + liaison(BOUT_ORGANE[organe], m.x, m.y) + ORGANE[organe](-18, m.y);
}

// ---------- Catalogue ----------
// repere.fr : lettre d'usage français ; repere.iec : code IEC 81346-2 (classe + sous-classe), sans le tiret de
// préfixe qu'on écrit devant le repère (-QA1). Pour un contact, le repère est celui de l'appareil qui le porte.
// bornes : points de raccordement (sur la grille) ; leur id est le marquage normalisé (IEC 60445, IEC 60947), imprimé
// sauf `sansMarquage` (pas de marquage normalisé : l'id sert seulement à raccorder).
// boite : [xmin, ymin, xmax, ymax] du dessin, pour la mise en page. doute : point à faire vérifier.

/** @typedef {{ id: string, x: number, y: number }} Borne */
/** @typedef {{ id: string, nom: string, famille: string, repere: { fr: string, iec: string }, poles?: number,
 *   bornes: (poles: number) => Borne[], trace: (poles: number) => string, boite: (poles: number) => number[],
 *   note?: string, doute?: string, sansMarquage?: boolean }} Symbole */

const B2 = (a, b, h = 40) => () => [{ id: a, x: 0, y: 0 }, { id: b, x: 0, y: h }];
// Tore différentiel sous le contact (unifilaire), relié à la lame par la liaison mécanique.
const TORE = `<ellipse cx="0" cy="44" rx="8" ry="3.5"/>` + P(`M-8 44H-14V${MILIEU_NO.y}H${MILIEU_NO.x}`, TIRETS);
const unPole = boite => () => boite;
const multi = (gauche, droite = 7) => poles => [gauche, 0, (poles - 1) * ECART_POLES + droite, 40];

/** @type {Symbole[]} */
export const SYMBOLES = [
  // ----- Puissance -----
  {
    id: 'fusible', nom: 'Fusible', famille: 'puissance', repere: { fr: 'F (FU)', iec: 'FA' }, poles: 3, sansMarquage: true,
    bornes: bornesPoles, boite: multi(-4, 4),
    trace: poles => pour(poles, dx => L(dx, 0, dx, 40) + `<rect x="${dx - 3}" y="8" width="6" height="24"/>`)
  },
  {
    id: 'sectionneur-fusible', nom: 'Sectionneur porte-fusibles', famille: 'puissance', repere: { fr: 'Q', iec: 'QB' }, poles: 3,
    bornes: bornesPoles, boite: multi(-12, 5),
    trace: (poles, ferme = false) => {
      // Lame du sectionneur portant la cartouche : pivot (0, 32), extrémité (-10, 10) ouvert, (0, 8) fermé.
      const [ex, ey] = ferme ? [0, 8] : [-10, 10], d = Math.hypot(ex, ey - 32), ux = ex / d, uy = (ey - 32) / d;
      const pt = (dx, s, k) => `${n(dx + ux * s - uy * k)} ${n(32 + uy * s + ux * k)}`;
      return pour(poles, dx => L(dx, 0, dx, 8) + L(dx - 4, 8, dx + 4, 8) + L(dx, 32, dx, 40) + L(dx, 32, dx + ex, ey) +
        P(`M${pt(dx, 5, 3)}L${pt(dx, 19, 3)}L${pt(dx, 19, -3)}L${pt(dx, 5, -3)}Z`)) +
        (poles > 1 ? liaison(ex / 2, (poles - 1) * ECART_POLES + ex / 2, 21) : '');
    }
  },
  {
    id: 'sectionneur', nom: 'Sectionneur', famille: 'puissance', repere: { fr: 'Q', iec: 'QB' }, poles: 3,
    bornes: bornesPoles, boite: multi(-9, 4), trace: poles => polesPuissance('sectionneur', poles)
  },
  {
    id: 'disjoncteur', nom: 'Disjoncteur', famille: 'puissance', repere: { fr: 'Q (QF)', iec: 'QA' }, poles: 3,
    bornes: bornesPoles, boite: multi(-9, 4), trace: poles => polesPuissance('disjoncteur', poles)
  },
  {
    id: 'disjoncteur-moteur', nom: 'Disjoncteur-moteur magnéto-thermique', famille: 'puissance', repere: { fr: 'Q (QM)', iec: 'QA' }, poles: 3,
    bornes: bornesPoles, boite: multi(-34, 4),
    trace: poles => polesPuissance('disjoncteur', poles) + liaison(-22, MILIEU_NO.x, MILIEU_NO.y) +
      `<rect x="-34" y="4" width="12" height="10"/>` + texte(-28, 11.5, 'I>', { taille: 6, ancre: 'middle' }) +
      `<rect x="-34" y="24" width="12" height="10"/>` + ORGANE.thermique(-29, 29) +
      P('M-22 9H-18V29H-22', TIRETS),
    doute: 'Déclencheurs thermique et magnétique dessinés à gauche, reliés par la liaison mécanique : vérifier la forme attendue par le référentiel (souvent un seul symbole constructeur).'
  },
  {
    id: 'contacteur', nom: 'Contacteur (pôles principaux)', famille: 'puissance', repere: { fr: 'KM', iec: 'QA' }, poles: 3,
    bornes: bornesPoles, boite: multi(-9, 4), trace: poles => polesPuissance('contacteur', poles)
  },
  {
    id: 'interrupteur-differentiel', nom: 'Interrupteur différentiel', famille: 'puissance', repere: { fr: 'Q (ID)', iec: 'FB' }, sansMarquage: true,
    bornes: () => [{ id: '1', x: 0, y: 0 }, { id: '2', x: 0, y: 60 }, { id: 'N1', x: 20, y: 0 }, { id: 'N2', x: 20, y: 60 }],
    boite: unPole([-9, 0, 34, 60]),
    trace: () => pour(2, dx => L(dx, 0, dx, 14) + lameNO(dx) + L(dx, 26, dx, 60)) +
      `<ellipse cx="10" cy="44" rx="17" ry="5"/>` + P(`M27 44H32V19H${MILIEU_NO.x}`, TIRETS),
    note: 'Phase et neutre traversent le tore, qui commande l’ouverture des pôles. Pôle neutre marqué N sur l’appareil.',
    doute: 'Code IEC 81346-2 du différentiel (classe F, -FB ?) et marquage des pôles (1-2 et N-N) : à vérifier.'
  },
  {
    id: 'relais-thermique', nom: 'Relais thermique (éléments)', famille: 'puissance', repere: { fr: 'F (FR)', iec: 'FA' }, poles: 3,
    bornes: bornesPoles, boite: multi(-7, 7),
    trace: poles => `<rect x="-7" y="10" width="${(poles - 1) * ECART_POLES + 14}" height="20"/>` +
      pour(poles, dx => P(`M${dx} 0V14H${dx + 4}V26H${dx}V40`)),
    doute: 'Code IEC 81346 du relais thermique : -FA ou -BB selon les référentiels (déjà signalé dans la fiche du relais thermique).'
  },
  {
    id: 'moteur-triphase', nom: 'Moteur asynchrone triphasé', famille: 'puissance', repere: { fr: 'M', iec: 'MA' },
    bornes: () => [{ id: 'U1', x: 0, y: 0 }, { id: 'V1', x: 20, y: 0 }, { id: 'W1', x: 40, y: 0 }, { id: 'PE', x: 60, y: 0 }],
    boite: unPole([-2, 0, 62, 56]),
    trace: () => moteur(36, false)
  },
  {
    id: 'moteur-6-bornes', nom: 'Moteur triphasé à 6 bornes (étoile-triangle)', famille: 'puissance', repere: { fr: 'M', iec: 'MA' },
    bornes: () => [{ id: 'U1', x: 0, y: 0 }, { id: 'V1', x: 20, y: 0 }, { id: 'W1', x: 40, y: 0 }, { id: 'PE', x: 60, y: 0 },
      { id: 'U2', x: 0, y: 80 }, { id: 'V2', x: 20, y: 80 }, { id: 'W2', x: 40, y: 80 }],
    boite: unPole([-2, 0, 62, 80]),
    trace: () => moteur(40, true),
    note: 'Début des enroulements U1, V1, W1 ; fins U2, V2, W2 (sur la plaque à bornes, W2 U2 V2 sont décalés sous U1 V1 W1 pour les barrettes).',
    doute: 'Marquage des bornes du moteur (IEC 60034-8) et disposition des fins d’enroulements sur le schéma : à vérifier.'
  },
  {
    id: 'transformateur', nom: 'Transformateur monophasé (commande)', famille: 'puissance', repere: { fr: 'T', iec: 'TA' }, sansMarquage: true,
    bornes: () => [{ id: 'P1', x: 0, y: 0 }, { id: 'P2', x: 20, y: 0 }, { id: 'S1', x: 0, y: 60 }, { id: 'S2', x: 20, y: 60 }],
    boite: unPole([-1, 0, 21, 60]),
    trace: () => {
      const p1 = versCercle(0, 10, 10, 23, 10), p2 = versCercle(20, 10, 10, 23, 10);
      const s1 = versCercle(0, 50, 10, 37, 10), s2 = versCercle(20, 50, 10, 37, 10);
      return `<circle cx="10" cy="23" r="10"/><circle cx="10" cy="37" r="10"/>` +
        P(`M0 0V10L${n(p1.x)} ${n(p1.y)}`) + P(`M20 0V10L${n(p2.x)} ${n(p2.y)}`) +
        P(`M0 60V50L${n(s1.x)} ${n(s1.y)}`) + P(`M20 60V50L${n(s2.x)} ${n(s2.y)}`);
    },
    note: 'Bornes marquées par le constructeur (ex. 0-230-400 au primaire, 0-24 au secondaire) : rien d’imprimé ici. P1/P2 et S1/S2 sont le marquage d’un transformateur de courant, pas d’un transformateur de commande.'
  },

  // ----- Commande -----
  {
    id: 'contact-no', nom: 'Contact à fermeture (NO)', famille: 'commande', repere: { fr: 'KM, KA', iec: 'QA, KF' }, note: 'Repère de l’appareil qui porte le contact (aussi le contact de précoupure d’un sectionneur ou le contact auxiliaire d’un disjoncteur-moteur, repère Q).',
    bornes: B2('13', '14'), boite: unPole([-9, 0, 2, 40]), trace: () => fixes(0) + lameNO(0)
  },
  {
    id: 'contact-no-43', nom: 'Second contact à fermeture (NO, 43-44)', famille: 'commande', repere: { fr: 'KM, KA', iec: 'QA, KF' },
    note: 'Même dessin que le contact à fermeture, marqué 43-44 : le premier chiffre est le rang du contact sur l’appareil (ici le quatrième) ; un autre contact à fermeture peut être 23-24, 33-34 ou 53-54 selon l’appareil.',
    bornes: B2('43', '44'), boite: unPole([-9, 0, 2, 40]), trace: () => fixes(0) + lameNO(0)
  },
  {
    id: 'contact-nf', nom: 'Contact à ouverture (NF)', famille: 'commande', repere: { fr: 'KM, KA', iec: 'QA, KF' }, note: 'Repère de l’appareil qui porte le contact.',
    bornes: B2('21', '22'), boite: unPole([-1, 0, 8, 40]), trace: () => fixes(0) + lameNF(0)
  },
  {
    id: 'inverseur', nom: 'Contact inverseur', famille: 'commande', repere: { fr: 'KA', iec: 'KF' }, note: 'Repère de l’appareil qui porte le contact.',
    bornes: () => [{ id: '14', x: -10, y: 0 }, { id: '12', x: 0, y: 0 }, { id: '11', x: 0, y: 40 }],
    boite: unPole([-10, 0, 8, 40]),
    trace: () => L(-10, 0, -10, 12) + L(0, 0, 0, 14) + lameNF(0) + L(0, 26, 0, 40)
  },
  {
    id: 'no-temporise-travail', nom: 'Contact NO temporisé à la fermeture (travail)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('67', '68'), boite: unPole([-19, 0, 2, 40]),
    trace: () => fixes(0) + lameNO(0) + parachute(MILIEU_NO.x, MILIEU_NO.y, -1),
    doute: 'Sens du parachute : retard au mouvement de fermeture, l’arc derrière le mouvement (à gauche). Marquage 67-68 d’un bloc temporisé ; un temporisateur électronique utilise souvent 15-16-18 : à vérifier selon l’appareil.'
  },
  {
    id: 'no-temporise-repos', nom: 'Contact NO temporisé à l’ouverture (repos)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('67', '68'), boite: unPole([-9, 0, 10, 40]),
    trace: () => fixes(0) + lameNO(0) + parachute(MILIEU_NO.x, MILIEU_NO.y, 1),
    doute: 'Sens du parachute : retard au mouvement d’ouverture, l’arc derrière le mouvement (à droite).'
  },
  {
    id: 'nf-temporise-travail', nom: 'Contact NF temporisé à l’ouverture (travail)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('55', '56'), boite: unPole([-10, 0, 8, 40]),
    trace: () => fixes(0) + lameNF(0) + parachute(MILIEU_NF.x, MILIEU_NF.y, -1),
    doute: 'Sens du parachute : la lame s’ouvre vers la droite (LAME_NF_OUVERTE), l’arc derrière le mouvement (à gauche), comme le 67-68 du même bloc. Marquage 55-56 du bloc temporisé, à vérifier selon l’appareil.'
  },
  {
    id: 'nf-temporise-repos', nom: 'Contact NF temporisé à la fermeture (repos)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('55', '56'), boite: unPole([-1, 0, 18, 40]),
    trace: () => fixes(0) + lameNF(0) + parachute(MILIEU_NF.x, MILIEU_NF.y, 1),
    doute: 'Sens du parachute : la lame revient vers la gauche, l’arc derrière le mouvement (à droite).'
  },
  {
    id: 'bp-marche', nom: 'Bouton-poussoir à fermeture (marche)', famille: 'commande', repere: { fr: 'S', iec: 'SF' },
    bornes: B2('13', '14'), boite: unPole([-18, 0, 2, 40]), trace: () => contactCommande('NO', 'poussoir')
  },
  {
    id: 'bp-arret', nom: 'Bouton-poussoir à ouverture (arrêt)', famille: 'commande', repere: { fr: 'S', iec: 'SF' },
    bornes: B2('11', '12'), boite: unPole([-18, 0, 8, 40]), trace: () => contactCommande('NF', 'poussoir')
  },
  {
    id: 'arret-urgence', nom: 'Arrêt d’urgence (coup de poing)', note: 'Contact NF à ouverture positive : flèche dans un cercle. À accrochage : il reste enfoncé jusqu’au déverrouillage volontaire, ce n’est pas un poussoir fugitif.', famille: 'commande', repere: { fr: 'S (AU)', iec: 'SF' },
    bornes: B2('11', '12'), boite: unPole([-24, 0, 8, 40]),
    trace: () => fixes(0) + lameNF(0) + liaison(-18, MILIEU_NF.x, MILIEU_NF.y) + ORGANE.coupDePoing(-18, MILIEU_NF.y) + ouverturePositive(-7, MILIEU_NF.y),
    doute: 'Accrochage (maintien enfoncé) non représenté : vérifier si le référentiel l’exige sur le symbole.'
  },
  {
    id: 'commutateur', nom: 'Commutateur à commande par rotation', famille: 'commande', repere: { fr: 'S', iec: 'SF' },
    bornes: B2('13', '14'), boite: unPole([-18, 0, 2, 40]), trace: () => contactCommande('NO', 'rotation'),
    doute: 'Forme de l’organe « commande par rotation » et code -SF pour un commutateur : à vérifier.'
  },
  {
    id: 'contact-thermique', nom: 'Contact NF du relais thermique', famille: 'commande', repere: { fr: 'F (FR)', iec: 'FA' },
    bornes: B2('95', '96'), boite: unPole([-22, 0, 8, 40]), trace: () => contactCommande('NF', 'thermique'),
    doute: 'Code IEC 81346 : -FA ou -BB selon les référentiels.'
  },
  {
    id: 'bobine', nom: 'Bobine de contacteur ou de relais', famille: 'commande', repere: { fr: 'KM, KA', iec: 'QA, KF' },
    bornes: B2('A1', 'A2'), boite: unPole([-10, 0, 10, 40]),
    trace: () => L(0, 0, 0, 15) + `<rect x="-10" y="15" width="20" height="10"/>` + L(0, 25, 0, 40)
  },
  {
    id: 'bobine-travail', nom: 'Bobine temporisée à l’appel (travail)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('A1', 'A2'), boite: unPole([-20, 0, 10, 40]),
    trace: () => L(0, 0, 0, 15) + `<rect x="-10" y="15" width="20" height="10"/><rect x="-20" y="15" width="10" height="10"/>` +
      L(-20, 15, -10, 25) + L(-10, 15, -20, 25) + L(0, 25, 0, 40),
    doute: 'Case accolée avec une croix = retard à l’appel (et case noircie = retard à la chute) : à vérifier.'
  },
  {
    id: 'bobine-repos', nom: 'Bobine temporisée à la chute (repos)', famille: 'commande', repere: { fr: 'KA (KT)', iec: 'KF' },
    bornes: B2('A1', 'A2'), boite: unPole([-20, 0, 10, 40]),
    trace: () => L(0, 0, 0, 15) + `<rect x="-10" y="15" width="20" height="10"/><rect x="-20" y="15" width="10" height="10" fill="#000"/>` + L(0, 25, 0, 40),
    doute: 'Voir la bobine temporisée à l’appel.'
  },
  {
    id: 'voyant', nom: 'Voyant lumineux', famille: 'commande', repere: { fr: 'H', iec: 'PF' },
    bornes: B2('X1', 'X2'), boite: unPole([-8, 0, 8, 40]),
    trace: () => L(0, 0, 0, 12) + `<circle cx="0" cy="20" r="8"/>` + L(-5.66, 14.34, 5.66, 25.66) + L(5.66, 14.34, -5.66, 25.66) + L(0, 28, 0, 40)
  },
  {
    id: 'lampe', nom: 'Lampe d’éclairage', famille: 'commande', repere: { fr: 'E', iec: 'EA' }, sansMarquage: true,
    bornes: B2('1', '2'), boite: unPole([-8, 0, 8, 40]),
    trace: () => L(0, 0, 0, 12) + `<circle cx="0" cy="20" r="8"/>` + L(-5.66, 14.34, 5.66, 25.66) + L(5.66, 14.34, -5.66, 25.66) + L(0, 28, 0, 40),
    note: 'Même symbole que le voyant (IEC 60617) : c’est le repère qui distingue la fonction.',
    doute: 'Code IEC 81346 -EA (éclairage) : à vérifier.'
  },
  {
    id: 'resistance', nom: 'Résistance', famille: 'commande', repere: { fr: 'R', iec: 'RA' }, sansMarquage: true,
    bornes: B2('1', '2'), boite: unPole([-4, 0, 4, 40]),
    trace: () => L(0, 0, 0, 10) + `<rect x="-4" y="10" width="8" height="20"/>` + L(0, 30, 0, 40)
  },
  {
    id: 'diode', nom: 'Diode', famille: 'commande', repere: { fr: 'V', iec: 'RA' }, sansMarquage: true,
    bornes: B2('A', 'K'), boite: unPole([-6, 0, 6, 40]),
    trace: () => L(0, 0, 0, 14) + P('M-6 14H6L0 24Z') + L(-6, 24, 6, 24) + L(0, 24, 0, 40),
    note: 'Sens passant de haut en bas (anode en haut, cathode au trait).',
    doute: 'Code IEC 81346 de la diode (-RA) : à vérifier.'
  },

  // ----- Bâtiment : schémas architecturaux (plan) -----
  // Une seule borne, en (0, 0) : l'arrivée de la canalisation. Cercles remplis de blanc : la canalisation qui arrive au
  // centre passe dessous. Sur un plan, l'appareil se repère par son circuit, pas
  // par une lettre : pas de repère. Prise et interrupteur reprennent les symboles déjà publiés (img/reco).
  {
    id: 'prise-2pt-plan', nom: 'Prise de courant 2P+T (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-12, -25, 12, 0]),
    trace: () => L(0, 0, 0, -10) + L(-12, -10, 12, -10) + P('M-10 -10A10 10 0 0 1 10 -10') + L(0, -20, 0, -25),
    doute: 'Forme française (trait de terre au sommet), reprise de sym-prise : l’IEC 60617 dessine peut-être le contact de protection autrement (trait parallèle au diamètre). À vérifier.'
  },
  {
    id: 'interrupteur-plan', nom: 'Interrupteur simple allumage (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-3, -15, 19, 3]),
    trace: () => `<circle cx="0" cy="0" r="3" fill="#fff"/>` + L(2.12, -2.12, 15, -15) + L(15, -15, 18.5, -11.5),
    doute: 'Repris de sym-interrupteur (« symbole à relire » dans le mode Schéma) : à vérifier dans IEC 60617.'
  },
  {
    id: 'va-et-vient-plan', nom: 'Interrupteur va-et-vient (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-19, -15, 19, 15]),
    trace: () => `<circle cx="0" cy="0" r="3" fill="#fff"/>` + L(2.12, -2.12, 15, -15) + L(15, -15, 18.5, -11.5) + L(-2.12, 2.12, -15, 15) + L(-15, 15, -18.5, 11.5),
    doute: 'De mémoire : trait traversant le cercle, un crochet à chaque bout. À vérifier dans IEC 60617.'
  },
  {
    id: 'bp-plan', nom: 'Bouton-poussoir (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-4, -4, 4, 4]),
    trace: () => `<circle cx="0" cy="0" r="4" fill="#fff"/><circle cx="0" cy="0" r="1.6"/>`,
    doute: 'De mémoire : cercle et petit cercle concentrique. À vérifier dans IEC 60617.'
  },
  {
    id: 'point-lumineux-plan', nom: 'Point lumineux (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-6, -6, 6, 6]),
    trace: () => `<circle cx="0" cy="0" r="6" fill="#fff"/>` + L(-4.24, -4.24, 4.24, 4.24) + L(4.24, -4.24, -4.24, 4.24),
    note: 'Symbole général de la lampe, comme la question « point lumineux » déjà publiée.',
    doute: 'Sur un plan, l’usage français dessine souvent une simple croix pour le point de centre (DCL) : à vérifier.'
  },
  {
    id: 'tableau-plan', nom: 'Tableau de répartition (plan)', famille: 'architecture', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'C', x: 0, y: 0 }], boite: unPole([-14, -12, 14, 0]),
    trace: () => `<rect x="-14" y="-12" width="28" height="12"/>`,
    note: 'Rectangle d’appareil, désignation écrite par le schéma (TD, TGBT).',
    doute: 'Symbole exact du tableau sur un plan (rectangle en partie noirci ou hachuré ?) non retenu faute de source : à vérifier.'
  },

  // ----- Bâtiment : tableau en unifilaire -----
  // Un seul trait pour tous les conducteurs du circuit ; leur nombre se note avec des traits obliques (traits()).
  {
    id: 'disjoncteur-branchement', nom: 'Disjoncteur de branchement (AGCP)', famille: 'unifilaire', repere: { fr: 'AGCP', iec: 'QA' }, sansMarquage: true,
    bornes: B2('1', '2', 60), boite: unPole([-14, 0, 9, 60]),
    trace: () => L(0, 0, 0, 14) + lameNO(0) + QUALIF.disjoncteur(0) + L(0, 26, 0, 60) + TORE,
    note: 'Appareil général de commande et de protection, différentiel en schéma TT ; sensibilité et calibre écrits à côté. Son différentiel (souvent 500 mA, sélectif) ne protège pas les personnes : il ne remplace pas les 30 mA. Appareil du distributeur : on peut l’ouvrir pour couper toute l’installation, mais ce n’est pas une consignation (il peut être réenclenché) ; son réglage est plombé : on ne le modifie jamais.',
    doute: 'Dessin du disjoncteur différentiel (croix et tore) de mémoire. Sensibilité usuelle (500 mA, sélectif) non imprimée : à vérifier.'
  },
  {
    id: 'id-30ma-ac', nom: 'Interrupteur différentiel 30 mA type AC', famille: 'unifilaire', repere: { fr: 'Q (ID)', iec: 'FB' }, sansMarquage: true,
    bornes: B2('1', '2', 60), boite: unPole([-14, 0, 30, 60]),
    trace: () => L(0, 0, 0, 14) + lameNO(0) + L(0, 26, 0, 60) + TORE + texte(11, 42, 'IΔn 30 mA') + texte(11, 50, 'type AC'),
    note: 'Ne protège pas contre les surintensités (pas de croix) : protégé en amont, selon la coordination donnée par le fabricant. Type AC : fuites alternatives sinusoïdales seulement ; type A : aussi les fuites redressées (continu pulsé). Logement (NF C 15-100-10) : au moins un type A pour la plaque de cuisson, le lave-linge et la recharge de véhicule électrique ; type AC admis pour l’éclairage et les prises.',
    doute: 'Même dessin que l’interrupteur différentiel (tore). Le type est écrit en lettres : les pictogrammes de marquage (IEC 61008-1) ne sont pas dessinés. Code -FB à vérifier.'
  },
  {
    id: 'id-30ma-a', nom: 'Interrupteur différentiel 30 mA type A', famille: 'unifilaire', repere: { fr: 'Q (ID)', iec: 'FB' }, sansMarquage: true,
    bornes: B2('1', '2', 60), boite: unPole([-14, 0, 30, 60]),
    trace: () => L(0, 0, 0, 14) + lameNO(0) + L(0, 26, 0, 60) + TORE + texte(11, 42, 'IΔn 30 mA') + texte(11, 50, 'type A'),
    note: 'Ne protège pas contre les surintensités (pas de croix) : protégé en amont, selon la coordination donnée par le fabricant. Type AC : fuites alternatives sinusoïdales seulement ; type A : aussi les fuites redressées (continu pulsé). Logement (NF C 15-100-10) : au moins un type A pour la plaque de cuisson, le lave-linge et la recharge de véhicule électrique ; type AC admis pour l’éclairage et les prises.',
    doute: 'Même dessin et même doute que l’interrupteur différentiel type AC.'
  },
  {
    id: 'disjoncteur-divisionnaire', nom: 'Disjoncteur divisionnaire phase + neutre', famille: 'unifilaire', repere: { fr: 'Q', iec: 'QA' }, sansMarquage: true,
    bornes: B2('1', '2'), boite: unPole([-9, 0, 20, 40]),
    trace: () => polesPuissance('disjoncteur', 1) + traits({ x: 0, y: 33, n: 2 }) + texte(6, 23, 'Ph+N'),
    note: 'Deux traits obliques : deux conducteurs, phase et neutre ; seule la phase est protégée, mais le neutre est coupé en même temps qu’elle. Calibre écrit à côté. La canalisation en aval porte aussi le PE (trois traits).',
    doute: 'Notation « Ph+N » et deux traits sur le symbole : usage français de mémoire, à vérifier.'
  },
  {
    id: 'telerupteur', nom: 'Télérupteur', famille: 'unifilaire', repere: { fr: 'KL (TL)', iec: 'QA' }, sansMarquage: true,
    bornes: () => [{ id: 'A1', x: -30, y: 0 }, { id: 'A2', x: -30, y: 40 }, { id: '1', x: 0, y: 0 }, { id: '2', x: 0, y: 40 }],
    boite: unPole([-40, 0, 2, 40]),
    trace: () => L(-30, 0, -30, 15) + `<rect x="-40" y="15" width="20" height="10"/>` + L(-30, 25, -30, 40) + liaison(-20, MILIEU_NO.x, MILIEU_NO.y) + fixes(0) + lameNO(0),
    note: 'Bobine (commandée par les poussoirs) et contact de puissance.',
    doute: 'Bobine générale : le qualificatif IEC 60617 du relais à impulsion n’est pas dessiné (forme non vérifiée). Repère KL ou TL et code -QA à vérifier.'
  },
  {
    id: 'minuterie', nom: 'Minuterie d’éclairage', famille: 'unifilaire', repere: { fr: 'KA', iec: 'KF' }, sansMarquage: true,
    bornes: () => [{ id: 'A1', x: -30, y: 0 }, { id: 'A2', x: -30, y: 40 }, { id: '1', x: 0, y: 0 }, { id: '2', x: 0, y: 40 }],
    boite: unPole([-50, 0, 11, 40]),
    trace: () => L(-30, 0, -30, 15) + `<rect x="-40" y="15" width="20" height="10"/><rect x="-50" y="15" width="10" height="10" fill="#000"/>` +
      L(-30, 25, -30, 40) + liaison(-20, MILIEU_NO.x, MILIEU_NO.y) + fixes(0) + lameNO(0) + parachute(MILIEU_NO.x, MILIEU_NO.y, 1),
    note: 'Bobine (commandée par les poussoirs) et contact de l’éclairage : le contact se ferme à l’appui et s’ouvre après la durée réglée.',
    doute: 'Dessinée en relais temporisé à la chute (bobine et contact temporisé à l’ouverture) : pas de symbole IEC 60617 propre à la minuterie vérifié. Repère et code -KF à vérifier.'
  },
  {
    id: 'contacteur-jour-nuit', nom: 'Contacteur jour/nuit (heures creuses)', famille: 'unifilaire', repere: { fr: 'KM', iec: 'QA' }, sansMarquage: true,
    bornes: () => [{ id: 'A1', x: -30, y: 0 }, { id: 'A2', x: -30, y: 40 }, { id: '1', x: 0, y: 0 }, { id: '2', x: 0, y: 40 }],
    boite: unPole([-40, 0, 4, 40]),
    trace: () => L(-30, 0, -30, 15) + `<rect x="-40" y="15" width="20" height="10"/>` + L(-30, 25, -30, 40) + liaison(-20, MILIEU_NO.x, MILIEU_NO.y) + fixes(0) + lameNO(0) + QUALIF.contacteur(0),
    note: 'Bobine commandée par le contact heures creuses du compteur.',
    doute: 'Commutateur manuel 0-1-Auto non dessiné. Dessin en unifilaire de mémoire : à vérifier.'
  },
  {
    id: 'parafoudre', nom: 'Parafoudre', famille: 'unifilaire', repere: { fr: 'F', iec: 'FC' }, sansMarquage: true,
    bornes: () => [{ id: '1', x: 0, y: 0 }, { id: 'PE', x: 0, y: 40 }], boite: unPole([-5, 0, 5, 40]),
    trace: () => L(0, 0, 0, 10) + `<rect x="-5" y="10" width="10" height="20"/>` + L(0, 13, 0, 22) + P('M-2.5 22H2.5L0 27Z', PLEIN) + L(0, 30, 0, 40),
    note: 'Protège phase et neutre par rapport à la terre (PE). Toujours associé au dispositif de déconnexion (disjoncteur ou fusible) prescrit par son fabricant ; raccordements les plus courts possible.',
    doute: 'De mémoire : rectangle et flèche vers la terre. Forme IEC 60617, code -FC, place dans le tableau et longueur maximale des raccordements (NF C 15-100) à vérifier.'
  },

  // ----- Repérage et conventions -----
  {
    id: 'borne', nom: 'Borne de bornier', famille: 'conventions', repere: { fr: 'X', iec: 'XD' },
    bornes: () => [{ id: 'X', x: 0, y: 0 }], boite: unPole([-3, -3, 3, 3]),
    trace: () => `<circle cx="0" cy="0" r="2.5" fill="#fff"/>`,
    note: 'Repérée par le bornier et le numéro : X1:3 (en IEC 81346 : -XD1:3).',
    doute: 'Code IEC 81346 du bornier (-XD) : à vérifier.'
  },
  {
    id: 'jonction', nom: 'Jonction de conducteurs', famille: 'conventions', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'J', x: 0, y: 0 }], boite: unPole([-2, -2, 2, 2]),
    trace: () => `<circle cx="0" cy="0" r="2"${PLEIN}/>`,
    note: 'Point noir = conducteurs reliés. Deux traits qui se croisent sans point ne sont pas reliés. Éviter la jonction en croix avec un point : deux T décalés.'
  },
  {
    id: 'terre', nom: 'Terre', famille: 'conventions', repere: { fr: '', iec: '' },
    bornes: () => [{ id: 'T', x: 0, y: 0 }], boite: unPole([-8, 0, 8, 20]),
    trace: () => L(0, 0, 0, 10) + L(-8, 10, 8, 10) + L(-5, 14, 5, 14) + L(-2, 18, 2, 18)
  },
  {
    id: 'terre-protection', nom: 'Terre de protection (PE)', famille: 'conventions', repere: { fr: 'PE', iec: '' },
    bornes: () => [{ id: 'PE', x: 0, y: 0 }], boite: unPole([-11, 0, 11, 26]),
    trace: () => `<circle cx="0" cy="15" r="11"/>` + L(0, 0, 0, 10) + L(-6, 10, 6, 10) + L(-4, 14, 4, 14) + L(-1.5, 18, 1.5, 18)
  }
];

const PAR_ID = new Map(SYMBOLES.map(s => [s.id, s]));
export const symbole = id => PAR_ID.get(id);
function trouver(id) {
  const s = PAR_ID.get(id);
  if (!s) throw new Error(`Symbole inconnu : ${id}`);
  return s;
}

/**
 * Dessine un symbole en (x, y), coordonnées de sa première borne.
 * @param {string} id
 * @param {{ x?: number, y?: number, repere?: string, poles?: number, marquages?: boolean, actif?: boolean, retourne?: boolean, travail?: boolean, repereADroite?: boolean }} [o]
 * travail : contacts dessinés actionnés (logique câblée) ; par défaut, au repos (convention du schéma).
 * @returns {string} un groupe SVG `<g class="sym">`, noir, sans couleur.
 */
export function dessiner(id, { x = 0, y = 0, repere = '', poles, marquages = true, actif = false, retourne = false, travail = false, repereADroite = false } = {}) {
  const s = trouver(id);
  const np = s.poles ? Math.max(1, poles ?? s.poles) : 1;
  const [xmin, ymin, xmax, ymax] = s.boite(np);
  // Retourné : symétrie haut-bas du dessin seul, autour du milieu des bornes (elles restent sur la grille) ; marquages et
  // repère recalculés pour rester lisibles. Le texte propre au dessin (Ph+N, M 3~…) sortirait en miroir : anomalies() le refuse.
  const h = axe(s, np);
  const [yhaut, ybas] = retourne ? [h - ymax, h - ymin] : [ymin, ymax];
  // Marquage sous la borne du haut, au-dessus des autres : toujours à l'intérieur du symbole.
  const placees = marquages && !s.sansMarquage && !['conventions', 'architecture'].includes(s.famille) ? bornesPlacees(s, np, 0, 0, retourne) : [];
  const haut = Math.min(...placees.map(b => b.y));
  const etiquettes = placees.map(b => texte(b.x + 2.5, b.y === haut ? b.y + 6 : b.y - 2, b.id, { taille: 5 }).replace('<text', b.id === 'PE' ? '<text class="pe"' : '<text')).join('');
  // Repère à gauche ; à droite quand la gauche est prise (liaison d'un verrouillage mécanique, par exemple).
  const nom = !repere ? '' : repereADroite ? texte(xmax + 4, (yhaut + ybas) / 2 + 3, repere, { taille: 8, gras: true }) :
    texte(xmin - 4, (yhaut + ybas) / 2 + 3, repere, { taille: 8, ancre: 'end', gras: true });
  const dessin = travail ? enTravail(s, np) : s.trace(np);
  const trace = retourne ? `<g transform="translate(0 ${n(h)}) scale(1 -1)">${dessin}</g>` : dessin;
  return `<g class="sym${actif ? ' actif' : ''}" data-symbole="${id}" transform="translate(${n(x)} ${n(y)})" fill="none" stroke="#000" stroke-width="${TRAIT}" stroke-linecap="butt" stroke-linejoin="miter">` +
    trace + etiquettes + nom + '</g>';
}

/** Dessin à l'état travail (tous les pôles, sectionneur fermé) : sans effet sur un symbole sans lame. */
function enTravail(s, np) {
  const t = s.trace(np, true);
  if (s.id === 'inverseur') return t.replace(INVERSEUR_REPOS, INVERSEUR_TRAVAIL);
  return Array.from({ length: np }, (_, i) => i * ECART_POLES).reduce((d, dx) => d.replace(lameNO(dx), lameNOFermee(dx)), t).replace(L(0, 26, 8, 11), LAME_NF_OUVERTE);
}

/** Axe du retournement haut-bas : la somme de la plus haute et de la plus basse borne (y devient axe − y). */
function axe(s, np) {
  const ys = s.bornes(np).map(b => b.y);
  return Math.min(...ys) + Math.max(...ys);
}

/** Bornes d'un symbole en (x, y), retourné haut-bas si demandé (y devient axe − y). */
function bornesPlacees(s, np, x, y, retourne) {
  const h = axe(s, np);
  return s.bornes(np).map(b => ({ ...b, x: b.x + x, y: (retourne ? h - b.y : b.y) + y }));
}

/**
 * Bornes d'un symbole placé en (x, y) : pour raccorder les conducteurs sur la grille.
 * @param {string} id
 * @param {{ x?: number, y?: number, poles?: number, retourne?: boolean }} [o]
 * @returns {Borne[]}
 */
export function bornes(id, { x = 0, y = 0, poles, retourne = false } = {}) {
  const s = trouver(id);
  return bornesPlacees(s, s.poles ? Math.max(1, poles ?? s.poles) : 1, x, y, retourne);
}

// ---------- Conventions du schéma développé (IEC 61082-1) ----------

/**
 * Nombre de conducteurs d'un trait unifilaire : un trait oblique par conducteur jusqu'à 3, au-delà un seul trait et le
 * nombre. `sens` : direction du conducteur (vertical ou horizontal).
 * @param {{ x?: number, y?: number, n: number, sens?: string }} o
 */
export function traits({ x = 0, y = 0, n: nombre, sens = 'vertical' }) {
  if (!Number.isInteger(nombre) || nombre < 1) throw new Error(`Nombre de conducteurs invalide : ${nombre}`);
  const k = nombre <= 3 ? nombre : 1;
  const v = sens === 'vertical';
  const marques = Array.from({ length: k }, (_, i) => {
    const d = (i - (k - 1) / 2) * 3;
    return v ? L(x - 4, y + d + 2, x + 4, y + d - 2) : L(x + d - 2, y + 4, x + d + 2, y - 4);
  }).join('');
  return `<g class="traits" fill="none" stroke="#000" stroke-width="1">${marques}${nombre > 3 ? texte(v ? x + 6 : x + 3, v ? y + 2 : y - 6, String(nombre), { taille: 7 }) : ''}</g>`;
}

/**
 * Renvoi : le conducteur continue ailleurs. `vers` = « folio.colonne » (ex. 2.3), flèche vers la droite ou la gauche.
 */
export function renvoi({ x = 0, y = 0, vers, sens = 'droite' }) {
  const k = sens === 'droite' ? 1 : -1;
  return `<g class="sym" data-symbole="renvoi" fill="none" stroke="#000" stroke-width="${TRAIT}">` +
    L(x, y, x + 12 * k, y) + P(`M${x + 12 * k} ${y - 4}L${x + 20 * k} ${y}L${x + 12 * k} ${y + 4}Z`, PLEIN) +
    texte(x + 23 * k, y + 2.5, `/${vers}`, { taille: 7, ancre: k > 0 ? 'start' : 'end' }) + '</g>';
}

/**
 * Tableau des contacts sous une bobine : où trouver chaque contact de l'appareil (folio.colonne).
 * Deux colonnes, NO à gauche, NF à droite ; une ligne par contact.
 * @param {{ x?: number, y?: number, no?: {bornes: string, ou: string}[], nf?: {bornes: string, ou: string}[] }} o
 */
export function tableContacts({ x = 0, y = 0, no = [], nf = [] }) {
  const lignes = Math.max(no.length, nf.length, 1);
  const h = 14 + lignes * 9;
  const colonne = (liste, cx) => liste.map((c, i) => texte(cx, y + 22 + i * 9, `${c.bornes} /${c.ou}`, { taille: 6, ancre: 'middle' })).join('');
  // Petits symboles de tête : contact NO et contact NF à l'échelle 0,3.
  const tete = (cx, type) => `<g transform="translate(${cx} ${y + 1}) scale(0.3)" stroke-width="3">${fixes(0)}${type === 'NO' ? lameNO(0) : lameNF(0)}</g>`;
  return `<g class="sym" data-symbole="table-contacts" fill="none" stroke="#000" stroke-width="0.8">` +
    L(x - 26, y + 14, x + 26, y + 14) + L(x, y, x, y + h) + tete(x - 13, 'NO') + tete(x + 13, 'NF') +
    colonne(no, x - 13) + colonne(nf, x + 13) + '</g>';
}

/**
 * Cadre de folio : colonnes numérotées en haut (repère horizontal des renvois) et cartouche en bas à droite.
 * @param {{ largeur: number, hauteur: number, colonnes: number, titre: string, folio: string, marge?: number,
 *   lignes?: string[] }} o
 */
export function folio({ largeur, hauteur, colonnes, titre, folio: numero, marge = 10, lignes = [] }) {
  const l = largeur - 2 * marge, bande = 16, pas = l / colonnes;
  const nums = Array.from({ length: colonnes }, (_, i) =>
    (i ? L(marge + i * pas, marge, marge + i * pas, marge + bande) : '') +
    texte(marge + (i + 0.5) * pas, marge + 11.5, String(i + 1), { taille: 9, ancre: 'middle' })).join('');
  const cw = Math.min(660, l), ch = Math.max(34, 18 + 12 * lignes.length), cx = largeur - marge - cw, cy = hauteur - marge - ch;
  return `<g class="folio" fill="none" stroke="#000" stroke-width="1">` +
    `<rect x="${marge}" y="${marge}" width="${l}" height="${hauteur - 2 * marge}"/>` + L(marge, marge + bande, marge + l, marge + bande) + nums +
    `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}"/>` + L(cx + cw - 50, cy, cx + cw - 50, cy + ch) +
    texte(cx + 6, cy + 13, titre, { taille: 9, gras: true }) +
    lignes.map((t, i) => texte(cx + 6, cy + 26 + i * 12, t, { taille: 7 })).join('') +
    texte(cx + cw - 25, cy + 13, 'Folio', { taille: 7, ancre: 'middle' }) + texte(cx + cw - 25, cy + 30, numero, { taille: 11, ancre: 'middle', gras: true }) +
    '</g>';
}
