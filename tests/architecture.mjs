// Lot 1 · étape 1.4 — architecture : services sans DOM, aucun cycle d'imports, zone d'annonce permanente.
// A1 (Node) : graphe des imports statiques de js/ : aucun cycle (l'ancien entrainement → carte → panne → entrainement
//     passait par annoncerMontee, fonction vide, retirée) ; les écrans ne sont plus importés pour lire des données.
// A2 (Node) : modules de logique (liste vérifiée par TypeScript, jsconfig.json) : aucun accès au DOM ni au stockage,
//     et ils n'importent que d'autres modules de logique.
// A3 (Node) : service de données (donnees.js) avec un faux fetch : un seul chargement par fichier, catalogue
//     renseigné, nouvel essai après un échec, circuit inconnu → premier circuit.
// A4 (navigateur) : chaque fichier de données lu une seule fois pour toute l'app ; les écrans qui en dépendent
//     s'affichent sans erreur ; #annonce est permanente (hors de #vue, même nœud d'un écran à l'autre) et reçoit les
//     verdicts.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage } from './outils.mjs';

const JS = path.join(RACINE, 'js');
const sansCommentaires = c => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const lireJs = f => fs.readFileSync(path.join(JS, f), 'utf8');
const importsDe = f => [...sansCommentaires(lireJs(f)).matchAll(/^\s*import\s[^'"]*?from\s+['"]\.\/([^'"]+)['"]/gm)].map(m => m[1]);

// Composantes fortement connexes (Tarjan) : toute composante de plus d'un module, ou un module qui s'importe, est un cycle.
function cycles(graphe) {
  let i = 0; const index = new Map(), bas = new Map(), pile = [], dansPile = new Set(), res = [];
  const visiter = v => {
    index.set(v, i); bas.set(v, i); i++; pile.push(v); dansPile.add(v);
    for (const w of graphe[v] ?? []) {
      if (!index.has(w)) { visiter(w); bas.set(v, Math.min(bas.get(v), bas.get(w))); } else if (dansPile.has(w)) bas.set(v, Math.min(bas.get(v), index.get(w)));
    }
    if (bas.get(v) === index.get(v)) {
      const c = []; let w;
      do { w = pile.pop(); dansPile.delete(w); c.push(w); } while (w !== v);
      if (c.length > 1 || (graphe[v] ?? []).includes(v)) res.push(c);
    }
  };
  for (const v of Object.keys(graphe)) if (!index.has(v)) visiter(v);
  return res;
}

export default async function ({ t, url: U, navigateur }) {
  const fichiers = fs.readdirSync(JS).filter(f => f.endsWith('.js')).sort();
  const graphe = Object.fromEntries(fichiers.map(f => [f, importsDe(f)]));

  // ---------------------------------------------------------------------------------------------------------------
  t.section('A1. Imports : aucun cycle, les écrans ne servent plus de source de données');
  const trouves = cycles(graphe);
  const aretes = Object.values(graphe).flat().length;
  t.ok(trouves.length === 0, `${fichiers.length} modules, ${aretes} imports statiques : aucun cycle${trouves.length ? ` — ${trouves.map(c => c.join(' ↔ ')).join(' ; ')}` : ''}`);
  // Contrôle du détecteur : il retrouve bien un cycle quand il y en a un (l'ancien cycle, reconstitué).
  t.ok(cycles({ 'entrainement.js': ['carte.js'], 'carte.js': ['panne.js'], 'panne.js': ['entrainement.js'] }).length === 1,
    'contrôle du détecteur : l\'ancien cycle entrainement → carte → panne → entrainement, reconstitué, est bien détecté');
  const restes = fichiers.filter(f => /\bannoncerMontee\b/.test(sansCommentaires(lireJs(f))));
  t.ok(restes.length === 0, 'annoncerMontee (fonction vide, cause du cycle) n\'existe plus nulle part');
  const ECRANS = ['quiz.js', 'panne.js', 'isolement.js', 'banc.js'];
  const LECTEURS = ['entrainement.js', 'carte.js', 'contenu.js', 'revision.js', 'positionnement.js', 'examen.js', 'schema.js'];
  const dependances = LECTEURS.flatMap(f => graphe[f].filter(i => ECRANS.includes(i)).map(i => `${f} → ${i}`));
  const dyn = sansCommentaires(lireJs('contenu.js')).match(/import\(\s*['"]\.\/([^'"]+)['"]/g) ?? [];
  t.ok(dependances.length === 0 && dyn.length === 1 && dyn[0].includes('calcul.js'),
    `accueil, carte, contenu, révision, positionnement, examen et schéma lisent les données par donnees.js, sans importer les écrans ${ECRANS.join(', ')}${dependances.length ? ` — ${dependances.join(', ')}` : ''} (reste : générateurs de calculs, dans calcul.js)`);
  const definitions = fichiers.filter(f => /export (async )?function charger(Questions|Pannes|Scenarios|Banc)\b/.test(lireJs(f)));
  t.ok(definitions.length === 1 && definitions[0] === 'donnees.js', `chargerQuestions, chargerPannes, chargerScenarios et chargerBanc définis à un seul endroit : ${definitions.join(', ')}`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('A2. Modules de logique : sans DOM ni stockage, fermés sur eux-mêmes');
  const config = JSON.parse(fs.readFileSync(path.join(RACINE, 'jsconfig.json'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  const logique = config.files.map(f => path.basename(f));
  const DOM = /\b(document|window|navigator|location|localStorage|sessionStorage|indexedDB|innerHTML|querySelector(All)?|addEventListener|HTMLElement|customElements|alert|confirm)\b/;
  const avecDom = logique.filter(f => DOM.test(sansCommentaires(lireJs(f)).replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""')));
  t.ok(logique.length >= 16 && logique.includes('donnees.js') && avecDom.length === 0,
    `${logique.length} modules de logique (vérifiés par TypeScript), dont le service de données : aucun accès au DOM ni au stockage${avecDom.length ? ` — ${avecDom.join(', ')}` : ''}`);
  const temoins = ['document.body.append(x);', 'el.innerHTML = t;', 'localStorage.getItem(k)', 'if (confirm(q)) {}'];
  t.ok(temoins.every(x => DOM.test(x)) && !DOM.test(sansCommentaires('// document.body\nconst a = 1;')),
    'contrôle du détecteur : un accès au DOM ou au stockage est bien repéré (document, innerHTML, localStorage, confirm), pas un commentaire');
  const sorties = logique.flatMap(f => graphe[f].filter(i => !logique.includes(i)).map(i => `${f} → ${i}`));
  t.ok(sorties.length === 0, `ils n'importent que d'autres modules de logique (aucun écran, ni storage.js)${sorties.length ? ` — ${sorties.join(', ')}` : ''}`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('A3. Service de données (Node, faux fetch)');
  {
    const vrai = globalThis.fetch;
    const appels = [];
    let panne = new Set();
    globalThis.fetch = async url => {
      appels.push(url);
      if (panne.has(url)) return { ok: false, status: 503, json: async () => null };
      const chemin = path.join(RACINE, url);
      return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(chemin, 'utf8')) };
    };
    try {
      const D = await import(`../js/donnees.js?essai=${Date.now()}`);   // instance neuve : caches vides
      const { catalogue } = await import('../js/catalogue.js');
      const [a, b, c] = await Promise.all([D.chargerQuestions(), D.chargerQuestions(), D.chargerQuestions()]);
      const p = await D.chargerPannes();
      t.ok(a === b && b === c && appels.filter(u => u === 'data/reconnaissance.json').length === 1 && a.length > 50 && catalogue().reco?.length === a.length && catalogue().panne?.length === p.length,
        `3 demandes simultanées des questions : un seul chargement (${a.length} questions), catalogue « reco » et « panne » renseignés`);
      panne = new Set(['data/isolement.json']);
      let erreur = '';
      try { await D.chargerScenarios(); } catch (e) { erreur = e.message; }
      panne = new Set();
      const s = await D.chargerScenarios();
      t.ok(erreur === 'data/isolement.json introuvable (HTTP 503)' && Array.isArray(s.scenarios ?? s) && appels.filter(u => u === 'data/isolement.json').length === 2,
        'échec réseau : erreur lisible (« introuvable (HTTP 503) ») et nouvel essai au prochain appel, réussi');
      const { CIRCUITS } = await import('../js/banc-profils.js');
      const inconnu = await D.chargerBanc('circuit-inexistant');
      const premier = await D.chargerBanc(CIRCUITS[0].id);
      const second = await D.chargerBanc(CIRCUITS[1].id);
      t.ok(inconnu === premier && second !== premier && appels.filter(u => u === CIRCUITS[0].fichier).length === 1,
        `banc : circuit inconnu → premier circuit (${CIRCUITS[0].id}), un chargement par circuit`);
    } finally {
      globalThis.fetch = vrai;
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('A4. Dans l\'app (navigateur) : données lues une fois, écrans intacts, zone d\'annonce permanente');
  {
    const { contexte, page } = await nouvellePage(navigateur);
    const requetes = [];
    page.on('request', r => { const u = new URL(r.url()); if (u.pathname.includes('/data/')) requetes.push(u.pathname.replace(/^\//, '')); });
    await page.goto(U + '#/entrainement'); await page.waitForSelector('.prochaine');
    await page.evaluate(() => { document.getElementById('annonce').dataset.temoin = 'premier'; });
    const ROUTES = [
      ['#/entrainement/carte', '.carte-modules, .module-carte, [data-module]'],
      ['#/entrainement/reco?n=1', '.choix-btn'],
      ['#/entrainement/panne', '.ligne-panne'],
      ['#/entrainement/isolement', '.ligne-isolement'],
      ['#/entrainement/banc', '.mention-simulation'],
      ['#/entrainement/revision', '#vue h1, #vue h2, .frontispice'],
      ['#/entrainement/examen', '#vue h1, #vue h2, .frontispice'],
      ['#/profil', '.vitrine']
    ];
    const vides = [];
    for (const [route, sel] of ROUTES) {
      await page.goto(U + route);
      try { await page.waitForSelector(sel, { timeout: 8000 }); } catch { vides.push(route); }
    }
    const zone = await page.evaluate(() => {
      const z = document.getElementById('annonce');
      return { temoin: z?.dataset.temoin, horsVue: !document.getElementById('vue').contains(z), role: z?.getAttribute('role'), live: z?.getAttribute('aria-live'), nb: document.querySelectorAll('#annonce').length };
    });
    const parFichier = requetes.reduce((m, r) => ({ ...m, [r]: (m[r] ?? 0) + 1 }), {});
    const doubles = Object.entries(parFichier).filter(([, n]) => n > 1);
    t.ok(vides.length === 0 && page.erreurs.length === 0,
      `${ROUTES.length} écrans qui dépendent des données (carte, reconnaissance, pannes, isolement, banc, révision, examen, Carnet) affichés sans erreur${vides.length ? ` — vides : ${vides.join(', ')}` : ''}${page.erreurs.length ? ` — erreurs : ${page.erreurs.join(' | ')}` : ''}`);
    t.ok(doubles.length === 0 && ['data/reconnaissance.json', 'data/pannes.json', 'data/isolement.json'].every(f => parFichier[f] === 1),
      `chaque fichier de données lu une seule fois pour toute l'app (${Object.entries(parFichier).map(([f, n]) => `${f.replace('data/', '')} ×${n}`).join(', ')})`);
    t.ok(zone.temoin === 'premier' && zone.horsVue && zone.role === 'status' && zone.live === 'polite' && zone.nb === 1,
      `#annonce permanente : le même nœud après ${ROUTES.length} changements d'écran, hors de #vue (jamais remplacée), role="status", aria-live="polite", unique`);
    // Un verdict est annoncé dans la zone permanente.
    await page.goto(U + '#/entrainement/reco?n=1'); await page.waitForSelector('.choix-btn');
    await page.click('.choix-btn');
    await page.waitForFunction(() => document.getElementById('annonce').textContent.trim().length > 0, null, { timeout: 5000 });
    const annonce = (await page.textContent('#annonce')).trim();
    const verdict = (await page.textContent('#vue .explication .verdict')).replace(/\s+/g, ' ').trim();
    t.ok(annonce.startsWith(verdict) && await page.evaluate(() => document.getElementById('annonce').dataset.temoin) === 'premier',
      `réponse donnée : le verdict est annoncé dans la zone permanente (« ${annonce.slice(0, 60)}… »)`);
    await contexte.close();
  }
}
