// P22 et geste « retour » : pendant une séance ou un exercice, la barre du bas est cachée ; commencé, « Retour » et le geste
// « retour » du téléphone (ici : le retour du navigateur, le même événement) demandent la même confirmation. Refusée, l'écran
// n'a pas bougé. Limite : Chromium ne joue pas le balayage de Safari ; à vérifier au doigt sur un iPhone.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { MODULES } from '../js/modules-donnees.js';
import { chargerPlaywright, nouvellePage, RACINE } from './outils.mjs';

const donnees = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));

export default async function ({ t, url: U, navigateur }) {
  const { contexte, page: p } = await nouvellePage(navigateur);
  const iso = donnees('isolement.json')[0].id, exo = donnees('logique-batiment.json').exercices[0].id, dep = donnees('depannage.json').scenarios?.[0]?.id ?? donnees('depannage.json')[0].id;
  const accueil = () => p.waitForSelector('#vue .prochaine');
  // Passe par le Carnet puis l'accueil : l'exercice a toujours un écran de l'app derrière lui.
  const aller = async (hash, sel) => { await p.goto(U + '#/profil'); await p.waitForSelector('.bloc-erreurs'); await p.goto(U + '#/entrainement'); await accueil(); await p.goto(U + hash); await p.waitForSelector(sel); };
  const barre = () => p.evaluate(() => getComputedStyle(document.querySelector('.tabbar')).display !== 'none');
  const premierChoix = async () => { await p.locator('.choix-btn').first().click(); await p.waitForSelector('#suivant'); };
  let demandes = 0, accepter = false, message = '';
  p.on('dialog', d => { demandes++; message = d.message(); return accepter ? d.accept() : d.dismiss(); });

  t.section('Barre du bas : cachée pendant une séance ou un exercice, seulement là');
  const ecrans = [
    ['questions', '#/entrainement/reco?n=1', '.choix-btn', false], ['question seule', '#/entrainement/reco?refaire=mat-arret-urgence', '.choix-btn', false], ['calculs', '#/entrainement/calcul?n=1', '.enonce', false],
    ['isolement', `#/entrainement/isolement?s=${iso}`, '#tester', false], ['logique câblée', `#/entrainement/logique?e=${exo}`, '.choix-btn', false],
    ['schéma', '#/entrainement/schema?seance=1', '.choix-btn', false], ['positionnement', '#/entrainement/positionnement', '.choix-btn', false],
    ['choix du niveau', '#/entrainement/reco', '#vue a', true], ['liste des mesures', '#/entrainement/isolement', '.ligne-isolement', true], ['liste de logique', '#/entrainement/logique', '#vue a', true],
    ['accueil du schéma', '#/entrainement/schema', '.schema-intro', true], ['accueil de l\'examen', '#/entrainement/examen', '#commencer-examen', true], ['charte', '#/charte', '.charte-bloc .session-entete', true]
  ];
  const vues = {};
  for (const [nom, hash, sel] of ecrans) { await p.goto(U + hash); await p.waitForSelector(sel); vues[nom] = await barre(); }
  t.ok(isDeepStrictEqual(vues, Object.fromEntries(ecrans.map(([nom, , , visible]) => [nom, visible]))), `barre visible : ${Object.keys(vues).filter(n => vues[n]).join(', ')} ; cachée : ${Object.keys(vues).filter(n => !vues[n]).join(', ')}`);

  t.section('Séance ou exercice commencé : « Retour » et le geste « retour » demandent d\'abord');
  const exercices = [
    ['questions', '#/entrainement/reco?n=1', '.choix-btn', premierChoix, 'garde'],
    ['calculs', '#/entrainement/calcul?n=1', '#je-ne-sais-pas', async () => { await p.click('#je-ne-sais-pas'); await p.waitForSelector('#suivant'); }, 'garde'],
    ['examen', '#/entrainement/examen', '#commencer-examen', async () => { await p.click('#commencer-examen'); await p.locator('.choix-btn').first().click(); await p.waitForSelector('[data-commence]'); }, 'garde'],
    ['cas de panne', '#/entrainement/panne?c=commande-hs', '.etape', () => p.locator('.etape .choix-btn').first().click()],
    ['banc', '#/entrainement/banc?panne=fu1-fondu', '.console-banc', async () => { if (await p.$('.poignee-console[aria-expanded="false"]')) await p.click('.poignee-console'); await p.click('[data-onglet-banc="actions"]'); await p.click('[data-action="consigner"]'); }],
    ['dépannage', `#/entrainement/depannage?s=${dep}`, '#dep-suivant', () => p.click('#dep-suivant')],
    ['isolement', `#/entrainement/isolement?s=${iso}`, '#tester', () => p.click('[data-prep="consigne"]')],
    ['logique câblée, étape 1', `#/entrainement/logique?e=${exo}`, '.choix-btn', premierChoix],
    ['logique câblée, étape 2', `#/entrainement/logique?e=${exo}`, '.choix-btn', async () => { await premierChoix(); await p.click('#suivant'); await p.waitForSelector('#pourquoi'); }],
    ['schéma', '#/entrainement/schema?seance=1', '.choix-btn', premierChoix],
    ['schéma, question 2', '#/entrainement/schema?seance=1', '.choix-btn', async () => { await premierChoix(); await p.click('#suivant'); }],
    ['positionnement', '#/entrainement/positionnement', '.choix-btn', premierChoix]
  ];
  // Tout ce que montre l'écran (hors chronomètre), et la preuve qu'il n'a pas été redessiné.
  const releve = () => p.evaluate(() => { const v = document.querySelector('#vue'); return `${v.temoin} ${location.href} ${v.textContent.replace(/\d\d:\d\d/, '')}`; });
  for (const [nom, hash, sel, geste, garde] of exercices) {
    await aller(hash, sel); await geste(); demandes = 0; accepter = false;
    await p.evaluate(() => { document.querySelector('#vue').temoin = 'intact'; });
    const avant = await releve();
    await p.click('#retour'); const bouton = demandes === 1 && await releve() === avant, texte = message;
    const refus = [];
    for (let i = 2; i <= 3; i++) { await p.goBack(); await p.waitForFunction(h => location.hash === h, hash); refus.push(demandes === i && message === texte && await releve() === avant); }
    accepter = true; await p.goBack(); await accueil(); const parGeste = demandes === 4 && await barre();
    await aller(hash, sel); await geste(); demandes = 0; await p.click('#retour'); await accueil();
    t.ok(bouton && refus.every(Boolean) && parGeste && demandes === 1 && texte.includes(garde ? 'tu pourras la reprendre depuis l\'accueil' : 'tu le reprendras au début'),
      `${nom} : une demande au bouton, une à chaque geste ; refusée, rien n'a bougé ; acceptée, on sort (« ${texte} »)`);
    if (garde) t.ok(await p.locator(`.carte-reprise[href*="/${hash.match(/(reco|calcul|examen)/)[0]}"]`).count() === 1, `${nom} : promesse tenue, la séance est à reprendre sur l'accueil`);
  }

  t.section('Rien à perdre : pas de demande');
  demandes = 0; accepter = false;
  await aller('#/entrainement/reco?n=2', '.choix-btn'); await p.goBack(); await accueil();
  await aller('#/entrainement/reco?refaire=mat-arret-urgence', '.choix-btn'); await premierChoix(); await p.goBack(); await accueil();
  await aller('#/entrainement/calcul?refaire=ohm', '#je-ne-sais-pas'); await p.click('#je-ne-sais-pas'); await p.waitForSelector('#suivant'); await p.goBack(); await accueil();
  await aller(`#/entrainement/isolement?s=${iso}`, '#tester'); await p.click('[data-prep="consigne"]'); await p.locator('[data-verdict]').first().click(); await p.waitForSelector('.bilan'); await p.goBack(); await accueil();
  t.ok(demandes === 0, 'pas commencé, question ou calcul seul, rapport affiché : le geste « retour » sort tout de suite');
  await aller(`#/entrainement/isolement?s=${iso}`, '#tester'); await p.click('[data-prep="consigne"]');
  await p.evaluate(() => { location.hash = '#/profil'; }); await p.waitForSelector('.bloc-erreurs');
  t.ok(demandes === 0, 'un lien de l\'app touché pendant l\'exercice (navigation d\'ordinateur) : comme avant, sans demande');

  // Deux adresses à la suite avant que l'app l'apprenne : rapport, accueil, même exercice.
  await aller(`#/entrainement/isolement?s=${iso}`, '#tester'); await p.click('[data-prep="consigne"]'); await p.locator('[data-verdict]').first().click(); await p.waitForSelector('.bilan');
  await p.evaluate(() => { const h = location.hash; location.hash = '#/entrainement'; location.hash = h; });
  const rouvert = await p.waitForSelector('#tester', { timeout: 4000 }).then(() => true, () => false); await p.waitForTimeout(500);
  t.ok(rouvert && await p.locator('#tester').count() === 1 && p.url().endsWith(`isolement?s=${iso}`), 'rapport, puis accueil et même exercice d\'un trait : l\'exercice est bien rouvert');

  // Adresse inconnue (redirigée vers l'accueil), puis aussitôt une autre : c'est la dernière demandée qui reste. Course : 25 essais.
  await aller('#/entrainement', '.salut'); let perdues = 0;
  for (let i = 0; i < 25; i++) {
    await p.goto(U + '#/x'); await p.goto(U + '#/profil'); await p.waitForTimeout(120);
    if (!p.url().endsWith('#/profil')) perdues++;
    await aller('#/entrainement', '.salut');
  }
  t.ok(!perdues, `adresse inconnue, puis aussitôt le Carnet, 25 fois : le Carnet reste ouvert (${perdues} perdue)`);

  t.section('Écran qui redirige : « Retour » ne tourne pas en rond');
  // Rien à réviser, module sans calcul, ancien lien : l'adresse demandée mène à une autre.
  const sansCalcul = MODULES.find(m => !m.calcul.length).id;
  for (const [nom, hash, arrivee] of [['révision vide, questions', '#/entrainement/reco?revision=1', '#/entrainement/revision'], ['révision vide, calculs', '#/entrainement/calcul?revision=1', '#/entrainement/revision'],
    [`calculs du module ${sansCalcul}, qui n'en a pas`, `#/entrainement/calcul?m=${sansCalcul}`, `#/entrainement/module?m=${sansCalcul}`]]) {
    const { contexte: c, page: q } = await nouvellePage(navigateur);
    const arriver = async () => { await q.waitForFunction(h => location.hash === h, arrivee); await q.waitForTimeout(150); };
    const sortir = async () => { await q.click('#retour'); return q.waitForSelector('#vue .prochaine', { timeout: 3000 }).then(() => true, () => false); };
    await q.goto(U + '#/profil'); await q.waitForSelector('.bloc-erreurs'); await q.goto(U + '#/entrainement'); await q.waitForSelector('#vue .prochaine');
    await q.goto(U + hash); await arriver(); const depuisAccueil = await sortir();
    const { contexte: c2, page: q2 } = await nouvellePage(navigateur);
    await q2.goto(U + hash); await q2.waitForFunction(h => location.hash === h, arrivee); await q2.waitForTimeout(150); await q2.click('#retour');
    const direct = await q2.waitForSelector('#vue .prochaine', { timeout: 3000 }).then(() => true, () => false);
    t.ok(depuisAccueil && direct, `${nom} : « Retour » ramène à l'accueil (depuis l'accueil : ${depuisAccueil}, ouvert directement : ${direct})`);
    await c.close(); await c2.close();
  }
  // Ancien lien vers un exercice : la redirection ne fausse pas le compte des écrans, le geste refusé remet l'adresse.
  await p.goto(U + '#/profil'); await p.waitForSelector('.bloc-erreurs'); await p.goto(U + '#/entrainement'); await accueil();
  await p.goto(U + '#/dojo/schema?seance=1'); await p.waitForSelector('.choix-btn'); await premierChoix(); demandes = 0; accepter = false;
  await p.goBack(); const remise = await p.waitForFunction(() => location.hash === '#/entrainement/schema?seance=1', null, { timeout: 3000 }).then(() => true, () => false);
  t.ok(remise && demandes === 1, `ancien lien #/dojo vers un exercice : geste refusé, l'adresse est remise (${remise}, ${demandes} demande)`);
  demandes = 0;

  t.section('Au doigt, depuis l\'accueil');
  // Un lien vers l'adresse déjà ouverte peut lui faire perdre sa marque, selon le navigateur : le geste demande quand même.
  await aller('#/profil', '.bloc-erreurs'); await p.click('[data-onglet="entrainement"]'); await accueil(); await p.click('[data-onglet="entrainement"]');
  await p.click('.modes a[href="#/entrainement/schema"]'); await p.waitForSelector('.schema-intro'); await p.evaluate(() => history.replaceState(null, ''));
  await p.click('.schema-intro .btn.principal'); await p.waitForSelector('.choix-btn'); await premierChoix();
  await p.goBack(); await p.waitForFunction(() => location.hash.includes('seance=1'));
  t.ok(demandes === 1 && await p.locator('.explication').count() === 1, 'écran d\'avant dont l\'adresse a perdu sa marque : une demande, et la correction est toujours à l\'écran');
  // Historique : accueil, accueil du schéma, séance.
  await p.evaluate(() => { document.querySelector('#vue').temoin = 'saut'; history.go(-2); }); for (let k = 0; k < 100 && demandes < 2; k++) await p.waitForTimeout(100);
  await p.waitForFunction(() => location.hash.includes('seance=1'), null, { timeout: 5000 }).catch(() => {});
  t.ok(demandes === 2 && await p.evaluate(() => location.hash.includes('seance=1') && document.querySelector('#vue').temoin === 'saut'), 'saut de deux écrans d\'un coup (appui long), refusé : l\'adresse et l\'écran reviennent');
  accepter = true; await p.click('#retour');
  t.ok(await p.waitForSelector('.schema-intro', { timeout: 4000 }).then(() => true, () => false), '« Retour » accepté : l\'écran d\'où l\'on vient, pas l\'accueil');
  // Première adresse ouverte (lien direct), quittée puis retrouvée par le geste : aucun écran de l'app derrière.
  const { contexte: c1, page: p1 } = await nouvellePage(navigateur); p1.on('dialog', d => d.accept());
  await p1.goto(`${U}#/entrainement/isolement?s=${iso}`); await p1.waitForSelector('#tester');
  await p1.evaluate(() => { location.hash = '#/profil'; }); await p1.waitForSelector('.bloc-erreurs'); await p1.goBack(); await p1.waitForSelector('#tester');
  await p1.click('[data-prep="consigne"]'); await p1.click('#retour');
  t.ok(await p1.waitForSelector('#vue .prochaine', { timeout: 4000 }).then(() => true, () => false), 'exercice ouvert par un lien direct : « Retour » mène à l\'accueil, sans quitter l\'app');
  await c1.close();
  t.ok(p.erreurs.length === 0, 'retour : aucune erreur dans la console' + (p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''));
  await contexte.close();

  // Chromium, quand on recule par son interface, saute les adresses ajoutées sans toucher la page ; Playwright (goBack), non.
  // D'où une extension minuscule qui recule comme l'utilisateur, et aucun p.evaluate ni p.click entre les gestes : ils comptent comme un toucher.
  t.section('Le vrai retour du navigateur : plusieurs refus de suite, sans toucher la page');
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'retour-')), ext = path.join(dossier, 'ext');
  fs.mkdirSync(ext);
  fs.writeFileSync(path.join(ext, 'manifest.json'), '{"manifest_version":3,"name":"retour","version":"1","permissions":["tabs"],"background":{"service_worker":"bg.js"}}');
  fs.writeFileSync(path.join(ext, 'bg.js'), "self.reculer = async () => { const [o] = await chrome.tabs.query({ url: 'http://127.0.0.1/*' }); await chrome.tabs.goBack(o.id); };");
  const pw = chargerPlaywright(), { defaultBrowserType: _n, ...iphone } = pw.devices['iPhone 13'];
  const vrai = await pw.chromium.launchPersistentContext(path.join(dossier, 'profil'), { channel: 'chromium', headless: true, ...iphone, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  try {
    await vrai.addInitScript(() => { localStorage['elec-learning:v1'] ??= JSON.stringify({ version: 1, profil: 'formation' }); });
    const deLExtension = x => x.url().startsWith('chrome-extension');
    const fond = vrai.serviceWorkers().find(deLExtension) ?? await vrai.waitForEvent('serviceworker', { predicate: deLExtension });
    const q = await vrai.newPage(), attendre = ms => new Promise(f => setTimeout(f, ms));
    let n = 0, oui = false;
    q.on('dialog', d => { n++; return oui ? d.accept() : d.dismiss(); });
    await q.goto(U); await q.waitForSelector('#vue .prochaine');
    await q.click('.modes a[href="#/entrainement/isolement"]'); await q.click('.ligne-isolement a, a.ligne-isolement'); await q.click('[data-prep="consigne"]'); await attendre(300);
    const url = q.url(), suite = [];
    const quand = async f => { for (let k = 0; k < 100 && !f(); k++) await attendre(100); await attendre(200); };   // 10 s au plus, sans toucher la page
    for (let i = 1; i <= 3; i++) { await fond.evaluate(() => self.reculer()).catch(() => {}); await quand(() => n >= i && q.url() === url); suite.push(`${n} demande(s), ${q.url() === url ? 'resté' : q.url()}`); }
    oui = true; await fond.evaluate(() => self.reculer()).catch(() => {}); await quand(() => q.url() !== url);
    t.ok(isDeepStrictEqual(suite, ['1 demande(s), resté', '2 demande(s), resté', '3 demande(s), resté']) && n === 4 && q.url().endsWith('#/entrainement/isolement'), `trois refus de suite : ${suite.join(' ; ')} ; puis oui : la liste des mesures (${q.url().split('#')[1] ?? q.url()})`);
  } finally { await vrai.close(); fs.rmSync(dossier, { recursive: true, force: true }); }
}
