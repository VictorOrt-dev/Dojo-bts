// Aucun bouton mort (porteur, 2026-12-25) : dans tous les modules, tous les états d'un module, tous les exercices et leurs
// rapports, chaque commande visible est touchée et doit faire quelque chose : changer d'écran, de réglage, de sauvegarde ou de
// position, ouvrir une fenêtre du téléphone (partage, fichier, copie). Recouverte par un autre élément, elle est morte aussi.
// Une commande déjà active (aria-pressed, aria-current) n'a rien à changer. Tirages figés (graine), 4 pages en parallèle.
// Deux suites : « boutons » (fiches, accueil, rapports) et « boutons-exercices » (le reste), pour partager le temps.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE } from './outils.mjs';
import { MODULES } from '../js/modules-donnees.js';
import { carte } from '../js/progression.js';

const lire = f => { const d = JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8')); return Array.isArray(d) ? d : d.pannes ?? d.exercices ?? d.scenarios ?? Object.values(d).find(Array.isArray); };
const H = 3_600_000;

// ---------- Le promeneur, dans la page ----------
function installer() {
  let graine = 42;
  Math.random = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
  window.__effets = 0;
  const compter = r => (...a) => { window.__effets++; return typeof r === 'function' ? r(...a) : r; };
  window.confirm = compter(true); window.alert = compter(undefined); window.prompt = compter('x'); window.print = compter(undefined);
  Object.defineProperty(navigator, 'share', { value: compter(() => Promise.resolve()), configurable: true });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: compter(() => Promise.resolve()) }, configurable: true });
  URL.createObjectURL = compter('#');
  const clic = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () { if (this.type === 'file') window.__effets++; else clic.call(this); };
  window.Element.prototype.scrollIntoView = (d => function () { d.call(this, { block: 'center', inline: 'center', behavior: 'instant' }); })(window.Element.prototype.scrollIntoView);

  const attendre = ms => new Promise(r => setTimeout(r, ms));
  const net = x => String(x).replace(/\s+/g, ' ').trim();
  const ecran = () => (document.querySelector('#vue')?.outerHTML ?? '').replace(/<[^>]*id="chrono"[^>]*>[^<]*/g, '').replace(/r=\d{10,}/g, '');
  // Une fête, un insigne ou son annonce qui arrive pendant le toucher n'est pas l'effet du bouton.
  const fetes = () => [...document.querySelectorAll('.celebration, .felicitation, .insigne-obtenu, #annonce')].map(e => e.outerHTML);
  const photo = () => [location.hash, window.__effets, Math.round(scrollY), fetes().reduce((s, f) => s.replace(f, ''), document.documentElement.outerHTML).replace(/<[^>]*id="chrono"[^>]*>[^<]*/g, ''),
    JSON.stringify(localStorage), [...document.querySelectorAll('input, select, details')].map(e => e.value ?? e.open).join()].join('\u0001');
  const nom = e => net(e.getAttribute('aria-label') ?? e.textContent).slice(0, 60) || [...e.attributes].map(a => `${a.name}=${a.value}`).join(' ').slice(0, 60);
  const actif = e => ['aria-pressed', 'aria-selected', 'aria-checked'].some(a => e.getAttribute(a) === 'true') || e.hasAttribute('aria-current');
  // Dans un panneau fixe replié sous le bord de l'écran (console du banc) : pas encore à portée, la poignée l'ouvre.
  const replie = e => { let f = e; while (f && getComputedStyle(f).position !== 'fixed') f = f.parentElement; const r = e.getBoundingClientRect(); return !!f && (r.top + r.height / 2 >= innerHeight || r.top + r.height / 2 <= 0); };
  const commandes = zone => [...document.querySelectorAll(document.querySelector('dialog[open]') ? 'dialog[open]' : zone)].flatMap(z => [...z.querySelectorAll('a[href], button, summary, [role="button"]')])
    .filter(e => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !e.closest('[inert]') && !actif(e) && !replie(e));
  const pret = async (test, ms = 4000) => { for (const fin = performance.now() + ms; performance.now() < fin;) { if (test()) return true; await attendre(8); } return false; };

  // Points du schéma du banc : le doigt les traverse, et c'est le schéma qui choisit le point le plus proche du toucher.
  const traverse = e => getComputedStyle(e).pointerEvents === 'none';
  // Un doigt peut-il la toucher ? null si oui, sinon ce qui la recouvre.
  function recouvert(e) {
    let b, dessus;
    const libre = () => { b = [...e.getClientRects()].find(r => r.width && r.height); dessus = b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !b || !!dessus && (e.contains(dessus) || dessus.contains(e) || traverse(e) && e.parentElement.contains(dessus)); };
    e.scrollIntoView();
    for (const y of [58, 90, 160, 240, 400]) { if (libre()) break; window.scrollBy(0, b.top - y); }   // au centre, sinon plus haut : la barre ou la console peut le couvrir
    return libre() ? null : `recouvert par ${dessus?.id || dessus?.className || 'rien (hors écran)'} (page ${Math.round(scrollY)} px, à ${Math.round(b.top)} px)`;
  }

  // Touche une commande ; null si elle a fait quelque chose, sinon ce qui cloche.
  async function toucher(e) {
    const cache = recouvert(e);
    if (cache) return cache;
    if (e.matches('a[target="_blank"], a[href^="http"], a[href^="mailto:"]')) return null;   // sort de l'app
    // Pavé des calculs : une touche s'essaie sur une saisie vide (une deuxième virgule est refusée, à raison), « Effacer » sur un chiffre.
    if (e.dataset.touche) { const touche = t => document.querySelector(`#vue [data-touche="${t}"]`).click(); for (let i = 0; i < 12; i++) touche('⌫'); if (e.dataset.touche === '⌫') touche('1'); }
    if (e.id === 'exemple-suivant') await attendre(420);   // l'exemple guidé ignore exprès un double toucher (400 ms)
    const avant = photo(), vueAvant = ecran(), adresse = location.hash;
    const r = e.getBoundingClientRect(), [x, y] = [r.left + r.width / 2, r.top + r.height / 2], doigt = { bubbles: true, cancelable: true, clientX: x, clientY: y };
    const cible = traverse(e) ? document.elementFromPoint(x, y) : e;
    cible.dispatchEvent(new PointerEvent('pointerdown', doigt));
    if (cible === e) e.click(); else cible.dispatchEvent(new MouseEvent('click', doigt));
    if (!await pret(() => photo() !== avant, 2500)) return 'aucun effet';
    if (location.hash === adresse && ecran() !== vueAvant) return null;
    await attendre(12);
    if (location.hash !== adresse || ecran() === vueAvant && e.matches('a[href^="#/"]')) {
      // Le « ? » du guide du banc, touché à l'étape 1, fait repartir de l'étape 1 : même écran, voulu (suite ergonomie).
      if (!await pret(() => ecran() !== vueAvant, e.matches('[data-guide]') ? 300 : 4000) && !(e.matches('[data-guide]') && adresse.includes('tuto=1'))) return `mène à ${location.hash}, le même écran`;
      await pret(() => document.querySelector('#vue')?.textContent.trim());
      if (/ne s'est pas chargé/.test(net(document.querySelector('#vue').textContent)) || !document.querySelector('#vue').textContent.trim()) return `mène à ${location.hash}, un écran vide ou illisible`;
    }
    return null;
  }

  const aller = async h => {
    graine = 42;   // les mêmes tirages à chaque retour : l'exploration se termine
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    if (location.hash === h) { const avant = document.querySelector('#vue'); location.hash = h === '#/credits' ? '#/profil' : '#/credits'; await pret(() => document.querySelector('#vue') !== avant); }
    const milieu = document.querySelector('#vue'); location.hash = h;
    const affiche = await pret(() => document.querySelector('#vue') !== milieu && document.querySelector('#vue').textContent.trim());
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));   // la mise en page finie, comme pour un doigt
    return affiche;
  };

  // Explore un écran : toujours la commande la moins touchée ; quand on en sort, on y revient. S'arrête quand tout ce qui a été
  // vu a été touché, ou après `pas` touches. Clé d'une commande : son texte et le titre de l'état où elle se trouve.
  window.__explorer = async (h, { pas = 900, zone = '#vue, #sas, header', liens = null } = {}) => {
    const morts = new Set(), vus = new Map(), sorties = new Set();
    if (!await aller(h)) return { h, morts: ['écran vide'], touches: 0, vus: 0, rapports: 0 };
    // Un volet de même nom, un point d'un même circuit : une fois.
    const lien = e => e.getAttribute('href') ?? (e.matches('summary') ? `volet ${nom(e)}` : e.matches('.point-schema') ? `volet ${nom(e)} ${net(document.querySelector('#vue h2')?.textContent)}` : null);
    let touches = 0, rapports = 0;
    const depart = location.hash;
    for (; touches < pas; touches++) {
      const titre = net(document.querySelector('#vue .bilan') ? 'rapport' : [...document.querySelectorAll('#vue :is(.surtitre, h2, h1, .question)')].map(x => x.textContent).join(' ')).replace(/\d+ ?[:h] ?\d+/g, '').slice(0, 160);
      if (titre === 'rapport') rapports++;
      const l = commandes(zone).map(e => [e, `${e.matches('.terme') ? 'mot du lexique' : e.matches('.choix-btn') ? nom(e).slice(1) : nom(e).replace(/\(\d+\)/, '')} [${e.closest('header.entete, body > header, dialog') ? 'partout' : titre}]`]);
      for (const [e, k] of l) if (!vus.has(k)) vus.set(k, e.matches('summary') && liens?.includes(lien(e)) ? 1 : 0);
      if (!l.length) { if (location.hash === depart && touches) break; if (!await aller(h)) break; continue; }
      const cout = k => vus.get(k) + (sorties.has(k) ? 1000 : 0);   // une sortie déjà essayée : en dernier
      const [e, k] = l.reduce((a, b) => cout(b[1]) < cout(a[1]) ? b : a);
      if (vus.get(k) && [...vus.values()].every(n => n)) break;
      // Sous la console ouverte du banc : on la replie, comme un doigt le ferait, puis on y revient.
      if (!e.closest('.console-banc') && recouvert(e)) { const poignee = document.querySelector('.console-banc.ouverte .poignee-console'); if (poignee) { poignee.click(); continue; } }
      vus.set(k, vus.get(k) + 1);
      // Un même lien ou volet, vu dans des dizaines d'états, n'est suivi qu'une fois (sauf une révision, dont l'effet dépend de l'état).
      const href = lien(e);
      if (liens && href && /^(#\/|volet )/.test(href) && !href.includes('revision') && href !== location.hash) {
        if (liens.includes(href)) { const souci = recouvert(e); if (souci) morts.add(`« ${k} » : ${souci}`); continue; }
        liens.push(href);
      }
      const souci = await toucher(e);
      if (souci) morts.add(`« ${k} » : ${souci}`);
      if (location.hash !== depart) { sorties.add(k); await aller(h); }
    }
    return { h, morts: [...morts], touches, vus: vus.size, rapports, liens, oublies: [...vus].filter(([k, n]) => !n && ![...vus].some(([j, m]) => m && j.split(' [')[0] === k.split(' [')[0])).map(([k]) => k) };   // jamais touchée, dans aucun état de l'exercice
  };

  // Joue une séance jusqu'au rapport (la bonne réponse si elle est donnée, sinon « Je ne sais pas encore »), puis y
  // touche chaque commande. Le lexique est touché ailleurs.
  window.__rapport = async (h, { reponses = null, touchees = [], parties = 8 } = {}) => {
    const morts = [];
    let reste = true;
    for (let i = 0; i < parties && reste; i++) {
      if (!await aller(h)) return { h, morts: [...morts, 'écran vide'], touchees };
      for (let q = 0; q < 40 && !document.querySelector('#vue .bilan'); q++) {
        const bonne = reponses?.[net(document.querySelector('#vue .question')?.textContent ?? '').replace(/\s/g, '')];
        const choix = bonne && [...document.querySelectorAll('.choix-btn')].find(b => bonne.includes(net(b.textContent).replace(/\s/g, '').slice(1)));
        (choix ?? document.querySelector('#je-ne-sais-pas'))?.click();
        if (!await pret(() => document.querySelector('#suivant'), 1500)) return { h, morts: [...morts, 'question sans suite'], touchees };
        const avant = ecran(); document.querySelector('#suivant').click(); await pret(() => ecran() !== avant, 1500);
      }
      if (!document.querySelector('#vue .bilan')) return { h, morts: [...morts, 'jamais de rapport'], touchees };
      // Les boutons d'abord (un bouton qui quitte le rapport fait rejouer la séance), puis chaque lien : le même rapport, ses
      // écouteurs compris, est remis en place après chaque départ, sans rejouer la séance.
      const restantes = () => commandes('#vue').filter(e => !e.matches('.terme') && !touchees.includes(nom(e))).sort((a, b) => Number(a.matches('a')) - Number(b.matches('a')));
      const enfants = [...document.querySelector('#vue').children];
      for (let e; (e = restantes()[0]);) {
        const lien = e.matches('a');
        touchees.push(nom(e));
        const souci = await toucher(e);
        if (souci) morts.push(`rapport, « ${touchees.at(-1)} » : ${souci}`);
        if (enfants[0].isConnected) continue;
        if (!lien) break;
        await aller(h); document.querySelector('#vue').replaceChildren(...enfants);
      }
      reste = enfants[0].isConnected ? restantes().length > 0 : true;
    }
    return { h, morts, touchees, reste };
  };
}

