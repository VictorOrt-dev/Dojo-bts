// Lot 2 · étape 2.1 — les quatre dimensions de la compétence (js/dimensions.js), suivies dans le Carnet.
// D1 (Node) : les 4 dimensions de la directive ; tout le contenu des modules classé, sur les vraies données ; règle et
//     classement explicite ; état par dimension calculé sans modifier la sauvegarde ; la validation des modules n'en
//     dépend pas.
// D2 (navigateur) : le Carnet affiche les 4 dimensions avec les mêmes nombres que le calcul de D1, et dit que le
//     classement est automatique, à valider, sans effet sur la validation des modules.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { RACINE, nouvellePage } from './outils.mjs';

const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
const geler = o => { if (o && typeof o === 'object') { Object.values(o).forEach(geler); Object.freeze(o); } return o; };

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const D = await import('../js/dimensions.js');
  const { CIRCUITS } = await import('../js/banc-profils.js');
  const { GENERATEURS } = await import('../js/calcul.js');
  // Contenu réel, comme le Carnet le charge : questions, calculs, cas, mesures d'isolement, pannes des 4 bancs, dépannages.
  const contenu = {
    reco: lire('data/reconnaissance.json'), calcul: GENERATEURS, panne: lire('data/pannes.json'),
    isolement: lire('data/isolement.json'), banc: CIRCUITS.flatMap(c => lire(c.fichier).pannes ?? []),
    depannage: lire('data/depannage.json')
  };

  // ---------------------------------------------------------------------------------------------------------------
  t.section('D1. Quatre dimensions (Node) : classement du contenu réel, état par dimension');
  t.ok(D.DIMENSIONS.map(d => d.nom).join(' | ') === 'Connaissances théoriques | Calculs et interprétation | Diagnostic et raisonnement | Sécurité et méthode'
    && Object.isFrozen(D.DIMENSIONS),
    'les 4 dimensions de la directive, dans son ordre : connaissances théoriques, calculs et interprétation, diagnostic et raisonnement, sécurité et méthode');

  const elements = D.elementsDesModules();
  const index = new Map(D.MODES_DIMENSION.flatMap(m => contenu[m].map(e => [`${m}:${e.id}`, e])));
  const absents = elements.filter(e => !index.has(`${e.mode}:${e.id}`)).map(e => `${e.mode}:${e.id}`);
  const parMode = D.MODES_DIMENSION.map(m => `${m} ${elements.filter(e => e.mode === m).length}`).join(', ');
  t.ok(elements.length === 228 && absents.length === 0,
    `${elements.length} éléments dans les 14 modules (${parMode}), tous retrouvés dans les données${absents.length ? ` — absents : ${absents.join(', ')}` : ''}`);

  const classes = elements.map(e => ({ ...e, ...D.dimensionsDe(e.mode, index.get(`${e.mode}:${e.id}`)) }));
  const sansDimension = classes.filter(c => !c.dimensions.length);
  const effectifs = D.DIMENSIONS.map(d => [d.id, classes.filter(c => c.dimensions.includes(d.id)).length]);
  t.ok(sansDimension.length === 0 && effectifs.every(([, n]) => n > 0) && classes.every(c => c.source === 'regle'),
    `chaque élément a au moins une dimension, chaque dimension a du contenu (${effectifs.map(([d, n]) => `${d} ${n}`).join(', ')}) ; tout est classé par la règle (aucun classement explicite dans les données)`);

  const malPlaces = classes.filter(c => c.dimensions[0] !== D.PAR_MODE[c.mode]
    || c.dimensions.includes('securite') !== (index.get(`${c.mode}:${c.id}`).domaines ?? []).includes('securite'));
  t.ok(D.PAR_MODE.reco === 'connaissances' && D.PAR_MODE.calcul === 'calculs' && ['panne', 'banc', 'isolement', 'depannage'].every(m => D.PAR_MODE[m] === 'diagnostic') && malPlaces.length === 0,
    `règle appliquée à tout le contenu : reconnaissance → connaissances, calculs → calculs, cas, banc, isolement et dépannage → diagnostic ; « Sécurité et méthode » en plus exactement pour les contenus du domaine « securite »${malPlaces.length ? ` — écarts : ${malPlaces.map(c => c.id).join(', ')}` : ''}`);

  const explicite = D.dimensionsDe('reco', { dimensions: ['securite', 'securite', 'diagnostic'], domaines: [] });
  const invalide = D.dimensionsDe('reco', { dimensions: ['securite', 'inventee'], domaines: ['securite'] });
  const vide = D.dimensionsDe('calcul', { dimensions: [], domaines: [] });
  t.ok(explicite.source === 'donnees' && explicite.dimensions.join() === 'securite,diagnostic'
    && invalide.source === 'regle' && invalide.dimensions.join() === 'connaissances,securite'
    && vide.source === 'regle' && vide.dimensions.join() === 'calculs' && D.dimensionsDe('inconnu', {}).dimensions.length === 0
    && D.dimensionsDe('panne', undefined).dimensions.join() === 'diagnostic',
    'classement explicite (champ « dimensions » des données) : pris tel quel s\'il est valide, sans doublon ; une dimension inconnue ou une liste vide → retour à la règle ; contenu absent → dimension du type d\'exercice');

  // État par dimension sur une sauvegarde construite : réussi, raté (en révision), réussi après erreur (encore en révision).
  const secu = contenu.reco.find(q => q.domaines.includes('securite'));
  const autre = contenu.reco.find(q => !q.domaines.includes('securite'));
  const calcul = contenu.calcul[0];
  const casSecu = contenu.panne.find(c => c.domaines.includes('securite'));
  const etat = geler({ stats: {
    reco: { elements: {
      [secu.id]: { essais: 2, reussites: 2, recents: '11' },
      [autre.id]: { essais: 2, reussites: 1, recents: '01', boite: 2, revoir: 1 },
      'question-retiree': { essais: 3, reussites: 3, recents: '111' }
    } },
    calcul: { elements: { [calcul.id]: { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1 } } },
    panne: { elements: { [casSecu.id]: { essais: 1, reussites: 1, recents: '1' } } }
  } });
  const avant = structuredClone(etat);
  const lignes = Object.fromEntries(D.etatDimensions(etat, contenu).map(l => [l.id, l]));
  const total = Object.fromEntries(effectifs);
  t.ok(lignes.connaissances.vus === 2 && lignes.connaissances.acquis === 1 && lignes.connaissances.enRevision === 1
    && lignes.calculs.vus === 1 && lignes.calculs.acquis === 0 && lignes.calculs.enRevision === 1
    && lignes.diagnostic.vus === 1 && lignes.diagnostic.acquis === 1
    && lignes.securite.vus === 2 && lignes.securite.acquis === 2 && lignes.securite.enRevision === 0
    && D.DIMENSIONS.every(d => lignes[d.id].total === total[d.id]),
    `état par dimension : acquis = réussi au moins une fois sans erreur à réviser ; une question sécurité réussie compte en connaissances ET en sécurité ; un élément hors des modules est ignoré (connaissances ${lignes.connaissances.acquis}/${lignes.connaissances.total}, sécurité ${lignes.securite.acquis}/${lignes.securite.total})`);
  const sansContenu = D.etatDimensions({}, {});
  t.ok(isDeepStrictEqual(etat, avant) && sansContenu.every(l => l.vus === 0 && l.acquis === 0)
    && sansContenu.map(l => l.total).join() === `${total.connaissances},${total.calculs},${total.diagnostic},0`,
    `calcul en lecture seule (sauvegarde gelée, inchangée) ; sauvegarde vide et contenu non chargé : tout à zéro, éléments classés par leur seul type d'exercice, domaines inconnus donc « Sécurité et méthode » vide (${sansContenu.map(l => `${l.id} ${l.total}`).join(', ')})`);

  // La validation des modules (24 h, 80 %, prérequis, option A), les rangs et les insignes ne dépendent pas des dimensions.
  const importeurs = fs.readdirSync(path.join(RACINE, 'js')).filter(f => f.endsWith('.js') && /from\s+['"]\.\/dimensions\.js['"]/.test(fs.readFileSync(path.join(RACINE, 'js', f), 'utf8')));
  t.ok(importeurs.join() === 'profil.js',
    `dimensions.js n'est lu que par le Carnet (${importeurs.join(', ')}) : ni progression.js, ni validation.js, ni xp.js, ni recompenses.js ne s'en servent`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('D2. Carnet (navigateur) : les 4 dimensions, mêmes nombres que le calcul, classement présenté comme à valider');
  {
    const { contexte, page } = await nouvellePage(navigateur);
    await page.addInitScript(stats => {
      if (sessionStorage.getItem('d2-prepare')) return;
      sessionStorage.setItem('d2-prepare', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats = Object.fromEntries(Object.entries(stats).map(([m, s]) => [m, { sessions: 1, meilleurScore: 5, derniereSession: 1, elements: s.elements }]));
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, avant.stats);
    await page.goto(U + '#/profil');
    await page.waitForSelector('.dimensions:not([aria-busy]) .dimensions-liste li', { timeout: 15000 });
    const vu = await page.$$eval('.dimensions-liste li', l => l.map(li => ({
      id: li.dataset.dimension, nom: li.children[0].textContent, valeur: li.children[1].textContent,
      barre: li.querySelector('.dimension-barre').getAttribute('aria-hidden'), detail: li.querySelector('.dimension-detail').textContent
    })));
    const attendu = D.etatDimensions(avant, contenu);
    const ecarts = attendu.filter((l, i) => vu[i]?.id !== l.id || vu[i].nom !== l.nom || net(vu[i].valeur) !== `${l.acquis}/${l.total} acquis`
      || !net(vu[i].detail).startsWith(`${l.vus} vu`) || (l.enRevision > 0) !== net(vu[i].detail).includes(`${l.enRevision} en révision`));
    t.ok(vu.length === 4 && ecarts.length === 0 && vu.every(l => l.barre === 'true'),
      `Carnet › Progression › Par dimension : ${vu.map(l => `${l.nom} ${net(l.valeur)}`).join(' ; ')} — identiques au calcul de D1, barre décorative (aria-hidden)${ecarts.length ? ` — écarts : ${ecarts.map(l => l.id).join(', ')}` : ''}`);
    const note = net(await page.textContent('.dimensions'));
    const titre = await page.$eval('.dimensions-titre', h => h.tagName);
    t.ok(titre === 'H4' && note.includes('Classement automatique, à valider avec ton formateur') && note.includes('Ce suivi ne change pas la validation des modules')
      && note.includes('Acquis : réussi au moins une fois, sans erreur à réviser'),
      'le Carnet définit « acquis », présente le classement comme automatique et à valider, et précise qu\'il ne change pas la validation des modules');
    const sauvegarde = await page.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    const elementsDe = stats => Object.fromEntries(Object.entries(stats).map(([m, x]) => [m, x.elements]));
    const lus = elementsDe(sauvegarde.stats);
    const prepares = elementsDe(avant.stats);
    t.ok(isDeepStrictEqual(lus, prepares) && page.erreurs.length === 0,
      `ouvrir le Carnet n'écrit rien dans les statistiques ; aucune erreur${isDeepStrictEqual(lus, prepares) ? '' : ` — statistiques : ${JSON.stringify(lus)}`}${page.erreurs.length ? ` — ${page.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }
}
