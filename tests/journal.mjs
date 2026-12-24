// Lot 2 · étape 2.4 : journal des erreurs, confiance, exercice refait (docs/decisions.md, D12).
// J1 : règles pures (js/journal.js) : noter, corriger, « Sûr » et faux, tri, borne, erreurs d'avant le journal.
// J2 : sauvegarde : le champ `journal` contrôlé, borné ; une sauvegarde d'avant ne perd rien et retrouve ses erreurs.
// J3 : cas de panne : une seule question de confiance, à la dernière décision ; « Sûr, mais faux » ; Carnet ; « Refaire ».
// J4 : banc et dépannage : la question au bon moment, jamais ailleurs ; J5 : une question ou un calcul refait seul.
// J6 : XP : corriger une erreur ne rapporte rien, quel que soit le chemin ; se tromper exprès ne paie jamais.
// J7 : barre du bas cachée pendant l'exercice, « Retour » demande confirmation s'il est commencé.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { nouvellePage, confiance, attendreAnimations, RACINE } from './outils.mjs';
import { noterAuJournal, mesErreurs, elaguer, aCorriger, lienRefaire, MODES_JOURNAL, GESTE_MAX } from '../js/journal.js';
import { controler, etatParDefaut } from '../js/sauvegarde.js';
import { SEUILS } from '../js/seuils.js';

const T = 1_766_000_000_000;
const donnees = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));

