// Parcours bâtiment joué par avocat-debutant (2026-12-24) : ce qui l'a bloqué ou gêné, un contrôle par constat.
// Règles D14 (docs/decisions.md) : risque en entier, pratique proposée pendant l'attente des 24 h.

import fs from 'node:fs';
import path from 'node:path';
import { MODULES } from '../js/modules-donnees.js';
import * as L from '../js/logique.js';
import * as P from '../js/progression.js';
import { nouvellePage, RACINE } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
const net = t => String(t).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const M = id => MODULES.find(m => m.id === id);
const H = 3_600_000;

// Sauvegarde où tout le contenu rapide des modules donnés est vu ; seances : { S01: [heures d'il y a] } ; pratique : réussie.
function sauvegarde({ vus = [], seances = {}, pratique = [], ...reste } = {}) {
  const elements = (ids, mode) => Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1, ...(mode === 'panne' ? { joursReussis: ['2026-12-01'] } : {}) }]));
  const mode = (m, ids) => ({ sessions: 1, meilleurScore: 8, derniereSession: Date.now() - H, elements: elements(ids, m) });
  return {
    version: 3, profil: 'debutant', socle: { fait: true, score: 3, date: Date.now() - 90 * H }, exemples: Object.fromEntries(vus.flatMap(id => M(id).calcul).map(id => [id, 1])),
    stats: { reco: mode('reco', vus.flatMap(id => M(id).reco)), calcul: mode('calcul', vus.flatMap(id => M(id).calcul)), panne: mode('panne', pratique.flatMap(id => M(id).panne)) },
    modules: Object.fromEntries(Object.entries(seances).map(([id, l]) => [id, { seances: l.map(h => ({ t: Date.now() - h * H, score: 8, total: 8, mode: 'reco' })) }])),
    ...reste
  };
}

