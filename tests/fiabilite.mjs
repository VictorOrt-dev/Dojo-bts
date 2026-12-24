// Lot 1 · étape 1.1 (suite) — fiabilité des récompenses et couverture rétablie.
// F1 (Node) : maîtrise « provisoire » / « confirmée », rangs et insignes provisoires, aucune validation automatique,
//             registre complet (deux dimensions), insignes habitat-complet, industrie-complet, serie-7.
// F2 (navigateur) : affichage des deux états (carte, fiche, rang, vitrine) et évolution quand le contenu d'un module
//             passe de « À vérifier » à « Validé » (registre servi par interception), sans perte de récompense.
// F3 (navigateur) : couvertures perdues à la refonte (tableau des 31 assertions) : passage de rang, 23 XP d'une notion
//             découverte, « Niveau validé », les 9 modes de l'accueil, les sigles en clair et le lexique de l'accueil
//             débutant, les repères de série.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage, imageQuestion } from './outils.mjs';

const H = 3_600_000;
const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const VALIDE = { statut: 'valide', par: 'Formatrice référente (essai)', le: '2026-12-02' };

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const S = await import('../js/statuts.js');
  const P = await import('../js/progression.js');
  const G = await import('../js/gamification.js');
  const B = await import('../js/badges.js');
  const { MODULES } = await import('../js/modules-donnees.js');
  const { etatParDefaut } = await import('../js/sauvegarde.js');
  const { auditer } = await import('../outils/audit.mjs');
  const fichierStatuts = path.join(RACINE, 'data/statuts.json');
  const brut = fs.readFileSync(fichierStatuts, 'utf8');
  const registre = JSON.parse(brut).elements;
  const M = id => MODULES.find(m => m.id === id);
  const etat = (autres = {}) => ({ ...etatParDefaut(), ...structuredClone(autres) });
  const anterieur = ids => Object.fromEntries(ids.map(id => [id, { seances: [], acquis: 'anterieur', depuis: Date.now() - 48 * H }]));
  const valider = (base, cles) => { const r = structuredClone(base); for (const k of cles) r[k] = { pedagogique: { ...VALIDE }, technique: { ...VALIDE } }; return r; };
  const parParcours = p => MODULES.filter(m => m.parcours === p).map(m => m.id);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('F1. Fiabilité : maîtrise provisoire / confirmée, rangs et insignes, aucune validation automatique');
  S.definirStatuts(registre);

  // Registre : 302 contenus, deux statuts chacun ; un contenu absent reste « à vérifier ».
  const cles = Object.keys(registre);
  const deuxStatuts = cles.filter(k => Object.keys(S.DIMENSIONS).every(d => S.STATUTS[registre[k][d]?.statut]));
  t.ok(cles.length === 302 && deuxStatuts.length === 302, `registre : ${deuxStatuts.length}/${cles.length} contenus ont un statut pédagogique ET un statut technique et normatif`);
  t.ok(['reco:inexistant', 'module:Z99', ''].every(k => S.statutDe(k).global === 'a-verifier' && !S.statutDe(k).valide) && S.compterStatuts(['x:absent']).valide === 0,
    'un contenu absent du registre reste « À vérifier » (jamais « Validé » par défaut)');

  // Aucune validation automatique : l'audit ne modifie pas le registre et refuse un « validé » attribué par une machine.
  const audit = await auditer();
  t.ok(fs.readFileSync(fichierStatuts, 'utf8') === brut && audit.statuts.valide === 0,
    'l\'audit automatique lit le registre sans jamais l\'écrire : data/statuts.json inchangé, 0 contenu « Validé »');
  const machines = ['audit', 'Audit automatique', 'script', 'outil d\'import', 'IA', 'Claude', 'ChatGPT', 'CI'];
  const refus = machines.filter(par => S.controlerStatuts({ k: { pedagogique: { statut: 'valide', par, le: '2026-12-02' }, technique: { statut: 'a-verifier' } } }, ['k']).some(a => a.includes('seule une personne')));
  t.ok(refus.length === machines.length, `« Validé » par une machine refusé (${refus.join(', ')}) : seule une validation humaine traçable compte`);
  t.ok(S.controlerStatuts({ k: { pedagogique: { ...VALIDE }, technique: { ...VALIDE } } }, ['k']).length === 0
    && S.controlerStatuts({ k: { pedagogique: { statut: 'valide', par: 'M. Durand', le: '' }, technique: { ...VALIDE } } }, ['k']).some(a => a.includes('non traçable')),
    'une validation humaine avec nom et date passe ; sans date, elle est refusée (non traçable)');

  // Deux états de maîtrise, critères inchangés.
  // Tout vu, et un cas du module réussi : la mise en pratique que demande un module qui a des cas (S01 depuis le 2026-12-11).
  const toutVu = m => { const s = {}; for (const mode of ['reco', 'calcul']) { s[mode] = { sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} }; for (const id of m[mode]) s[mode].elements[id] = { essais: 1, reussites: 1 }; } if (m.panne[0]) s.panne = { sessions: 1, meilleurScore: 3, derniereSession: null, elements: { [m.panne[0]]: { essais: 1, reussites: 1 } } }; return s; };
  const T0 = Date.UTC(2026, 10, 2, 8);
  const s01 = etat({ stats: toutVu(M('S01')), modules: { S01: { seances: [{ t: T0, score: 9, total: 10, mode: 'reco' }, { t: T0 + 30 * H, score: 9, total: 10, mode: 'calcul' }] } } });
  const e01 = () => P.etatModule(s01, M('S01'));
  const contenus = P.contenusModule(M('S01'));
  t.ok(e01().maitrise && !e01().confirme && e01().aValider === contenus.length && P.libelleMaitrise(e01()) === 'Maîtrisé · provisoire' && e01().etoiles === 3,
    `S01 maîtrisé (tout vu, 2 séances ≥ 80 % à 30 h) sur du contenu non validé : « Maîtrisé · provisoire », ${contenus.length} contenus à valider`);
  const tropTot = etat({ ...s01, modules: { S01: { seances: [{ t: T0, score: 9, total: 10 }, { t: T0 + 20 * H, score: 9, total: 10 }] } } });
  S.definirStatuts(valider(registre, contenus));
  t.ok(!P.etatModule(tropTot, M('S01')).maitrise && !P.etatModule(tropTot, M('S01')).confirme
    && !P.etatModule(etat({ ...s01, modules: { S01: { seances: [{ t: T0, score: 7, total: 10 }, { t: T0 + 30 * H, score: 7, total: 10 }] } } }), M('S01')).maitrise,
    'critères inchangés : un contenu validé ne rend pas maîtrisé (séances à 20 h ou à 70 % : toujours non maîtrisé)');
  t.ok(e01().maitrise && e01().confirme && e01().aValider === 0 && P.libelleMaitrise(e01()) === 'Maîtrisé · confirmé',
    'évolution : tout le contenu de S01 passe « Validé » (deux dimensions) → « Maîtrisé · confirmé », sans nouvelle séance');
  const unSeul = valider(registre, contenus);
  unSeul[contenus[1]].technique = { statut: 'en-relecture' };
  S.definirStatuts(unSeul);
  t.ok(e01().maitrise && !e01().confirme && e01().aValider === 1, 'un seul contenu encore en relecture technique : la maîtrise reste provisoire (1 à valider)');
  S.definirStatuts(registre);
  t.ok(P.libelleMaitrise(P.etatModule(etat(), M('S01'))) === null && P.texteManque(e01()) === 'Maîtrisé.', 'module non maîtrisé : aucun libellé de maîtrise ; texte « Maîtrisé. » inchangé');

  // Rangs : provisoires ou confirmés, jamais retirés.
  const r2 = G.rangFiable(2, 0);
  const r2c = G.rangFiable(2, 2);
  t.ok(r2.nom === 'Compagnon' && r2.provisoire && r2.rangConfirme.nom === 'Apprenti' && r2c.nom === 'Compagnon' && !r2c.provisoire
    && G.rangFiable(5, 2).nom === 'Technicien' && G.rangFiable(5, 2).rangConfirme.nom === 'Compagnon' && !G.rangFiable(0, 0).provisoire,
    'rang : « Compagnon » provisoire (rang confirmé : Apprenti) tant que les modules ne sont pas confirmés ; jamais retiré');
  const deux = etat({ stats: toutVu(M('S01')), modules: anterieur(['S01', 'S02']) });
  t.ok(P.comptesMaitrise(deux).maitrises === 2 && P.comptesMaitrise(deux).confirmes === 0, 'comptes : 2 modules maîtrisés, 0 confirmé');

  // Insignes : obtenus provisoirement, confirmés sur du contenu validé.
  const avecS01 = etat({ ...s01, badges: { 'premier-module': T0 } });
  t.ok(B.badgesMerites(avecS01).includes('premier-module') && !B.badgeConfirme(avecS01, 'premier-module'), '« Premier module » obtenu sur du contenu non validé : provisoire');
  S.definirStatuts(valider(registre, contenus));
  t.ok(B.badgeConfirme(avecS01, 'premier-module') && avecS01.badges['premier-module'] === T0, 'contenu de S01 validé : « Premier module » confirmé, même date d\'obtention');
  S.definirStatuts(registre);
  t.ok(B.badgeConfirme(etat(), 'serie-7') && B.badgeConfirme(etat(), 'regularite') && !B.badgeConfirme(etat(), 'sans-faute') && !B.badgeConfirme(etat(), 'rigueur-normative'),
    'régularité et série : confirmées d\'office (aucun contenu) ; « Sans-faute » et « Rigueur normative » attendent la validation du contenu');

  // Trois insignes sans couverture : habitat-complet, industrie-complet, serie-7.
  const hab = parParcours('habitat');
  const ind = parParcours('industrie');
  t.ok(B.badgesMerites(etat({ modules: anterieur(hab) })).includes('habitat-complet') && !B.badgesMerites(etat({ modules: anterieur(hab.slice(1)) })).includes('habitat-complet')
    && !B.badgesMerites(etat({ modules: anterieur(hab) })).includes('industrie-complet'),
    `« Électricien de l'habitat » : les ${hab.length} modules Habitat maîtrisés ; un de moins, non ; il n'ouvre pas l'insigne Industrie`);
  t.ok(B.badgesMerites(etat({ modules: anterieur(ind) })).includes('industrie-complet') && !B.badgesMerites(etat({ modules: anterieur(ind.slice(0, -1)) })).includes('industrie-complet'),
    `« Électricien industriel » : les ${ind.length} modules Industrie maîtrisés ; un de moins, non`);
  const jours = n => Array.from({ length: n }, (_, i) => `2026-11-${String(10 + i).padStart(2, '0')}`);
  t.ok(B.badgesMerites(etat({ activite: { jours: jours(7) } })).includes('serie-7') && !B.badgesMerites(etat({ activite: { jours: jours(6) } })).includes('serie-7')
    && B.badgesMerites(etat({ activite: { jours: jours(7).filter(j => j !== '2026-11-13') }, jokers: ['2026-11-13'] })).includes('serie-7'),
    '« Semaine de chantier » : 7 jours de suite (le joker de la semaine compte) ; 6 jours, non');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('F2. Affichage des deux états et évolution « À vérifier » → « Validé », sans perte de récompense');
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
    let servi = registre;
    await contexte.route('**/data/statuts.json', r => r.fulfill({ json: { version: 1, elements: servi } }));
    const ids = { reco: M('S01').reco, calcul: M('S01').calcul, panne: M('S01').panne.slice(0, 1) };
    await p.addInitScript(({ ids, H }) => {
      if (sessionStorage.getItem('fiabilite')) return;
      sessionStorage.setItem('fiabilite', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      const vus = l => Object.fromEntries(l.map(id => [id, { essais: 1, reussites: 1 }]));
      e.version = 3;
      e.stats = { reco: { sessions: 1, meilleurScore: 9, derniereSession: 1, elements: vus(ids.reco) }, calcul: { sessions: 1, meilleurScore: 9, derniereSession: 1, elements: vus(ids.calcul) }, panne: { sessions: 1, meilleurScore: 3, derniereSession: 1, elements: vus(ids.panne) } };
      e.modules = { S01: { seances: [{ t: Date.now() - 40 * H, score: 9, total: 10, mode: 'reco' }, { t: Date.now() - 2 * H, score: 9, total: 10, mode: 'calcul' }] } };
      e.badges = { 'premier-module': Date.now() - H };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, { ids, H });
    const lire = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));

    await p.goto(U + '#/entrainement/carte'); await p.waitForSelector('.noeud[data-module="S01"]');
    t.ok(await p.locator('.noeud-maitrise.provisoire[data-module="S01"]').count() === 1 && net(await p.textContent('.noeud[data-module="S01"] .noeud-statut')) === 'Maîtrisé · provisoire'
      && await p.locator('.noeud-maitrise[data-module="S01"] .etoiles svg.pleine').count() === 3,
      'carte : S01 « Maîtrisé · provisoire », trois étoiles (dessinées en contour)');
    await p.goto(U + '#/entrainement/module?m=S01'); await p.waitForSelector('.module-etat');
    t.ok((await p.getAttribute('.module-etat .chip', 'data-maitrise')) === 'provisoire' && net(await p.textContent('.module-etat .chip')).includes('Maîtrisé · provisoire')
      && /Maîtrise provisoire : \d+ contenus du module restent à valider/.test(net(await p.textContent('.note-maitrise'))),
      `fiche du module : « ${net(await p.textContent('.note-maitrise'))} »`);
    await p.goto(U + '#/profil'); await p.waitForSelector('.vitrine');
    t.ok((await p.getAttribute('.insigne[data-badge="premier-module"]', 'data-fiabilite')) === 'provisoire' && net(await p.textContent('.insigne[data-badge="premier-module"] .insigne-etat')).endsWith('· provisoire'),
      'vitrine : « Premier module » obtenu · provisoire');
    const dateInsigne = (await lire()).badges['premier-module'];

    // Le formateur valide tout le contenu de S01 (registre servi par interception) : même progression, maîtrise confirmée.
    servi = valider(registre, contenus);
    await p.reload(); await p.goto(U + '#/entrainement/carte'); await p.waitForSelector('.noeud[data-module="S01"]');
    t.ok(await p.locator('.noeud-maitrise.confirme[data-module="S01"]').count() === 1 && net(await p.textContent('.noeud[data-module="S01"] .noeud-statut')) === 'Maîtrisé · confirmé',
      'contenu de S01 validé : la carte passe à « Maîtrisé · confirmé », sans nouvelle séance');
    await p.goto(U + '#/entrainement/module?m=S01'); await p.waitForSelector('.module-etat');
    t.ok((await p.getAttribute('.module-etat .chip', 'data-maitrise')) === 'confirme' && net(await p.textContent('.note-maitrise')).startsWith('Maîtrise confirmée')
      && new RegExp(`${contenus.length - 1} validés, 0 en relecture, 0 à vérifier`).test(net(await p.textContent('.statuts-module'))),
      `fiche du module : maîtrise confirmée (« ${net(await p.textContent('.statuts-module'))} »)`);
    await p.goto(U + '#/profil'); await p.waitForSelector('.vitrine');
    t.ok((await p.getAttribute('.insigne[data-badge="premier-module"]', 'data-fiabilite')) === 'confirme' && (await lire()).badges['premier-module'] === dateInsigne,
      'vitrine : « Premier module » confirmé, avec la même date d\'obtention (aucune récompense retirée ni redonnée)');
    servi = registre;
    await p.reload(); await p.goto(U + '#/profil'); await p.waitForSelector('.vitrine');
    t.ok((await p.getAttribute('.insigne[data-badge="premier-module"]', 'data-fiabilite')) === 'provisoire' && (await lire()).badges['premier-module'] === dateInsigne,
      'contenu repassé « à vérifier » : l\'insigne redevient provisoire, mais reste obtenu (jamais supprimé)');
    t.ok(p.erreurs.length === 0, 'fiabilité : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('F3. Couvertures rétablies : passage de rang, 23 XP, « Niveau validé », 9 modes, sigles et lexique, série');
  const qs = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
  // Répond juste à la question affichée (identifiée par son image et son énoncé).
  const repondreJuste = async p => {
    await p.waitForSelector('.choix-btn:not([disabled])');
    const src = await imageQuestion(p);
    const question = (await p.textContent('.question')).replace(/\s/g, '');
    const q = qs.find(x => x.image === src && x.question.replace(/\s/g, '') === question);
    const textes = (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
    await p.locator('.choix-btn').nth(textes.indexOf(q.nom.replace(/\s/g, ''))).click();
    return q;
  };

  // Passage de rang de bout en bout : S01 maîtrisé, S02 tout vu, un cas réussi et une séance réussie il y a 30 h ; une séance de S02
  // réussie fait basculer S02 → 2 modules → « Nouveau rang · provisoire » : Compagnon.
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    const s02 = M('S02');
    await p.addInitScript(({ s01, s02, H }) => {
      if (sessionStorage.getItem('rang')) return;
      sessionStorage.setItem('rang', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      const vus = l => Object.fromEntries(l.map(id => [id, { essais: 1, reussites: 1 }]));
      e.version = 3;
      e.stats = { reco: { sessions: 2, meilleurScore: 9, derniereSession: 1, elements: vus([...s01.reco, ...s02.reco]) }, calcul: { sessions: 2, meilleurScore: 9, derniereSession: 1, elements: vus([...s01.calcul, ...s02.calcul]) }, panne: { sessions: 2, meilleurScore: 3, derniereSession: 1, elements: vus([...s01.panne, ...s02.panne]) } };
      e.modules = {
        S01: { seances: [{ t: Date.now() - 80 * H, score: 9, total: 10, mode: 'reco' }, { t: Date.now() - 50 * H, score: 9, total: 10, mode: 'calcul' }] },
        S02: { seances: [{ t: Date.now() - 30 * H, score: 9, total: 10, mode: 'calcul' }] }
      };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, { s01: { reco: M('S01').reco, calcul: M('S01').calcul, panne: M('S01').panne.slice(0, 1) }, s02: { reco: s02.reco, calcul: s02.calcul, panne: s02.panne.slice(0, 1) }, H });
    const lire = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.carte-rang');
    t.ok(net(await p.textContent('.rang-nom')).startsWith('Apprenti') && await p.locator('.carte-rang.provisoire').count() === 0, 'avant : rang « Apprenti » (1 module maîtrisé)');
    const xpAvant = (await lire()).xp ?? 0;
    await p.goto(U + '#/entrainement/reco?m=S02');
    while (!(await p.$('.bilan'))) { await repondreJuste(p); await p.click('#suivant'); await p.waitForSelector('.choix-btn:not([disabled]), .bilan'); }
    t.ok(net(await p.textContent('.tampon-valide')) === 'Module maîtrisé' && (await p.getAttribute('.qualif-maitrise', 'data-maitrise')) === 'provisoire'
      && /Provisoire : \d+ contenus du module à valider par un formateur/.test(net(await p.textContent('.qualif-maitrise'))),
      `bilan : tampon « Module maîtrisé », qualifié « ${net(await p.textContent('.qualif-maitrise'))} »`);
    await p.waitForSelector('.celebration');
    t.ok(net(await p.textContent('.celebration .surtitre')) === 'Nouveau rang · provisoire' && net(await p.textContent('.celebration-titre')) === 'Compagnon'
      && net(await p.textContent('.celebration-texte')).includes('Provisoire'),
      'passage de rang célébré : « Nouveau rang · provisoire », Compagnon (2 modules maîtrisés)');
    t.ok((await lire()).xp - xpAvant >= G.BONUS_MODULE, `+${G.BONUS_MODULE} XP de module maîtrisé (XP : +${(await lire()).xp - xpAvant})`);
    await p.keyboard.press('Escape'); await p.waitForSelector('.celebration', { state: 'detached' });
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.carte-rang');
    t.ok(net(await p.textContent('.rang-nom')) === 'Compagnon provisoire' && await p.locator('.carte-rang.provisoire').count() === 1
      && net(await p.textContent('.rang-detail')).includes('Rang confirmé : « Apprenti »') && net(await p.textContent('.salut-titre')).includes('compagnon'),
      'accueil : rang « Compagnon » marqué provisoire (rang confirmé : Apprenti)');
    t.ok(p.erreurs.length === 0, 'passage de rang : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // 23 XP pour une notion découverte (niveau II : 15 XP × 1,5, arrondi), de bout en bout.
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    const lire = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
    const xp0 = (await lire()).xp ?? 0;
    await p.goto(U + '#/entrainement/reco?n=2');
    const q = await repondreJuste(p); await p.waitForSelector('.explication');
    t.ok(q.niveau === 2 && (await lire()).xp - xp0 === 23 && net(await p.textContent('.explication .gain')).startsWith('+23 XP') && net(await p.textContent('.explication .gain')).includes('découverte'),
      `notion découverte au niveau II : +23 XP enregistrés et affichés (« ${net(await p.textContent('.explication .gain'))} »)`);
    await contexte.close();
  }

  // « Niveau validé » : toutes les questions du niveau I vues, une séance réussie il y a 30 h ; une seconde séance réussie.
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    const r1 = qs.filter(q => q.niveau === 1).map(q => q.id);
    await p.addInitScript(({ r1, H }) => {
      if (sessionStorage.getItem('niveau')) return;
      sessionStorage.setItem('niveau', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.version = 3;
      e.stats = { reco: { sessions: 1, meilleurScore: 9, derniereSession: 1, elements: Object.fromEntries(r1.map(id => [id, { essais: 1, reussites: 1 }])), seances: [{ n: 1, t: Date.now() - 30 * H, score: 9, total: 10 }] } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, { r1, H });
    await p.goto(U + '#/entrainement/reco'); await p.waitForSelector('.modes .mode');
    t.ok(net(await p.textContent('.modes .mode >> nth=0')).includes('1 séance réussie sur 2'), 'avant : carte du niveau I « 1 séance réussie sur 2 »');
    await p.goto(U + '#/entrainement/reco?n=1');
    while (!(await p.$('.bilan'))) { await repondreJuste(p); await p.click('#suivant'); await p.waitForSelector('.choix-btn:not([disabled]), .bilan'); }
    t.ok(net(await p.textContent('.tampon-valide')) === 'Niveau validé', 'deuxième séance réussie 30 h après la première, tout vu : tampon « Niveau validé »');
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/reco'); await p.waitForSelector('.modes .mode');
    t.ok(net(await p.textContent('.modes .mode >> nth=0 >> .progression-niveau.valide')) === 'Niveau validé', 'carte du niveau I : « Niveau validé »');
    t.ok(p.erreurs.length === 0, 'niveau validé : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // Les 9 modes de l'accueil ouvrent chacun leur écran (logique câblée ajoutée à la V1 présentable · 2).
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    const ECRANS = { reco: '.modes .mode', calcul: '.modes .mode', panne: '.ligne-panne', banc: '.tuto-carte, .console-banc, .choix-circuit',
      isolement: '.ligne-isolement', depannage: '.ligne-depannage', examen: '#commencer-examen', schema: '.schema-intro', logique: '.liste-pratique .ligne' };
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes .mode');
    const modes = await p.$$eval('.modes .mode', l => l.map(a => a.getAttribute('href').split('/').pop()));
    const ko = [];
    for (const m of modes) {
      await p.goto(U + '#/entrainement'); await p.waitForSelector(`.modes .mode-${m}`);
      await p.click(`.modes .mode-${m}`);
      try { await p.waitForSelector(ECRANS[m], { timeout: 5000 }); if (!p.url().endsWith(`#/entrainement/${m}`)) ko.push(m); } catch { ko.push(m); }
    }
    t.ok(modes.length === 9 && Object.keys(ECRANS).every(m => modes.includes(m)) && ko.length === 0,
      `accueil : les 9 modes (${modes.join(', ')}) ouvrent chacun leur écran` + (ko.length ? ' — en échec : ' + ko.join(', ') : ''));
    t.ok(p.erreurs.length === 0, '9 modes : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // Parcours débutant : les sigles en clair (TBT, HTA, monophasé), les raccourcis des 3 blocs, le lexique de l'accueil.
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.goto(U + '#/entrainement'); await p.click('.tout-voir > summary'); await p.waitForSelector('.blocs-parcours'); await p.waitForSelector('.blocs-parcours .terme');
    const blocs = net(await p.textContent('.blocs-parcours'));
    t.ok(['très basse tension (TBT, 24 V)', 'Cas haute tension (HTA)', 'haute tension HTA (20 000 V)', 'Calculs en monophasé (230 V)'].every(x => blocs.includes(x)),
      'accueil débutant : les sigles des 3 blocs écrits en clair (TBT, HTA, monophasé)');
    const termes = await p.$$eval('#vue .terme', l => l.map(e => ({ id: e.dataset.terme, dansCommande: !!e.parentElement.closest('button, a, select, summary') })));
    t.ok(termes.length >= 3 && termes.every(x => !x.dansCommande) && new Set(termes.map(x => x.id)).size === termes.length,
      `accueil débutant : ${termes.length} mots du métier touchables (${termes.map(x => x.id).join(', ')}), une seule fois chacun, jamais dans un bouton ou un lien`);
    await p.locator('.blocs-parcours .terme').first().click(); await p.waitForSelector('.bulle-lexique[open]');
    t.ok(net(await p.textContent('.bulle-lexique')).includes('Lexique'), 'toucher un mot de l\'accueil : sa définition dans la bulle du lexique');
    await p.click('.bulle-lexique [data-fermer]');
    const liens = await p.$$eval('.blocs-parcours .bloc-liens a', l => l.map(a => a.getAttribute('href')));
    const ko = [];
    for (const href of liens) {
      await p.goto(U + '#/x'); await p.goto(U + href);
      try { await p.waitForSelector('#vue h1, #vue h2, #vue .frontispice, #vue .exercice, #vue .console-banc, #vue .tuto-carte', { timeout: 5000 }); } catch { ko.push(href); }
    }
    t.ok(liens.length === 10 && ko.length === 0, `accueil débutant › Le parcours en 3 blocs : ${liens.length} raccourcis, chacun ouvre son écran` + (ko.length ? ' — en échec : ' + ko.join(', ') : ''));
    t.ok(p.erreurs.length === 0, 'sigles et raccourcis : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.tuile-serie');
    t.ok(await p.locator('.blocs-parcours').count() === 0 && await p.locator('.tuile-serie .serie-marques').count() === 0, 'profil en formation : pas de blocs débutant ; série à 0 : aucun repère');
    await p.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      const j = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      e.activite = { ...(e.activite ?? {}), jours: [j(2), j(1), j(0)] };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.reload(); await p.waitForSelector('.tuile-serie');
    t.ok(net(await p.textContent('.tuile-serie .tuile-titre')) === 'Série : 3 jours' && await p.locator('.tuile-serie .serie-marques span').count() === 3,
      'série de 3 jours : « Série : 3 jours », trois repères');
    await contexte.close();
  }
}
