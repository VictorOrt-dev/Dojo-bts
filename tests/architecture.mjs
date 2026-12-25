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
// A5, A6 (navigateur, caractérisation écrite avant la refonte 1.4 bis) : bandeaux « objectif du jour » et « joker »,
//     annonce d'insigne, export par la feuille de partage et annulation : inchangés pour l'élève.
// A7 (Node) : services (stockage, gains, insignes, contenu, données, bus) sans DOM, imports transitifs compris.
// A8 (Node, faux localStorage) : les services émettent 'joker', 'objectif-atteint', 'insignes', 'stockage:echec'.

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
  // Étape 1.4 bis : les services (stockage, gains, insignes, contenu, données, bus d'événements) n'affichent rien.
  // Ils émettent des événements ; l'interface (alertes-stockage.js, celebration.js, insignes.js, partage.js) s'abonne.
  t.section('A7. Services sans DOM : ils émettent, l\'interface s\'abonne');
  const SERVICES = ['storage.js', 'xp.js', 'recompenses.js', 'contenu.js', 'donnees.js', 'evenements.js'];
  // storage.js est le seul module autorisé à toucher localStorage, et il demande la persistance (navigator.storage).
  const PERMIS = { 'storage.js': s => s.replace(/\blocalStorage\b/g, '').replace(/\bnavigator\.storage\b/g, '') };
  const codeService = f => (PERMIS[f] ?? (s => s))(sansCommentaires(lireJs(f)).replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""'));
  const servicesAvecDom = SERVICES.filter(f => DOM.test(codeService(f)));
  t.ok(SERVICES.every(f => fs.existsSync(path.join(JS, f))) && servicesAvecDom.length === 0,
    `${SERVICES.join(', ')} : aucun accès au DOM (localStorage et navigator.storage permis au seul storage.js)${servicesAvecDom.length ? ` — ${servicesAvecDom.join(', ')}` : ''}`);
  t.ok(DOM.test(codeService('insignes.js')) && DOM.test(codeService('alertes-stockage.js')) && DOM.test(codeService('partage.js'))
    && !DOM.test(PERMIS['storage.js']('localStorage.setItem(c, v); navigator.storage.persist();')) && DOM.test(PERMIS['storage.js']('document.body.append(b)')),
    'contrôle du détecteur : les modules d\'affichage (insignes, alertes-stockage, partage) sont bien repérés ; pour storage.js, seuls localStorage et navigator.storage sont tolérés');
  // Dans toute l'app, deux fichiers seulement touchent localStorage : storage.js, et secours.js (chargé avant l'app, il note les erreurs
  // techniques sur une clé à lui, jamais sur la sauvegarde).
  const stockeurs = fs.readdirSync(JS).filter(f => f.endsWith('.js') && /\blocalStorage\b/.test(sansCommentaires(lireJs(f)).replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""'))).sort();
  const cles = [...sansCommentaires(lireJs('secours.js')).matchAll(/'(elec-learning:[^']+|dojo:[^']+)'/g)].map(x => x[1]);
  t.ok(stockeurs.join() === 'secours.js,storage.js' && cles.join() === 'elec-learning:erreurs,elec-learning:relance' && !/^\s*(import|export)\b/m.test(sansCommentaires(lireJs('secours.js'))),
    `localStorage : seulement ${stockeurs.join(' et ')} ; secours.js n'écrit que ses clés (${cles.join(', ')}) et n'importe rien`);
  // Imports statiques transitifs : un service n'atteint que des services ou des modules de logique (jsconfig.json).
  const atteints = f => { const vus = new Set(); const pile = [...graphe[f]]; while (pile.length) { const i = pile.pop(); if (!vus.has(i)) { vus.add(i); pile.push(...(graphe[i] ?? [])); } } return [...vus]; };
  const fuites = SERVICES.flatMap(f => atteints(f).filter(i => !SERVICES.includes(i) && !logique.includes(i)).map(i => `${f} ⇢ ${i}`));
  const fuitesDom = [...new Set(SERVICES.flatMap(atteints))].filter(i => !SERVICES.includes(i) && DOM.test(codeService(i)));
  t.ok(fuites.length === 0 && fuitesDom.length === 0,
    `leurs imports statiques, de proche en proche, n'atteignent que des services ou des modules de logique sans DOM (ni insignes.js, ni celebration.js, ni un écran)${fuites.length ? ` — ${fuites.join(', ')}` : ''}${fuitesDom.length ? ` — avec DOM : ${fuitesDom.join(', ')}` : ''}`);
  t.ok(graphe['xp.js'].includes('recompenses.js') && !graphe['xp.js'].some(i => ['insignes.js', 'celebration.js'].includes(i))
    && fichiers.filter(f => /export (async )?function exporter\b/.test(lireJs(f))).join() === 'partage.js',
    'xp.js passe par recompenses.js (plus par insignes.js ni celebration.js) ; exporter() (partage, téléchargement) est dans partage.js');
  const dynamiques = SERVICES.flatMap(f => (sansCommentaires(lireJs(f)).match(/import\(\s*['"]\.\/([^'"]+)['"]/g) ?? []).map(m => `${f} ⇢ ${m.match(/\.\/([^'"]+)/)[1]}`));
  t.ok(dynamiques.join() === 'contenu.js ⇢ calcul.js',
    `seul import dynamique d'un service : ${dynamiques.join(', ') || 'aucun'} (limite connue : les générateurs de calculs sont encore dans l'écran calcul.js)`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('A8. Événements des services (Node, faux localStorage)');
  {
    const vraiLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const memoire = new Map();
    let refuser = false;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: {
      getItem: k => memoire.get(k) ?? null,
      setItem: (k, v) => { if (refuser) throw Object.assign(new Error('Quota dépassé'), { name: 'QuotaExceededError' }); memoire.set(k, String(v)); },
      removeItem: k => { memoire.delete(k); }
    } });
    const vraiErreur = console.error;
    const erreurs = [];
    console.error = (...a) => { erreurs.push(a.map(String).join(' ')); };
    try {
      const bus = await import('../js/evenements.js');
      const stockage = await import('../js/storage.js');
      const xp = await import('../js/xp.js');
      const { jourLocal } = await import('../js/badges.js');
      const jour = d => { const x = new Date(); x.setDate(x.getDate() + d); return jourLocal(x); };
      const sauve = structuredClone(stockage.lire());
      const remplacer = champs => stockage.modifier(e => { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, structuredClone(sauve), champs); });
      const recus = [];
      const arrets = ['joker', 'objectif-atteint', 'insignes', 'stockage:echec'].map(n => bus.ecouter(n, d => recus.push([n, d])));
      const vider = () => recus.splice(0);

      // Bus : désabonnement, abonné en erreur isolé.
      const vus = [];
      const arret = bus.ecouter('essai', d => vus.push(d));
      bus.ecouter('essai', () => { throw new Error('affichage cassé'); });
      bus.ecouter('essai', d => vus.push(-d));
      const n = bus.emettre('essai', 7); arret(); bus.emettre('essai', 8);
      t.ok(n === 3 && vus.join() === '7,-7,-8' && erreurs.some(e => e.includes('essai') && e.includes('affichage cassé')),
        'bus : chaque abonné est prévenu, un abonné en erreur (journalisé) n\'empêche ni les autres ni le service qui émet, le désabonnement fonctionne');

      // Joker : avant-hier actif, hier manqué → un événement 'joker' pour hier, une seule fois.
      remplacer({ activite: { jours: [jour(-2)] }, jokers: [], badges: {}, celebres: {} });
      vider(); xp.noterReponse('reco', 'essai-a8', true);
      const j1 = vider().filter(([n]) => n === 'joker');
      xp.noterReponse('reco', 'essai-a8', true);
      const j2 = vider().filter(([n]) => n === 'joker');
      t.ok(j1.length === 1 && j1[0][1].jour === jour(-1) && stockage.lire().jokers.join() === jour(-1) && j2.length === 0,
        `noterReponse : joker posé sur hier et événement 'joker' { jour: ${j1[0]?.[1].jour} } émis une fois ; rien à la réponse suivante`);

      // Objectif du jour : 1 séance sur 2 → la deuxième émet 'objectif-atteint', la troisième rien.
      remplacer({ quotidien: { jour: jour(0), seances: 1 }, objectif: { quotidien: 2, atteints: [] }, activite: { jours: [jour(0)] }, badges: {} });
      vider(); xp.noterSession('reco', 8, null, 0);
      const o1 = vider().filter(([n]) => n === 'objectif-atteint');
      xp.noterSession('reco', 8, null, 0);
      const o2 = vider().filter(([n]) => n === 'objectif-atteint');
      t.ok(o1.length === 1 && o1[0][1].jour === jour(0) && o1[0][1].seances === 2 && o2.length === 0 && stockage.lire().objectif.atteints.includes(jour(0)),
        `noterSession : événement 'objectif-atteint' { seances: ${o1[0]?.[1].seances} } émis une fois, objectif enregistré ; rien à la séance suivante`);

      // Insignes : avant-hier et hier, réponse aujourd'hui → 'insignes' avec « regularite », enregistré, une seule fois.
      remplacer({ activite: { jours: [jour(-2), jour(-1)] }, jokers: [], badges: {} });
      vider(); xp.noterReponse('reco', 'essai-a8', true);
      const i1 = vider().filter(([n]) => n === 'insignes');
      xp.noterReponse('reco', 'essai-a8', true);
      const i2 = vider().filter(([n]) => n === 'insignes');
      t.ok(i1.length === 1 && i1[0][1].ids.includes('regularite') && !!stockage.lire().badges.regularite && i2.length === 0,
        `decernerBadges : insigne enregistré et événement 'insignes' { ids: ${JSON.stringify(i1[0]?.[1].ids)} } émis une fois`);

      // Échec d'écriture : 'stockage:echec' une seule fois par ouverture, état lisible par un abonné branché après coup.
      const dejaSignale = stockage.echecEcriture();
      refuser = true;
      vider(); const ok1 = stockage.modifier(e => { e.xp = (e.xp ?? 0) + 1; }); const ok2 = stockage.modifier(e => { e.xp += 1; });
      refuser = false;
      const e1 = vider().filter(([n]) => n === 'stockage:echec');
      t.ok(dejaSignale === null && ok1 === false && ok2 === false && e1.length === 1 && e1[0][1].plein === true && stockage.echecEcriture()?.plein === true,
        `stockage plein : modifier() renvoie false, événement 'stockage:echec' { plein: true } émis une seule fois malgré deux échecs, echecEcriture() le garde${dejaSignale ? ' — un échec était déjà signalé avant le test' : ''}`);

      arrets.forEach(a => a());
      remplacer({});
    } finally {
      console.error = vraiErreur;
      if (vraiLs) Object.defineProperty(globalThis, 'localStorage', vraiLs); else delete globalThis.localStorage;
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

  // ---------------------------------------------------------------------------------------------------------------
  // Caractérisation (écrite et vérifiée AVANT la refonte de l'étape 1.4 bis) : ce que l'élève voit après un gain.
  // Les gains (xp.js) déclenchent trois retours visibles : bandeau « objectif du jour », bandeau « joker », annonce
  // d'insigne. La refonte (services sans DOM) ne doit rien en changer.
  t.section('A5. Retours visibles après un gain : objectif du jour, joker, insigne (caractérisation)');
  {
    // État préparé avant le chargement de l'app ; les jours sont calculés dans la page (date locale).
    const preparer = (page, recette) => page.addInitScript(r => {
      if (sessionStorage.getItem('a5-prepare')) return;
      sessionStorage.setItem('a5-prepare', '1');
      const deux = n => String(n).padStart(2, '0');
      const jour = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${deux(x.getMonth() + 1)}-${deux(x.getDate())}`; };
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      if (r === 'objectif') { e.quotidien = { jour: jour(0), seances: 1 }; e.objectif = { quotidien: 2, atteints: [] }; e.activite = { jours: [jour(0)] }; }
      if (r === 'joker') { e.activite = { jours: [jour(-2)] }; e.jokers = []; }
      if (r === 'insigne') { e.activite = { jours: [jour(-2), jour(-1)] }; }
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, recette);
    const repondre = async page => { await page.waitForSelector('.choix-btn:not([disabled])'); await page.click('.choix-btn >> nth=0'); };
    // Séance jouée question par question : on attend chaque question, puis le bouton « Suivant », jusqu'au bilan.
    const seanceComplete = async page => {
      await page.waitForSelector('.choix-btn:not([disabled])');
      for (let i = 0; i < 12; i++) {
        await page.click('.choix-btn:not([disabled]) >> nth=0');
        await page.click('#suivant');
        const suite = await page.waitForSelector('.bilan, .choix-btn:not([disabled])', { timeout: 5000 }).catch(() => null);
        if (!suite || await page.$('.bilan')) break;
      }
      return !!(await page.$('.bilan'));
    };
    const lireEtat = page => page.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));

    // 1. Objectif du jour : 1 séance faite sur 2 ; la deuxième séance complète l'atteint.
    {
      const { contexte, page } = await nouvellePage(navigateur);
      await preparer(page, 'objectif');
      await page.goto(U + '#/entrainement/reco?n=1');
      const bilan = await seanceComplete(page);
      const texte = await page.waitForSelector('.felicitation', { timeout: 4000 }).then(el => el.textContent()).catch(() => null);
      const attr = await page.evaluate(() => { const f = document.querySelector('.felicitation'); return f && { role: f.getAttribute('role'), parent: f.parentElement === document.body }; });
      const e = await lireEtat(page);
      t.ok(bilan && texte?.trim() === 'Objectif du jour atteint : 2 séances. Bien joué.' && attr?.role === 'status' && attr.parent,
        `séance terminée, objectif 2/2 : bandeau .felicitation (role="status") « ${texte?.trim() ?? 'absent'} »`);
      t.ok(e.quotidien?.seances === 2 && e.objectif?.atteints?.includes(e.quotidien.jour) && !!e.celebres?.[`objectif-${e.quotidien.jour}`],
        'objectif enregistré (2 séances, jour ajouté aux objectifs atteints) et moment marqué comme célébré (etat.celebres)');
      // Déjà célébré : une troisième séance n'affiche plus rien.
      await page.waitForSelector('.felicitation', { state: 'detached', timeout: 6000 });
      await page.goto(U + '#/x'); await page.goto(U + '#/entrainement/reco?n=1');
      const bilan2 = await seanceComplete(page);
      await page.waitForTimeout(1200);
      const bandeaux = await page.$$eval('.felicitation', l => l.map(f => f.textContent.trim()));
      const seances = (await lireEtat(page)).quotidien?.seances;
      t.ok(bilan2 && bandeaux.length === 0 && seances === 3 && page.erreurs.length === 0,
        `séance suivante le même jour : aucun nouveau bandeau (jamais célébré deux fois), aucune erreur${bilan2 ? '' : ' — bilan non atteint'}${bandeaux.length ? ` — bandeaux : ${bandeaux.join(' | ')}` : ''}${seances === 3 ? '' : ` — séances du jour : ${seances}`}${page.erreurs.length ? ` — ${page.erreurs.join(' | ')}` : ''}`);
      await contexte.close();
    }

    // 2. Joker : actif avant-hier, rien hier ; la première réponse du jour protège la série.
    {
      const { contexte, page } = await nouvellePage(navigateur);
      await preparer(page, 'joker');
      await page.goto(U + '#/entrainement/reco?n=1');
      await repondre(page);
      const texte = await page.waitForSelector('.felicitation', { timeout: 4000 }).then(el => el.textContent()).catch(() => null);
      const e = await lireEtat(page);
      t.ok(texte?.trim() === 'Série protégée : ton joker de la semaine couvre hier.' && e.jokers?.length === 1 && !!e.celebres?.[`joker-${e.jokers[0]}`],
        `réponse après un jour manqué : joker posé sur hier (${e.jokers?.[0]}) et bandeau « ${texte?.trim() ?? 'absent'} »`);
      await page.waitForSelector('.felicitation', { state: 'detached', timeout: 6000 });
      await page.click('#suivant'); await repondre(page); await page.waitForTimeout(900);
      t.ok((await page.$$('.felicitation')).length === 0 && (await lireEtat(page)).jokers.length === 1 && page.erreurs.length === 0,
        `réponse suivante : pas de second joker ni de second bandeau, aucune erreur${page.erreurs.length ? ` — ${page.erreurs.join(' | ')}` : ''}`);
      await contexte.close();
    }

    // 3. Insigne : avant-hier et hier ; la réponse d'aujourd'hui fait 3 jours de suite (« Régularité de chantier »).
    {
      const { contexte, page } = await nouvellePage(navigateur);
      await preparer(page, 'insigne');
      await page.goto(U + '#/entrainement/reco?n=1');
      await repondre(page);
      const annonce = await page.waitForSelector('.insigne-obtenu', { timeout: 4000 }).then(async el => ({
        nom: (await el.$eval('.insigne-obtenu-nom', n => n.textContent)).trim(),
        role: await el.getAttribute('role'), atomic: await el.getAttribute('aria-atomic'),
        parent: await el.evaluate(n => n.parentElement === document.body)
      })).catch(() => null);
      const e = await lireEtat(page);
      t.ok(annonce?.nom === 'Régularité de chantier' && annonce.role === 'status' && annonce.atomic === 'true' && annonce.parent && !!e.badges?.regularite,
        `3e jour de suite : insigne décerné (etat.badges.regularite) et annoncé (.insigne-obtenu, role="status", aria-atomic) « ${annonce?.nom ?? 'absent'} »`);
      await page.waitForSelector('.insigne-obtenu', { state: 'detached', timeout: 6000 });
      await page.click('#suivant'); await repondre(page); await page.waitForTimeout(900);
      t.ok((await page.$$('.insigne-obtenu')).length === 0 && page.erreurs.length === 0,
        `réponse suivante : l'insigne n'est pas annoncé deux fois, aucune erreur${page.erreurs.length ? ` — ${page.erreurs.join(' | ')}` : ''}`);
      await contexte.close();
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Caractérisation (avant la refonte) : export sur mobile par la feuille de partage, et annulation par l'élève.
  // Le téléchargement (ordinateur, ou partage indisponible) est vérifié dans tests/lancement.mjs.
  t.section('A6. Export par la feuille de partage (mobile) et annulation (caractérisation)');
  {
    const { contexte, page } = await nouvellePage(navigateur);
    await page.addInitScript(() => {
      window.__partages = [];
      window.__reponsePartage = 'ok';
      navigator.canShare = d => Array.isArray(d?.files) && d.files.length === 1;
      navigator.share = async d => {
        const f = d.files[0];
        window.__partages.push({ nom: f.name, type: f.type, titre: d.title, contenu: JSON.parse(await f.text()) });
        if (window.__reponsePartage === 'annule') throw new DOMException('Annulé', 'AbortError');
      };
    });
    await page.goto(U + '#/profil'); await page.waitForSelector('#btn-export');
    const lireEtat = () => page.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    // Annulation : rien n'est noté, l'écran ne change pas.
    await page.evaluate(() => { window.__reponsePartage = 'annule'; });
    await page.click('#btn-export'); await page.waitForTimeout(300);
    const apresAnnulation = await lireEtat();
    t.ok((await page.evaluate(() => window.__partages.length)) === 1 && apresAnnulation.derniereSauvegarde == null,
      'partage annulé par l\'élève : feuille ouverte une fois, aucune date de sauvegarde enregistrée');
    // Partage mené à bout : un seul fichier JSON nommé du jour, contenu complet, date de sauvegarde enregistrée.
    await page.evaluate(() => { window.__reponsePartage = 'ok'; });
    const telechargements = [];
    page.on('download', d => telechargements.push(d));
    await page.click('#btn-export'); await page.waitForTimeout(300);
    const p = await page.evaluate(() => window.__partages[1]);
    const etat = await lireEtat();
    t.ok(/^elec-learning-\d{4}-\d{2}-\d{2}\.json$/.test(p?.nom) && p.type === 'application/json' && p.titre === 'Sauvegarde Elec learning'
      && p.contenu.app === 'elec-learning' && typeof p.contenu.exporteLe === 'string' && p.contenu.version === etat.version && p.contenu.profil === etat.profil,
      `partage mené à bout : fichier ${p?.nom} (application/json, « Sauvegarde Elec learning »), sauvegarde complète avec app et exporteLe`);
    t.ok(typeof etat.derniereSauvegarde === 'number' && telechargements.length === 0 && page.erreurs.length === 0,
      `date de la dernière sauvegarde enregistrée, aucun téléchargement en plus, aucune erreur${page.erreurs.length ? ` — ${page.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }
}
