// P22 et geste « retour » : pendant une séance ou un exercice, la barre du bas est cachée ; commencé, « Retour » et le geste
// « retour » du téléphone (ici : le retour du navigateur, le même événement) demandent la même confirmation. Refusée, l'écran
// n'a pas bougé. Limite : Chromium ne joue pas le balayage de Safari ; à vérifier au doigt sur un iPhone.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { nouvellePage, RACINE } from './outils.mjs';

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

  t.section('Au doigt, depuis l\'accueil');
  // Un lien vers l'adresse déjà ouverte peut lui faire perdre sa marque, selon le navigateur : le geste demande quand même.
  await aller('#/profil', '.bloc-erreurs'); await p.click('[data-onglet="entrainement"]'); await accueil(); await p.click('[data-onglet="entrainement"]');
  await p.click('.modes a[href="#/entrainement/schema"]'); await p.waitForSelector('.schema-intro'); await p.evaluate(() => history.replaceState(null, ''));
  await p.click('.schema-intro .btn.principal'); await p.waitForSelector('.choix-btn'); await premierChoix();
  await p.goBack(); await p.waitForFunction(() => location.hash.includes('seance=1'));
  t.ok(demandes === 1 && await p.locator('.explication').count() === 1, 'écran d\'avant dont l\'adresse a perdu sa marque : une demande, et la correction est toujours à l\'écran');
  t.ok(p.erreurs.length === 0, 'retour : aucune erreur dans la console' + (p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''));
  await contexte.close();
}