// ---------- Les états ----------
const tous = (l, x) => Object.fromEntries(l.map(id => [id, x]));
const MODES = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage'];
const FAIT = { essais: 1, reussites: 1, recents: '1', joursReussis: ['2026-12-01'] };
const RATE = { essais: 2, reussites: 1, recents: '10', boite: 1, revoir: 1 };
const PRATIQUE = ['panne', 'banc', 'isolement', 'depannage'];

/** Sauvegarde d'un débutant dont le module `m` est dans l'état voulu. */
export function etatDuModule(m, nom, maintenant = Date.now()) {
  const seance = (h, score = 8) => ({ t: maintenant - h * H, score, total: 8, mode: 'reco' });
  const vus = { reco: tous(m.reco, FAIT), calcul: tous(m.calcul, FAIT) };
  const premier = PRATIQUE.find(x => m[x].length);
  const pratique = x => premier ? { [premier]: { [m[premier][0]]: x } } : {};
  const critique = m.reco.length ? { reco: { ...vus.reco, [m.reco[0]]: { ...RATE, critique: maintenant - H } } } : {};
  const fini = { [m.id]: { seances: [seance(60), seance(30)], maitriseLe: maintenant - 30 * H } };
  const [elements, modules] = {
    neuf: [{}, {}], verrouille: [{}, {}],
    commence: [{ reco: tous(m.reco.slice(0, 2), FAIT) }, { [m.id]: { seances: [seance(30, 3)] } }],
    attente: [vus, { [m.id]: { seances: [seance(2)] } }],
    pratique: [vus, { [m.id]: { seances: [seance(60), seance(30)] } }],
    assistee: [{ ...vus, ...pratique({ ...FAIT, assistees: 1 }) }, { [m.id]: { seances: [seance(60), seance(30)] } }],
    securite: [{ ...vus, ...critique, ...pratique(FAIT) }, { [m.id]: { seances: [seance(60), seance(30)] } }],
    maitrise: [{ ...vus, ...pratique(FAIT) }, fini],
    'a-revoir': [{ ...vus, reco: { ...vus.reco, ...tous(m.reco.slice(0, 4), RATE) }, ...pratique(FAIT) }, fini]
  }[nom];
  return {
    version: 4, profil: 'debutant', socle: { fait: true, score: 3, date: maintenant - 90 * H }, exemples: { ohm: 1 }, preferences: { tutoBanc: true, visiteBanc: true },
    stats: Object.fromEntries(MODES.map(x => [x, { sessions: 1, meilleurScore: 8, derniereSession: maintenant - 30 * H, elements: elements[x] ?? {} }])),
    modules: { ...Object.fromEntries((nom === 'verrouille' ? [] : m.prerequis).map(id => [id, { seances: [], acquis: 'anterieur', depuis: 1 }])), ...modules }
  };
}
export const ETATS = ['verrouille', 'neuf', 'commence', 'attente', 'pratique', 'assistee', 'securite', 'maitrise', 'a-revoir'];

