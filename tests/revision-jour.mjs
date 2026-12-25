// P25 et P26 (porteur, 2026-12-25) : la révision du jour en petite dose, une erreur de sécurité toujours en premier, « Ensuite :
// <module> » dessous ; à la fin du socle, « Que veux-tu apprendre ? ». Logique pure, puis iPhone 13.

import { nouvellePage } from './outils.mjs';
import { doseDuJour, texteDose, lienDose, idsARevoir, suiteRevision, DOSE } from '../js/revision-jour.js';
import { prochaineSeance, ordreDecouverte, parcoursSuivis } from '../js/progression.js';
import { AJOUTS_MODULES } from '../js/ajouts-modules.js';
import { MODULES } from '../js/modules-donnees.js';

const JOUR = 86_400_000;
const net = x => String(x).replace(/[\s  ]+/g, ' ').trim();
const MIDI = new Date(2026, 11, 25, 12).getTime();
const du = (rang = 0, plus = {}) => ({ essais: 1, reussites: 0, recents: '0', boite: 1, revoir: MIDI - 9 * JOUR + rang * 1000, ...plus });
const etat = (reco = {}, reste = {}) => ({ stats: { reco: { elements: reco }, ...Object.fromEntries(Object.entries(reste).map(([m, elements]) => [m, { elements }])) } });
const serie = (n, plus = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, du(i, plus)]));
const ids = d => d.map(r => r.id).join();

