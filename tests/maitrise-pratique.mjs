// P. Module achevé par une mise en pratique (V1, étape 9, parcours d'avocat-debutant) : quand le dernier critère d'un
// module est un cas de panne, un banc ou une mesure, la maîtrise est annoncée et le bonus versé, comme après une séance.
// Fin d'un cas : « Cas terminé » (certains cas n'ont pas de panne à trouver), le geste dangereux nommé tel quel.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage, confiance } from './outils.mjs';

const H = 3_600_000;
const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();

// Sauvegarde où S01 remplit tous ses critères (questions vues, 2 séances à 90 % à 25 h d'écart), sauf la mise en pratique.
// ajoutsModules : contenu ajouté déjà pris en compte, sinon D6 garderait S01 maîtrisé selon son ancien contenu (sans cas).
function presqueMaitrise(m, t0, ajouts) {
  const stats = {};
  for (const mode of ['reco', 'calcul']) for (const id of m[mode]) ((stats[mode] ??= { sessions: 1, meilleurScore: 9, derniereSession: t0, elements: {} }).elements)[id] = { essais: 1, reussites: 1, recents: '1' };
  return { version: 3, profil: 'formation', ajoutsModules: ajouts, stats, modules: { [m.id]: { seances: [{ t: t0, score: 9, total: 10, mode: 'reco' }, { t: t0 + 25 * H, score: 9, total: 10, mode: 'calcul' }] } } };
}

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const P = await import('../js/progression.js');
  const { AJOUTS_MODULES } = await import('../js/ajouts-modules.js');
  const pannes = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/pannes.json'), 'utf8'));
  t.section('P. Module achevé par un cas de panne : annonce et bonus, comme après une séance');

  const s01 = P.moduleParId('S01');
  const cas = pannes.find(c => c.id === s01.panne[0]);
  const depart = presqueMaitrise(s01, Date.now() - 3 * 24 * H, AJOUTS_MODULES.length);
  const { contexte, page: p } = await nouvellePage(navigateur, { profil: null, serviceWorkers: 'block' });
  await contexte.addInitScript(d => { if (!sessionStorage.getItem('test-pose')) { sessionStorage.setItem('test-pose', '1'); localStorage.setItem('elec-learning:v1', d); } }, JSON.stringify(depart));
  const etatS01 = () => p.evaluate(async () => { const P = await import('./js/progression.js'); const e = P.etatModule((await import('./js/storage.js')).lire(), P.moduleParId('S01')); return { maitrise: e.maitrise, pratiqueRequise: e.pratiqueRequise }; });
  const xp = () => p.evaluate(async () => (await import('./js/storage.js')).lire().xp ?? 0);
  // Joue le cas c : la bonne réponse à chaque étape, précédée une fois d'un geste dangereux si danger.
  const jouer = async (c, { danger = false } = {}) => {
    await p.goto(U + '#/entrainement'); await p.goto(U + `#/entrainement/panne?c=${encodeURIComponent(c.id)}&r=${Date.now()}`); await p.waitForSelector('.etape');
    let joue = false;
    for (const e of c.etapes) {
      await p.waitForSelector('.etape .choix-btn:not([disabled])');
      const i = e.choix.findIndex(x => x.verdict === 'danger');
      if (danger && !joue && i >= 0) { await p.click(`.choix-btn[data-i="${i}"]`); await confiance(p); await p.click('#suite'); await p.waitForSelector('.etape .choix-btn:not([disabled])'); joue = true; }
      await p.click(`.choix-btn[data-i="${e.choix.findIndex(x => x.verdict === 'bon')}"]`); await confiance(p); await p.click('#suite');
    }
    await p.waitForSelector('.rapport-panne');
    return joue;
  };

  await p.goto(U + '#/entrainement'); await p.waitForSelector('.tabbar');
  const avant = await etatS01();
  t.ok(!avant.maitrise && avant.pratiqueRequise, 'départ : S01 a tout sauf sa mise en pratique (non maîtrisé, pratique requise)');

  const xp0 = await xp();
  await jouer(cas);
  const carte = await p.waitForSelector('.celebration', { timeout: 3000 }).then(() => p.textContent('.celebration'), () => '');
  const gainCas = Number((await p.textContent('.bilan-xp')).match(/\+(\d+)/)?.[1] ?? NaN);
  await p.waitForTimeout(300);
  const gain = (await xp()) - xp0;
  t.ok((await etatS01()).maitrise && /Module maîtrisé/.test(carte) && /S01/.test(carte) && /\+100 XP/.test(carte) && gain === gainCas + 100,
    `cas « ${cas.id} » réussi : S01 maîtrisé, annonce « ${net(carte).slice(0, 70)}… », ${gain} XP gagnés (${gainCas} du cas + 100 de bonus)`);
  const ecrit = await p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')).modules.S01);
  t.ok(ecrit.acquis === 'anterieur' && ecrit.depuis === depart.modules.S01.seances[1].t && ecrit.seances.length === 2, 'maîtrise écrite dans la sauvegarde dès l\'annonce, sans repasser par l\'accueil (D6), datée de la 2e séance');
  t.ok(net(await p.textContent('.bilan-message')) === 'Intervention exemplaire.', `bilan sans faute : « ${net(await p.textContent('.bilan-message'))} »`);
  await p.click('.celebration button, .celebration a').catch(() => {});

  // Le même cas, rejoué : le module est déjà maîtrisé, ni nouvelle annonce ni second bonus.
  const xp1 = await xp();
  await jouer(cas);
  await p.waitForTimeout(800);
  const gain2 = (await xp()) - xp1, gainCas2 = Number((await p.textContent('.bilan-xp')).match(/\+(\d+)/)?.[1] ?? NaN);
  t.ok(gain2 === gainCas2 && (await p.$$('.celebration')).length === 0, `cas rejoué, module déjà maîtrisé : ${gain2} XP, ceux du cas seulement, aucune annonce`);

  // Un geste dangereux en route : le bilan le nomme, sans « Panne trouvée » (certains cas n'en ont pas).
  const casDanger = pannes.find(c => c.etapes.some(e => e.choix.some(x => x.verdict === 'danger')));
  const dangerJoue = await jouer(casDanger, { danger: true });
  const message = net(await p.textContent('.bilan-message'));
  t.ok(dangerJoue && message === 'Cas terminé, avec un geste dangereux : relis l\'alerte sécurité.',
    `cas « ${casDanger.id} » avec un geste dangereux : « ${message} » (plus « Panne trouvée. Attention à la sécurité. »)`);
  // Fiche d'un module : mises en pratique par niveau croissant (S04 proposait d'abord un cas de niveau III, avant un II).
  await p.goto(U + '#/entrainement/module?m=S04'); await p.waitForSelector('.liste-pratique');
  const niveaux = (await p.$$eval('.liste-pratique .ligne-meta', l => l.map(x => x.textContent))).map(x => (x.match(/niveau (I+)/)?.[1] ?? '').length);
  t.ok(niveaux.length > 1 && niveaux[0] === Math.min(...niveaux) && niveaux.every((n, i) => i === 0 || n >= niveaux[i - 1]), `fiche S04 : mises en pratique par niveau croissant (${niveaux.join(', ')})`);

  // Banc, mesure d'isolement et dépannage (D8) : même branchement (relevé avant d'enregistrer le résultat, annonce après).
  const branches = ['panne.js', 'banc.js', 'isolement.js', 'depannage-ecran.js'].filter(f => {
    const src = fs.readFileSync(path.join(RACINE, 'js', f), 'utf8');
    const i = src.indexOf('modulesMaitrises()'), j = src.indexOf('noterReponse(', i), k = src.indexOf('feterMaitrisesPratique(maitrisesAvant)', j);
    return i > 0 && j > i && k > j;
  });
  t.ok(branches.length === 4, `cas, banc, mesure d'isolement et dépannage : maîtrises relevées avant d'enregistrer le résultat, annoncées après (${branches.join(', ')})`);
  t.ok(p.erreurs.length === 0, `aucune erreur JavaScript${p.erreurs.length ? ` (${p.erreurs.join(' | ')})` : ''}`);
  await contexte.close();

  // D8 (lot 4 · 4.4), de bout en bout : S05 a tout sauf sa mise en pratique ; un dépannage réussi du module la donne.
  const s05 = P.moduleParId('S05');
  const dep = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/depannage.json'), 'utf8')).find(s => s.id === s05.depannage[0]);
  const { contexte: c2, page: q } = await nouvellePage(navigateur, { profil: null, serviceWorkers: 'block' });
  await c2.addInitScript(d => { if (!sessionStorage.getItem('test-pose')) { sessionStorage.setItem('test-pose', '1'); localStorage.setItem('elec-learning:v1', d); } }, JSON.stringify(presqueMaitrise(s05, Date.now() - 3 * 24 * H, AJOUTS_MODULES.length)));
  const etatS05 = () => q.evaluate(async () => { const P = await import('./js/progression.js'); const e = P.etatModule((await import('./js/storage.js')).lire(), P.moduleParId('S05')); return { maitrise: e.maitrise, pratiqueRequise: e.pratiqueRequise }; });
  const xpQ = () => q.evaluate(async () => (await import('./js/storage.js')).lire().xp ?? 0);
  await q.goto(U + '#/entrainement'); await q.waitForSelector('.tabbar');
  const avant05 = await etatS05(), xp05 = await xpQ();
  await q.goto(U + `#/entrainement/depannage?s=${dep.id}`); await q.waitForSelector('#dep-suivant');
  const cocher = async vals => { for (const v of vals) await q.click(`[data-choix="${v}"]`); await q.click('#dep-valider'); };
  await q.click('#dep-suivant');
  await cocher(dep.risques.map((r, i) => r.reel ? i : -1).filter(i => i >= 0));
  await cocher(dep.hypotheses.filter(h => h.plausible).map(h => h.id));
  await q.click('[data-controle="rampe-differentiel"]'); await q.click('[data-controle="chauffe-eau-ouvert"]');
  await q.click('#dep-consigne'); await q.click('[data-controle="isolement-resistance"]');
  await q.click('#dep-finir'); await cocher(['differentiel-trop-sensible', 'autre-appareil']);
  await q.click(`[data-cause="${dep.cause}"]`); await confiance(q); await q.waitForSelector('.bilan-message');
  const carte05 = await q.waitForSelector('.celebration', { timeout: 3000 }).then(() => q.textContent('.celebration'), () => '');
  await q.waitForTimeout(300);
  const gain05 = (await xpQ()) - xp05;
  t.ok(!avant05.maitrise && avant05.pratiqueRequise && (await etatS05()).maitrise && /Module maîtrisé/.test(carte05) && /S05/.test(carte05) && gain05 === 50 + 100,
    `D8 : dépannage « ${dep.id} » réussi, S05 maîtrisé, annonce « ${net(carte05).slice(0, 60)}… », ${gain05} XP (50 du dépannage + 100 de bonus)`);
  t.ok(q.erreurs.length === 0, `D8 : aucune erreur JavaScript${q.erreurs.length ? ` (${q.erreurs.join(' | ')})` : ''}`);
  await c2.close();
}
