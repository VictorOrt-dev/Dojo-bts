// Lot 1 · étape 1.2 — mention « Simulation pédagogique — ne vaut pas autorisation d'intervenir » (js/simulation.js).
// Y1 (Node) : texte exact, forme (note, jamais une alerte ni une fenêtre), précision, insignes concernés.
// Y2 (navigateur) : visible une fois sur chaque écran qui simule une intervention (banc : 4 circuits, banc libre,
//     guide ; cas de panne ; mesure d'isolement) et sur leurs rapports ; absente des écrans qui ne simulent rien ;
//     discrète (une ligne lisible, ne recouvre ni la console ni « ? Guide du banc ») ; insignes et Carnet.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage, attendreAnimations, confiance } from './outils.mjs';

const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const TEXTE = 'Simulation pédagogique — ne vaut pas autorisation d\'intervenir';

export default async function ({ t, url: U, navigateur }) {
  t.section('Y1. Mention de simulation : texte exact, une note discrète, jamais une autorisation');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const S = await import('../js/simulation.js');
  const { BADGES } = await import('../js/badges.js');
  const courte = S.mentionSimulation();
  const longue = S.mentionSimulation({ detail: true });
  t.ok(S.MENTION_SIMULATION === TEXTE && courte.split(TEXTE).length === 2 && longue.split(TEXTE).length === 2,
    `texte exact, une seule fois : « ${TEXTE} »`);
  t.ok(/role="note"/.test(courte) && !/role="(alert|dialog|alertdialog)"|<dialog|<button|data-sans-lexique/.test(courte + longue),
    'forme : une note (role="note"), ni alerte, ni fenêtre, ni bouton à fermer ; le lexique reste actif sur l\'écran');
  t.ok(!courte.includes(S.PRECISION_SIMULATION) && longue.includes(S.PRECISION_SIMULATION) && /habilitation électrique délivrée par l'employeur/.test(S.PRECISION_SIMULATION),
    'rapports et Carnet : précision « habilitation électrique délivrée par l\'employeur et procédures de l\'entreprise »');
  // Modifiée le 04/12/2026 (accord explicite) : « Habilité au banc » renommé « Première panne diagnostiquée », même identifiant.
  t.ok(S.INSIGNES_SENSIBLES.every(id => BADGES.some(b => b.id === id)) && BADGES.some(b => b.id === 'habilite-banc' && b.nom === 'Première panne diagnostiquée')
    && !BADGES.some(b => /habilit/i.test(b.nom)),
    `insignes concernés : ${S.INSIGNES_SENSIBLES.join(', ')} ; identifiant « habilite-banc » conservé, nom « Première panne diagnostiquée » (plus aucun nom d'insigne en « habilité »)`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Y2. Visible sur chaque simulation et chaque rapport, absente ailleurs, discrète');
  const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
  const mentions = () => p.$$eval('.mention-simulation', l => l.map(e => ({ texte: e.textContent, detail: e.classList.contains('detail') })));
  const une = async (detail = false) => { const m = await mentions(); return m.length === 1 && net(m[0].texte).startsWith(TEXTE) && m[0].detail === detail; };
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));

  // Banc : une panne de chaque circuit, le banc libre, le guide
  const circuits = ['depart-moteur', 'eclairage', 'etoile-triangle', 'tableau-logement'];
  const ko = [];
  for (const c of circuits) {
    const panne = lire(`data/banc-${c}.json`).pannes[0].id;
    await p.goto(U + '#/entrainement'); await p.goto(U + `#/entrainement/banc?circuit=${c}&panne=${panne}`); await p.waitForSelector('.console-banc');
    if (!(await une()) || !(await p.locator('.frontispice-banc .mention-simulation').count())) ko.push(c);
  }
  t.ok(ko.length === 0, `banc de mesure : la mention sous le titre, sur les 4 circuits (${circuits.join(', ')})` + (ko.length ? ' — absente : ' + ko.join(', ') : ''));

  // Discrète : une ligne lisible, ne recouvre ni la console ni « ? Guide du banc »
  await attendreAnimations(p);
  const boite = await p.locator('.mention-simulation').boundingBox();
  const police = await p.$eval('.mention-simulation', e => parseFloat(getComputedStyle(e).fontSize));
  const consoleB = await p.locator('.console-banc').boundingBox();
  const guideTouchable = await p.$eval('.btn-guide', b => { b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!x && b.contains(x); });
  t.ok(boite.height <= 48 && police >= 12 && await p.locator('dialog[open], [role="alert"]').count() === 0 && boite.y + boite.height <= consoleB.y && guideTouchable,
    `discrète : ${Math.round(boite.height)} px de haut, police ${police} px, aucune fenêtre ; ne recouvre ni l'appareil de mesure ni « ? Guide du banc »`);

  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?libre=1'); await p.waitForSelector('.console-banc');
  t.ok(await une(), 'banc libre : la mention aussi (circuit sain, mais toujours une simulation)');
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?tuto=1'); await p.waitForSelector('.tuto-carte');
  t.ok(await une(), 'guide du banc (première intervention) : la mention');

  // Rapport d'intervention du banc
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?panne=fu1-fondu'); await p.waitForSelector('.console-banc');
  if (!(await p.isVisible('#mesurer'))) await p.click('.poignee-console');
  await p.click('[data-onglet-banc="actions"]'); await p.click('[data-action="abandonner"]'); await p.waitForSelector('.bilan');
  t.ok(await une(true) && net((await mentions())[0].texte).includes(S.PRECISION_SIMULATION) && await p.locator('.mention-simulation .terme').count() === 0,
    'rapport d\'intervention : la mention avec sa précision (habilitation, procédures), sans mot du lexique à l\'intérieur');

  // Cas de panne : en tête, une seule fois (pas répétée à chaque correction), puis au diagnostic final
  const cas = lire('data/pannes.json').find(c => c.id === 'commande-hs');
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/panne?c=commande-hs'); await p.waitForSelector('.etape .choix-btn');
  t.ok(await une() && await p.locator('.frontispice-panne .mention-simulation').count() === 1, 'cas de panne : la mention en tête du cas');
  for (const e of cas.etapes.filter(x => !x.branche)) {
    await p.waitForSelector('.etape .choix-btn:not([disabled])');
    await p.click(`.choix-btn[data-i="${e.choix.findIndex(x => x.verdict === 'bon')}"]`); await confiance(p);
    if (e === cas.etapes[0]) t.ok(await une(), 'cas de panne : toujours une seule mention après une correction (pas de répétition)');
    await p.click('#suite');
  }
  await p.waitForSelector('.rapport-panne');
  t.ok(await une(true), 'diagnostic final du cas : la mention avec sa précision');

  // Mesure d'isolement : en tête du scénario, puis au rapport de mesure
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/isolement?s=iso-moteur-variateur'); await p.waitForSelector('#tester');
  t.ok(await une() && await p.locator('.frontispice-isolement .mention-simulation').count() === 1, 'mesure d\'isolement : la mention en tête du scénario');
  await p.click('[data-prep="consigne"]'); await p.click('[data-prep="debranche"]');
  for (const [a, b] of [['L1', 'PE'], ['L2', 'PE'], ['L3', 'PE'], ['L1', 'L2']]) { await p.click('[data-tension="500"]'); await p.selectOption('#iso-a', a); await p.selectOption('#iso-b', b); await p.click('#tester'); }
  await p.click('.choix-btn:has-text("sécher")'); await p.waitForSelector('.bilan');
  t.ok(await une(true), 'rapport de mesure d\'isolement : la mention avec sa précision');

  // Absente des écrans qui ne simulent pas d'intervention (ciblée, donc pas intrusive)
  const sans = ['#/entrainement', '#/entrainement/reco?n=1', '#/entrainement/calcul?n=1', '#/entrainement/examen', '#/entrainement/carte', '#/entrainement/module?m=S01', '#/entrainement/socle', '#/entrainement/memos'];
  const presentes = [], nonCharges = [];
  for (const r of sans) {
    await p.goto(U + '#/x'); await p.goto(U + r);
    try { await p.waitForSelector('#vue :is(h1, h2, .question, .exercice, .noeud, .prochaine)', { timeout: 8000 }); } catch { nonCharges.push(r); }
    if ((await mentions()).length) presentes.push(r);
  }
  t.ok(presentes.length === 0 && nonCharges.length === 0, `absente des ${sans.length} écrans sans simulation d'intervention (accueil, questions, calculs, examen, carte, module, socle, fiches)` + (presentes.length ? ' — présente : ' + presentes.join(', ') : '') + (nonCharges.length ? ' — non chargés : ' + nonCharges.join(', ') : ''));

  // Carnet : vitrine (insignes au nom sensible) et « À propos »
  await p.goto(U + '#/profil'); await p.waitForSelector('.vitrine');
  const notes = await p.$$eval('.insigne-note-simulation', l => l.map(e => [e.closest('.insigne').dataset.badge, e.textContent]));
  t.ok(notes.length === 4 && S.INSIGNES_SENSIBLES.every(id => notes.some(([b, x]) => b === id && x === S.NOTE_INSIGNE)),
    `vitrine : « ${S.NOTE_INSIGNE} » sous « Première panne diagnostiquée », « Consignateur », « Électricien de l'habitat » et « Électricien industriel », et seulement eux`);
  t.ok(net(await p.textContent('.a-propos .mention-simulation')).startsWith(TEXTE) && net(await p.textContent('.a-propos .mention-simulation')).includes(S.PRECISION_SIMULATION),
    'Carnet › À propos : la mention et sa précision');
  t.ok(p.erreurs.length === 0, 'mention de simulation : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Y3. Insigne renommé : sauvegardes conservées ; annonce lue dans l\'ordre titre, nom, note');
  // Une sauvegarde qui a l'insigne sous son identifiant historique : il reste obtenu, à la même date, sous le nouveau nom.
  {
    const { contexte: c1, page: q } = await nouvellePage(navigateur);
    const date = Date.UTC(2026, 9, 15, 9);
    await q.goto(U + '#/entrainement'); await q.waitForSelector('.prochaine');
    await q.evaluate(d => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats = { ...e.stats, banc: { sessions: 1, meilleurScore: 1, derniereSession: d, elements: { 'fu1-fondu': { essais: 1, reussites: 1 } } } };
      e.badges = { 'habilite-banc': d };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, date);
    await q.reload(); await q.goto(U + '#/profil'); await q.waitForSelector('.vitrine');
    const carte = net(await q.textContent('.insigne[data-badge="habilite-banc"]'));
    const etat = await q.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    t.ok(carte.includes('Première panne diagnostiquée') && carte.includes('Obtenu le 15 oct. 2026') && carte.includes(S.NOTE_INSIGNE) && etat.badges['habilite-banc'] === date
      && Object.keys(etat.badges).length === 1 && await q.locator('.insigne-obtenu').count() === 0,
      'sauvegarde existante (insigne « habilite-banc » du 15 octobre) : relu sous le nouveau nom, même date, note conservée, aucune seconde attribution');
    await c1.close();
  }
  // Annonce : titre, nom, note séparés pour les lecteurs d'écran (ponctuation lue, invisible), icône décorative.
  {
    const { contexte: c2, page: q } = await nouvellePage(navigateur);
    await q.goto(U + '#/entrainement'); await q.waitForSelector('.prochaine');
    await q.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats = { ...e.stats, banc: { sessions: 1, meilleurScore: 1, derniereSession: Date.now(), elements: { 'fu1-fondu': { essais: 1, reussites: 1 } } } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await q.reload(); await q.waitForSelector('.insigne-obtenu');
    const lu = net(await q.textContent('.insigne-obtenu'));
    const attendu = `Insigne obtenu · provisoire. Première panne diagnostiquée. ${S.NOTE_INSIGNE}`;
    t.ok(lu === attendu, `texte lu par un lecteur d'écran : « ${lu} »`);
    await attendreAnimations(q);
    const ordre = await q.$eval('.insigne-obtenu', el => ['.insigne-obtenu-surtitre', '.insigne-obtenu-nom', '.insigne-obtenu-note'].map(s => [...el.querySelectorAll('*')].indexOf(el.querySelector(s))));
    const attributs = await q.$eval('.insigne-obtenu', el => ({ role: el.getAttribute('role'), atomique: el.getAttribute('aria-atomic'), icone: el.querySelector('.insigne-obtenu-icone').getAttribute('aria-hidden'),
      separateurs: [...el.querySelectorAll('.visuellement-cache')].map(x => [x.textContent, getComputedStyle(x).position, x.getBoundingClientRect().width]) }));
    t.ok(ordre[0] >= 0 && ordre[0] < ordre[1] && ordre[1] < ordre[2] && attributs.role === 'status' && attributs.atomique === 'true' && attributs.icone === 'true'
      && attributs.separateurs.length === 2 && attributs.separateurs.every(([x, pos, l]) => x === '. ' && pos === 'absolute' && l <= 1),
      'ordre de lecture titre → nom → note ; zone « status » lue en entier (aria-atomic) ; icône ignorée ; séparateurs invisibles à l\'écran');
    const arbre = await q.locator('.insigne-obtenu').ariaSnapshot();
    t.ok(/^- status: "Insigne obtenu · provisoire ?\. Première panne diagnostiquée ?\. Insigne d'entraînement : ne vaut pas habilitation électrique\."$/.test(arbre.trim()),
      `arbre d'accessibilité (Playwright) : ${arbre.trim()} — titre, nom et note séparés par un point`);
    await q.waitForSelector('.insigne-obtenu', { state: 'detached', timeout: 6000 });
    // Insigne sans note : titre et nom, puis un point final.
    await q.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.objectif = { ...(e.objectif ?? { quotidien: 2 }), atteints: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'] };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await q.reload(); await q.waitForSelector('.insigne-obtenu');
    t.ok(net(await q.textContent('.insigne-obtenu')) === 'Insigne obtenu. Objectif tenu.' && await q.locator('.insigne-obtenu .insigne-obtenu-note').count() === 0,
      `insigne sans note : « ${net(await q.textContent('.insigne-obtenu'))} »`);
    t.ok(q.erreurs.length === 0, 'annonces d\'insignes : aucune erreur dans la console' + (q.erreurs.length ? ' — ' + q.erreurs.join(' | ') : ''));
    await c2.close();
  }
}
