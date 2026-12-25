// Outils communs aux suites de tests : serveur statique intégré, navigateur, comptage des vérifications.
// Aucune dépendance hors Node, sauf Playwright pour les suites qui pilotent un navigateur.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- Vérifications ----------

export function creerTesteur() {
  const t = { reussis: 0, echecs: [] };
  t.ok = (condition, message) => {
    console.log((condition ? '  ✔ ' : '  ✘ ') + message);
    if (condition) t.reussis++; else t.echecs.push(message);
    return !!condition;
  };
  t.section = titre => console.log(`\n${titre}`);
  return t;
}

// ---------- Serveur statique (équivalent de « python3 -m http.server ») ----------

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8'
};

// options.version : simule un déploiement (remplace VERSION = 'dev' dans sw.js, comme le workflow GitHub).
// options.delai : retard de chaque réponse, en ms (réseau faible : barres affichées, réseau inutilisable).
// options.cache : en-tête Cache-Control (ex. « max-age=600 », comme GitHub Pages) ; options.modifier(chemin, texte) : contenu servi à la place.
// Tout se change en cours de test avec serveur.regler({ version, delai, cache, modifier }).
export function demarrerServeur(racine = RACINE, options = {}) {
  const reglages = { version: null, delai: 0, ...options };
  const serveur = http.createServer((req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let fichier = path.normalize(path.join(racine, chemin));
    if (!fichier.startsWith(racine)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(fichier) && fs.statSync(fichier).isDirectory()) fichier = path.join(fichier, 'index.html');
    fs.readFile(fichier, (err, contenu) => {
      const repondre = () => {
        if (err) { res.writeHead(404).end('introuvable'); return; }
        if (reglages.version && path.basename(fichier) === 'sw.js') {
          contenu = Buffer.from(contenu.toString('utf8').replace("const VERSION = 'dev';", `const VERSION = '${reglages.version}';`));
        }
        if (reglages.modifier) contenu = reglages.modifier(chemin, contenu.toString('utf8')) ?? contenu;
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier)] ?? 'application/octet-stream', 'Cache-Control': reglages.cache ?? 'no-store' });
        res.end(contenu);
      };
      if (reglages.delai) setTimeout(repondre, reglages.delai); else repondre();
    });
  });
  return new Promise(resolve => serveur.listen(reglages.port ?? 0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${serveur.address().port}/`,
    regler: r => Object.assign(reglages, r),
    // closeAllConnections : une requête retardée ne doit pas bloquer l'arrêt du serveur.
    arreter: () => new Promise(r => { serveur.closeAllConnections?.(); serveur.close(r); })
  })));
}

// ---------- Navigateur ----------

// require() (et non import) : il suit NODE_PATH, donc trouve aussi un Playwright installé globalement.
export function chargerPlaywright() {
  const require = createRequire(path.join(RACINE, 'tests', 'outils.mjs'));
  try {
    return require('playwright');
  } catch {
    console.error('\nPlaywright est introuvable. Installe-le une fois (voir README, « Tests automatisés ») :\n'
      + '  npm install --no-save playwright && npx playwright install chromium\n');
    process.exit(2);
  }
}

// Page iPhone 13 qui collecte les erreurs de console et les exceptions.
// profil : profil enregistré avant le premier affichage, pour que les suites qui ne testent pas le premier
// lancement arrivent directement sur l'accueil ; null = vrai premier lancement (écran « Où en es-tu ? »).
// Types de calcul (ids des générateurs), lus dans le source : l'importer ici lancerait storage.js hors navigateur.
export const IDS_CALCUL = [...fs.readFileSync(path.join(RACINE, 'js/calcul.js'), 'utf8').split('export const GENERATEURS = [')[1].split('\n];')[0]
  .matchAll(/\{\n {4}id: '([a-z0-9-]+)'/g)].map(m => m[1]);

// exemplesVus : l'exemple guidé de chaque calcul (P19) compte comme déjà vu, pour que les suites qui n'en parlent pas
// trouvent l'exercice tout de suite ; false pour un vrai premier calcul (suite calcul-exemple).
export async function nouvellePage(navigateur, { profil = 'formation', exemplesVus = true, ...options } = {}) {
  const { devices } = chargerPlaywright();
  const contexte = await navigateur.newContext({ ...devices['iPhone 13'], ...options });
  if (profil) {
    const exemples = exemplesVus ? Object.fromEntries(IDS_CALCUL.map(id => [id, 1])) : undefined;
    await contexte.addInitScript(({ p, exemples }) => {
      if (sessionStorage.getItem('elec-learning:test-profil')) return;
      sessionStorage.setItem('elec-learning:test-profil', '1');
      if (!localStorage.getItem('elec-learning:v1') && !localStorage.getItem('dojo:v1')) {
        localStorage.setItem('elec-learning:v1', JSON.stringify({ version: 1, profil: p, exemples }));
      }
    }, { p: profil, exemples });
  }
  const page = await contexte.newPage();
  page.erreurs = [];
  page.on('console', m => m.type() === 'error' && page.erreurs.push(m.text()));
  page.on('pageerror', e => page.erreurs.push(e.message));
  return { contexte, page };
}

// Attend la fin des animations CSS finies de la page (entrée d'écran, dépliage, transitions), `max` ms au plus, avant de
// mesurer une taille ou une position. Pendant une animation, getBoundingClientRect et boundingBox() lisent l'élément en
// cours de route : 43,99999 px pour une commande de 44 px (translateY fractionnaire), échec intermittent quand la machine
// est chargée (suites en parallèle). Les animations sans fin (pulsations) sont ignorées.
export function attendreAnimations(page, max = 3000) {
  return page.evaluate(max => Promise.race([
    Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => {}))),
    new Promise(r => setTimeout(r, max))
  ]).then(() => undefined), max);
}

// Objectif du jour (P23) : la prochaine fin d'exercice l'atteint (objectif réglé à 1, aucune séance faite aujourd'hui) ;
// renvoie la fonction qui attend le bandeau : son texte, et si le jour est bien compté.
export async function guetterObjectif(page) {
  await page.evaluate(() => {
    const d = new Date(), deux = n => String(n).padStart(2, '0'), jour = `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
    const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
    e.objectif = { quotidien: 1, atteints: [] }; e.quotidien = { jour, seances: 0 };
    if (e.celebres) delete e.celebres[`objectif-${jour}`];
    localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    document.querySelectorAll('.felicitation').forEach(f => f.remove());
  });
  return async () => {
    const texte = await page.waitForSelector('.felicitation', { timeout: 4000 }).then(el => el.textContent()).catch(() => 'aucun bandeau');
    const e = await page.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    return `${texte.trim()} ${e.objectif.atteints.includes(e.quotidien.jour) ? 'Compté.' : 'Pas compté.'}`;
  };
}
export const SANS_BRAVO = 'Objectif du jour atteint : 1 séance. Compté.', AVEC_BRAVO = 'Objectif du jour atteint : 1 séance. Bien joué. Compté.';

// Confiance (lot 2 · 2.4) : la question posée une fois par cas de panne, banc et dépannage, avant le verdict. Répond si elle
// est affichée ; qu'elle le soit au bon moment, et seulement là, est vérifié par la suite journal.
export async function confiance(page, sur = false) {
  const bouton = page.locator(`.confiance [data-sur="${sur ? 1 : 0}"]`);
  if (await bouton.count()) await bouton.click();
}

// Image de la question affichée, sous son chemin de data/ : une photo de js/photos.js remplace le dessin à l'écran.
export async function imageQuestion(page, selecteur = '.reco-visuel img') {
  const src = await page.getAttribute(selecteur, 'src');
  const { PHOTOS } = await import('../js/photos.js');
  return Object.keys(PHOTOS).find(k => PHOTOS[k].src === src) ?? src;
}