export default ctx => promener(ctx, ['fiches', 'accueil', 'rapports']);

export async function promener({ t, url: U, navigateur }, groupes) {
  t.section(`Aucun bouton mort : ${groupes.join(', ')}`);
  const questions = lire('reconnaissance.json');
  const reponses = {};
  for (const q of questions) (reponses[q.question.replace(/\s/g, '')] ??= []).push(q.nom.replace(/\s/g, ''));

  const atteints = new Set(MODULES.flatMap(m => ETATS.map(e => carte(etatDuModule(m, e)).find(x => x.module.id === m.id).statut)));
  t.ok(['verrouille', 'ouvert', 'en-cours', 'maitrise', 'a-revoir'].every(s => atteints.has(s)), `les sauvegardes d'essai donnent bien chaque état d'un module (${[...atteints].join(', ')})`);

  // Une tâche : une sauvegarde, puis des écrans à explorer ou des séances à jouer.
  const base = etatDuModule(MODULES[0], 'maitrise');
  const maitre = { ...base, modules: Object.fromEntries(MODULES.map(m => [m.id, { seances: [], acquis: 'anterieur', depuis: 1 }])) };
  const erreurs = { ...maitre, stats: { ...maitre.stats, reco: { ...maitre.stats.reco, elements: tous(questions.slice(0, 7).map(q => q.id), RATE) }, calcul: { ...maitre.stats.calcul, elements: tous(['ohm', 'puissance'], RATE) },
    panne: { ...maitre.stats.panne, elements: { 'commande-hs': { ...RATE, critique: Date.now() - H } } } } };
  const calculs = { ...maitre, stats: { ...maitre.stats, calcul: erreurs.stats.calcul } };
  // Une erreur de sécurité ratée de nouveau reste due : « Suite de ta révision » mène à la même séance, qui doit recommencer.
  const critique = { ...maitre, stats: { ...maitre.stats, reco: { ...maitre.stats.reco, elements: { [questions[0].id]: { ...RATE, critique: Date.now() - H } } } } };
  const E = '#/entrainement';
  const taches = [];
  const ajouter = (groupe, etat, h, options = {}, action = '__explorer') => taches.push({ groupe, etat, h, options, action });
  for (const m of MODULES) for (const e of ETATS) {
    ajouter('fiches', etatDuModule(m, e), `${E}/module?m=${m.id}`);
    ajouter('accueil', { ...etatDuModule(m, e), parcoursChoisi: m.parcours === 'socle' ? null : m.parcours }, E, { pas: 40 });
  }
  for (const profil of ['formation', 'confirme']) for (const etat of [maitre, erreurs, { version: 4 }]) ajouter('accueil', { ...etat, profil }, E);
  for (const m of MODULES) for (const mode of ['reco', 'calcul']) if (m[mode].length) {
    ajouter('rapports', etatDuModule(m, 'neuf'), `${E}/${mode}?m=${m.id}`, {}, '__rapport');
    if (mode === 'reco') ajouter('rapports', { ...etatDuModule(m, 'pratique'), modules: { ...etatDuModule(m, 'pratique').modules, [m.id]: { seances: [{ t: Date.now() - 30 * H, score: 8, total: 8, mode: 'reco' }] } } }, `${E}/reco?m=${m.id}`, { reponses }, '__rapport');
  }
  for (const h of ['reco?revision=1', 'reco?revision=1&jour=1', 'calcul?revision=1', 'calcul?revision=1&jour=1', 'reco?n=1', 'calcul?n=1']) ajouter('rapports', h.startsWith('calcul') ? calculs : erreurs, `${E}/${h}`, { parties: 1 }, '__rapport');
  ajouter('rapports', critique, `${E}/reco?revision=1&jour=1`, { parties: 1 }, '__rapport');
  for (const c of lire('pannes.json')) ajouter('cas', maitre, `${E}/panne?c=${c.id}`);
  for (const f of ['depart-moteur', 'eclairage', 'etoile-triangle', 'tableau-logement']) for (const p of lire(`banc-${f}.json`)) ajouter('banc', maitre, `${E}/banc?panne=${p.id}`);
  for (const s of lire('isolement.json')) ajouter('isolement', maitre, `${E}/isolement?s=${s.id}`);
  for (const s of lire('depannage.json')) ajouter('dépannage', maitre, `${E}/depannage?s=${s.id}`);
  for (const id of MODULES.flatMap(m => m.logique ?? [])) ajouter('logique', maitre, `${E}/logique?e=${id}`);
  for (const h of ['reco', 'calcul', 'panne', 'banc?tuto=1', 'banc?libre=1', 'isolement', 'depannage', 'logique', 'schema', 'examen', 'socle', 'positionnement', 'lexique', 'memos', 'carte', 'bilan-test', 'revision', 'erreurs', 'reco?n=2', 'calcul?n=2', 'reco?refaire=sym-bobine', 'calcul?refaire=ohm'])
    ajouter('autres écrans', erreurs, `${E}/${h}`);
  for (const etat of [erreurs, { version: 4, profil: 'debutant' }]) for (const h of ['#/profil', '#/credits']) ajouter('autres écrans', etat, h);

  // BOUTONS=<groupe> : un seul groupe, pour la mise au point.
  taches.splice(0, taches.length, ...taches.filter(x => groupes.includes(x.groupe) && (!process.env.BOUTONS || x.groupe === process.env.BOUTONS)));
  const resultats = [], erreursJs = [], liens = new Set();
  const suivante = (i => () => taches[i++])(0);
  await Promise.all(Array.from({ length: 4 }, async () => {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant', serviceWorkers: 'block' });
    await p.addInitScript(installer);
    await p.goto(U); await p.waitForSelector('#vue > *');
    for (let x; (x = suivante());) {
      const debut = Date.now();
      if (x.action === '__explorer') x.options = { ...x.options, liens: [...liens] };
      await p.evaluate(e => { localStorage.clear(); localStorage.setItem('elec-learning:v1', JSON.stringify(e)); history.replaceState(null, '', '#/credits'); }, x.etat);
      await p.reload(); await p.waitForSelector('#vue > *');
      const r = await p.evaluate(([f, h, o]) => window[f](h, o), [x.action, x.h, x.options]).catch(e => ({ h: x.h, morts: [`interrompu : ${e.message.split('\n')[0]}`], touches: 0 }));
      r.liens?.forEach(h => liens.add(h));
      resultats.push({ ...x, ...r, ms: Date.now() - debut });
      if (r.reste && x.options.parties) taches.push({ ...x, options: { ...x.options, touchees: r.touchees } });   // une révision ne se rejoue qu'avec sa sauvegarde de départ
    }
    erreursJs.push(...p.erreurs);
    await contexte.close();
  }));
  if (process.env.BOUTONS_DETAIL) for (const r of [...resultats].sort((a, b) => b.ms - a.ms).slice(0, 25)) console.log(r.ms, r.h, r.touches, r.vus, r.rapports, r.touchees?.join(' | ') ?? '', 'OUBLIES', r.oublies?.length, r.oublies?.map(x => x.slice(0, 90)).slice(0, 5).join(' ; '));

  for (const groupe of new Set(taches.map(x => x.groupe))) {
    const l = resultats.filter(r => r.groupe === groupe);
    const morts = [...new Set(l.flatMap(r => r.morts.map(m => `${r.h} ${m}`)))];
    t.ok(l.length === taches.filter(x => x.groupe === groupe).length && !morts.length,
      `${groupe} : ${l.length} écrans, aucun bouton mort` + (morts.length ? ` — ${morts.length} : ${morts.slice(0, 40).join(' ; ')}` : ''));
  }
  // L'exploration n'oublie rien : tout ce qui a été vu a été touché (tirages sans fin exclus : révisions, séances).
  const oublies = resultats.filter(r => ['fiches', 'cas', 'banc', 'logique', 'dépannage'].includes(r.groupe) && r.oublies?.length);
  t.ok(!oublies.length, 'fiches, cas, banc, dépannages, logique câblée : chaque commande vue a été touchée' + (oublies.length ? ' — ' + oublies.slice(0, 5).map(r => `${r.h} : ${r.oublies.slice(0, 3).join(' ; ')}`).join(' | ') : ''));
  t.ok(!erreursJs.length, 'aucune erreur dans la console' + (erreursJs.length ? ' — ' + [...new Set(erreursJs)].slice(0, 5).join(' | ') : ''));
}