export default async function ({ t, url: U, navigateur }) {
  const ouvrir = async (etat, options = {}) => {
    const r = await nouvellePage(navigateur, { profil: 'debutant', ...options });
    await r.page.goto(U); await r.page.waitForSelector('#vue .salut');
    if (etat) { await r.page.evaluate(e => localStorage.setItem('elec-learning:v1', JSON.stringify(e)), etat); await r.page.reload(); await r.page.waitForSelector('#vue .salut'); }
    r.page.on('dialog', d => d.accept());
    return r;
  };
  const aller = async (p, hash, sel) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForFunction(([h, s]) => location.hash === h && document.querySelector(s), [hash, sel]); };
  const numero = async p => net(await p.textContent('.session-chiffres [aria-hidden]'));
  // Finit une séance de questions en touchant toujours « Je ne sais pas encore », jusqu'au rapport.
  const finir = async p => { while (!(await p.$('.bilan'))) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); } };
  const arrive = (p, sel, ms = 4000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Rapport de séance : « Séance suivante du module » ouvre une séance, « Retour » ne rejoue pas l\'historique');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde({ vus: ['S01', 'S02'] }));
    await p.evaluate(() => { location.hash = '#/entrainement/module?m=S03'; }); await p.waitForSelector('.actions-module');
    await p.click('.actions-module .btn.principal'); await p.waitForSelector('#je-ne-sais-pas'); await finir(p);
    const [bouton, memeAdresse] = await p.$eval('.bilan ~ .actions .btn.principal', a => [a.textContent.trim(), a.href === location.href]);
    await p.click('.bilan ~ .actions .btn.principal');
    t.ok(bouton === 'Séance suivante du module' && memeAdresse && await arrive(p, '#je-ne-sais-pas') && (await numero(p)).startsWith('Question 01/'),
      `S03 (module sans calcul) : « ${bouton} », vers l'adresse déjà ouverte, ouvre bien une séance (${await numero(p)})`);
    await finir(p); await p.click('.bilan ~ .actions .btn.principal'); await p.waitForSelector('#je-ne-sais-pas');
    await p.click('#retour');
    t.ok(await arrive(p, '.actions-module') && await p.evaluate(() => location.hash) === '#/entrainement/module?m=S03', 'trois séances enchaînées, puis un seul « Retour » : la fiche du module, d\'où l\'on vient');
    await contexte.close();

    // S01 a des calculs : la suite du module change d'adresse.
    const { contexte: c2, page: q } = await ouvrir(sauvegarde());
    await q.click('.prochaine'); await q.waitForSelector('#je-ne-sais-pas'); await finir(q);
    await q.click('.bilan ~ .actions .btn.principal'); await q.waitForFunction(() => location.hash.includes('/calcul?'));
    await q.waitForSelector('.exercice', { state: 'attached' }); await q.click('#retour');
    t.ok(await arrive(q, '#vue .prochaine, #vue .carte-revision') && !(await q.$('.session-entete')), 'questions, puis calculs du module, puis « Retour » : l\'accueil, pas une séance de questions neuve');
    await c2.close();

    const ids = M('S01').reco.slice(0, 3);
    const rate = sauvegarde({ vus: ['S01'] });
    for (const id of ids) rate.stats.reco.elements[id] = { essais: 1, reussites: 0, boite: 1, revoir: Date.now() + 20 * H };
    const etatRevision = () => { const e = structuredClone(rate); for (const id of ids) e.stats.reco.elements[id].revoir = Date.now() - H; return e; };
    const { contexte: c3, page: r } = await ouvrir(rate);
    await aller(r, '#/profil', '.bloc-erreurs'); await r.click('.bloc-erreurs .btn'); await r.waitForSelector('.erreur-carte');
    const noms = Object.fromEntries(lire('reconnaissance.json').map(q2 => [q2.id, q2.nom]));
    const refaire = async () => { await r.waitForSelector('.choix-btn:not([disabled])'); const id = await r.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('refaire')); await r.locator('.choix-btn').filter({ hasText: noms[id] }).first().click(); await r.click('#suivant'); await r.waitForSelector('.erreur-corrigee'); };
    await r.click('.erreur-carte .btn'); await refaire();
    await r.click('.erreur-corrigee .btn'); await r.waitForFunction(() => !document.querySelector('.bilan')); await refaire();
    await r.click('.erreur-corrigee .btn'); await r.waitForFunction(() => !document.querySelector('.bilan')); await r.waitForSelector('.choix-btn');
    await r.click('#retour');
    t.ok(await arrive(r, '.erreur-carte') && await r.locator('.journal-groupe .erreur-carte').count() === 1, '« Mes erreurs » : deux « Erreur suivante », puis un seul « Retour » : la liste, sans repasser par les erreurs corrigées');
    await r.click('.erreur-carte .btn'); await refaire();
    await r.click('.bilan ~ .actions a[href="#/entrainement/erreurs"], .erreur-corrigee a[href="#/entrainement/erreurs"]'); await r.waitForSelector('.vide-revision');
    await r.click('#retour');
    t.ok(await arrive(r, '.bloc-erreurs'), 'retour à la liste depuis le rapport, puis « Retour » : le Carnet, du premier coup (la liste n\'est pas deux fois dans l\'historique)');

    // Rechargement au milieu d'un exercice : la page a oublié les adresses déjà ouvertes, l'historique non.
    const { contexte: c4, page: s } = await ouvrir(etatRevision());
    const iso = lire('isolement.json')[0];
    await aller(s, '#/entrainement/isolement', `a[href$="${iso.id}"]`); await s.click(`a[href$="${iso.id}"]`); await s.waitForFunction(id => location.hash.endsWith(id), iso.id);
    await s.reload(); await s.waitForSelector('#vue *');
    // Le rapport de la mesure demande un exercice entier : son lien de retour suffit ici, posé dans un « .bilan ».
    await s.evaluate(() => { document.querySelector('#vue').insertAdjacentHTML('beforeend', '<div class="bilan"><a id="vers-liste" href="#/entrainement/isolement">Toutes les mesures</a></div>'); document.querySelectorAll('[data-commence]').forEach(e => e.removeAttribute('data-commence')); });
    await s.evaluate(() => document.querySelector('#vers-liste').click()); await s.waitForFunction(() => location.hash === '#/entrainement/isolement'); await s.waitForSelector(`a[href$="${iso.id}"]`); await s.waitForTimeout(200);
    await s.click('#retour');
    t.ok(await arrive(s, '#vue .salut'), 'mesure rechargée en cours, rapport, « Toutes les mesures », puis un seul « Retour » : l\'accueil (pas de bouton mort)');
    await aller(s, '#/entrainement/revision', '.actions a, .btn'); await s.evaluate(() => { location.hash = '#/entrainement/reco?revision=1'; }); await s.waitForSelector('.choix-btn');
    await s.evaluate(() => { const e = JSON.parse(localStorage['elec-learning:v1']); for (const x of Object.values(e.stats.reco.elements)) delete x.revoir; delete e.reprise; localStorage['elec-learning:v1'] = JSON.stringify(e); });
    await s.reload(); await s.waitForFunction(() => location.hash === '#/entrainement/revision'); await s.waitForSelector('#vue h1, #vue h2'); await s.waitForTimeout(200);
    await s.click('#retour');
    t.ok(await arrive(s, '#vue .salut'), 'révision finie puis rechargée : « À réviser », puis un seul « Retour » : l\'accueil');
    await c4.close();
    t.ok(!p.erreurs.length && !q.erreurs.length && !r.erreurs.length && !s.erreurs.length, `aucune erreur dans la console${[...p.erreurs, ...q.erreurs, ...r.erreurs, ...s.erreurs].join(' | ')}`);
    await c3.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Les 24 h : l\'heure exacte, et la pratique en attendant (D14)');
  {
    const attente = (heures, o = {}) => P.carte(sauvegarde({ vus: ['S01'], seances: { S01: [heures] }, ...o })).find(e => e.module.id === 'S01');
    const [juste, tard, passe] = [attente(1), attente(20), attente(25)].map(e => net(P.texteManque(e, { etape: true })));
    const h = heures => { const d = new Date(Date.now() - heures * H + 24 * H); return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`; };
    t.ok(new RegExp(`la prochaine séance compte à partir (d'aujourd'hui|de demain) à ${h(1)}$`).test(juste) && new RegExp(`à ${h(20)}$`).test(tard) && !/24 h/.test(juste + tard) && !/compte/.test(passe),
      `une heure après : « ${juste} » ; 20 h après : « ${tard} » ; 25 h après, plus d'attente`);
    const jour = net(P.texteManque(attente(23.995), { etape: true }));
    t.ok(/compte à partir (d'aujourd'hui|de demain) à \d+ h \d\d$/.test(jour) && (jour.includes("d'aujourd'hui") || new Date().getHours() === 23), `presque 24 h après : « ${jour.split(' · ').at(-1)} »`);
    const p1 = P.prochaineSeance(sauvegarde({ vus: ['S01'], seances: { S01: [1] } }));
    t.ok(p1.module.id === 'S01' && p1.href === '#/entrainement/module?m=S01' && /pratique/.test(p1.desc) && /une mise en pratique à réussir/.test(p1.manque),
      `séance réussie il y a une heure, tout vu : la pratique est proposée (« ${p1.desc} »)`);
    const p2 = P.prochaineSeance(sauvegarde({ vus: ['S01'], seances: { S01: [25] } }));
    const incomplet = sauvegarde({ vus: ['S01'], seances: { S01: [1] } }); incomplet.stats.calcul.elements = {};
    const p3 = P.prochaineSeance(incomplet);
    t.ok(p2.href.startsWith('#/entrainement/calcul?m=S01') && !/pratique/.test(p2.manque) && p3.href === '#/entrainement/calcul?m=S01' && !/pratique/.test(p3.manque),
      'séance de nouveau comptée, ou calculs jamais vus : la séance d\'abord, comme avant');
    const fait = P.prochaineSeance(sauvegarde({ vus: ['S01'], seances: { S01: [1] }, pratique: ['S01'] }));
    t.ok(fait.href !== '#/entrainement/module?m=S01' && !/une mise en pratique à/.test(fait.manque), 'pratique déjà réussie : elle n\'est plus proposée');
    const { contexte, page: p } = await ouvrir(sauvegarde({ vus: ['S01'], seances: { S01: [1] } }));
    const bouton = net(await p.textContent('.prochaine-go'));
    await p.click('.prochaine'); await p.waitForSelector('.actions-module');
    const principal = await p.$$eval('.actions-module .btn.principal', l => l.map(a => [a.textContent.trim(), a.getAttribute('href')]));
    t.ok(bouton === 'Ouvrir le module' && principal.length === 1 && /^Mise en pratique : cas de panne$/.test(principal[0][0]) && M('S01').panne.some(id => principal[0][1].endsWith(id)),
      `accueil : « ${bouton} » ; fiche du module : un seul bouton principal, « ${principal[0]?.[0]} »`);
    await p.click('.actions-module .btn.principal');
    t.ok(await arrive(p, '.etape'), 'il ouvre le cas de panne');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Correction : aucune phrase coupée, le risque en entier (D14)');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde({ vus: ['S01', 'S02', 'S03', 'S04', 'S05'] }));
    const q = lire('reconnaissance.json').find(x => x.id === 'mat-disjoncteur') ?? lire('reconnaissance.json')[0];
    const longue = lire('reconnaissance.json').filter(x => MODULES.some(m => m.reco.includes(x.id))).sort((a, b) => b.risque.length - a.risque.length)[0];
    for (const x of [q, longue]) {
      await aller(p, `#/entrainement/reco?refaire=${x.id}`, '.choix-btn');
      await p.locator('.choix-btn').filter({ hasText: x.faux[0] }).first().click(); await p.waitForSelector('.explication');
      const vu = net(await p.textContent('.essentiel .risque'));
      t.ok(vu.endsWith(net(x.risque)) && !(await p.textContent('.essentiel')).includes('…') && await p.locator('.risque').count() === 1, `${x.id} : le risque s'affiche en entier, une seule fois (« …${vu.slice(-60)} »)`);
    }
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Exemple guidé : la même question que le calcul qui suit, et ses lettres expliquées');
  {
    const { contexte, page: p } = await ouvrir();
    const r = await p.evaluate(async () => {
      const C = await import('/js/calcul.js');
      const types = C.GENERATEURS.map(g => ({ g, formes: new Set(Array.from({ length: 150 }, () => C.formeCalcul(g.creer()))) })).filter(x => x.formes.size > 1);
      const ecarts = [], fuites = [];
      for (const { g } of types) for (let i = 0; i < 25; i++) {
        const ex = { generateur: g, ...g.creer() }, e = C.tirerExemple(g, [ex], ex);
        if (!e) continue;
        if (!ex.choix && e.unite !== ex.unite) ecarts.push(g.id);
        if (e.enonce === ex.enonce || (!ex.choix && C.estJuste(e.reponse, ex.reponse, ex.tolerance))) fuites.push(g.id);
      }
      // Réponse à choix : l'exemple ne suit pas la bonne réponse, sinon il la donnerait.
      const g = C.GENERATEURS.find(x => x.id === 'couplage');
      let pareil = 0, autre = 0;
      while (pareil + autre < 60) { const ex = { generateur: g, ...g.creer() }; if (!ex.choix) continue; const e = C.tirerExemple(g, [ex], ex); if (!e?.choix) continue; if (e.reponse === ex.reponse) pareil++; else autre++; }
      return { types: types.length, ecarts: [...new Set(ecarts)], fuites: [...new Set(fuites)], autre };
    });
    // couplage : deux énoncés seulement en volts, l'exemple en prend parfois un autre du même type plutôt que de donner la réponse
    t.ok(r.types >= 10 && r.ecarts.every(id => id === 'couplage') && !r.fuites.length && r.autre > 0, `${r.types} types à plusieurs questions : l'exemple a la même unité demandée (écarts : ${r.ecarts.join(', ') || 'aucun'}), sans donner la réponse (${r.fuites.join(', ') || 'aucune fuite'})`);
    // Chute de tension en volts : la règle, puis le calcul avec ρ, L, S nommés.
    let trouve = false;
    for (let i = 0; i < 12 && !trouve; i++) {
      await p.evaluate(() => { const e = JSON.parse(localStorage['elec-learning:v1']); delete e.exemples; delete e.stats.calcul; localStorage['elec-learning:v1'] = JSON.stringify(e); });
      await p.goto('about:blank'); await p.goto(U + '#/entrainement/calcul?refaire=chute-mono'); await p.waitForSelector('.exercice', { state: 'attached' });
      if (!(await p.isVisible('.exemple-guide'))) await p.click('#revoir-exemple');
      await p.click('#exemple-suivant'); trouve = /ρ ×/.test(await p.textContent('.exemple-guide .solution'));
    }
    const aide = net(await p.textContent('.exemple-etapes .aide'));
    t.ok(trouve && ['ρ', 'résistivité', 'L : longueur du câble en m, aller simple', 'S : section', 'I : courant'].every(x => aide.includes(x)), `chute de tension : « ${aide} »`);
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('S01 : rien ne se lit comme « mesure sous tension chez toi »');
  {
    const { GENERATEURS } = await import('../js/calcul.js');
    const enonces = Array.from({ length: 80 }, () => GENERATEURS.find(g => g.id === 'tension-attendue').creer().enonce);
    const q = Object.fromEntries(lire('reconnaissance.json').map(x => [x.id, x])), tension = q['reco-decouverte-tension'];
    t.ok(enonces.every(e => /électricien habilité mesure/.test(e) && !/\btu\b/i.test(e)) && /^Un électricien habilité/.test(tension.question) && /^Geste de pro habilité : ne l'essaie pas chez toi/.test(tension.reperage),
      'tension d\'une prise, tension attendue : la mesure est faite par un électricien habilité');
    const textes = ['reco-decouverte-phase', 'reco-couleur-neutre'].map(id => JSON.stringify(q[id]));
    t.ok(textes.every(x => /ne prouve rien/.test(x) && /consignation et VAT/.test(x) && !/confirme/.test(x)) && !/pointe/.test(textes[0]), 'couleurs : elles aident à repérer, elles ne prouvent rien ; consignation et VAT avant de toucher');
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Schéma électrique : la question s\'ouvre sur son image');
  {
    const { contexte, page: p } = await ouvrir();
    await aller(p, '#/entrainement/schema?seance=1', '.choix-btn');
    const hauts = [];
    for (let i = 0; i < 4; i++) {
      await p.locator('.choix-btn').last().click(); await p.waitForSelector('#suivant');
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.click('#suivant');
      await p.waitForFunction(n => document.querySelector('.session-chiffres')?.textContent.includes(`0${n}/`), i + 2);
      hauts.push(await p.evaluate(() => scrollY));
    }
    t.ok(hauts.every(y => y === 0), `questions 2 à 5 : en haut de l'écran (défilement : ${hauts.join(', ')} px)`);
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Les fiches avant la première séance, et après une séance ratée');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde({ vus: ['S01'], seances: { S01: [60, 30] }, pratique: ['S01'] }));
    await aller(p, '#/entrainement/reco?m=S02', '.choix-btn');
    await p.click('a[href="#/entrainement/memos?module=S02"]'); await p.waitForSelector('.bloc-memos .memo');
    const fiches = await p.$$eval('.memo', l => l.map(m => [m.dataset.memo, m.open]));
    t.ok(JSON.stringify(fiches) === JSON.stringify(M('S02').memos.map(id => [id, true])), `S02 jamais ouvert : ses fiches, dépliées (${fiches.map(f => f[0]).join(', ')})`);
    await p.click('.actions .btn.principal'); await p.waitForSelector('#je-ne-sais-pas');
    t.ok(await p.evaluate(() => location.hash) === '#/entrainement/reco?m=S02', '« Commencer la séance » : les questions du module');
    await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    const seconde = await p.locator('a[href*="memos?module="]').count();
    await finir(p);
    const [msg, lien] = [net(await p.textContent('.bilan-message')), await p.getAttribute('.bilan a[href*="memos"]', 'href')];
    t.ok(!seconde && msg.startsWith('Reprends les explications') && lien === '#/entrainement/memos?module=S02', `séance ratée : « ${msg} », avec le lien vers les fiches ; pas de lien pendant la séance`);
    await aller(p, '#/entrainement', '.salut'); await aller(p, '#/entrainement/reco?m=S02', '.choix-btn');
    t.ok(!(await p.locator('a[href*="memos?module="]').count()), 'module déjà commencé : la question sans le lien');
    await aller(p, '#/entrainement/memos', '.bloc-memos');
    t.ok(await p.locator('.memo').count() === lire('memos.json').length, 'l\'écran « Fiches mémo » complet reste le même');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('iPhone, dans Safari : installer l\'app, avant que Safari n\'efface la progression');
  {
    const essayer = async (valeur, etat) => {
      const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
      if (valeur !== undefined) await p.addInitScript(v => Object.defineProperty(navigator, 'standalone', { value: v, configurable: true }), valeur);
      await p.goto(U); await p.waitForSelector('#vue .salut');
      if (etat) { await p.evaluate(e => localStorage.setItem('elec-learning:v1', JSON.stringify(e)), etat); await p.reload(); await p.waitForSelector('#vue .salut'); }
      return { contexte, p, texte: await p.locator('#conseil-install').count() ? net(await p.textContent('#conseil-install')) : '' };
    };
    const safari = await essayer(false), installee = await essayer(true), ailleurs = await essayer(undefined), avance = await essayer(false, sauvegarde({ vus: ['S01'], xp: 120 }));
    t.ok(/Sur l'écran d'accueil.*7 jours/.test(safari.texte) && !/exporte/.test(safari.texte) && !installee.texte && !ailleurs.texte && /exporte d'abord ta sauvegarde/.test(avance.texte),
      `dans Safari : « ${safari.texte} » ; avec de l'XP, l'export d'abord ; app installée ou autre téléphone : rien`);
    const dessous = await safari.p.evaluate(() => { const c = document.querySelector('#conseil-install').getBoundingClientRect(), v = document.querySelector('.carte-socle, .prochaine').getBoundingClientRect(); return c.top >= v.bottom; });
    t.ok(!(await safari.p.locator('.rappel-sauvegarde').count()), 'sa classe n\'est pas celle du rappel de sauvegarde : une ancienne version en cache le prendrait pour lui, et l\'accueil planterait');
    await safari.p.click('#conseil-compris'); const parti = !(await safari.p.locator('#conseil-install').count());
    await safari.p.reload(); await safari.p.waitForSelector('#vue .salut');
    t.ok(dessous && parti && !(await safari.p.locator('#conseil-install').count()), 'sous la carte à suivre ; « Compris » : il ne revient plus, même après un nouveau lancement');
    for (const x of [safari, installee, ailleurs, avance]) await x.contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Banc de mesure : le logement pour l\'habitat, la position de l\'interrupteur');
  {
    const socle = ['S01', 'S02', 'S03', 'S04', 'S05'];
    const acquis = Object.fromEntries(socle.map(id => [id, [90, 60]]));
    const prefs = { preferences: { tutoBanc: true, visiteBanc: true } };
    const circuit = async etat => { const { contexte, page: p } = await ouvrir(etat); await aller(p, '#/entrainement/banc', '.tableau-bord'); const c = await p.getAttribute('.choix-circuit [aria-current]', 'href'); return { contexte, p, c }; };
    const habitat = await circuit(sauvegarde({ vus: [...socle, 'H01'], seances: { ...acquis, H01: [30] }, pratique: socle, ...prefs }));
    const choisi = await circuit(sauvegarde({ parcoursChoisi: 'habitat', ...prefs })), debut = await circuit(sauvegarde(prefs));
    t.ok(habitat.c.endsWith('tableau-logement') && choisi.c.endsWith('tableau-logement') && debut.c.endsWith('depart-moteur'), 'H01 en cours, ou parcours Habitat choisi : le tableau d\'un logement ; sinon, comme avant');
    const p = habitat.p;
    await aller(p, `#/entrainement/banc?panne=${M('H01').banc[0]}`, '.tableau-bord');
    const voyant = async () => net((await p.$$eval('.pastille', l => l.map(x => x.textContent))).join(' | ')).match(/Interrupteur du séjour\s*:?\s*position (allumé|éteint)/)?.[1];
    const avant = await voyant();
    if (await p.$('.poignee-console[aria-expanded="false"]')) await p.click('.poignee-console');
    await p.click('[data-onglet-banc="actions"]'); await p.locator('.console-banc .btn').filter({ hasText: /^Essai/ }).click(); await p.waitForTimeout(300);
    const apres = await voyant();
    t.ok(avant === 'éteint' && apres === 'allumé', `interrupteur du séjour : position « ${avant} », puis « ${apres} » après l'essai : 0 V derrière un interrupteur ouvert n'est plus pris pour une panne`);
    for (const x of [habitat, choisi, debut]) await x.contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Mots et rapports : volumes, « À découvrir », fin d\'un exercice de logique câblée');
  {
    const [a, b] = M('S01').reco;
    const etat = sauvegarde({ vus: ['S01'] });
    etat.stats.reco.elements[a] = { essais: 1, reussites: 0, boite: 1, revoir: Date.now() + 20 * H, nsp: 'du' };
    etat.stats.reco.elements[b] = { essais: 1, reussites: 0, boite: 1, revoir: Date.now() + 20 * H };
    const { contexte, page: p } = await ouvrir(etat);
    await aller(p, '#/entrainement/erreurs', '.erreur-carte');
    const groupes = await p.$$eval('.journal-groupe', l => l.map(g => [g.querySelector('h3').textContent.replace(/\s+/g, ' ').trim(), ...[...g.querySelectorAll('.erreur-carte')].map(c => c.dataset.erreur)]));
    t.ok(JSON.stringify(groupes) === JSON.stringify([['Erreurs 1', `reco:${b}`], ['À découvrir 1', `reco:${a}`]]), `« Je ne sais pas encore » est à part : ${groupes.map(g => g.join(' → ')).join(' ; ')}`);
    await aller(p, '#/entrainement/reco?refaire=reco-sdb-prise', '.choix-btn'); await p.click('.question .terme[data-terme="volumes"]');
    t.ok(/baignoire.*60 cm/.test(net(await p.textContent('.bulle-def'))), `« volume 2 » se touche : « ${net(await p.textContent('.bulle-def'))} »`);
    await p.click('.bulle-lexique [data-fermer]');
    await contexte.close();

    const vide = await ouvrir();
    await aller(vide.page, '#/entrainement/erreurs', '.vide-revision');
    t.ok(/sauf dans les séances « Schéma électrique »/.test(net(await vide.page.textContent('.frontispice'))), 'liste vide : elle dit que les séances « Schéma électrique » n\'y sont pas');
    // Logique câblée : tout faux du premier coup, avec un geste dangereux, puis corrigé jusqu'au bout.
    const p2 = vide.page, exo = lire('logique-batiment.json').exercices[0];
    await aller(p2, `#/entrainement/logique?e=${exo.id}`, '.choix-btn');
    const def = lire('schemas-batiment.json').schemas.find(x => x.id === exo.schema), base = L.variante(def, exo.completer.base);
    const verdicts = Object.fromEntries(exo.completer.choix.map(x => [L.evaluer(def, L.variante(base, x.variante)).verdict, x.libelle]));
    await p2.locator('.choix-btn').first().click(); await p2.click('#suivant'); await p2.click('#pourquoi'); await p2.click('#suivant');
    for (const v of ['danger', 'juste']) { await p2.locator('.choix-btn').filter({ hasText: verdicts[v] }).first().click(); await p2.click('#suivant'); }
    await p2.waitForSelector('.bilan');
    const [score, message] = [net(await p2.textContent('.bilan-score')), net(await p2.textContent('.bilan-message'))];
    t.ok(/^0[01]\/02$/.test(score) && message === 'Exercice terminé, avec un geste dangereux à revoir. Le score compte les réponses justes du premier coup : refais-le pour le gagner.',
      `logique câblée finie après un geste dangereux corrigé : ${score}, « ${message} »`);
    t.ok(!p2.erreurs.length && !p.erreurs.length, 'aucune erreur dans la console');
    await vide.contexte.close();
  }
}
