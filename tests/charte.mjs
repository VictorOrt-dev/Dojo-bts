// Sans navigateur. Charte « Étincelle » (docs/charte-style.md), étape 1 : jetons et polices.
// C1 : les jetons des deux thèmes sont ceux de la charte (valeurs exactes, sombre puis clair).
// C2 : chaque couple texte/fond atteint 4,5:1 (texte courant), chaque repère d'état (bordure, icône) 3:1 sur sa surface,
//      calculés par la formule de luminance relative du WCAG 2.2, avec les fonds translucides composés sur leur surface.
// C3 : polices Inter et Space Grotesk hébergées dans le dépôt (woff2, licence OFL jointe), aucune adresse extérieure,
//      feuille et polices dans FICHIERS de sw.js (hors ligne), feuille liée par index.html.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

// Jetons de la charte (section 2), recopiés du document validé : [sombre, clair].
const CHARTE = {
  '--fond': ['#0E0F13', '#F7F7F4'], '--surface': ['#191B21', '#FFFFFF'], '--surface-2': ['#23262E', '#F0F0EC'],
  '--bordure': ['#2A2D35', '#E4E4DF'], '--texte': ['#F4F4F2', '#14171F'], '--texte-2': ['#B4B8C0', '#4A505C'],
  '--texte-3': ['#A3A7B0', '#5B6270'], '--etincelle': ['#FFB020', '#FFB020'], '--etincelle-texte': ['#FFC24D', '#7A4A00'],
  '--etincelle-fond': ['rgba(255, 176, 32, 0.14)', '#FFF1D6'], '--succes': ['#34C76F', '#1F8A50'],
  '--succes-texte': ['#4BD584', '#17703F'], '--succes-fond': ['rgba(52, 199, 111, 0.12)', '#E9F6EE'],
  '--danger': ['#FF6B61', '#C42B2B'], '--danger-texte': ['#FF9F97', '#9B1C1C'],
  '--danger-fond': ['rgba(255, 69, 58, 0.16)', '#FDECEC'], '--erreur': ['#FFB866', '#8A5300'],
  '--bouton': ['#FFB020', '#14171F'], '--bouton-texte': ['#14171F', '#FFFFFF'], '--bouton-ombre': ['#C98500', '#000000']
};

// Couples à vérifier : [texte, fond, surface sous un fond translucide, usage]. Texte courant : 4,5:1.
const TEXTES = [
  ['--texte', '--fond', null, 'texte principal sur la page'],
  ['--texte', '--surface', null, 'texte principal sur une carte'],
  ['--texte', '--surface-2', null, 'texte principal sur une pastille neutre'],
  ['--texte-2', '--fond', null, 'texte secondaire sur la page'],
  ['--texte-2', '--surface', null, 'réponse non choisie'],
  ['--texte-2', '--surface-2', null, 'pastille « Norme » et statut « à vérifier »'],
  ['--texte-3', '--fond', null, 'libellé sur la page'],
  ['--texte-3', '--surface', null, 'libellé sur une carte'],
  ['--etincelle-texte', '--etincelle-fond', '--surface', 'pastille XP sur une carte'],
  ['--etincelle-texte', '--etincelle-fond', '--fond', 'pastille XP sur la page'],
  ['--succes-texte', '--surface', null, '« Bien vu. » sur la feuille de correction'],
  ['--succes-texte', '--succes-fond', '--surface', 'texte sur la bonne réponse'],
  ['--texte', '--succes-fond', '--surface', 'réponse juste (texte principal)'],
  ['--danger-texte', '--surface', null, 'texte de risque sur la feuille'],
  ['--danger-texte', '--danger-fond', '--surface', 'pastille « Risque »'],
  ['--danger-texte', '--danger-fond', '--fond', 'bilan « danger » sur la page'],
  ['--texte', '--danger-fond', '--surface', 'réponse « danger » (texte principal)'],
  ['--erreur', '--surface', null, 'mauvaise réponse sans danger (mot « Faux »)'],
  ['--bouton-texte', '--bouton', null, 'bouton principal']
];
// Repères d'état non textuels (WCAG 1.4.11) : 3:1 sur leur surface.
const REPERES = [
  ['--succes', '--surface', 'bordure et coche de la bonne réponse'],
  ['--danger', '--surface', 'bordure et icône d\'une erreur de sécurité'],
  ['--erreur', '--surface', 'bordure et croix d\'une mauvaise réponse']
];

