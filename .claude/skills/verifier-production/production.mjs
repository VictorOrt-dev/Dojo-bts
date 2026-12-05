// Contrôle de production d'Elec learning (skill « verifier-production »). Outil de travail : jamais publié, jamais en cache.
//
//   node .claude/skills/verifier-production/production.mjs avant <dossier>
//       AVANT la fusion. Ouvre la production avec un profil Chromium persistant (<dossier>/profil). Au premier usage, le
//       profil reçoit une vraie ancienne sauvegarde (tests/sauvegardes/v1-e457ae8-puis-v2-f16b8c2.json) que l'app en
//       ligne migre elle-même. Enregistre la version en ligne, la sauvegarde, la carte des modules et la prochaine séance.
//   node .claude/skills/verifier-production/production.mjs apres <sha> <dossier> [scenario.mjs]
//       APRÈS le déploiement de <sha>. A. Utilisateur existant (même profil) : bandeau « Recharger », un seul cache à la
//       bonne version, tous les fichiers de sw.js en cache, sauvegarde identique octet pour octet, carte et prochaine
//       séance identiques, 10 écrans, aucune erreur. B. Nouvel utilisateur : sas, version servie, service worker aux
//       commandes, écrans, hors connexion. C. Scénario propre à l'étape, facultatif : un module qui exporte par défaut
//       async ({ nav, devices, U, R, v, suivre, propre, net }) => { … } et appelle v(condition, message) pour chaque contrôle.
//
// Code de sortie : 0 si tout passe, 1 au moindre échec, 2 si la commande est mal formée.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chargerPlaywright } from '../../../tests/outils.mjs';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const U = 'https://victorort-dev.github.io/Dojo-bts/';
const GRAINE = path.join(R, 'tests/sauvegardes/v1-e457ae8-puis-v2-f16b8c2.json');
const CLE = 'elec-learning:v1';
const ROUTES = [
  ['#/entrainement', '.prochaine'], ['#/entrainement/carte', '.noeud'], ['#/entrainement/module?m=S03', '.module-tete'],
  ['#/entrainement/reco?n=1', '.choix-btn'], ['#/entrainement/panne', '.ligne-panne'], ['#/entrainement/isolement', '.ligne-isolement'],
  ['#/entrainement/banc', '.mention-simulation'], ['#/entrainement/revision', '#vue h1, #vue h2, .frontispice'],
  ['#/entrainement/examen', '#vue h1, #vue h2, .frontispice'], ['#/profil', '.vitrine']
];

const [mode, ...args] = process.argv.slice(2);
const attendu = mode === 'apres' ? args[0] : null;
const dossier = path.resolve(mode === 'apres' ? args[1] ?? '' : args[0] ?? '');
const scenario = mode === 'apres' ? args[2] : null;
if (!['avant', 'apres'].includes(mode) || !(mode === 'avant' ? args[0] : /^[0-9a-f]{12}$/.test(attendu ?? '') && args[1])) {
  console.error('Usage : production.mjs avant <dossier>  |  production.mjs apres <sha sur 12 caractères> <dossier> [scenario.mjs]');
  process.exit(2);
}
fs.mkdirSync(dossier, { recursive: true });
const F = nom => path.join(dossier, nom);

const { chromium, devices } = chargerPlaywright();
const { viewport, userAgent, isMobile, hasTouch } = devices['iPhone 13'];
let ok = 0; const echecs = [];
const v = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); c ? ok++ : echecs.push(m); };
const suivre = p => {
  p.erreurs = []; p.http = [];
  p.on('console', m => m.type() === 'error' && p.erreurs.push(m.text()));
  p.on('pageerror', e => p.erreurs.push(e.message));
  p.on('response', r => { if (r.status() >= 400) p.http.push(`${r.status()} ${r.url()}`); });
  p.on('requestfailed', r => { if (!/net::ERR_ABORTED/.test(r.failure()?.errorText ?? '')) p.http.push(`échec ${r.url()} ${r.failure()?.errorText}`); });
  return p;
};
const propre = p => [...p.erreurs, ...p.http];
const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const version = p => p.evaluate(async () => (await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/const VERSION = '([^']+)'/)?.[1]);
const sauvegarde = p => p.evaluate(k => localStorage.getItem(k), CLE);
const attendre = (p, sel, timeout = 15000) => p.waitForSelector(sel, { timeout }).catch(async err => {
  const texte = await p.textContent('body').catch(() => '');
  throw new Error(`${sel} absent de ${p.url()} : « ${net(texte).slice(0, 200)} »`, { cause: err });
});
const aller = async (p, route, sel, timeout = 15000) => { await p.goto(U + '#/x'); await p.goto(U + route); await attendre(p, sel, timeout); };
const carte = async p => {
  await aller(p, '#/entrainement/carte', '.noeud');
  return p.$$eval('.noeud[data-module]', l => l.map(a => `${a.dataset.module}:${[...a.classList].find(c => c.startsWith('noeud-') && c !== 'noeud-statut')?.slice(6)}`).join(' '));
};
const prochaine = async p => { await aller(p, '#/entrainement', '.prochaine'); return p.$eval('.prochaine', a => a.getAttribute('href')); };
const controle = async p => {
  for (let i = 0; i < 20 && !(await p.evaluate(() => navigator.serviceWorker.controller !== null)); i++) {
    await p.waitForTimeout(3000);
    if (i % 5 === 4) { await p.reload(); await p.waitForLoadState('load'); }
  }
  return p.evaluate(() => navigator.serviceWorker.controller !== null);
};
const parcourir = async p => {
  const vides = [];
  for (const [route, sel] of ROUTES) { try { await aller(p, route, sel); } catch { vides.push(route); } }
  return vides;
};
const persistant = () => chromium.launchPersistentContext(F('profil'), { viewport, userAgent, isMobile, hasTouch });

