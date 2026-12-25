// Plus jamais d'écran vide (js/secours.js, router de js/app.js), version de production (cache d'abord), hors connexion.
// Le défaut vu en jouant : un seul des fichiers JS se perd au démarrage, et l'app entière reste vide, sans rien dire.
// Chaque panne est provoquée : fichier perdu une fois, fichier absent du cache, données absentes, fichier qui n'arrive jamais,
// versions mélangées, écran qui plante. À chaque fois : un message clair, deux boutons qui marchent, progression intacte.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, demarrerServeur, nouvellePage } from './outils.mjs';

const MESSAGE = /Cet écran ne s'est pas chargé\. Ta progression est gardée\. Touche «\sRéessayer\s»\.\s*Réessayer\s*Retour à l'accueil/;
const ATTENTE = /L'app met du temps à s'ouvrir\. Elle se charge encore, ou le réseau est trop lent\. Ta progression est gardée\. Tu peux attendre, ou toucher «\sRéessayer\s»\.\s*Réessayer\s*Retour à l'accueil/;
const net = s => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim();

export default async function ({ t, navigateur }) {
  t.section('Écran vide : l\'app se relance seule, ou le dit clairement');
  const serveur = await demarrerServeur(undefined, { version: 'test-1' });
  const U = serveur.url, BANC = '#/entrainement/banc?circuit=eclairage';
  const ouvertes = [];
  // App installée (service worker, cache complet), avec une progression à ne pas perdre.
  async function installee() {
    const { contexte, page: p } = await nouvellePage(navigateur);
    ouvertes.push(contexte);
    await p.goto(U); await p.waitForSelector('.carte-rang');
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.evaluate(() => { const e = JSON.parse(localStorage['elec-learning:v1']); e.xp = 321; e.preferences = { ...e.preferences, visiteBanc: true, tutoBanc: true }; localStorage['elec-learning:v1'] = JSON.stringify(e); });
    await p.reload(); await p.waitForSelector('.carte-rang');
    return { c: contexte, p };
  }
  const oublier = (p, fin) => p.evaluate(async fin => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (r.url.endsWith(fin)) await c.delete(r); } }, fin);
  const xp = p => p.evaluate(() => JSON.parse(localStorage['elec-learning:v1']).xp);
  const notees = p => p.evaluate(() => JSON.parse(localStorage['elec-learning:erreurs'] ?? '[]'));
  const vue = async p => net(await p.textContent('#vue'));
  const attendreVue = (p, re, timeout = 6000) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('#vue')?.textContent.replace(/\s+/g, ' ') ?? ''), re.source, { timeout }).then(() => true, () => false);
  const essayer = async (nom, f) => { try { await f(); } catch (err) { t.ok(false, `${nom} : interrompu, ${err.message.split('\n')[0]}`); } };

  try {
    await essayer('fichier perdu une fois', async () => {
      const { c, p } = await installee();
      await c.setOffline(true);
      // Un module se perd au démarrage, une seule fois, alors qu'il est dans le cache (le navigateur l'abandonne : net::ERR_ABORTED).
      await c.serviceWorkers()[0].evaluate(() => {
        const vrai = Cache.prototype.match; self.demandes = 0;
        Cache.prototype.match = function (r, o) { return String(r.url).endsWith('js/dimensions.js') && self.demandes++ === 0 ? Promise.reject(new Error('perdu')) : vrai.call(this, r, o); };
      });
      await p.goto('about:blank'); await p.goto(U + BANC, { waitUntil: 'commit' });
      const ouvert = await p.waitForSelector('.tableau-bord', { timeout: 8000 }).then(() => true, () => false);
      const l = ouvert ? await notees(p) : [], demandes = await c.serviceWorkers()[0].evaluate(() => self.demandes);
      t.ok(ouvert && demandes === 2 && await xp(p) === 321 && l.length === 1 && l[0].quoi === 'Fichier non chargé : js/app.js' && l[0].ecran === 'entrainement/banc?circuit=eclairage',
        `hors connexion, un fichier JS perdu au démarrage : l'app se relance seule sur l'écran demandé, progression gardée, erreur notée${ouvert ? '' : ` — écran « ${await vue(p)} »`}`);
    });

    await essayer('fichier absent', async () => {
      const { c, p } = await installee();
      await oublier(p, 'js/banc.js'); await c.setOffline(true);
      let chargements = 0;
      p.on('request', r => { if (r.isNavigationRequest()) chargements++; });
      await p.goto('about:blank'); chargements = 0;
      await p.goto(U + BANC, { waitUntil: 'commit' });
      const dit = await attendreVue(p, MESSAGE);
      await p.waitForTimeout(1500);
      t.ok(dit && chargements === 2 && await xp(p) === 321 && (await notees(p))[0]?.n === 2,
        `fichier JS absent du cache, hors connexion : une seule relance (jamais en boucle), puis le message et ses deux boutons — ${dit ? 'message affiché' : `écran « ${await vue(p)} »`}, ${chargements} ouvertures`);
      if (!dit) return;
      await c.setOffline(false);
      await p.click('[data-secours="reessayer"]');
      const repare = await p.waitForSelector('.tableau-bord', { timeout: 8000 }).then(() => true, () => false);
      await c.setOffline(true); await p.reload();
      t.ok(repare && await p.waitForSelector('.tableau-bord', { timeout: 8000 }).then(() => true, () => false) && await xp(p) === 321,
        'réseau revenu, « Réessayer » : l\'écran demandé s\'ouvre, le fichier est remis en cache, l\'app marche de nouveau hors connexion');
    });

    await essayer('données absentes', async () => {
      const { c, p } = await installee();
      await oublier(p, 'data/banc-eclairage.json'); await c.setOffline(true);
      await p.evaluate(h => { location.hash = h; }, BANC);
      const dit = await attendreVue(p, MESSAGE), role = await p.locator('#vue [role="alert"]').count(), l = await notees(p);
      const tailles = await p.locator('#vue [data-secours]').evaluateAll(b => b.map(x => x.getBoundingClientRect().height));
      if (dit) await p.click('[data-secours="accueil"]');
      const accueil = await p.waitForSelector('.carte-rang', { timeout: 8000 }).then(() => true, () => false);
      t.ok(dit && role === 1 && tailles.length === 2 && tailles.every(h => h >= 44) && l.length === 1 && l[0].ecran.startsWith('entrainement/banc') && accueil && p.url().endsWith('#/entrainement') && await xp(p) === 321,
        `données d'un banc absentes, hors connexion : message (annoncé, boutons de 44 px), erreur notée, « Retour à l'accueil » ouvre l'accueil${dit ? '' : ` — écran « ${(await vue(p)).slice(0, 80)} »`}`);
    });

    await essayer('écran qui n\'arrive pas', async () => {
      const { p } = await installee();
      await oublier(p, 'data/banc-eclairage.json');
      serveur.regler({ delai: 10500 });
      const avant = await p.textContent('#titre');
      await p.evaluate(h => { location.hash = h; }, BANC);
      await p.waitForTimeout(5000);
      const patient = await p.locator('.carte-rang').count() === 1;   // rien n'est annoncé trop tôt
      const dit = await attendreVue(p, MESSAGE, 5000), titre = await p.textContent('#titre');
      const arrive = await p.waitForSelector('.tableau-bord', { timeout: 8000 }).then(() => true, () => false);
      serveur.regler({ delai: 0 });
      t.ok(avant !== 'Oups' && patient && dit && titre === 'Oups' && arrive && await p.textContent('#titre') !== 'Oups' && !await p.locator('.ecran-secours').count(),
        'réseau qui ne répond pas : l\'écran d\'avant reste, le message vient après 8 s, et l\'écran demandé prend sa place s\'il finit par arriver (titre compris)');
    });

    await essayer('app qui ne s\'ouvre pas', async () => {
      const { p } = await installee();
      await oublier(p, 'js/banc.js');
      await p.goto('about:blank'); serveur.regler({ delai: 60000 });
      await p.goto(U + BANC, { waitUntil: 'commit' });
      const dit = await attendreVue(p, ATTENTE, 13000);
      serveur.regler({ delai: 0 });
      t.ok(dit && /ne s'est pas ouverte en 10 s/.test((await notees(p))[0]?.quoi ?? '') && await xp(p) === 321,
        'un fichier JS qui n\'arrive jamais, sans aucune erreur du navigateur : le message s\'affiche après 10 s');
    });

    // Sans service worker : un ancien fichier (gardé 10 min par le navigateur) avec le nouveau reste de l'app. Export manquant : les fichiers
    // ne s'assemblent pas (util.js), ou app.js s'arrête en cours de route (storage.js, importé d'un bloc).
    for (const [ancien, motif, erreur] of [['/js/util.js', 'export function esc', /does not provide an export/], ['/js/storage.js', 'export async function demanderPersistance', /demanderPersistance is not a function/]]) await essayer(`versions mélangées, ${ancien}`, async () => {
      const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
      ouvertes.push(c);
      let demandes = 0;
      serveur.regler({ cache: 'max-age=600', modifier: (f, texte) => (f === ancien && ++demandes === 1 ? texte.replace(motif, motif.slice(7)) : undefined) });
      await p.goto(U + '#/entrainement/calcul?n=1', { waitUntil: 'commit' });
      const ouvert = await p.waitForSelector('.clavier', { timeout: 9000 }).then(() => true, () => false);
      serveur.regler({ cache: null, modifier: null });
      t.ok(ouvert && demandes === 2 && erreur.test((await notees(p))[0]?.quoi ?? ''),
        `juste après une mise en ligne, un ancien fichier mélangé aux nouveaux (${ancien}) : tout est redemandé, l'app s'ouvre${ouvert ? '' : ` — écran « ${await vue(p)} »`}`);
    });

    await essayer('sans réseau ni installation', async () => {
      const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
      ouvertes.push(c);
      await c.route('**/js/banc.js', r => r.abort());
      await p.goto(U, { waitUntil: 'commit' });
      const dit = await attendreVue(p, MESSAGE, 9000);
      await c.setOffline(true);
      if (dit) await p.click('[data-secours="reessayer"]');
      t.ok(dit && await attendreVue(p, /Pas de réseau, et l'app n'est pas encore prête hors connexion\. Ta progression est gardée\. Retrouve du réseau/),
        'réseau coupé pendant la toute première ouverture : « Réessayer » le dit, sans tomber sur la page d\'erreur du navigateur');
    });

    // Défauts trouvés à la relecture : le filet ne doit jamais gêner une app qui s'ouvre. Trois cas indépendants, joués ensemble.
    await Promise.all([
      essayer('« Réessayer », puis l\'app arrive quand même', async () => {
        const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
        ouvertes.push(c);
        let liberer, essais = 0;
        const attente = new Promise(ok => { liberer = ok; });
        await c.route('**/js/banc.js', async r => { await attente; await r.continue().catch(() => {}); });
        await c.route('**/js/app.js', async r => { if (essais++) await new Promise(ok => setTimeout(ok, 3500)); await r.continue().catch(() => {}); });   // redemandé par « Réessayer » : lent
        await p.goto(U + '#/entrainement/calcul?n=1', { waitUntil: 'commit' });
        const dit = await attendreVue(p, ATTENTE, 13000);
        await p.evaluate(() => { globalThis.temoin = 1; }); await p.click('[data-secours="reessayer"]'); liberer();
        const ouvert = await p.waitForSelector('.clavier', { timeout: 3000 }).then(() => true, () => false);
        await p.waitForTimeout(5500);   // au-delà des 5 s que « Réessayer » accorde aux fichiers
        t.ok(dit && ouvert && essais === 2 && await p.evaluate(() => globalThis.temoin === 1) && await p.locator('.clavier').count() === 1, '« Réessayer » touché, puis l\'exercice s\'ouvre de lui-même : pas de rechargement, la réponse en cours n\'est pas perdue');
      }),
      // Une connexion peut n'échouer qu'au bout d'une minute ou plus : la relance déjà tentée compte toujours. Stockage de session
      // refusé en écriture : aucune relance, le message tout de suite.
      ...[['relance déjà tentée il y a 2 minutes', () => { if (!sessionStorage['elec-learning:relance']) sessionStorage['elec-learning:relance'] = String(Date.now() - 120000); }],
        ['stockage de session refusé en écriture', () => { const vrai = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { if (this === sessionStorage) throw new Error('refusé'); return vrai.apply(this, a); }; }]
      ].map(([nom, preparer]) => essayer(nom, async () => {
        const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block', profil: null });
        ouvertes.push(c);
        let chargements = 0;
        p.on('request', r => { if (r.isNavigationRequest()) chargements++; });
        await p.addInitScript(preparer);
        await c.route('**/js/banc.js', r => r.abort());
        await p.goto(U, { waitUntil: 'commit' });
        const dit = await attendreVue(p, MESSAGE, 5000);
        await p.waitForTimeout(1000);
        t.ok(dit && chargements === 1, `un fichier échoue, ${nom} : le message, sans relance (${chargements} ouvertures)`);
      })),
      essayer('message d\'attente, puis échec', async () => {
        const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
        ouvertes.push(c);
        let chargements = 0;
        p.on('request', r => { if (r.isNavigationRequest()) chargements++; });
        await c.route('**/js/banc.js', async r => { if (chargements === 1) await new Promise(ok => setTimeout(ok, 11500)); await r.abort().catch(() => {}); });
        await p.goto(U, { waitUntil: 'commit' });
        const patiente = await attendreVue(p, ATTENTE, 13000), dit = await attendreVue(p, MESSAGE, 8000);
        t.ok(patiente && dit && chargements === 2, `« elle se charge encore », puis un fichier échoue : relance, puis le vrai message, jamais une attente sans fin (${chargements} ouvertures)`);
      }),
      essayer('premier lancement, données lentes', async () => {
        const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block', profil: null });
        ouvertes.push(c);
        await p.addInitScript(() => new MutationObserver(() => { if (document.querySelector('.ecran-secours')) globalThis.vuSecours = true; }).observe(document, { childList: true, subtree: true }));
        await c.route('**/data/*.json', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue().catch(() => {}); });
        await p.goto(U, { waitUntil: 'commit' }); await p.waitForSelector('#sas [data-profil="debutant"]');
        await p.waitForFunction(() => performance.now() > 9300); await p.tap('#sas [data-profil="debutant"]');
        await p.waitForFunction(() => performance.now() > 11000 && document.querySelector('#vue').textContent.trim());
        t.ok(!await p.evaluate(() => globalThis.vuSecours) && !(await notees(p)).length, 'choix du profil lu pendant 9 s, puis données lentes : aucun message, aucune fausse erreur notée');
      }),
      essayer('erreur sans gravité pendant l\'ouverture', async () => {
        const { contexte: c, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
        ouvertes.push(c);
        let chargements = 0;
        p.on('request', r => { if (r.isNavigationRequest()) chargements++; });
        await p.addInitScript(() => {
          new MutationObserver(() => { if (document.querySelector('.ecran-secours')) globalThis.vuSecours = true; }).observe(document, { childList: true, subtree: true });
          navigator.storage.persisted = async () => false; navigator.storage.persist = async () => { throw new Error('refusé'); };
          const guet = setInterval(() => {   // dès que le filet est chargé, avant le premier écran
            if (!globalThis.secours) return;
            clearInterval(guet); globalThis.ecranAvant = document.querySelector('#vue')?.textContent.trim() ?? '';
            Promise.reject(new Error('essai : promesse sans gravité')); setTimeout(() => { throw new Error('essai : erreur sans gravité'); });
          }, 5);
        });
        await c.route('**/data/*.json', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue().catch(() => {}); });
        await p.goto(U + BANC, { waitUntil: 'commit' });
        const ouvert = await attendreVue(p, /Guide du banc/, 9000), l = (await notees(p)).map(e => e.quoi);
        t.ok(ouvert && chargements === 1 && await p.evaluate(() => globalThis.ecranAvant === '' && !globalThis.vuSecours) && l.length === 2 && l.every(q => /sans gravité/.test(q)), `erreurs sans gravité pendant que le premier écran se charge : notées, ni relance ni message${ouvert && chargements === 1 ? '' : ` — ${chargements} ouvertures, notées : ${l.join(' ; ')}`}`);
      })
    ]);

    await essayer('écran qui se vide', async () => {
      const { p } = await installee();
      await p.evaluate(() => { sessionStorage['elec-learning:relance'] = '1'; }); await p.reload(); await p.waitForSelector('.carte-rang');
      t.ok(await p.evaluate(() => sessionStorage['elec-learning:relance'] === undefined), 'app ouverte : la relance automatique est de nouveau disponible pour une prochaine fois');
      // Un exercice plante après avoir vidé son écran : l'app marche, l'apprenant ne doit pas rester devant rien.
      let chargements = 0;
      p.on('request', r => { if (r.isNavigationRequest()) chargements++; });
      await p.evaluate(() => setTimeout(() => { document.querySelector('#vue').innerHTML = ''; throw new Error('essai : exercice qui plante'); }, 0));
      const dit = await attendreVue(p, MESSAGE);
      t.ok(dit && chargements === 0 && await p.evaluate(() => globalThis.secours.pret) && (await notees(p))[0]?.quoi.includes('essai : exercice qui plante'), 'un écran qui se vide en plein exercice : message, sans relance automatique, erreur notée');
      await p.evaluate(() => { location.hash = '#/profil'; });
      t.ok(await p.waitForSelector('#btn-export', { timeout: 6000 }).then(() => true, () => false), 'les onglets marchent encore depuis le message');
      await p.evaluate(() => setTimeout(() => { throw new Error('essai : sans gravité'); }, 0));
      await p.waitForTimeout(600);
      t.ok(await p.locator('#btn-export').count() === 1 && (await notees(p))[0]?.quoi.includes('sans gravité'), 'une erreur qui laisse l\'écran en place : notée, rien ne change à l\'écran');
      await p.evaluate(() => { for (let i = 0; i < 40; i++) globalThis.secours.noter(`erreur ${i} ${'x'.repeat(500)}`); globalThis.secours.noter('la même'); globalThis.secours.noter('la même'); });
      const l = await notees(p);
      t.ok(l.length === 10 && l[0].quoi === 'la même' && l[0].n === 2 && l.every(e => e.quoi.length <= 160), 'journal borné : 10 erreurs au plus, 160 caractères, la même erreur de suite comptée une fois');
      for (const abime of ['{', 'null', '[1, null, {"quoi": 3}]']) await p.evaluate(a => { localStorage['elec-learning:erreurs'] = a; globalThis.secours.noter('après'); }, abime);
      t.ok((await notees(p)).length === 1, 'journal abîmé : ignoré, il repart de zéro');
      p.on('dialog', d => d.accept());
      await p.click('#btn-effacer'); await p.waitForSelector('#sas');
      t.ok(await p.evaluate(() => localStorage.getItem('elec-learning:erreurs')) === null, '« Tout effacer » : les erreurs notées aussi');
    });

    const html = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8'), code = fs.readFileSync(path.join(RACINE, 'js/secours.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    t.ok(html.indexOf('js/secours.js') > 0 && html.indexOf('js/secours.js') < html.indexOf('js/app.js') && !/<script[^>]*(async|defer)[^>]*secours|type="module" src="js\/secours/.test(html)
      && !/^\s*(import|export)\b/m.test(code) && !/elec-learning:v1/.test(code),
      'secours.js : script classique avant app.js, sans aucun import, et sans jamais toucher à la sauvegarde');
  } finally {
    await Promise.all(ouvertes.map(c => c.close()));
    await serveur.arreter();
  }
}