function rgb(valeur) {
  const v = valeur.trim();
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: 1 };
  m = v.match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: +m[4] };
  throw new Error(`couleur illisible : ${v}`);
}
const composer = (dessus, dessous) => ({
  r: dessus.r * dessus.a + dessous.r * (1 - dessus.a), g: dessus.g * dessus.a + dessous.g * (1 - dessus.a),
  b: dessus.b * dessus.a + dessous.b * (1 - dessus.a), a: 1
});
const lineaire = c => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminance = c => 0.2126 * lineaire(c.r) + 0.7152 * lineaire(c.g) + 0.0722 * lineaire(c.b);
export function contraste(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// Jetons d'un bloc de la feuille : sélecteur exact → { '--nom': 'valeur' }.
function jetons(css, selecteur) {
  const debut = css.indexOf(`${selecteur} {`);
  if (debut < 0) return {};
  const bloc = css.slice(debut, css.indexOf('}', debut));
  return Object.fromEntries([...bloc.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}

export default async function ({ t }) {
  const css = lire('css/etincelle.css');
  const themes = {
    sombre: jetons(css, '.etincelle'),
    clair: jetons(css, '.etincelle[data-theme="porcelaine"],\n:root[data-theme="porcelaine"] .etincelle:not([data-theme])')
  };

  t.section('C1 · Jetons des deux thèmes conformes à la charte');
  for (const [i, nom] of ['sombre', 'clair'].entries()) {
    const ecarts = Object.entries(CHARTE).filter(([j, v]) => (themes[nom][j] || '').toLowerCase() !== v[i].toLowerCase());
    t.ok(Object.keys(themes[nom]).length >= 20 && !ecarts.length,
      `thème ${nom} : les 20 jetons de couleur ont la valeur de la charte${ecarts.length ? ` (écarts : ${ecarts.map(([j]) => `${j} = ${themes[nom][j]}`).join(', ')})` : ''}`);
  }

  t.section('C2 · Contrastes (WCAG 2.2 : texte 4,5:1, repère d\'état 3:1)');
  for (const nom of ['sombre', 'clair']) {
    const j = themes[nom];
    const couleur = (n, sous) => { const c = rgb(j[n]); return c.a < 1 ? composer(c, rgb(j[sous || '--surface'])) : c; };
    for (const [texte, fond, sous, usage] of TEXTES) {
      const r = contraste(couleur(texte, sous), couleur(fond, sous));
      t.ok(r >= 4.5, `${nom} · ${usage} : ${texte} sur ${fond}${sous ? ` (sur ${sous})` : ''} = ${r.toFixed(2)}:1 ≥ 4,5:1`);
    }
    for (const [repere, fond, usage] of REPERES) {
      const r = contraste(couleur(repere), couleur(fond));
      t.ok(r >= 3, `${nom} · ${usage} : ${repere} sur ${fond} = ${r.toFixed(2)}:1 ≥ 3:1`);
    }
  }
  // Le calcul lui-même : valeurs de référence du WCAG (noir sur blanc 21:1, gris #767676 sur blanc 4,54:1).
  t.ok(Math.abs(contraste(rgb('#000000'), rgb('#FFFFFF')) - 21) < 0.01 && Math.abs(contraste(rgb('#767676'), rgb('#FFFFFF')) - 4.54) < 0.01,
    'formule de contraste juste : noir sur blanc = 21:1, #767676 sur blanc = 4,54:1 (valeurs de référence du WCAG)');
  // Couleurs pures : chaque canal a son propre poids (0,2126 R, 0,7152 V, 0,0722 B) ; des poids permutés échouent ici.
  const references = [['#FF0000', 4.00], ['#008000', 5.14], ['#0000FF', 8.59]];
  t.ok(references.every(([c, r]) => Math.abs(contraste(rgb(c), rgb('#FFFFFF')) - r) < 0.01),
    `formule de contraste juste en couleur : rouge #FF0000 = 4,00:1, vert #008000 = 5,14:1, bleu #0000FF = 8,59:1 sur blanc (${references.map(([c]) => contraste(rgb(c), rgb('#FFFFFF')).toFixed(2)).join(', ')})`);

  t.section('C3 · Polices hébergées, hors ligne, sans adresse extérieure');
  const sw = lire('sw.js');
  const polices = [...css.matchAll(/url\(\.\.\/(fonts\/[^)]+)\)/g)].map(m => m[1]);
  const attendues = ['inter-latin-400', 'inter-latin-500', 'inter-latin-600', 'inter-latin-700', 'space-grotesk-latin-600', 'space-grotesk-latin-700']
    .map(n => `fonts/${n}-normal.woff2`);
  t.ok(attendues.every(f => polices.includes(f)) && polices.length === attendues.length,
    `Inter (400, 500, 600, 700) et Space Grotesk (600, 700) déclarées en @font-face, ${polices.length} fichiers`);
  // Chaque fichier sous la bonne famille et la bonne graisse : sinon le navigateur retombe en silence sur system-ui.
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, b]) => ({
    famille: b.match(/font-family:\s*"([^"]+)"/)?.[1], graisse: b.match(/font-weight:\s*(\d+)/)?.[1], src: b.match(/url\(\.\.\/([^)]+)\)/)?.[1]
  }));
  const mauvaises = faces.filter(f => f.src !== `fonts/${f.famille?.toLowerCase().replace(/ /g, '-')}-latin-${f.graisse}-normal.woff2`);
  t.ok(faces.length === 6 && !mauvaises.length,
    `chaque @font-face associe la bonne famille et la bonne graisse à son fichier${mauvaises.length ? ` (écarts : ${mauvaises.map(f => `${f.famille} ${f.graisse} → ${f.src}`).join(', ')})` : ''}`);
  t.ok(/--police-titre:\s*"Space Grotesk"/.test(css) && /--police-corps:\s*"Inter"/.test(css) && /--police:\s*var\(--police-corps\)/.test(css),
    'sous la charte, titres en Space Grotesk, texte en Inter, et --police (style.css) renvoie à Inter');
  t.ok(polices.every(f => fs.existsSync(path.join(RACINE, f)) && fs.readFileSync(path.join(RACINE, f)).subarray(0, 4).toString() === 'wOF2'),
    'chaque police déclarée existe dans le dépôt, au format woff2');
  t.ok(['LICENSE-Inter.txt', 'LICENSE-Space-Grotesk.txt'].every(f => /SIL Open Font License/.test(lire(`fonts/${f}`))),
    'licence SIL Open Font License jointe pour Inter et Space Grotesk (fonts/)');
  t.ok(!/https?:\/\//.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'aucune adresse extérieure dans la feuille (pas de Google Fonts)');
  t.ok(['css/etincelle.css', ...attendues].every(f => sw.includes(`'${f}'`)), 'feuille et polices dans FICHIERS de sw.js : disponibles hors ligne');
  t.ok(/<link rel="stylesheet" href="css\/etincelle\.css[^"]*">/.test(lire('index.html')), 'feuille de la charte liée par index.html');
  t.ok(/var\(--police\)/.test(lire('css/style.css')) && !/var\(--texte\)/.test(lire('css/style.css')),
    'css/style.css : la police passe par --police, --texte est réservé à la couleur du texte (jeton de la charte)');
}