if (mode === 'avant') {
  const ctx = await persistant();
  const p = suivre(ctx.pages()[0] ?? await ctx.newPage());
  await p.goto(U + '#/entrainement'); await attendre(p, '#sas [data-profil], .prochaine', 30000);
  if (!(await sauvegarde(p))) {
    console.log(`Profil neuf : sauvegarde réelle ${path.basename(GRAINE)} posée, migrée par l'app en ligne.`);
    await p.evaluate(([k, s]) => localStorage.setItem(k, s), [CLE, fs.readFileSync(GRAINE, 'utf8')]);
    await p.reload();
  }
  await attendre(p, '.prochaine', 30000);
  await carte(p); // la migration des modules s'applique quand le contenu est chargé
  await p.reload(); await aller(p, '#/entrainement', '.prochaine', 30000);
  v(await controle(p), 'service worker aux commandes du profil persistant');
  const etat = { version: await version(p), carte: await carte(p), prochaine: await prochaine(p) };
  const s = await sauvegarde(p);
  fs.writeFileSync(F('sauvegarde-avant.json'), s);
  fs.writeFileSync(F('etat-avant.json'), JSON.stringify(etat, null, 2));
  const e = JSON.parse(s);
  console.log({ ...etat, sauvegarde: { version: e.version, xp: e.xp, insignes: Object.keys(e.badges ?? {}).length, modules: Object.keys(e.modules ?? {}).length } });
  v(propre(p).length === 0, `aucune erreur JavaScript ni requête échouée${propre(p).length ? ` (${propre(p).join(' | ')})` : ''}`);
  await ctx.close();
} else {
  console.log(`\nAttente de la version ${attendu} en ligne (cache GitHub Pages : jusqu'à 10 min)`);
  {
    const nav = await chromium.launch();
    const p = await (await nav.newContext()).newPage();
    let vu = null;
    for (let i = 0; i < 60 && vu !== attendu; i++) {
      if (i) await p.waitForTimeout(15000);
      vu = await p.goto(U + 'sw.js?' + Date.now()).then(r => r.text()).then(t => t.match(/const VERSION = '([^']+)'/)?.[1]).catch(() => null);
    }
    v(vu === attendu, `sw.js en ligne en version ${vu}`);
    await nav.close();
  }

  console.log('\nA. Utilisateur existant : profil persistant, sauvegarde réelle');
  if (!fs.existsSync(F('sauvegarde-avant.json'))) {
    v(false, `pas de relevé « avant » dans ${dossier} : lancer « production.mjs avant » AVANT la fusion`);
  } else {
    const avant = fs.readFileSync(F('sauvegarde-avant.json'), 'utf8');
    const etatAvant = JSON.parse(fs.readFileSync(F('etat-avant.json'), 'utf8'));
    const ctx = await persistant();
    const p = suivre(ctx.pages()[0] ?? await ctx.newPage());
    await p.goto(U + '#/entrainement'); await attendre(p, '.prochaine', 30000);
    const bandeau = await p.waitForSelector('.bandeau-maj button', { timeout: 120000 }).catch(() => null);
    if (bandeau) await p.tap('.bandeau-maj button');
    else { await p.reload(); await p.waitForTimeout(5000); await p.reload(); }
    let noms = [];
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(2000);
      noms = await p.evaluate(() => caches.keys()).catch(() => []);
      if (noms.length === 1 && noms[0] === `elec-learning-${attendu}`) break;
    }
    await attendre(p, '.prochaine', 30000);
    v(!!bandeau, `bandeau « Nouvelle version prête » proposé et touché (${etatAvant.version} → ${await version(p)})`);
    v(noms.join() === `elec-learning-${attendu}` && !(await p.$('.bandeau-maj')), `un seul cache, à la bonne version (${noms.join(', ')}), bandeau disparu`);
    const manquants = await p.evaluate(async () => {
      const texte = await (await fetch('sw.js', { cache: 'no-store' })).text();
      const liste = [...texte.matchAll(/^ {2}'([^']+)',?$/gm)].map(m => m[1]).filter(f => f !== './');
      const cles = await caches.keys();
      if (!cles.length) return { total: liste.length, absents: ['(aucun cache)'] };
      const cache = await caches.open(cles[0]);
      const absents = [];
      for (const f of liste) if (!(await cache.match(f))) absents.push(f);
      return { total: liste.length, absents };
    });
    v(manquants.total > 0 && manquants.absents.length === 0, `${manquants.total} fichiers de sw.js dans le cache hors ligne${manquants.absents.length ? ` — absents : ${manquants.absents.join(', ')}` : ''}`);
    const s = await sauvegarde(p);
    const diff = s === avant ? [] : (() => { const a = JSON.parse(avant), b = JSON.parse(s ?? '{}'); return Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])); })();
    v(s === avant, `sauvegarde identique octet pour octet après la mise à jour${diff.length ? ` — champs changés : ${diff.join(', ')} (à expliquer dans le rapport)` : ''}`);
    const etat = { carte: await carte(p), prochaine: await prochaine(p) };
    v(etat.carte === etatAvant.carte, `carte des modules identique avant / après (${etat.carte})`);
    v(etat.prochaine === etatAvant.prochaine, `prochaine séance inchangée (${etat.prochaine})`);
    const vides = await parcourir(p);
    v(vides.length === 0, `${ROUTES.length} écrans affichés avec leurs données${vides.length ? ` — vides : ${vides.join(', ')}` : ''}`);
    v(await sauvegarde(p) === s, 'après le parcours des écrans, rien d\'écrit dans la sauvegarde');
    v(propre(p).length === 0, `aucune erreur JavaScript ni requête échouée${propre(p).length ? ` (${propre(p).join(' | ')})` : ''}`);
    await ctx.close();
  }

  console.log('\nB. Nouvel utilisateur');
  {
    const nav = await chromium.launch();
    const ctx = await nav.newContext({ ...devices['iPhone 13'] });
    const p = suivre(await ctx.newPage());
    await p.goto(U); await p.waitForSelector('#sas [data-profil="formation"]');
    await p.click('#sas [data-profil="formation"]'); await p.waitForSelector('#sas', { state: 'detached' });
    v(await version(p) === attendu, `sas d'entrée puis accueil, version ${attendu} servie`);
    v(await controle(p), 'service worker aux commandes');
    const vides = await parcourir(p);
    v(vides.length === 0, `${ROUTES.length} écrans affichés${vides.length ? ` — vides : ${vides.join(', ')}` : ''}`);
    // Fichiers de l'app (FICHIERS de sw.js) : hors connexion, aucun ne doit être refusé. sw.js lui-même est exclu : le
    // navigateur cherche sa mise à jour sur le réseau, et cet échec-là est normal.
    const fichiersApp = await p.evaluate(async () => {
      const texte = await (await fetch('sw.js', { cache: 'no-store' })).text();
      return [...texte.matchAll(/^ {2}'([^']+)',?$/gm)].map(m => new URL(m[1], location.href).href).filter(f => !f.endsWith('/sw.js'));
    });
    const n = [p.erreurs.length, p.http.length];
    await ctx.setOffline(true);
    // Rechargement complet (pas un simple changement de #) : la page elle-même doit venir du cache du service worker.
    const horsLigne = await p.reload({ waitUntil: 'load' }).then(() => aller(p, '#/entrainement/carte', '.noeud')).then(() => true, () => false);
    await ctx.setOffline(false);
    const refusees = [...p.erreurs.splice(n[0]), ...p.http.splice(n[1])];
    const sansRequete = u => u.split(/[?#]/)[0]; // css/style.css?v=7 est le fichier css/style.css de sw.js
    const appRefusees = refusees.filter(r => r.split(' ').some(m => fichiersApp.includes(sansRequete(m))));
    v(fichiersApp.length > 0 && horsLigne && appRefusees.length === 0, `hors connexion : page rechargée, carte des modules affichée depuis le cache, aucun des ${fichiersApp.length} fichiers de l'app refusé (${refusees.length} requête(s) refusée(s) en tout${refusees.length ? ` : ${refusees.join(' | ')}` : ''})`);
    v(propre(p).length === 0, `aucune erreur JavaScript ni requête échouée${propre(p).length ? ` (${propre(p).join(' | ')})` : ''}`);
    await nav.close();
  }

  if (scenario) {
    console.log(`\nC. Scénario de l'étape : ${path.basename(scenario)}`);
    const nav = await chromium.launch();
    try {
      const { default: executer } = await import(pathToFileURL(path.resolve(scenario)).href);
      await executer({ nav, devices, U, R, v, suivre, propre, net });
    } catch (err) {
      v(false, `scénario interrompu : ${err.message.split('\n')[0]}`);
    } finally {
      await nav.close();
    }
  }
}

console.log(`\n${ok} vérification(s) réussie(s), ${echecs.length} échec(s).`);
if (echecs.length) { console.log(echecs.map(m => '  ✘ ' + m).join('\n')); process.exit(1); }