export default async function ({ t, url: U, navigateur }) {
  t.section('J1. Journal : noter, corriger, trier, borner');
  const cas = { mode: 'panne', id: 'commande-hs' };
  const j1 = noterAuJournal([], { ...cas, reussi: false, critique: true, geste: '  Mettre un fusible plus gros  ', maintenant: T });
  t.ok(isDeepStrictEqual(j1, [{ ...cas, t: T, secu: true, geste: 'Mettre un fusible plus gros' }]), 'erreur de sécurité : notée avec sa date et le geste choisi');
  const j2 = noterAuJournal(j1, { ...cas, reussi: false, surFaux: true, maintenant: T + 1 });
  t.ok(isDeepStrictEqual(j2, [{ ...cas, t: T + 1, secu: true, sur: true, geste: 'Mettre un fusible plus gros' }]),
    'ratée de nouveau, sans danger : une seule entrée ; l\'erreur de sécurité et son geste restent marqués, « Sûr, mais faux » s\'ajoute');
  const j3 = noterAuJournal(j2, { ...cas, reussi: true, maintenant: T + 2 });
  t.ok(j3.length === 1 && j3[0].corrige === T + 2 && !aCorriger({ journal: j3 }, 'panne', 'commande-hs') && aCorriger({ journal: j2 }, 'panne', 'commande-hs'),
    'refaite et réussie : la même entrée, marquée corrigée');
  const j4 = noterAuJournal(j3, { ...cas, reussi: false, maintenant: T + 3 });
  t.ok(isDeepStrictEqual(j4, [{ ...cas, t: T + 3 }]), 'ratée après une correction : une erreur neuve, sans les marques de l\'ancienne');
  t.ok(isDeepStrictEqual(noterAuJournal([], { ...cas, reussi: true, surFaux: true, maintenant: T }), [{ ...cas, t: T, sur: true }]),
    '« Sûr » et faux alors que l\'intervention finit bien : notée quand même');
  t.ok(noterAuJournal(j3, { mode: 'calcul', id: 'ohm', reussi: true, maintenant: T }) === j3 && noterAuJournal(j3, { mode: 'examen', id: 'x', reussi: false, maintenant: T }) === j3,
    'une réussite sans erreur en attente, ou un mode hors journal : rien n\'est écrit');
  const avant = { boite: 1, revoir: T - 5, critique: T - 9 };
  t.ok(isDeepStrictEqual(noterAuJournal([], { ...cas, reussi: true, maintenant: T }, avant), [{ ...cas, t: T - 9, secu: true, corrige: T }]),
    'erreur d\'avant le journal (statistiques seules), refaite : elle passe dans les corrigées, à sa date');
  t.ok(noterAuJournal([], { ...cas, reussi: false, critique: true, geste: 'x'.repeat(500), maintenant: T })[0].geste.length === GESTE_MAX, `geste borné à ${GESTE_MAX} caractères`);

  const etat = {
    stats: { panne: { elements: { a: { boite: 1, revoir: T + 1 }, b: { boite: 2, revoir: T + 9 }, c: { critique: T + 3 } } }, schema: { elements: { l: { boite: 1, revoir: T + 7 } } }, examen: { elements: { z: { boite: 1, revoir: T } } } },
    journal: [{ mode: 'panne', id: 'a', t: T + 1, sur: true }, { mode: 'banc', id: 'd', t: T + 5, sur: true }, { mode: 'banc', id: 'e', t: T, corrige: T + 8 }, { mode: 'reco', id: 'f', t: T, corrige: T + 9 }, { mode: 'isolement', id: 's', t: T + 2, sur: true, secu: true }]
  };
  const m = mesErreurs(etat); const ids = l => l.map(e => e.id).join();
  t.ok(ids(m.secu) === 'c,s' && ids(m.sur) === 'd,a' && ids(m.autres) === 'l' && ids(m.corrigees) === 'f,e' && m.total === 5,
    `tri : sécurité (${ids(m.secu)}), puis « Sûr, mais faux » (${ids(m.sur)}), puis les autres (${ids(m.autres)}), corrigées à part (${ids(m.corrigees)}) ; chaque erreur une seule fois ; boîte 2 : plus une erreur`);

  const max = SEUILS.journal.erreursMax;
  const plein = [
    { mode: 'reco', id: 'secu', t: 1, secu: true }, { mode: 'reco', id: 'vieille', t: 2 },
    ...Array.from({ length: max }, (_, i) => ({ mode: 'reco', id: `q${i}`, t: 10 + i, corrige: 100 + i }))
  ];
  const e1 = elaguer(plein), e2 = elaguer([{ mode: 'reco', id: 'secu', t: 1, secu: true }, ...Array.from({ length: max + 5 }, (_, i) => ({ mode: 'reco', id: `q${i}`, t: 10 + i }))]);
  t.ok(max === 60 && e1.length === max && e1[0].id === 'secu' && e1[1].id === 'vieille' && !e1.some(e => ['q0', 'q1'].includes(e.id)) && e1.some(e => e.id === 'q2'),
    `journal plein (${max}) : les corrigées les plus anciennes partent d'abord`);
  t.ok(e2.length === max && e2[0].id === 'secu' && e2[1].id === 'q6' && e2.at(-1).id === `q${max + 4}`, 'puis les erreurs ordinaires les plus anciennes ; une erreur de sécurité en attente reste');
  t.ok(lienRefaire({ mode: 'panne', id: 'a&b' }) === '#/entrainement/panne?c=a%26b' && MODES_JOURNAL.every(mode => !lienRefaire({ mode, id: 'x' }).includes('undefined')), 'lien « Refaire » pour chaque mode, identifiant échappé');

  t.section('J2. Sauvegarde : contrôlée, bornée, rien de perdu');
  const bonne = { mode: 'panne', id: 'commande-hs', t: T, secu: true };
  const mauvaises = [null, { ...bonne, mode: 'examen' }, { ...bonne, id: '__proto__' }, { ...bonne, t: 'hier' }, { ...bonne, secu: 'oui' }, { ...bonne, sur: 1 }, { ...bonne, geste: 'x'.repeat(GESTE_MAX + 1) }, { ...bonne, geste: { html: 1 } }, { ...bonne, corrige: -1 }, bonne];
  const passees = mauvaises.filter(x => { const r = controler({ version: 4, journal: [bonne, x] }); return !(r.anomalies.length === 1 && isDeepStrictEqual(r.etat.journal, [bonne])); });
  t.ok(passees.length === 0, `entrée mal formée ou en double (${mauvaises.length} cas) : écartée et signalée, les bonnes restent${passees.length ? ` ; passées : ${JSON.stringify(passees)}` : ''}`);
  t.ok(controler({ version: 4, journal: {} }).anomalies.length === 1 && controler({ version: 4, journal: Array.from({ length: 301 }, (_, i) => ({ ...bonne, id: `c${i}` })) }).anomalies.length === 1,
    'journal qui n\'est pas une liste, ou démesuré : refusé');
  const large = controler({ version: 4, journal: Array.from({ length: 200 }, (_, i) => ({ ...bonne, id: `c${i}`, t: T + i })) });
  t.ok(large.anomalies.length === 0 && large.etat.journal.length === max, `200 erreurs : ramenées à ${max}`);
  const pire = Array.from({ length: max }, (_, i) => ({ mode: 'depannage', id: `${i}`.padStart(60, 'x'), t: T, secu: true, sur: true, geste: 'é'.repeat(GESTE_MAX), corrige: T }));
  const taille = Buffer.byteLength(JSON.stringify(pire));
  t.ok(taille < 30_000, `taille au pire : ${Math.round(taille / 1000)} Ko pour ${max} erreurs`);
  const ancienne = { version: 4, xp: 40, stats: { panne: { sessions: 1, meilleurScore: 2, derniereSession: T, elements: { 'commande-hs': { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: T, critique: T } } } } };
  const relue = controler(ancienne);
  t.ok(relue.anomalies.length === 0 && isDeepStrictEqual(relue.etat.journal, []) && isDeepStrictEqual(relue.etat.stats, ancienne.stats) && relue.etat.xp === 40 && mesErreurs(relue.etat).secu[0]?.id === 'commande-hs'
    && isDeepStrictEqual(etatParDefaut().journal, []),
    'sauvegarde d\'avant l\'étape 2.4 : acceptée, rien de changé, et ses erreurs sont déjà dans « Mes erreurs »');

  const avecNsp = nsp => controler({ version: 4, stats: { reco: { elements: { q: { essais: 1, reussites: 0, nsp } } } } });
  t.ok(['du', 'verse'].every(x => avecNsp(x).anomalies.length === 0 && avecNsp(x).etat.stats.reco.elements.q.nsp === x)
    && ['autre', true, 1, null].every(x => avecNsp(x).anomalies.length === 1 && !('nsp' in avecNsp(x).etat.stats.reco.elements.q)), '« Je ne sais pas encore » : « du » et « verse » gardés, toute autre valeur signalée et retirée');

  t.section('J3. Cas de panne : « Sûr », faux, Carnet, « Refaire »');
  const { contexte, page: p } = await nouvellePage(navigateur);
  const texte = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  const lu = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  const xpDe = async () => (await lu()).xp ?? 0;
  const aller = async (hash, sel) => { await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .prochaine'); await p.goto(U + hash); await p.waitForSelector(sel); };
  const pannes = donnees('pannes.json'); const cd = pannes.find(c => c.id === 'commande-hs');
  const choix = (e, verdict) => p.click(`.choix-btn[data-i="${e.choix.findIndex(x => x.verdict === verdict)}"]`);
  const pretes = () => p.waitForSelector('.etape .choix-btn:not([disabled])');
  const jusquaDerniere = async () => { for (const e of cd.etapes.slice(0, -1)) { await pretes(); await choix(e, 'bon'); if (await p.locator('.confiance').count()) return false; await p.click('#suite'); } await pretes(); return true; };
  const derniere = cd.etapes.at(-1);

  await aller('#/entrainement/panne?c=commande-hs', '.etape');
  t.ok(await jusquaDerniere(), 'pas de question de confiance aux premières étapes : le verdict vient tout de suite');
  await choix(derniere, 'danger');
  const verdictAvant = await p.locator('.explication').count();
  await choix(derniere, 'bon');
  t.ok(verdictAvant === 0 && await p.locator('.confiance').count() === 1 && await p.locator('.choix-btn.choisie').count() === 1 && await p.locator('.confiance .btn').allTextContents().then(x => x.join()) === 'Sûr,Pas sûr',
    'dernière décision : « Sûr » ou « Pas sûr » avant le verdict ; toucher un autre choix change la réponse, une seule question');
  const cibles = await p.$$eval('.confiance .btn', b => b.map(x => Math.round(x.getBoundingClientRect().height)));
  t.ok(cibles.every(h => h >= 44) && await p.evaluate(() => document.activeElement.classList.contains('confiance')), `deux grandes cibles (${cibles.join(' et ')} px), le focus sur la question`);
  await choix(derniere, 'danger'); await confiance(p, true);
  t.ok(await p.locator('.explication.est-danger .sur-mais-faux').count() === 1 && (await texte('.sur-mais-faux')).includes('Ce sera noté dans ton Carnet à la fin du cas.') && await p.locator('.confiance').count() === 0,
    '« Sûr », et c\'est dangereux : verdict de sécurité, puis « Sûr, mais faux »');
  await p.click('#suite'); await pretes(); await choix(derniere, 'bon');
  t.ok(await p.locator('.confiance').count() === 0 && await p.locator('.explication.est-juste').count() === 1, 'nouvel essai dans le même cas : la question n\'est pas reposée');
  await p.click('#suite'); await p.waitForSelector('.rapport-panne');
  const note = (await lu()).journal;
  t.ok(note.length === 1 && note[0].id === 'commande-hs' && note[0].secu && note[0].sur && note[0].geste === derniere.choix.find(x => x.verdict === 'danger').texte, 'au journal : erreur de sécurité, « Sûr », et le geste choisi');

  await p.goto(U + '#/profil'); await p.waitForSelector('.bloc-erreurs');
  t.ok(/1\s*erreur de sécurité à corriger/.test(await texte('.bloc-erreurs')) && await p.locator('.carte-rang ~ .bloc-erreurs').count() === 1, `Carnet : carte « Mes erreurs » sous le rang (${await texte('.bloc-erreurs ul')})`);
  await p.click('.bloc-erreurs .btn'); await p.waitForSelector('.erreur-carte');
  const carte = await texte('.erreur-carte');
  t.ok(carte.includes('Cas de panne · aujourd\'hui') && carte.includes('Ton geste : le remplacer par le calibre au-dessus') && carte.includes('Sûr, mais faux') && !carte.includes(derniere.choix.find(x => x.verdict === 'bon').texte)
    && await p.locator('.journal-groupe.secu .btn.principal').count() === 1, 'écran « Mes erreurs » : la date, le geste dangereux, « Sûr, mais faux », jamais la bonne réponse');
  t.ok(await p.locator('.tabbar a[data-onglet="profil"][aria-current]').count() === 1 && await p.locator('.revision-carnet a[href="#/entrainement/revision"]').count() === 1, 'onglet Carnet actif, lien vers la révision');

  const xpAvant = await xpDe();
  await p.click('.erreur-carte .btn'); await p.waitForSelector('.etape');
  await jusquaDerniere(); await choix(derniere, 'bon'); await confiance(p, true); await p.click('#suite'); await p.waitForSelector('.rapport-panne');
  const bilan = await texte('.bilan');
  t.ok(bilan.includes('Exercice réussi cette fois.') && !bilan.includes('du premier coup') && !/\+\d+ XP/.test(bilan) && await xpDe() === xpAvant, 'refait sans faute : « Exercice réussi cette fois. », ni « du premier coup » ni XP');
  t.ok((await texte('.erreur-corrigee')).includes('reviendra en révision demain') && (await lu()).stats.panne.elements['commande-hs'].boite === 2 && (await lu()).journal[0].corrige > 0 && !('critique' in (await lu()).stats.panne.elements['commande-hs']),
    '« Erreur corrigée » : marquée au journal, l\'erreur de sécurité effacée, la révision de demain annoncée');
  await p.click('.erreur-corrigee .btn'); await p.waitForSelector('.journal-corrigees');
  t.ok(await p.locator('.journal-groupe').count() === 0 && (await texte('.journal-corrigees summary')) === 'Corrigées (1)' && (await texte('.actions .btn.principal')) === 'Faire une séance', 'plus rien à corriger : l\'erreur est dans « Corrigées », une séance est proposée');
  await p.click('.journal-corrigees summary');
  t.ok(/Corrigée/.test(await texte('.journal-corrigees .erreur-carte')) && (await texte('.journal-corrigees .erreur-meta')).endsWith('corrigé aujourd\'hui'), '« Corrigées » : la date de la correction');

  t.section('J4. Banc et dépannage : la question au bon moment');
  const actionBanc = async (a, piece) => {
    if (await p.$('.poignee-console[aria-expanded="false"]')) await p.click('.poignee-console');
    await p.click('[data-onglet-banc="actions"]');
    if (piece) await p.selectOption('#piece', piece);
    await p.click(`[data-action="${a}"]`);
  };
  await aller('#/entrainement/banc?panne=fu1-fondu', '.console-banc');
  await actionBanc('consigner'); await actionBanc('remplacer', 'bobine');
  const pasEncore = !(await texte('.journal ol')).includes('Remplac') && await p.locator('.confiance').count() === 1;
  await p.selectOption('#piece', 'transfo');
  t.ok(pasEncore && await p.locator('.confiance').count() === 0, 'banc : la question avant de remplacer la pièce ; changer de pièce la referme');
  await p.click('[data-action="remplacer"]'); await confiance(p, true);
  t.ok(await p.locator('.sur-mais-faux').count() === 0, 'banc : rien n\'est dit avant le rapport, la panne reste cachée');
  await actionBanc('remplacer', 'fu1');
  t.ok(await p.locator('.confiance').count() === 0, 'banc : une seule question par intervention');
  await actionBanc('consigner'); await actionBanc('essai'); await p.waitForSelector('.bilan');
  const eb = await lu();
  t.ok(await p.locator('.sur-mais-faux').count() === 1 && !(await texte('#vue')).includes('+20 XP') && eb.journal.at(-1).id === 'fu1-fondu' && eb.journal.at(-1).sur && !eb.journal.at(-1).corrige && eb.stats.banc.elements['fu1-fondu'].reussites === 1,
    'banc réparé, mais « Sûr » d\'une mauvaise pièce : la réparation compte, « Sûr, mais faux » est noté, et le bonus de 20 XP n\'est pas promis');
  const xpBanc = await xpDe();
  await aller('#/entrainement/banc?panne=fu1-fondu', '.console-banc');
  await actionBanc('consigner'); await actionBanc('remplacer', 'fu1'); await confiance(p, true); await actionBanc('consigner'); await actionBanc('essai'); await p.waitForSelector('.bilan');
  t.ok(await p.locator('.sur-mais-faux').count() === 0 && (await texte('.erreur-corrigee')).includes('Erreur corrigée') && !(await texte('.erreur-corrigee')).includes('demain') && (await texte('.bilan-xp')).startsWith('Exercice refait') && await xpDe() === xpBanc,
    'banc refait avec la bonne pièce : corrigé, sans XP, sans promettre une révision qui n\'est pas prévue');
  // Même adresse, autre panne (« Nouvelle panne cachée » ne change pas l'adresse) : « Erreur suivante » doit rouvrir la bonne.
  await p.evaluate(async () => { const { noterReponse } = await import('/js/xp.js'); noterReponse('banc', 'bobine-coupee', false, { critique: true }); });
  await aller('#/entrainement/banc?panne=bobine-coupee', '.console-banc');
  const lienSuivant = await p.evaluate(async () => {
    const { signalerCorrection } = await import('/js/refaire.js'); const { noterReponse } = await import('/js/xp.js');
    noterReponse('banc', 'fu1-fondu', false); noterReponse('banc', 'fu1-fondu', true);
    const vue = document.createElement('div'); vue.innerHTML = '<section class="bilan"><p class="bilan-message"></p></section>';
    signalerCorrection(vue, 'banc', 'fu1-fondu', true);
    return vue.querySelector('.erreur-corrigee a').hash;
  });
  t.ok(lienSuivant.startsWith('#/entrainement/banc?panne=bobine-coupee') && lienSuivant !== new URL(p.url()).hash, `« Erreur suivante » vers l'adresse déjà ouverte : le lien en diffère, le toucher agit (${lienSuivant.replace(/\d+$/, '…')})`);
  await p.evaluate(async () => (await import('/js/xp.js')).noterReponse('banc', 'bobine-coupee', true));
  await aller('#/entrainement/banc?panne=fu1-fondu', '.console-banc');
  for (let i = 0; i < 20 && await p.locator('[data-action="remplacer"][data-suggere]').count() === 0; i++) {
    await p.click('.bouton-indice');
    if (await p.locator('[data-action="remplacer"][data-suggere]').count()) break;
    if (await p.locator('[data-suggere]').count()) await p.click('[data-suggere]'); else await p.click('#mesurer');
  }
  await p.click('[data-action="remplacer"][data-suggere]');
  t.ok(await p.locator('.confiance').count() === 0 && (await texte('.journal ol')).includes('Remplac'), 'banc : la pièce donnée par l\'indice se remplace sans question');

  const S = donnees('depannage.json').scenarios?.[0] ?? donnees('depannage.json')[0];
  const jusquaCause = async (ecartees, controles = ['rampe-differentiel']) => {
    await aller(`#/entrainement/depannage?s=${S.id}`, '#dep-suivant'); await p.click('#dep-suivant');
    for (const [i, r] of S.risques.entries()) if (r.reel) await p.click(`[data-choix="${i}"]`);
    await p.click('#dep-valider');
    for (const h of S.hypotheses) if (h.plausible) await p.click(`[data-choix="${h.id}"]`);
    await p.click('#dep-valider'); for (const c of controles) await p.click(`[data-controle="${c}"]`); await p.click('#dep-finir');
    for (const id of ecartees) await p.click(`[data-choix="${id}"]`);
    await p.click('#dep-valider'); await p.waitForSelector('[data-cause]');
  };
  const ECARTEES = ['differentiel-trop-sensible'];
  const fausseCause = S.hypotheses.find(h => h.plausible && h.id !== S.cause).id;
  await jusquaCause(ECARTEES);
  await p.click(`[data-cause="${fausseCause}"]`);
  const question = await p.locator('.confiance').count() === 1 && await p.locator('.bilan').count() === 0;
  await confiance(p, true); await p.waitForSelector('.bilan');
  t.ok(question && await p.locator('.sur-mais-faux').count() === 1 && (await lu()).journal.at(-1).sur === true, 'dépannage : la question au choix de la cause ; « Sûr » d\'une mauvaise cause : au rapport et au journal');
  await jusquaCause([]);
  await p.click(`[data-cause="${S.cause}"]`);
  t.ok(await p.locator('.confiance').count() === 0 && await p.locator('.bilan').count() === 1, 'dépannage : l\'app vient de corriger la lecture des résultats, la question n\'est pas posée');
  // Risque oublié à l'étape 2 : une erreur de sécurité, mais pas un geste ; le citer donnerait la réponse à cocher.
  await aller(`#/entrainement/depannage?s=${S.id}`, '#dep-suivant'); await p.click('#dep-suivant'); await p.click('#dep-valider');
  for (const h of S.hypotheses) if (h.plausible) await p.click(`[data-choix="${h.id}"]`);
  await p.click('#dep-valider'); await p.click('[data-controle="rampe-differentiel"]'); await p.click('#dep-finir'); await p.click('#dep-valider');
  await p.click(`[data-cause="${S.cause}"]`); await confiance(p); await p.waitForSelector('.bilan');
  await aller('#/entrainement/erreurs', '.erreur-carte');
  const carteDep = await texte(`[data-erreur="depannage:${S.id}"]`), oublies = S.risques.filter(r => r.reel).map(r => r.texte);
  t.ok(await p.locator(`.journal-groupe.secu [data-erreur="depannage:${S.id}"]`).count() === 1 && !/oubli/i.test(carteDep) && !oublies.some(r => carteDep.includes(r)),
    'dépannage, risques oubliés : erreur de sécurité, sans citer le risque à cocher');
  // Prouvé cette fois (la rampe et les départs débranchés un à un écartent les autres causes) : réussi, corrigé, sans XP.
  const xpDep = await xpDe();
  await jusquaCause([...ECARTEES, 'autre-appareil'], ['rampe-differentiel', 'chauffe-eau-ouvert']);
  await p.click(`[data-cause="${S.cause}"]`); await confiance(p, true); await p.waitForSelector('.bilan');
  t.ok(await p.locator('.erreur-corrigee').count() === 1 && await xpDe() === xpDep, 'dépannage refait et prouvé : corrigé, sans XP');

  t.section('J5. Une question, un calcul refaits seuls ; J6. XP');
  await p.evaluate(() => localStorage.removeItem('elec-learning:v1')); await p.evaluate(() => localStorage.setItem('elec-learning:v1', JSON.stringify({ version: 4, profil: 'formation' }))); await p.reload(); await p.waitForSelector('#vue > *');
  const q = donnees('reconnaissance.json').find(x => x.id === 'mat-arret-urgence');
  const repondre = async juste => {
    const libelles = (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
    await p.locator('.choix-btn').nth(libelles.findIndex(x => (x === q.nom.replace(/\s/g, '')) === juste)).click(); await p.waitForSelector('#suivant');
  };
  await aller('#/entrainement/reco?n=1', '.choix-btn'); await p.locator('.choix-btn').first().click(); await p.waitForSelector('#suivant');
  const serie = await p.evaluate(async () => JSON.stringify((await import('/js/storage.js')).lireSeriesEnCours()));
  const avantSeule = await lu(), seancesAvant = avantSeule.stats.reco.sessions;
  await aller(`#/entrainement/reco?refaire=${q.id}`, '.choix-btn');
  const entete = await texte('.session-entete');
  await repondre(false); await p.click('#suivant'); await p.waitForSelector('.bilan');
  const rate = await lu();
  t.ok(entete.includes('/01') && aCorriger(rate, 'reco', q.id) && await p.locator('.erreur-corrigee').count() === 0, 'question seule, ratée : reste à corriger');
  await aller('#/entrainement/erreurs', '.erreur-carte');
  t.ok(await p.locator(`[data-erreur="reco:${q.id}"] .erreur-visuel[alt=""]`).count() === 1 && !(await texte(`[data-erreur="reco:${q.id}"]`)).includes(q.nom) && (await texte(`[data-erreur="reco:${q.id}"]`)).includes('Ta réponse'),
    'question ratée : son image et son énoncé, jamais le nom de l\'appareil');
  const xp0 = await xpDe();
  await p.click(`[data-erreur="reco:${q.id}"] .btn`); await p.waitForSelector('.choix-btn');
  await repondre(true); const gain = await texte('.verdict'); await p.click('#suivant'); await p.waitForSelector('.bilan');
  const apres = await lu();
  t.ok(gain.includes('Erreur corrigée') && !gain.includes('XP') && await xpDe() === xp0 && !aCorriger(apres, 'reco', q.id) && await p.locator('.erreur-corrigee').count() === 1,
    `refaite et juste : « ${gain} », aucun XP`);
  t.ok(apres.stats.reco.sessions === seancesAvant && isDeepStrictEqual(apres.quotidien, avantSeule.quotidien), 'une question refaite seule ne compte ni comme séance, ni pour l\'objectif du jour');
  t.ok(await p.evaluate(async () => JSON.stringify((await import('/js/storage.js')).lireSeriesEnCours())) === serie && serie.includes('"total":10'), 'la série en cours, commencée avant, reste à reprendre');
  await p.click('#rejouer'); await p.waitForSelector('.choix-btn'); await repondre(true); await p.click('#suivant'); await p.waitForSelector('.bilan');
  t.ok(await xpDe() === xp0 && await p.locator('.erreur-corrigee').count() === 0, 'refaite encore : toujours aucun XP, et pas de fausse correction');
  await p.evaluate(async () => (await import('/js/xp.js')).noterReponse('calcul', 'ohm', false));
  await aller('#/entrainement/calcul?refaire=ohm', '.enonce');
  t.ok((await texte('.session-entete')).includes('/01'), 'calcul seul, avec d\'autres valeurs');
  const reponse = await p.evaluate(async () => { const { reponse: r } = (await import('/js/calcul.js')).sessionEnCours().exercices[0]; return r; });
  for (const c of String(Math.round(reponse * 100) / 100).replace('.', ',')) await p.click(`[data-touche="${c}"]`);
  await p.click('.clavier .valider'); await p.waitForSelector('#suivant'); await p.click('#suivant'); await p.waitForSelector('.bilan');
  t.ok(await xpDe() === xp0 && !aCorriger(await lu(), 'calcul', 'ohm') && (await texte('.bilan')).includes('Exercice réussi cette fois.'), 'calcul refait juste : corrigé, sans XP');

  const regle = await p.evaluate(async () => {
    const { gainPondere, noterReponse } = await import('/js/xp.js');
    const g = [];
    const jouer = (id, r) => { const x = gainPondere('reco', id, 10).gain; noterReponse('reco', id, r); return r ? x : 0; };
    g.push([true, true, true, true, true].map(r => jouer('xp-a', r)));
    g.push([false, true, true, true, true].map(r => jouer('xp-b', r)));
    g.push([true, true, true, false, true].map(r => jouer('xp-c', r)));
    return g;
  });
  const somme = l => l.reduce((a, b) => a + b, 0);
  t.ok(isDeepStrictEqual(regle, [[15, 10, 10, 5, 5], [0, 0, 10, 10, 5], [15, 10, 10, 0, 0]]) && somme(regle[1]) < somme(regle[0]) && somme(regle[2]) < somme(regle[0]),
    `se tromper ne paie jamais : sans erreur ${somme(regle[0])} XP (${regle[0]}), raté au début ${somme(regle[1])} (${regle[1]}), raté exprès une fois acquis ${somme(regle[2])} (${regle[2]})`);
  // « Je ne sais pas encore » (null) : la bonne réponse d'après garde le tarif normal, une seule fois par exercice.
  const jnsp = await p.evaluate(async () => {
    const { gainPondere, noterReponse } = await import('/js/xp.js');
    return Object.fromEntries(Object.entries({
      simple: [null, true, true], deux: [null, null, true, true], repete: [null, true, null, true, null, true], fauxApres: [null, false, true, null, true],
      surErreur: [false, null, true], acquis: [true, true, true, null, true, null, true]
    }).map(([nom, suite]) => [nom, suite.map(r => {
      const x = gainPondere('reco', `jnsp-${nom}`, 10).gain;
      noterReponse('reco', `jnsp-${nom}`, r === true, { decouverte: r === null });
      return r ? x : 0;
    })]));
  });
  t.ok(isDeepStrictEqual(jnsp, { simple: [0, 10, 10], deux: [0, 0, 10, 10], repete: [0, 10, 0, 0, 0, 0], fauxApres: [0, 0, 0, 0, 10], surErreur: [0, 0, 0], acquis: [15, 10, 10, 0, 10, 0, 0] }),
    `« Je ne sais pas encore », puis juste : tarif normal, une seule fois ; une vraie erreur entre-temps ou avant : rien (${JSON.stringify(jnsp)})`);
  // À l'écran : une question, puis un calcul, dits « pas encore », puis refaits depuis « Mes erreurs ».
  const juste = { reco: () => repondre(true), calcul: async () => {
    const r = await p.evaluate(async () => (await import('/js/calcul.js')).sessionEnCours().exercices[0].reponse);
    for (const c of String(Math.round(r * 100) / 100).replace('.', ',')) await p.click(`[data-touche="${c}"]`);
    await p.click('.clavier .valider'); await p.waitForSelector('#suivant');
  } };
  await p.evaluate(async id => (await import('/js/storage.js')).modifier(e => { delete e.stats.reco.elements[id]; delete e.stats.calcul.elements.ohm; e.journal = []; e.exemples = { ohm: 1 }; }), q.id);
  for (const [mode, id] of [['reco', q.id], ['calcul', 'ohm']]) {
    const ouvrir = () => aller(`#/entrainement/${mode}?refaire=${id}`, '#je-ne-sais-pas');
    const pasEncore = async () => { await ouvrir(); await p.click('#je-ne-sais-pas'); await p.waitForSelector('.est-decouverte'); return texte('.note-decouverte'); };
    const xpJ = await xpDe(), note = await pasEncore();
    await p.click('#suivant'); await p.waitForSelector('.bilan'); const bilanJ = await texte('.bilan-xp');
    await ouvrir(); await juste[mode](); const verdict = await texte('.verdict'); await p.click('#suivant'); await p.waitForSelector('.bilan');
    const bilan = await texte('.bilan-xp'), paye = await xpDe() - xpJ, relu = controler(await lu()).etat.stats[mode].elements[id].nsp;
    const note2 = await pasEncore(); await ouvrir(); await juste[mode](); const verdict2 = await texte('.verdict');
    t.ok(note.includes('aucun point perdu') && bilanJ.includes('Pas d\'XP cette fois') && verdict.includes('+10 XP') && bilan === '+10 XP' && paye === 10 && relu === 'verse',
      `${mode} : « ${note.slice(0, 60)}… », puis juste : ${verdict} (rapport « ${bilan} »)`);
    t.ok(!note2.includes('point perdu') && !verdict2.includes('XP') && await xpDe() === xpJ + 10, `${mode} : dit une deuxième fois, la phrase ne promet plus rien, et la réussite ne rapporte rien (${verdict2})`);
  }
  const exo = donnees('logique-batiment.json').exercices[0].id;
  await p.evaluate(async id => (await import('/js/xp.js')).noterReponse('schema', id, false), exo);
  await aller('#/entrainement/erreurs', '.erreur-carte');
  t.ok(await p.locator(`[data-erreur="schema:${exo}"] a[href="#/entrainement/logique?e=${exo}"]`).count() === 1 && (await texte(`[data-erreur="schema:${exo}"]`)).includes('Logique câblée'), 'une erreur de logique câblée est dans la liste, avec son lien');

  t.section('J7. Barre du bas et « Retour » pendant un exercice');
  const barre = () => p.evaluate(() => getComputedStyle(document.querySelector('.tabbar')).display !== 'none');
  const vues = {};
  for (const [nom, hash, sel] of [['cas', '#/entrainement/panne?c=commande-hs', '.etape'], ['banc', '#/entrainement/banc?panne=fu1-fondu', '.console-banc'], ['dépannage', `#/entrainement/depannage?s=${S.id}`, '#dep-suivant'],
    ['liste des cas', '#/entrainement/panne', '.ligne-panne'], ['Carnet', '#/profil', '.bloc-erreurs']]) { await aller(hash, sel); vues[nom] = await barre(); }
  t.ok(isDeepStrictEqual(vues, { cas: false, banc: false, 'dépannage': false, 'liste des cas': true, Carnet: true }), `barre du bas cachée pendant l'exercice seulement (${JSON.stringify(vues)})`);
  await aller('#/entrainement/banc?panne=fu1-fondu', '.console-banc'); await attendreAnimations(p);
  const bas = await p.evaluate(() => Math.round(innerHeight - document.querySelector('.console-banc').getBoundingClientRect().bottom));
  t.ok(bas >= 0 && bas <= 2, `banc : l'appareil descend en bas de l'écran, sans vide à la place de la barre (${bas} px)`);

  let demandes = 0, reponseDialogue = false;
  p.on('dialog', d => { demandes++; return reponseDialogue ? d.accept() : d.dismiss(); });
  await aller('#/entrainement/panne?c=commande-hs', '.etape');
  await p.click('#retour'); await p.waitForSelector('#vue .prochaine');
  t.ok(demandes === 0, 'pas encore commencé : « Retour » sort tout de suite');
  const commences = [
    ['cas', '#/entrainement/panne?c=commande-hs', '.etape', () => choix(cd.etapes[0], 'bon')],
    ['banc', '#/entrainement/banc?panne=fu1-fondu', '.console-banc', () => actionBanc('consigner')],
    ['dépannage', `#/entrainement/depannage?s=${S.id}`, '#dep-suivant', () => p.click('#dep-suivant')]
  ];
  for (const [nom, hash, sel, geste] of commences) {
    await aller(hash, sel); await geste(); demandes = 0;
    const url = p.url(); reponseDialogue = false; await p.click('#retour'); const reste = p.url() === url && demandes === 1;
    reponseDialogue = true; await p.click('#retour'); await p.waitForSelector('#vue .prochaine');
    t.ok(reste && demandes === 2, `${nom} commencé : « Retour » demande confirmation ; refusée, on reste ; acceptée, on sort`);
  }
  t.ok(p.erreurs.length === 0, 'journal : aucune erreur dans la console' + (p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''));
  await contexte.close();
}