export default async function ({ t, url: U, navigateur }) {
  t.section('P25. Révision du jour : une petite dose (Node)');
  t.ok(DOSE === 5 && ids(doseDuJour(etat(serie(13)), MIDI)) === 'q1,q2,q3,q4,q5' && texteDose(doseDuJour(etat(serie(13)), MIDI)) === '5 questions', '13 erreurs dues : 5 questions, les plus anciennes d\'abord');
  t.ok(ids(doseDuJour(etat(serie(3)), MIDI)) === 'q1,q2,q3' && texteDose(doseDuJour(etat(serie(1)), MIDI)) === '1 question' && doseDuJour(etat(), MIDI).length === 0, 'moins de 5 erreurs : toutes ; aucune : rien');

  const secu = etat({ ...serie(13), vieux: du(50, { critique: MIDI - JOUR }) }, { panne: { cas: du(60, { critique: MIDI - JOUR }) } });
  t.ok(ids(doseDuJour(secu, MIDI)) === 'vieux,cas,q1,q2,q3', 'les erreurs de sécurité d\'abord, question ou cas, même plus récentes que les autres');
  const revus = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`ok${i}`, du(0, { boite: 2, recents: '01', revoir: MIDI + JOUR - 1000 })]));   // réussis aujourd'hui
  t.ok(ids(doseDuJour(etat({ ...serie(13), ...revus(2) }), MIDI)) === 'q1,q2,q3' && doseDuJour(etat({ ...serie(13), ...revus(5) }), MIDI).length === 0,
    '2 erreurs revues aujourd\'hui : encore 3 ; 5 revues : fini pour aujourd\'hui, même s\'il en reste 13');
  t.ok(ids(doseDuJour(etat({ ...serie(13), ...revus(5) }), MIDI + JOUR)).startsWith('q1,q2') && doseDuJour(etat({ ...serie(13), ...revus(5) }), MIDI + JOUR).length === 5, 'le lendemain : une nouvelle dose de 5');
  t.ok(ids(doseDuJour(etat({ ...serie(13), ...revus(5), danger: du(99, { critique: MIDI }) }), MIDI)) === 'danger', 'dose finie : une erreur de sécurité passe quand même');
  const rates = Object.fromEntries(['q1', 'q2', 'q3', 'q4', 'q5'].map(id => [id, du(0, { recents: '00', essais: 2, revoir: MIDI - 1000 })]));
  t.ok(doseDuJour(etat({ ...serie(13), ...rates }), MIDI).length === 0, 'dose entièrement ratée : elle ne recommence pas en boucle le même jour');
  t.ok(ids(doseDuJour(etat({ neuve: du(0, { revoir: MIDI - 1000 }) }), MIDI)) === 'neuve', 'une première erreur faite aujourd\'hui se revoit tout de suite, comme avant');
  const pratiques = etat(serie(6), { panne: { c1: du(-9), c2: du(-8) }, banc: { b1: du(-7) } });
  t.ok(ids(doseDuJour(pratiques, MIDI)) === 'c1,q1,q2,q3,q4' && texteDose(doseDuJour(pratiques, MIDI)) === '4 questions et 1 exercice pratique', 'un seul exercice pratique par jour, annoncé (« 4 questions et 1 exercice pratique »)');
  t.ok(lienDose(doseDuJour(pratiques, MIDI)) === '#/entrainement/panne?c=c1' && lienDose(doseDuJour(etat(serie(2)), MIDI)) === '#/entrainement/reco?revision=1&jour=1', 'le lien ouvre ce qui passe en premier : le cas, ou la séance de questions');
  t.ok(['banc?panne=x', 'isolement?s=x', 'depannage?s=x'].every((l, i) => lienDose([{ mode: ['banc', 'isolement', 'depannage'][i], id: 'x' }]) === `#/entrainement/${l}`), 'liens du banc, de l\'isolement et du dépannage');
  const jour = new URLSearchParams('revision=1&jour=1');
  t.ok(idsARevoir(etat(serie(13)), 'reco', jour).length === 5 && idsARevoir(etat(serie(13)), 'reco', new URLSearchParams('revision=1')).length === 13, 'la séance du jour prend la dose ; « Réviser 13 questions » les prend toujours toutes');
  t.ok(suiteRevision(etat(), jour).suite.href === '#/entrainement' && /Suite de ta révision : 5 questions/.test(suiteRevision(etat({}, { calcul: serie(6) }), jour).suite.libelle) && suiteRevision(etat(serie(3)), null).suite.href === '#/entrainement/revision',
    'rapport : la suite de la dose (calculs), sinon l\'accueil ; hors dose, retour à « À réviser »');

  t.section('P26. Le parcours choisi ne change que la proposition (Node)');
  const socle = MODULES.filter(m => m.parcours === 'socle').map(m => m.id);
  t.ok(['habitat', 'industrie', 'les-deux', null].every(c => { const o = ordreDecouverte(parcoursSuivis({ parcoursChoisi: c })); return socle.every(id => o.includes(id)) && prochaineSeance({ profil: 'debutant', parcoursChoisi: c, stats: {}, modules: {} }).module.id === 'S01'; }),
    'Bâtiment, Industrie, je ne sais pas, pas de réponse : le tronc commun entier est proposé, S01 en premier');

  // ---------- iPhone 13 ----------
  t.section('P25 et P26 à l\'écran');
  const reco = await (await fetch(U + 'data/reconnaissance.json')).json();
  const q = reco.filter(x => x.niveau === 1).slice(0, 13).map(x => x.id);
  const vieux = (i, plus = {}) => ({ essais: 1, reussites: 0, recents: '0', boite: 1, revoir: Date.now() - 9 * JOUR + i * 1000, ...plus });
  const graine = (reste = {}) => ({ socle: { fait: true, score: 3, date: Date.now() - 9 * JOUR }, stats: { reco: { sessions: 2, meilleurScore: 5, derniereSession: Date.now() - JOUR, elements: Object.fromEntries(q.map((id, i) => [id, vieux(i)])) }, ...reste } });
  const ouvrir = async (profil, g) => {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil });
    await p.goto(U + '#/profil'); await p.waitForSelector('#vue h1, #vue h2');
    await p.evaluate(x => localStorage.setItem('elec-learning:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('elec-learning:v1')), ...x })), g);
    await p.goto(U + '#/entrainement'); await p.reload(); await p.waitForSelector('#vue .salut');
    return { contexte, p };
  };
  const visibles = p => p.evaluate(() => [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .carte-reprise')].filter(e => e.checkVisibility()).map(e => e.className.split(' ')[0]).join());
  const repondre = async (p, juste) => {
    const id = await p.evaluate(() => document.querySelector('.question').textContent);
    const image = await p.evaluate(() => document.querySelector('.planche img, .question-image img, #vue img')?.getAttribute('src'));
    const x = reco.find(r => net(r.question) === net(id) && (!image || r.image === image));
    const i = (await p.$$eval('.choix-btn', l => l.map(b => b.textContent))).findIndex(b => net(b).replace(/\s/g, '').slice(1) === x.nom.replace(/[\s  ]/g, ''));
    await p.locator('.choix-btn').nth(juste ? i : (i + 1) % 4).click(); await p.click('#suivant');
  };

  {
    const { contexte, p } = await ouvrir('debutant', graine());
    const carte = net(await p.textContent('.carte-revision'));
    t.ok(await visibles(p) === 'carte-revision' && /Révision du jour : 5 questions/.test(carte) && !/13/.test(carte), `débutant, 13 erreurs dues : « ${carte} », jamais le total`);
    t.ok(/^Ensuite : S01 · Bases de l'électricité/.test(net(await p.textContent('.ensuite')).replace(/’/g, "'")), `dessous : « ${net(await p.textContent('.ensuite'))} »`);
    await p.tap('.carte-revision'); await p.waitForSelector('.choix-btn');
    t.ok(/\/05/.test(await p.textContent('.session-entete')), 'un toucher ouvre la séance : 5 questions');
    for (let i = 0; i < 5; i++) await repondre(p, i < 3);
    await p.waitForSelector('.bilan');
    t.ok(/Révision du jour terminée/.test(await p.textContent('.bilan ~ .actions .principal')) && /Voir tout ce qui est à revoir/.test(await p.textContent('#rejouer')), '3 justes, 2 fausses : révision du jour terminée, le reste à portée de main');
    await p.tap('.bilan ~ .actions .principal'); await p.waitForSelector('.salut');
    t.ok(await visibles(p) === 'prochaine', 'retour à l\'accueil : la prochaine séance en tête, plus de révision aujourd\'hui');
    await p.evaluate(() => { location.hash = '#/profil'; }); await p.waitForSelector('.bloc-erreurs'); await p.click('.bloc-erreurs .btn'); await p.waitForSelector('.revision-carnet');
    t.ok(/10 éléments à revoir maintenant \(13 en révision\)/.test(net(await p.textContent('.revision-carnet'))), `« Mes erreurs » garde le total : « ${net(await p.textContent('.revision-carnet p, .revision-carnet'))} »`);
    t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + p.erreurs.join());
    await contexte.close();
  }
  {
    const g = graine({ calcul: { sessions: 1, meilleurScore: 5, derniereSession: Date.now() - JOUR, elements: { ohm: vieux(-5) } } });
    g.stats.reco.elements[q[12]].critique = Date.now() - JOUR;
    const { contexte, p } = await ouvrir('debutant', g);
    await p.evaluate(() => { location.hash = '#/entrainement/calcul?n=1'; }); await p.waitForSelector('#je-ne-sais-pas'); await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    await p.evaluate(() => { location.hash = '#/entrainement'; }); await p.waitForSelector('.salut');
    t.ok(await visibles(p) === 'carte-revision' && /erreur de sécurité à corriger en premier/.test(await p.textContent('.carte-revision')) && await p.locator('.tout-voir .carte-reprise').count() === 1,
      'une erreur de sécurité passe devant la série à reprendre, qui reste sous « Tout voir »');
    await p.tap('.carte-revision'); await p.waitForSelector('.choix-btn');
    const x = reco.find(r => r.id === q[12]);
    t.ok(net(await p.textContent('.question')) === net(x.question), 'première question de la dose : l\'erreur de sécurité, la plus récente des 13');
    await contexte.close();
  }
  {
    // Première séance quittée après une erreur de sécurité (aucun rapport encore : 0 séance), dans le même mode que la révision.
    const s01 = MODULES.find(m => m.id === 'S01').reco, secu = s01[1];
    const { contexte, p } = await ouvrir('debutant', { socle: graine().socle, stats: { reco: { sessions: 0, meilleurScore: 0, derniereSession: null, elements: { [secu]: vieux(0, { critique: Date.now() - JOUR }), [q.find(id => !s01.includes(id))]: vieux(1) } } } });
    await p.evaluate(() => { location.hash = '#/entrainement/reco?m=S01'; }); await p.waitForSelector('#je-ne-sais-pas'); await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    const accueil = async () => { await p.evaluate(() => { location.hash = '#/entrainement'; }); await p.waitForSelector('.salut'); };
    const serie = () => p.evaluate(() => [...document.querySelectorAll('.carte-reprise')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join());
    p.on('dialog', d => d.accept());
    await accueil();
    const avant = await serie();
    t.ok(await visibles(p) === 'carte-revision' && /erreur de sécurité à corriger en premier/.test(await p.textContent('.carte-revision')), 'toute première séance quittée en route : l\'erreur de sécurité est déjà en tête');
    await p.click('.carte-revision'); await p.waitForSelector('#je-ne-sais-pas'); await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    await accueil();
    const pendant = await serie();
    await p.evaluate(() => { location.hash = '#/entrainement/reco?revision=1&jour=1'; }); await p.waitForSelector('#je-ne-sais-pas');
    for (let i = 0; i < 5 && !await p.locator('.bilan').count(); i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.waitForSelector('.bilan'); await accueil();
    t.ok(/Module S01/.test(avant) && pendant === avant && await serie() === avant, `la révision du jour, quittée puis finie, laisse la série du même mode à reprendre (« ${avant.slice(0, 50)} » ; « ${pendant.slice(0, 50)} » ; « ${(await serie()).slice(0, 50)} »)`);
    await contexte.close();
  }
  {
    const { contexte, p } = await ouvrir('debutant', graine({ calcul: { sessions: 1, meilleurScore: 5, derniereSession: Date.now() - JOUR, elements: { ohm: vieux(-5) } } }));
    p.on('dialog', d => d.accept());
    const serie = () => p.evaluate(() => [...document.querySelectorAll('.carte-reprise')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join());
    const accueil = async () => { await p.evaluate(() => { location.hash = '#/entrainement'; }); await p.waitForSelector('.salut'); };
    await p.evaluate(() => { location.hash = '#/entrainement/calcul?m=S02'; }); await p.waitForSelector('#je-ne-sais-pas'); await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    await accueil(); const avant = await serie();
    await p.evaluate(() => { location.hash = '#/entrainement/calcul?revision=1&jour=1'; }); await p.waitForSelector('#je-ne-sais-pas');
    for (let i = 0; i < 5 && !await p.locator('.bilan').count(); i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.waitForSelector('.bilan'); await accueil();
    t.ok(/Module S02 · calculs/.test(avant) && await serie() === avant, `de même pour les calculs (« ${avant.slice(0, 50)} »)`);
    await contexte.close();
  }
  {
    // S01 attend sa mise en pratique ; l'erreur de sécurité est sur un cas d'un autre module, que la fiche de S01 ne montre pas.
    const m = MODULES.find(x => x.id === 'S01'), cas = MODULES.find(x => x.id === 'S03').panne[0], h = 3_600_000;
    const seance = n => ({ t: Date.now() - n * h, score: 8, total: 8, mode: 'reco' });
    const juste = { essais: 1, reussites: 1, recents: '1' };
    const g = { stats: { reco: { sessions: 2, meilleurScore: 8, derniereSession: Date.now() - JOUR, elements: Object.fromEntries(m.reco.map(id => [id, juste])) },
      calcul: { sessions: 1, meilleurScore: 8, derniereSession: Date.now() - JOUR, elements: Object.fromEntries(m.calcul.map(id => [id, juste])) },
      panne: { sessions: 1, meilleurScore: 0, derniereSession: Date.now() - JOUR, elements: { [cas]: vieux(0, { critique: Date.now() - JOUR }) } } }, modules: { S01: { seances: [seance(60), seance(30)] } }, migrationModules: false, ajoutsModules: AJOUTS_MODULES.length };
    const sans = structuredClone(g); delete sans.stats.panne;
    const { contexte, p } = await ouvrir('formation', sans);
    const avant = net(await p.textContent('.prochaine'));
    await contexte.close();
    const { contexte: c2, p: p2 } = await ouvrir('formation', g);
    const apres = net(await p2.textContent('.prochaine'));
    t.ok(/mise en pratique/.test(avant) && /erreur de sécurité à corriger en premier/.test(apres), `autre profil : la mise en pratique de S01 (« ${avant.slice(0, 60)}… ») cède la place à l'erreur de sécurité d'un autre module (« ${apres.slice(0, 80)}… »)`);
    await c2.close();
    const { contexte: c3, p: p3 } = await ouvrir('confirme', g);
    t.ok(/positionnement/i.test(await p3.textContent('.prochaine')) && /erreur de sécurité/.test(await p3.textContent('.rappel-revision')), 'confirmé sans test de positionnement : le test en tête, le rappel dit « erreur de sécurité »');
    await c3.close();
  }
  for (const [profil, secu] of [['formation', false], ['formation', true]]) {
    const g = graine();
    if (secu) { g.stats.reco.elements = { [q[0]]: vieux(0, { critique: Date.now() - JOUR }) }; }
    const { contexte, p } = await ouvrir(profil, g);
    const c = net(await p.textContent('.prochaine'));
    t.ok(new RegExp(`Révision du jour : ${secu ? '1 question' : '5 questions'}`).test(c) && !/13/.test(c) && /^Ensuite : S0\d · \S/.test(net(await p.textContent('.ensuite'))) && await p.locator('.rappel-revision').count() === 0,
      `autre profil, ${secu ? 'une seule erreur, de sécurité : en tête aussi' : '13 erreurs : la même dose, sans rappel en double'} (« ${c.slice(0, 90)}… »)`);
    await contexte.close();
  }
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.goto(U + '#/entrainement/socle?p=4'); await p.waitForSelector('#socle-suivant'); await p.tap('#socle-suivant');
    for (let i = 0; i < 3; i++) { await p.tap('[data-choix="0"]'); await p.tap('#socle-question-suivante'); }
    await p.waitForSelector('.bilan-socle');
    const boutons = await p.$$eval('.choix-fin-socle button', l => l.map(b => [b.querySelector('span').textContent, b.getAttribute('aria-pressed'), b.getBoundingClientRect().height >= 44, b.scrollWidth <= b.clientWidth]));
    t.ok(boutons.map(b => b[0]).join() === 'Bâtiment,Industrie,Je ne sais pas encore' && boutons.every(b => b[1] === 'false' && b[2] && b[3]), `fin du socle : « ${await p.textContent('#question-parcours')} » ${boutons.map(b => b[0]).join(' · ')}, rien de choisi d'avance`);
    const note = net(await p.textContent('.choix-fin-socle > p'));
    t.ok(/sécurité, comme tout le monde/.test(note) && /Rien n'est verrouillé/.test(note) && /onglet Parcours/.test(note), 'dit que rien n\'est verrouillé, que ça se change, et que tout le monde commence par la sécurité');
    const choisi = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')).parcoursChoisi);
    const suite = [];
    for (const [id, nom] of [['industrie', 'Industrie'], ['habitat', 'Bâtiment'], ['les-deux', 'Je ne sais pas encore']]) {
      await p.tap(`.choix-fin-socle [data-parcours="${id}"]`);
      suite.push(await choisi() === id && await p.$$eval('.choix-fin-socle [aria-pressed="true"] span', l => l.map(x => x.textContent).join()) === nom);
    }
    t.ok(suite.every(Boolean), 'chaque choix est enregistré, seul marqué, et se change sur place');
    await p.tap('.choix-fin-socle [data-parcours="industrie"]'); await p.tap('.bilan-socle ~ .actions .principal'); await p.waitForSelector('.prochaine');
    t.ok(/S01/.test(await p.textContent('.prochaine-module')), 'Industrie choisie : S01, le tronc commun, reste proposé en premier');
    await p.evaluate(() => { location.hash = '#/entrainement/carte'; }); await p.waitForSelector('.carte-parcours');
    t.ok(await p.getAttribute('.choix-parcours [data-parcours="industrie"]', 'aria-pressed') === 'true' && await p.locator('.carte-p-socle').count() === 1 && /Bâtiment/.test(await p.textContent('.choix-parcours')),
      'onglet Parcours : le choix y est, modifiable, avec le même mot « Bâtiment », et le socle affiché');
    t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + p.erreurs.join());
    await contexte.close();
  }
}
