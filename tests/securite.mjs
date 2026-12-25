// Lot 2 · étape 2.2 — la sécurité non compensable (js/securite.js, js/progression.js).
// S1 (Node) : caractérisation. Les 300 sauvegardes de tests/maitrise (aucune erreur critique) donnent exactement ce que
//     le code donnait AVANT l'étape 2.2 (référence tests/maitrise/reference.json, écrite sur ef9d8f3) : statut des
//     14 modules, champs, texte de ce qui manque, prochaine séance. Le tout sur les modules figés de
//     tests/maitrise/modules-figes.js (fige.mjs) : un ajout de contenu ne change pas la référence.
// S2 (Node) : quelles erreurs sont critiques ; enregistrement et effacement ; contrôle des sauvegardes ; règle non
//     compensable sur les modules (maîtrise bloquée avant, « à revoir » après, sans rien retirer) ; textes.
// S3 (navigateur) : les écrans enregistrent l'erreur critique (cas de panne, banc, isolement, questions, examen) et
//     l'effacent à la réussite ; la fiche du module et l'accueil la montrent.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { RACINE, nouvellePage, imageQuestion, confiance, guetterObjectif, SANS_BRAVO, AVEC_BRAVO } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
const net = x => String(x ?? '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const H = 3_600_000;
const T0 = Date.UTC(2026, 9, 1, 8);

// Sauvegarde où le module m remplit tous les critères de maîtrise : questions rapides vues et réussies, 2 séances à 90 %
// à T0 et T0 + 25 h (maîtrise datée de T0 + 25 h), première mise en pratique réussie. `plus` : éléments à superposer.
function maitriser(m, plus = {}) {
  const stats = {};
  const mettre = (mode, id, e) => { ((stats[mode] ??= { sessions: 1, meilleurScore: 9, derniereSession: T0, elements: {} }).elements)[id] = e; };
  for (const mode of ['reco', 'calcul']) for (const id of m[mode]) mettre(mode, id, { essais: 1, reussites: 1, recents: '1' });
  const pratique = ['panne', 'banc', 'isolement'].find(mode => m[mode].length);
  if (pratique) mettre(pratique, m[pratique][0], { essais: 1, reussites: 1, recents: '1' });
  for (const [cle, e] of Object.entries(plus)) { const [mode, id] = cle.split(':'); mettre(mode, id, { ...(stats[mode]?.elements[id] ?? {}), ...e }); }
  return { stats, modules: { [m.id]: { seances: [{ t: T0, score: 9, total: 10, mode: 'reco' }, { t: T0 + 25 * H, score: 9, total: 10, mode: 'calcul' }] } } };
}

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const { etatsDeReference, NOMBRE } = await import('./maitrise/etats.mjs');
  const { decrire, resumer } = await import('./maitrise/decrire.mjs');
  const reference = lire('tests/maitrise/reference.json');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('S1. Caractérisation (Node) : sans erreur critique, la maîtrise des modules est inchangée');
  const etats = etatsDeReference();
  const obtenu = etats.map(e => resumer(decrire(e)));
  const ecarts = obtenu.map((o, i) => ({ i, o, a: reference.attendu[i] })).filter(x => x.o.statuts !== x.a.statuts || x.o.empreinte !== x.a.empreinte);
  const sansCritique = etats.every(e => Object.values(e.stats ?? {}).every(s => Object.values(s.elements).every(x => !('critique' in x))));
  t.ok(reference.nombre === NOMBRE && etats.length === 300 && obtenu.length === reference.attendu.length && sansCritique && ecarts.length === 0,
    `${etats.length} sauvegardes variées sans erreur critique (${Object.entries(reference.statuts).map(([s, n]) => `${s} ${n}`).join(', ')}) : statut, champs, texte et prochaine séance identiques à la référence d'avant l'étape 2.2${ecarts.length ? ` — ${ecarts.length} écart(s), sauvegardes ${ecarts.slice(0, 5).map(x => `n° ${x.i} (${x.a.statuts} → ${x.o.statuts})`).join(', ')}` : ''}`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('S2. Règle (Node) : erreurs critiques, enregistrement, sauvegarde, maîtrise non compensable, textes');
  const S = await import('../js/securite.js');
  const P = await import('../js/progression.js');
  const { controler } = await import('../js/sauvegarde.js');
  const { MODULES } = await import('../js/modules-donnees.js');
  const qs = lire('data/reconnaissance.json');
  const cas = [
    ['reco', { reussi: false, domaines: ['securite'] }, true, 'question sécurité ratée'],
    ['reco', { reussi: false, domaines: ['tri', 'securite'], decouverte: true }, false, 'question sécurité, « Je ne sais pas encore » ou passée'],
    ['reco', { reussi: true, domaines: ['securite'] }, false, 'question sécurité réussie'],
    ['reco', { reussi: false, domaines: ['tri'] }, false, 'question hors sécurité ratée'],
    ['calcul', { reussi: false, domaines: ['securite'] }, false, 'calcul du domaine sécurité raté'],
    ['panne', { reussi: true, alertes: 1 }, true, 'cas de panne avec un choix « danger »'],
    ['panne', { reussi: false, alertes: 0 }, false, 'cas de panne raté sans danger'],
    ['banc', { alertes: 2 }, true, 'banc avec alertes de sécurité'],
    ['banc', { alertes: 0 }, false, 'banc sans alerte'],
    ['isolement', { alertes: 1 }, true, 'mesure d\'isolement avec alerte'],
    ['isolement', { alertes: 0, reussi: false }, false, 'mesure d\'isolement ratée sans alerte'],
    ['logique', { alertes: 1 }, true, 'logique câblée : câblage dangereux choisi à « Compléter »'],
    ['logique', { alertes: 0, reussi: false }, false, 'logique câblée : câblage faux sans danger'],
    ['schema', { alertes: 3 }, false, 'mode inconnu']
  ];
  const fauxCas = cas.filter(([mode, issue, attendu]) => S.estCritique(mode, issue) !== attendu);
  t.ok(fauxCas.length === 0,
    `erreurs critiques : ${cas.filter(c => c[2]).map(c => c[3]).join(', ')} ; pas critiques : ${cas.filter(c => !c[2]).map(c => c[3]).join(', ')}${fauxCas.length ? ` — faux : ${fauxCas.map(c => c[3]).join(', ')}` : ''}`);
  t.ok(S.critiqueApres(undefined, false, true, 5) === 5 && S.critiqueApres(3, false, true, 5) === 5 && S.critiqueApres(3, false, false, 5) === 3
    && S.critiqueApres(3, true, false, 5) === undefined && S.critiqueApres(undefined, false, false, 5) === undefined,
    'date enregistrée : posée par une erreur critique (la plus récente), gardée par une erreur ordinaire, effacée par une réussite du même exercice');

  const avecCritique = { version: 4, stats: { panne: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { 'vat-procedure': { essais: 2, reussites: 1, recents: '10', critique: T0, boite: 1, revoir: T0 } } } } };
  const lu = controler(avecCritique);
  const invalides = ['hier', -1, null, 1e20].map(v => controler({ version: 3, stats: { reco: { sessions: 0, meilleurScore: 0, derniereSession: null, elements: { x: { essais: 1, reussites: 0, critique: v } } } } }));
  t.ok(lu.anomalies.length === 0 && lu.etat.stats.panne.elements['vat-procedure'].critique === T0 && lu.etat.version === 4
    && invalides.every(r => r.anomalies.some(a => a.includes('erreur critique')) && !('critique' in r.etat.stats.reco.elements.x) && r.etat.stats.reco.elements.x.essais === 1),
    'sauvegarde : le champ « critique » (date) est relu tel quel, sans changer de version ni migrer ; une valeur invalide est signalée et écartée, le reste de l\'élément gardé');

  // Règle non compensable, sur S03 (4 questions dont des questions sécurité, 3 cas de panne) et S01.
  const s03 = P.moduleParId('S03');
  const qSecu = s03.reco.find(id => qs.find(q => q.id === id).domaines.includes('securite'));
  const e = etat => P.etatModule(etat, s03);
  const base = e(maitriser(s03));
  t.ok(qSecu && base.maitrise && base.statut === 'maitrise' && base.maitriseLe === T0 + 25 * H && base.critiques.length === 0 && !base.bloqueSecurite,
    `sans erreur critique : S03 maîtrisé (maîtrise datée de la 2e séance), aucune erreur en attente`);

  const avant = e(maitriser(s03, { [`reco:${qSecu}`]: { critique: T0 + 1 * H } }));
  const nonCompense = maitriser(s03, { [`reco:${qSecu}`]: { critique: T0 + 1 * H } });
  for (const id of s03.panne) nonCompense.stats.panne.elements[id] = { essais: 5, reussites: 5, recents: '11111' };
  for (let k = 2; k < 8; k++) nonCompense.modules.S03.seances.push({ t: T0 + k * 25 * H, score: 10, total: 10, mode: 'reco' });
  const bloque = e(nonCompense);
  t.ok(!avant.maitrise && avant.bloqueSecurite && avant.statut === 'en-cours' && avant.etoiles === 2 && avant.maitriseLe === null
    && avant.critiques.length === 1 && avant.critiques[0].mode === 'reco' && avant.critiques[0].id === qSecu
    && !bloque.maitrise && bloque.bloqueSecurite && bloque.statut === 'en-cours',
    `erreur de sécurité AVANT la maîtrise : S03 pas maîtrisé (« en cours », 2 étoiles), même avec 8 séances à 100 % et tous les cas réussis 5 fois — non compensable`);
  t.ok(net(P.texteManque(avant)).startsWith('1 erreur de sécurité à corriger (exercice à réussir de nouveau, sans erreur)'),
    `ce qui manque : « ${P.texteManque(avant)} »`);

  const repare = maitriser(s03, { [`reco:${qSecu}`]: { critique: T0 + 1 * H } });
  const el = repare.stats.reco.elements[qSecu];
  const apresReussite = { ...el, essais: 2, reussites: 2 };
  const date = S.critiqueApres(el.critique, true, false, T0 + 30 * H);
  if (date !== undefined) apresReussite.critique = date; else delete apresReussite.critique;
  repare.stats.reco.elements[qSecu] = apresReussite;
  t.ok(e(repare).maitrise && e(repare).statut === 'maitrise' && e(repare).maitriseLe === T0 + 25 * H,
    'la question sécurité réussie de nouveau : l\'erreur est effacée, S03 maîtrisé (à la date de sa 2e séance)');

  const ensuite = maitriser(s03, { [`panne:${s03.panne[0]}`]: { critique: T0 + 40 * H } });
  const apres = e(ensuite);
  const comptesAvant = P.comptesMaitrise(maitriser(s03));
  const comptesApres = P.comptesMaitrise(ensuite);
  t.ok(apres.maitrise && apres.aRevoir && apres.statut === 'a-revoir' && apres.etoiles === 3 && apres.maitriseLe === T0 + 25 * H && !apres.bloqueSecurite
    && isDeepStrictEqual(comptesAvant, comptesApres),
    `erreur de sécurité APRÈS la maîtrise (cas de panne avec un choix « danger ») : S03 « à revoir », toujours maîtrisé, 3 étoiles ; modules maîtrisés comptés pour les rangs inchangés (${comptesApres.maitrises})`);
  t.ok(net(P.texteManque(apres)) === 'À revoir : 1 erreur de sécurité depuis la maîtrise. Réussis de nouveau l\'exercice concerné, sans erreur ; ta maîtrise et tes récompenses restent acquises.',
    `texte : « ${P.texteManque(apres)} »`);

  const ancien = { stats: { reco: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { [qSecu]: { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: T0 + 50 * H, critique: T0 + 50 * H } } } }, modules: { S03: { seances: [], acquis: 'anterieur', depuis: T0 + 60 * H } } };
  const a = e(ancien);
  t.ok(a.maitrise && a.ancien && a.aRevoir && a.statut === 'a-revoir',
    'acquis antérieur (migration, option A) : une erreur de sécurité en attente le fait passer « à revoir », sans retirer l\'acquis');
  const ordinaire = e(maitriser(s03, { [`reco:${s03.reco.find(id => id !== qSecu)}`]: { essais: 2, reussites: 1, recents: '10', boite: 1, revoir: T0 + 40 * H } }));
  t.ok(ordinaire.statut === 'maitrise' && !ordinaire.aRevoir,
    'une erreur ordinaire après la maîtrise ne suffit toujours pas (« à revoir » dès 2 erreurs de révision, règle inchangée)');

  // Prochaine séance : le module concerné, et sa fiche (où se trouve l'exercice à refaire).
  const s01 = P.moduleParId('S01');
  const qSecu01 = s01.reco.find(id => qs.find(q => q.id === id).domaines.includes('securite'));
  const pRevoir = P.prochaineSeance(maitriser(s01, { [`reco:${qSecu01}`]: { critique: T0 + 40 * H } }), { maintenant: T0 + 50 * H });
  const pBloque = P.prochaineSeance(maitriser(s01, { [`reco:${qSecu01}`]: { critique: T0 + 1 * H } }), { maintenant: T0 + 50 * H });
  t.ok(pRevoir.type === 'a-revoir' && pRevoir.module.id === 'S01' && pRevoir.href === '#/entrainement/module?m=S01' && pRevoir.desc.includes('erreur de sécurité')
    && pBloque.type === 'en-cours' && pBloque.module.id === 'S01' && pBloque.href === '#/entrainement/module?m=S01' && pBloque.desc.includes('erreur de sécurité'),
    `prochaine séance : « ${pRevoir.desc} » / « ${pBloque.desc} » → fiche du module S01`);

  // Logique câblée (H02) : l'erreur de « Compléter » est notée dans les statistiques du mode Schéma électrique.
  const h02 = P.moduleParId('H02');
  const eH = etat => P.etatModule(etat, h02);
  const h02Avant = eH(maitriser(h02, { 'schema:logique-telerupteur': { essais: 1, reussites: 0, critique: T0 + 1 * H } }));
  const h02Apres = eH(maitriser(h02, { 'schema:logique-telerupteur': { essais: 2, reussites: 1, critique: T0 + 40 * H } }));
  const h02Efface = eH(maitriser(h02, { 'schema:logique-telerupteur': { essais: 2, reussites: 1 } }));
  const h02Autre = eH(maitriser(h02, { 'reco:logique-telerupteur': { essais: 1, reussites: 0, critique: T0 + 1 * H } }));
  t.ok(eH(maitriser(h02)).maitrise && !h02Avant.maitrise && h02Avant.bloqueSecurite && JSON.stringify(h02Avant.critiques.map(c => [c.mode, c.id])) === '[["logique","logique-telerupteur"]]'
    && h02Apres.maitrise && h02Apres.aRevoir && h02Apres.statut === 'a-revoir' && h02Efface.statut === 'maitrise' && h02Autre.critiques.length === 0,
    'logique câblée : un câblage dangereux à « Compléter » (H02) empêche la maîtrise, ou la fait repasser « à revoir » ; effacé par une réussite ; lu dans les statistiques du mode Schéma électrique seulement');
  // D15 : l'erreur de sécurité en attente sur « logique-temporisations » devient ordinaire. Une erreur de sécurité est posée sur
  // CHAQUE contenu de l'app, dans les statistiques et dans le journal : toutes les autres doivent rester, à l'identique.
  const DEVENUE = 'schema:logique-temporisations';
  const partout = Object.keys(lire('data/statuts.json').elements).map(k => k.replace(/^logique:/, 'schema:').split(':'))
    .filter(([mode]) => ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage', 'schema'].includes(mode));
  const ratee = (id, i) => ({ essais: 2, reussites: 1, recents: '10', critique: T0 + i, boite: 1, revoir: T0 + i });
  const stats15 = {};
  partout.forEach(([mode, id], i) => { (stats15[mode] ??= { sessions: 1, meilleurScore: 0, derniereSession: T0, elements: {} }).elements[id] = ratee(id, i); });
  const change = [];
  let journaux = 0, sansAnomalie = true;
  for (let i = 0; i < partout.length; i += 40) {   // le journal garde 60 entrées au plus
    const journal = partout.slice(i, i + 40).map(([mode, id], k) => ({ mode, id, t: T0 + k, secu: true, geste: 'Au 0 V' }));
    const { etat, anomalies } = controler({ version: 4, stats: stats15, journal });
    sansAnomalie &&= !anomalies.length;
    journaux += etat.journal.length;
    journal.forEach((x, k) => { if (!isDeepStrictEqual(etat.journal[k], x)) change.push(['journal', x, etat.journal[k]]); });
    if (!i) for (const [mode, id] of partout) if (!isDeepStrictEqual(etat.stats[mode].elements[id], stats15[mode].elements[id])) change.push(['stats', `${mode}:${id}`, etat.stats[mode].elements[id], stats15[mode].elements[id]]);
  }
  const [cs, cj] = ['stats', 'journal'].map(x => change.find(c => c[0] === x));
  const { critique: _c, ...restant } = cs?.[3] ?? {};
  t.ok(partout.length > 220 && ['reco', 'panne', 'banc', 'isolement', 'depannage', 'schema'].every(m => partout.some(x => x[0] === m)) && journaux === partout.length && sansAnomalie
    && change.length === 2 && cs[1] === DEVENUE && isDeepStrictEqual(cs[2], restant) && `${cj[1].mode}:${cj[1].id}` === DEVENUE && !('secu' in cj[2]) && cj[2].geste === 'Au 0 V' && cj[2].t === cj[1].t,
    `D15 : ${partout.length} erreurs de sécurité en attente, une par contenu ; seule celle de « logique-temporisations » devient ordinaire (statistiques et journal), les autres sont intactes`);
  const { mesErreurs } = await import('../js/journal.js');
  const i01 = P.moduleParId('I01');
  const avec = (plus, journal) => controler({ version: 4, ...maitriser(i01, plus), journal }).etat;
  const bloquee = { 'schema:logique-temporisations': { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: T0, critique: T0 + 1 * H } };
  const entree = [{ mode: 'schema', id: 'logique-temporisations', t: T0 + 1 * H, secu: true }];
  const libre = avec(bloquee, entree), mes = mesErreurs(libre);
  const encore = P.etatModule(avec({ ...bloquee, 'schema:logique-demarrage-direct': { essais: 1, reussites: 0, critique: T0 + 1 * H } }, entree), i01);
  const corrigee = [{ ...entree[0], corrige: T0 + 2 * H }];
  t.ok(!P.etatModule(maitriser(i01, bloquee), i01).maitrise && P.etatModule(libre, i01).maitrise && P.etatModule(libre, i01).statut === 'maitrise' && mes.secu.length === 0 && mes.autres.length === 1
    && !encore.maitrise && encore.critiques.length === 1 && encore.critiques[0].id === 'logique-demarrage-direct'
    && isDeepStrictEqual(avec({}, corrigee).journal, corrigee) && isDeepStrictEqual(controler(libre).etat, libre),
    'D15 : l\'apprenant n\'est plus bloqué (I01 maîtrisé), l\'exercice reste dans « Mes erreurs » en erreur ordinaire ; une autre erreur de sécurité de I01 bloque toujours ; erreur déjà corrigée inchangée ; relire ne change plus rien');
  const { demarrer } = await import('../js/storage.js');
  const { etatParDefaut } = await import('../js/sauvegarde.js');
  const brut15 = JSON.stringify({ ...etatParDefaut(), ...maitriser(i01, bloquee), journal: entree }), ecritures = [];
  const depart = demarrer({ getItem: k => (k === 'elec-learning:v1' ? brut15 : null), setItem: k => ecritures.push(k), removeItem: k => ecritures.push(k) });
  t.ok(P.etatModule(depart.etat, i01).maitrise && depart.etat.stats.schema.elements['logique-temporisations'].critique === undefined && !depart.protection && !depart.instantane && !ecritures.length,
    'D15 au démarrage : l\'erreur est convertie en mémoire, sans rien écrire ni créer d\'instantané');
  // D18 : une réponse fausse mais plus prudente que la norme est une erreur ordinaire. Liste écrite à la main ici aussi : une réponse
  // ajoutée ou retirée de prudentes.js doit être voulue.
  const { PRUDENTES, estPrudente } = await import('../js/prudentes.js');
  const ATTENDUES = { 'reco-terre-tt-100': ['10 Ω au plus', '1 Ω au plus'], 'reco-ddr-temps-300ms': ['En 40 ms au plus'], 'reco-isolement-seuil': ['Au moins 100 MΩ'],
    'reco-cat-tgbt': ['Non : il faudrait un appareil CAT IV 1000 V'] };
  const deSecurite = qs.filter(q => q.domaines.includes('securite'));
  const adoucies = deSecurite.flatMap(q => q.faux.filter(f => estPrudente(q.id, f)).map(f => `${q.id} ${f}`));
  t.ok(isDeepStrictEqual(PRUDENTES, ATTENDUES) && adoucies.length === 5 && deSecurite.length > 50 && deSecurite.every(q => !estPrudente(q.id, q.nom) && q.faux.some(f => !estPrudente(q.id, f)))
    && !estPrudente('reco-continuite-200ma', '10 A, au minimum') && !estPrudente('reco-terre-tt-100', '1 000 Ω au plus') && !estPrudente('reco-ddr-temps-300ms', 'En 1 seconde au plus') && !estPrudente('reco-isolement-seuil', 'Au moins 0,5 MΩ') && !estPrudente('reco-terre-tt-100', null) && !estPrudente('constructor', 'x'),
    `D18 : ${adoucies.length} réponses plus prudentes que la norme, textes exacts des questions ; toutes les autres mauvaises réponses de sécurité le restent (1 000 Ω, 1 s, 0,5 MΩ…)`);
  const attente18 = (id, geste, plus = {}, suivi = {}) => controler({ version: 4, stats: { reco: { sessions: 1, meilleurScore: 0, derniereSession: T0, elements: { [id]: { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: T0, critique: T0, ...suivi } } } },
    journal: [{ mode: 'reco', id, t: T0, secu: true, ...(geste ? { geste } : {}), ...plus }] }).etat;
  const etatDe = (id, geste, plus, suivi) => { const e = attente18(id, geste, plus, suivi), m = mesErreurs(e); return `${e.stats.reco.elements[id].critique === T0 ? 'critique' : 'ordinaire'} ${m.secu.length}/${m.autres.length}`; };
  const converties = Object.entries(ATTENDUES).flatMap(([id, l]) => l.map(g => etatDe(id, g)));
  const relue = controler(attente18('reco-terre-tt-100', '10 Ω au plus')).etat;
  t.ok(converties.length === 5 && converties.every(x => x === 'ordinaire 0/1') && etatDe('reco-terre-tt-100', '1 000 Ω au plus') === 'critique 1/0' && etatDe('reco-terre-tt-100', '') === 'critique 1/0'
    && etatDe('reco-ddr-essai', '10 Ω au plus') === 'critique 1/0' && attente18('reco-terre-tt-100', '10 Ω au plus', { corrige: T0 + H }).journal[0].secu === true
    && isDeepStrictEqual(relue, attente18('reco-terre-tt-100', '10 Ω au plus')),
    'D18, erreurs déjà en attente : ordinaires si le choix noté était plus prudent, toujours dans « Mes erreurs » ; choix dangereux ou inconnu : reste une erreur de sécurité ; erreur déjà corrigée inchangée ; relire ne change plus rien');
  // L'ancienne version ne gardait que le DERNIER geste critique : « 1 000 Ω » puis « 10 Ω » n'y laissait que « 10 Ω ». Plusieurs échecs depuis
  // la dernière réussite (ou un historique inconnu) : on ne sait pas, l'erreur reste de sécurité.
  const suites18 = [['00', 2, 0, 'critique 1/0'], ['100', 3, 1, 'critique 1/0'], [undefined, 1, 0, 'critique 1/0'], ['10', 2, 1, 'ordinaire 0/1'], ['0010', 4, 1, 'ordinaire 0/1']];
  const obtenus18 = suites18.map(([recents, essais, reussites]) => etatDe('reco-terre-tt-100', '10 Ω au plus', {}, { recents, essais, reussites }));
  t.ok(suites18.every(([, , , attendu], i) => obtenus18[i] === attendu), `D18 : un seul échec depuis la dernière réussite, sinon l'erreur reste de sécurité (une réponse dangereuse a pu précéder)${suites18.every((x, i) => x[3] === obtenus18[i]) ? '' : ` — ${obtenus18.join(', ')}`}`);
  const importeurs = fs.readdirSync(path.join(RACINE, 'js')).filter(f => f.endsWith('.js') && /from\s+['"]\.\/securite\.js['"]/.test(fs.readFileSync(path.join(RACINE, 'js', f), 'utf8'))).sort();
  t.ok(importeurs.join() === 'banc.js,depannage-ecran.js,examen.js,isolement.js,logique-ecran.js,panne.js,quiz.js,variateur-ecran.js,xp.js' && MODULES.length === 14,
    `securite.js lu par les écrans qui notent une réponse et par xp.js (${importeurs.join(', ')}) ; validation.js (niveaux), les XP et les insignes n'en dépendent pas`);
  // ---------------------------------------------------------------------------------------------------------------
  t.section('S3. Écrans (navigateur) : l\'erreur critique enregistrée par chaque exercice, effacée à la réussite, montrée sur la fiche du module');
  const pannes = lire('data/pannes.json');
  const statsDe = p => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')).stats ?? {});
  const critiqueDe = (stats, mode, id) => stats[mode]?.elements?.[id]?.critique;
  const recent = v => Number.isFinite(v) && Math.abs(Date.now() - v) < 10 * 60_000;
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.addInitScript(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1') ?? '{"version":1}');
      if (e.preferences?.tutoBanc) return;
      e.preferences = { ...e.preferences, tutoBanc: true };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');

    // Service : pose, garde, efface ; la sauvegarde relue au démarrage la conserve.
    const suite = await p.evaluate(async id => {
      const x = await import('/js/xp.js'); const st = await import('/js/storage.js');
      const c = () => st.lire().stats.reco.elements[id].critique ?? null;
      x.noterReponse('reco', id, false, { critique: true }); const a = c();
      x.noterReponse('reco', id, false); const b = c();
      x.noterReponse('reco', id, true); const d = c();
      x.noterReponse('reco', id, false, { critique: true });
      return { a, b, d, e: c() };
    }, qSecu01);
    await p.reload(); await p.waitForSelector('.prochaine');
    const relu = await p.evaluate(async id => (await import('/js/storage.js')).lire().stats.reco.elements[id].critique, qSecu01);
    t.ok(recent(suite.a) && suite.b === suite.a && suite.d === null && recent(suite.e) && relu === suite.e,
      'xp.noterReponse : erreur critique datée, gardée par une erreur ordinaire, effacée par une réussite ; relue à l\'identique après rechargement (contrôle de la sauvegarde)');

    // Cas de panne : un choix « danger », puis la même intervention sans faute.
    const casP = pannes.find(c => c.id === 'commande-hs');
    const jouerCas = async avecDanger => {
      await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/panne?c=commande-hs'); await p.waitForSelector('.etape');
      for (let etape = 0; etape < casP.etapes.length; etape++) {
        await p.waitForSelector('.etape .choix-btn:not([disabled])');
        const choix = casP.etapes[etape].choix;
        if (avecDanger && etape === 2) { await p.click(`.choix-btn[data-i="${choix.findIndex(x => x.verdict === 'danger')}"]`); await confiance(p); await p.click('#suite'); await p.waitForSelector('.etape .choix-btn:not([disabled])'); }
        await p.click(`.choix-btn[data-i="${choix.findIndex(x => x.verdict === 'bon')}"]`); await confiance(p); await p.click('#suite');
      }
      await p.waitForSelector('.rapport-panne');
      return critiqueDe(await statsDe(p), 'panne', 'commande-hs');
    };
    const bandeaux = {};   // P23 : le bandeau de l'objectif du jour à la fin de chaque intervention
    let bandeau = await guetterObjectif(p);
    const casDanger = await jouerCas(true); bandeaux.cas = await bandeau();
    bandeau = await guetterObjectif(p);
    const casPropre = await jouerCas(false); const bandeauPropre = await bandeau();
    t.ok(recent(casDanger) && casPropre === undefined,
      'cas de panne « commande-hs » : un choix dangereux (panne pourtant trouvée) → erreur critique enregistrée ; refait sans faute → effacée');

    // Banc : remplacer une pièce sans consigner (alerte), puis réparer.
    const deplier = async () => { if (await p.$('.poignee-console[aria-expanded="false"]')) await p.click('.poignee-console'); };
    const action = async (a, choix) => {
      await deplier(); await p.click('[data-onglet-banc="actions"]');
      if (a === 'remplacer') await p.selectOption('#piece', choix);
      await p.click(`[data-action="${a}"]`); await confiance(p);
    };
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?panne=cable-pupitre'); await p.waitForSelector('.tableau-bord');
    await action('remplacer', 'transfo');
    const alertesBanc = await p.evaluate(async () => (await import('/js/banc.js')).interventionEnCours().dangers.length);
    bandeau = await guetterObjectif(p);
    await action('consigner'); await action('remplacer', 'cable'); await action('consigner'); await action('essai');
    await p.waitForSelector('.bilan');
    bandeaux.banc = await bandeau();
    const banc = await statsDe(p);
    t.ok(alertesBanc === 1 && recent(critiqueDe(banc, 'banc', 'cable-pupitre')) && banc.banc.elements['cable-pupitre'].reussites === 0,
      `banc « cable-pupitre » : pièce remplacée sans consigner (${alertesBanc} alerte), panne réparée → pas une réussite, erreur critique enregistrée`);

    // Mesure d'isolement : essai sans consigner (alerte), puis bonne méthode et bonne conclusion.
    const mesurer = async (a, b) => { await p.click('[data-tension="500"]'); await p.selectOption('#iso-a', a); await p.selectOption('#iso-b', b); await p.click('#tester'); };
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/isolement?s=iso-moteur-variateur'); await p.waitForSelector('#tester');
    await mesurer('L1', 'PE');
    await p.click('[data-prep="consigne"]'); await p.click('[data-prep="debranche"]');
    for (const [a, b] of [['L1', 'PE'], ['L1', 'L2'], ['L2', 'PE'], ['L3', 'PE']]) await mesurer(a, b);
    bandeau = await guetterObjectif(p);
    await p.click('.choix-btn:has-text("sécher")'); await p.waitForSelector('.bilan'); bandeaux.isolement = await bandeau();
    const iso = await statsDe(p);
    t.ok(recent(critiqueDe(iso, 'isolement', 'iso-moteur-variateur')) && net(await p.textContent('main')).includes('Bonne conclusion'),
      'mesure d\'isolement « iso-moteur-variateur » : essai sans consigner puis bonne conclusion → erreur critique enregistrée');

    // P23 : pas de félicitations après une intervention ratée pour erreur de sécurité ; l'objectif du jour reste compté.
    t.ok(net(await p.textContent('.bilan-message')) === 'Bonne conclusion, mais pas en sécurité.', 'mesure d\'isolement avec une alerte de sécurité : le bilan ne félicite pas');
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/depannage?s=variateur-ventilateur'); await p.waitForSelector('.var-scene');
    bandeau = await guetterObjectif(p);
    await p.click('[data-lieu="variateur"]'); await p.click('[data-geste="ouvrir"]'); await p.click('[data-geste="signaler"]'); await p.waitForSelector('.bilan'); bandeaux.variateur = await bandeau();
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/logique?e=logique-demarrage-direct'); await p.click('.choix-btn');
    for (const [sel, suivant] of [['#suivant', '#pourquoi'], ['#pourquoi', '#schema-comprendre'], ['#suivant', '#schema-complet']]) { await p.click(sel); await p.waitForSelector(suivant); }
    bandeau = await guetterObjectif(p);
    const choix = lire('data/logique-industrie.json').exercices.find(e => e.id === 'logique-demarrage-direct').completer.choix;
    const cabler = async i => { await p.waitForSelector('.choix-btn:not([disabled])'); await p.locator('.choix-btn', { hasText: net(choix[i].libelle) }).click(); await p.click('#suivant'); };
    await cabler(1); await cabler(0); await p.waitForSelector('.bilan'); bandeaux.logique = await bandeau();
    t.ok(Object.keys(bandeaux).length === 5 && Object.values(bandeaux).every(b => net(b) === SANS_BRAVO) && net(bandeauPropre) === AVEC_BRAVO,
      `objectif du jour atteint sur une erreur de sécurité : compté, dit sans « Bien joué » (${Object.entries(bandeaux).map(([m, b]) => `${m} : ${net(b)}`).join(' ; ')}) ; intervention propre : « ${net(bandeauPropre)} »`);

    // Reconnaissance (domaine sécurité) : une mauvaise réponse, puis « Je ne sais pas encore ».
    const question = async () => {
      await p.waitForSelector('.choix-btn:not([disabled])');
      const src = await imageQuestion(p);
      const enonce = (await p.textContent('.question')).replace(/\s/g, '');
      return qs.find(x => x.image === src && x.question.replace(/\s/g, '') === enonce);
    };
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/reco?n=2&d=securite');
    const q1 = await question();
    const textes = (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
    await p.locator('.choix-btn').nth(textes.indexOf(q1.faux.find(f => !estPrudente(q1.id, f)).replace(/\s/g, ''))).click();   // un choix dangereux, pas « trop prudent » (D18)
    await p.click('#suivant');
    const q2 = await question();
    await p.click('#je-ne-sais-pas');
    const reco = await statsDe(p);
    t.ok(q1.domaines.includes('securite') && q2.domaines.includes('securite') && q1.id !== q2.id
      && recent(critiqueDe(reco, 'reco', q1.id)) && reco.reco.elements[q1.id].boite === 1
      && critiqueDe(reco, 'reco', q2.id) === undefined && reco.reco.elements[q2.id].boite === 1,
      `questions sécurité : mauvaise réponse (${q1.id}) → erreur critique ; « Je ne sais pas encore » (${q2.id}) → en révision, sans erreur critique`);

    // D18, à l'écran : « 10 Ω » pour une terre admise à 100 Ω est une erreur ordinaire ; « 1 000 Ω », à la même question, reste une erreur de sécurité.
    const repondre18 = async texte => {
      await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/reco?refaire=reco-terre-tt-100'); await p.waitForSelector('.choix-btn:not([disabled])');
      const lus = (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
      await p.locator('.choix-btn').nth(lus.indexOf(texte.replace(/\s/g, ''))).click(); await p.waitForSelector('#explication .verdict');
      const e = await p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
      return { verdict: net(await p.textContent('#explication .verdict')), rouge: await p.locator('.est-danger, .etiquette-danger, #refaire').count(), element: e.stats.reco.elements['reco-terre-tt-100'], note: e.journal.find(x => x.id === 'reco-terre-tt-100') };
    };
    const prudent = await repondre18('10 Ω au plus'), dangereux = await repondre18('1 000 Ω au plus'), encorePrudent = await repondre18('10 Ω au plus');
    t.ok(prudent.verdict === 'Pas encore.' && prudent.rouge === 0 && prudent.element.critique === undefined && prudent.element.boite === 1 && !prudent.note.secu
      && dangereux.verdict === 'Erreur de sécurité' && dangereux.rouge >= 3 && recent(dangereux.element.critique) && dangereux.note.secu && net(dangereux.note.geste) === '1 000 Ω au plus'
      && encorePrudent.verdict === 'Pas encore.' && encorePrudent.element.critique === dangereux.element.critique && net(encorePrudent.note.geste) === '1 000 Ω au plus',
      'D18 à l\'écran : « 10 Ω » → « Pas encore. », en révision, rien de rouge ; « 1 000 Ω » → erreur de sécurité, qu\'une réponse prudente ensuite n\'efface pas');

    // D18 à l'examen : le tirage est au hasard, on y place donc la question de la terre (deux fois), avec un choix prudent puis un dangereux.
    const examen18 = async texte => {
      await p.evaluate(() => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); delete e.stats.reco.elements['reco-terre-tt-100']; e.journal = e.journal.filter(x => x.id !== 'reco-terre-tt-100'); localStorage.setItem('elec-learning:v1', JSON.stringify(e)); });
      await p.goto(U + '#/entrainement'); await p.reload(); await p.goto(U + '#/entrainement/examen'); await p.click('#commencer-examen'); await p.waitForSelector('.chrono');
      const q = qs.find(x => x.id === 'reco-terre-tt-100');
      await p.evaluate(async q => { const { liste } = (await import('/js/examen.js')).examenEnCours(); liste[1] = { mode: 'reco', id: q.id, image: q.image, type: q.type, question: q.question, choix: [q.nom, ...q.faux], bonne: q.nom, domaines: q.domaines }; }, q);
      const n = await p.evaluate(async () => (await import('/js/examen.js')).examenEnCours().liste.length);
      for (let i = 0; i < n; i++) {
        await p.waitForFunction(k => document.querySelector('.session-chiffres')?.textContent.includes(`Question ${String(k).padStart(2, '0')}/`), i + 1);
        if (i === 1) await p.click(`.choix-btn[data-i="${[q.nom, ...q.faux].indexOf(texte)}"]`); else await p.click('#passer');
      }
      await p.waitForSelector('.bilan-examen');
      const e = (await statsDe(p)).reco.elements['reco-terre-tt-100'];
      return `${e.critique ? 'critique' : 'ordinaire'} boîte ${e.boite}`;
    };
    const vus18 = [await examen18('10 Ω au plus'), await examen18('1 000 Ω au plus')];
    t.ok(vus18.join() === 'ordinaire boîte 1,critique boîte 1', `D18 à l'examen : « 10 Ω » → en révision, sans erreur de sécurité ; « 1 000 Ω » → erreur de sécurité (${vus18.join(' ; ')})`);

    // Examen blanc : questions sécurité ratées → critiques ; passées → non ; calculs → jamais.
    // Deux questions sécurité portent déjà une erreur critique (posées plus haut dans ce test) : pour une question passée,
    // on vérifie que l'examen ne change rien à son état d'avant l'examen.
    const avantExamen = await statsDe(p);
    let examen = null;
    for (let essai = 0; essai < 6 && !examen; essai++) {
      await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/examen'); await p.click('#commencer-examen'); await p.waitForSelector('.chrono');
      const liste = await p.evaluate(async () => (await import('/js/examen.js')).examenEnCours().liste.map(q => ({ mode: q.mode, id: q.id, choix: q.choix, bonne: q.choix.indexOf(q.bonne), n: q.choix.length, secu: (q.domaines ?? []).includes('securite') })));
      if (liste.filter(q => q.mode === 'reco' && q.secu).length >= 2) examen = liste;
    }
    const plan = (examen ?? []).map((q, i, l) => q.mode === 'reco' && q.secu
      ? (l.filter((x, j) => j < i && x.mode === 'reco' && x.secu).length % 2 ? 'passer' : 'faux')
      : q.mode === 'calcul' && q.secu ? 'faux' : 'juste');
    for (let i = 0; i < plan.length; i++) {
      await p.waitForFunction(n => document.querySelector('.session-chiffres')?.textContent.includes(`Question ${String(n).padStart(2, '0')}/15`), i + 1);
      if (plan[i] === 'passer') await p.click('#passer');
      else await p.click(`.choix-btn[data-i="${plan[i] === 'juste' ? examen[i].bonne : examen[i].choix.findIndex((c, j) => j !== examen[i].bonne && !estPrudente(examen[i].id, c))}"]`);
    }
    if (examen) await p.waitForSelector('.bilan-examen');
    const ex = await statsDe(p);
    const rates = (examen ?? []).filter((q, i) => q.mode === 'reco' && plan[i] === 'faux');
    const passes = (examen ?? []).filter((q, i) => plan[i] === 'passer');
    const calculs = (examen ?? []).filter((q, i) => q.mode === 'calcul' && plan[i] === 'faux');
    const dejaCritiques = passes.filter(q => critiqueDe(avantExamen, 'reco', q.id) !== undefined).map(q => q.id);
    t.ok(examen && rates.length >= 1 && passes.length >= 1 && rates.every(q => recent(critiqueDe(ex, 'reco', q.id)))
      && passes.every(q => critiqueDe(ex, 'reco', q.id) === critiqueDe(avantExamen, 'reco', q.id)) && calculs.every(q => critiqueDe(ex, 'calcul', q.id) === undefined),
      `examen blanc : ${rates.length} question(s) sécurité ratée(s) → erreur critique ; ${passes.length} passée(s) (${passes.map(q => q.id).join(', ')}) → état inchangé${dejaCritiques.length ? ` (déjà en erreur critique avant l'examen : ${dejaCritiques.join(', ')})` : ''} ; ${calculs.length} calcul(s) du domaine sécurité raté(s) → non`);
    t.ok(p.erreurs.length === 0, `aucune erreur dans la console${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }

  // Fiche du module et accueil, sur une sauvegarde préparée : S01 maîtrisé puis une question sécurité ratée ;
  // S03 complet, mais un cas de panne avec un choix « danger » avant sa 2e séance ; S04, une erreur critique sur un calcul
  // (que l'application n'enregistre jamais : sauvegarde modifiée à la main).
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    const s01 = maitriser(P.moduleParId('S01'), { [`reco:${qSecu01}`]: { essais: 2, reussites: 1, recents: '10', boite: 1, revoir: T0 + 40 * H, critique: T0 + 40 * H } });
    const s03 = maitriser(P.moduleParId('S03'), { 'panne:consignation-contacteur': { critique: T0 + 1 * H } });
    const prepare = { stats: {}, modules: { ...s01.modules, ...s03.modules } };
    for (const x of [s01, s03]) for (const [mode, m] of Object.entries(x.stats)) prepare.stats[mode] = { ...m, elements: { ...prepare.stats[mode]?.elements, ...m.elements } };
    prepare.stats.calcul.elements['reglage-ir'] = { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: T0, critique: T0 };
    await p.addInitScript(d => {
      if (sessionStorage.getItem('s3-prepare')) return;
      sessionStorage.setItem('s3-prepare', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      localStorage.setItem('elec-learning:v1', JSON.stringify({ ...e, version: 3, migrationModules: false, ...d }));
    }, prepare);
    // D'une fiche à l'autre, seule l'adresse (#…) change : on attend la fiche du module demandé, pas seulement une fiche
    // (l'ancienne reste affichée tant que la nouvelle n'est pas rendue).
    const ouvrirFiche = async id => {
      await p.goto(U + `#/entrainement/module?m=${id}`);
      await p.waitForFunction(id => document.querySelector('.module-tete .surtitre')?.textContent.includes(`module ${id}`), id);
    };
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
    const carteP = await p.$eval('.prochaine', a => ({ type: a.dataset.type, href: a.getAttribute('href'), texte: a.textContent }));
    t.ok(carteP.type === 'a-revoir' && carteP.href === '#/entrainement/module?m=S01' && net(carteP.texte).includes('une erreur de sécurité attend'),
      `accueil : « Ta prochaine séance · à revoir » → fiche de S01 (« ${net(carteP.texte).slice(0, 120)}… »)`);

    await ouvrirFiche('S01');
    const fiche01 = { chip: net(await p.textContent('.module-etat .chip')), bloc: net(await p.textContent('.securite-attente')), liens: await p.$$eval('.securite-attente a', l => l.map(a => a.getAttribute('href'))), titre: await p.$eval('.securite-attente h3', h => h.id) };
    t.ok(fiche01.chip === 'À revoir' && fiche01.bloc.startsWith('1 erreur de sécurité à corriger') && fiche01.bloc.includes('le module reste maîtrisé, mais repasse « à revoir »')
      && fiche01.liens.join() === '#/entrainement/revision' && fiche01.titre === 'securite-attente-titre',
      `fiche S01 : « ${fiche01.chip} », « ${fiche01.bloc.slice(0, 160)}… », question à reprendre dans la révision`);

    await ouvrirFiche('S03');
    const fiche03 = { chip: net(await p.textContent('.module-etat .chip')), bloc: net(await p.textContent('.securite-attente')), liens: await p.$$eval('.securite-attente a', l => l.map(a => a.getAttribute('href'))), marque: await p.$$eval('.liste-pratique .etat-critique', l => l.length) };
    t.ok(fiche03.chip === 'En cours' && fiche03.bloc.includes('le module ne peut pas être maîtrisé') && fiche03.liens.join() === '#/entrainement/panne?c=consignation-contacteur' && fiche03.marque === 1,
      `fiche S03 : « ${fiche03.chip} », « ${fiche03.bloc.slice(0, 140)}… » ; le cas à refaire ; dans « Mise en pratique », ${fiche03.marque} exercice marqué « Erreur de sécurité »`);
    await ouvrirFiche('S04');
    const fiche04 = { bloc: net(await p.textContent('.securite-attente')), liens: await p.$$eval('.securite-attente a', l => l.map(a => a.getAttribute('href'))) };
    t.ok(fiche04.bloc.startsWith('1 erreur de sécurité à corriger') && fiche04.bloc.includes('Calcul à reprendre') && fiche04.liens.join() === '#/entrainement/revision',
      `fiche S04, erreur critique sur un calcul (sauvegarde modifiée à la main) : lien vers la révision, jamais un lien vide (${fiche04.liens.join(', ')})`);
    const largeur = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    t.ok(largeur[0] <= largeur[1] && p.erreurs.length === 0, `fiche sans débordement (${largeur.join(' / ')}) ni erreur${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }
}

