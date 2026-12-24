// Lot 2 · étape 2.3 — qualité des réussites (js/reussites.js) : avec aide, autonome, différée, transfert.
// Q1 (Node) : caractérisation — sans réussite avec aide, la maîtrise des 300 sauvegardes de référence est inchangée.
// Q2 (Node) : règles de qualification, champs enregistrés, contrôle de la sauvegarde, effet sur la maîtrise (mise en
//     pratique sans aide exigée, réussites antérieures conservées), textes, bilan.
// Q2 bis (Node) : D4 (docs/decisions.md) : l'aide reçue sur une mise en pratique compte 24 h (js/seuils.js), même sur une
//     tentative ratée ; date de l'aide enregistrée et contrôlée ; effet sur la maîtrise.
// Q3 (navigateur) : banc avec indices → réussite avec aide, signalée au rapport et sur la fiche du module ; la même panne
//     sans indice juste après reste « avec aide » (D4, note au rapport), autonome 25 h après ; cas réussi sans aide ;
//     transfert, réussite différée, socle ; Carnet › Qualité des réussites.
// Q4 (navigateur, D2 bis : remarques de Sourcery sur la PR #19) : l'aide est notée dès l'indice affiché, même si
//     l'apprenant quitte le banc sans débrief ; indices puis abandon ; le guide du banc ne note rien. Date d'aide dans le
//     futur ignorée : Q2 bis.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { RACINE, nouvellePage, confiance } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const H = 3_600_000;
const T0 = Date.UTC(2026, 9, 1, 8);

// Sauvegarde où le module m remplit tous les critères de maîtrise (questions vues et réussies, 2 séances à 90 % à T0 et
// T0 + 25 h), SAUF la mise en pratique, décrite par `pratique` : { 'mode:id': élément }.
function presqueMaitrise(m, pratique = {}) {
  const stats = {};
  const mettre = (mode, id, e) => { ((stats[mode] ??= { sessions: 1, meilleurScore: 9, derniereSession: T0, elements: {} }).elements)[id] = e; };
  for (const mode of ['reco', 'calcul']) for (const id of m[mode]) mettre(mode, id, { essais: 1, reussites: 1, recents: '1' });
  for (const [cle, e] of Object.entries(pratique)) { const [mode, id] = cle.split(':'); mettre(mode, id, e); }
  return { stats, modules: { [m.id]: { seances: [{ t: T0, score: 9, total: 10, mode: 'reco' }, { t: T0 + 25 * H, score: 9, total: 10, mode: 'calcul' }] } } };
}

export default async function ({ t, url: U, navigateur }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const R = await import('../js/reussites.js');
  const P = await import('../js/progression.js');
  const { controler, MODES_PRATIQUE } = await import('../js/sauvegarde.js');
  const { SEUILS } = await import('../js/seuils.js');
  const { etatsDeReference } = await import('./maitrise/etats.mjs');
  const { decrire, resumer } = await import('./maitrise/decrire.mjs');
  const reference = lire('tests/maitrise/reference.json');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Q1. Caractérisation (Node) : sans réussite avec aide, la maîtrise des modules est inchangée');
  const etats = etatsDeReference();
  const ecarts = etats.map((e, i) => ({ i, o: resumer(decrire(e)), a: reference.attendu[i] })).filter(x => x.o.statuts !== x.a.statuts || x.o.empreinte !== x.a.empreinte);
  const sansAide = etats.every(e => Object.values(e.stats ?? {}).every(s => Object.values(s.elements).every(x => !('assistees' in x))));
  t.ok(sansAide && ecarts.length === 0,
    `${etats.length} sauvegardes de référence (réussites d'avant le suivi de l'aide) : statut, champs, texte et prochaine séance identiques à la référence${ecarts.length ? ` — ${ecarts.length} écart(s), n° ${ecarts.slice(0, 5).map(x => `${x.i} (${x.a.statuts} → ${x.o.statuts})`).join(', ')}` : ''}`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Q2. Règles (Node) : avec aide, autonome, différée, transfert ; sauvegarde ; maîtrise ; textes');
  const M = T0 + 100 * H;
  const q = (mode, avant, r) => R.qualifier(mode, avant, { maintenant: M, ...r });
  const cas = [
    ['banc avec indices', q('banc', undefined, { reussi: true, assiste: true }), { autonome: false, assistee: true, differee: false, transfert: false }],
    ['banc sans indice, première fois', q('banc', undefined, { reussi: true }), { autonome: true, assistee: false, differee: false, transfert: true }],
    ['panne du guide du banc, première fois', q('banc', undefined, { reussi: true, inedit: false }), { autonome: true, assistee: false, differee: false, transfert: false }],
    ['cas de panne déjà tenté', q('panne', { essais: 1, reussites: 0, derniere: M - 2 * H }, { reussi: true }), { autonome: true, assistee: false, differee: false, transfert: false }],
    ['cas de panne, tentative précédente il y a 30 h', q('panne', { essais: 1, reussites: 0, derniere: M - 30 * H }, { reussi: true }), { autonome: true, assistee: false, differee: true, transfert: false }],
    ['question, tentative précédente il y a 23 h', q('reco', { essais: 1, reussites: 1, derniere: M - 23 * H }, { reussi: true }), { autonome: true, assistee: false, differee: false, transfert: false }],
    ['question jamais vue (pas un transfert : connaissance, pas situation pratique)', q('reco', undefined, { reussi: true }), { autonome: true, assistee: false, differee: false, transfert: false }],
    ['ancienne erreur en révision (boîte 1, date déduite : il y a 4 jours)', q('reco', { essais: 1, reussites: 0, boite: 1, revoir: M - 96 * H }, { reussi: true }), { autonome: true, assistee: false, differee: true, transfert: false }],
    ['réponse fausse', q('isolement', undefined, { reussi: false }), { autonome: false, assistee: false, differee: false, transfert: false }],
    ['socle, bonne réponse juste après la leçon', q('reco', { essais: 1, reussites: 0, derniere: M - 50 * H }, { reussi: true, assiste: true }), { autonome: false, assistee: true, differee: false, transfert: false }]
  ];
  const faux = cas.filter(([, obtenu, attendu]) => !isDeepStrictEqual(obtenu, attendu));
  t.ok(faux.length === 0, `qualification : ${cas.map(c => c[0]).join(' ; ')}${faux.length ? ` — faux : ${faux.map(c => `${c[0]} ${JSON.stringify(c[1])}`).join(' | ')}` : ''}`);

  let el;
  const suite = [];
  const repondre = (mode, reussi, opts, quand) => {
    const qualite = R.qualifier(mode, el, { reussi, maintenant: quand, ...opts });
    el = { essais: (el?.essais ?? 0) + 1, reussites: (el?.reussites ?? 0) + (reussi ? 1 : 0), ...R.champsApres(el, qualite, quand) };
    suite.push(el);
  };
  repondre('banc', true, { assiste: true }, T0);
  repondre('banc', false, {}, T0 + 1 * H);
  repondre('banc', true, {}, T0 + 2 * H);
  repondre('banc', true, {}, T0 + 40 * H);
  t.ok(isDeepStrictEqual(suite[0], { essais: 1, reussites: 1, assistees: 1, derniere: T0 })
    && isDeepStrictEqual(suite[2], { essais: 3, reussites: 2, assistees: 1, derniere: T0 + 2 * H })
    && isDeepStrictEqual(suite[3], { essais: 4, reussites: 3, assistees: 1, differees: 1, derniere: T0 + 40 * H })
    && R.autonomes(suite[3]) === 2 && !R.reussiSeul(suite[0]) && R.reussiSeul(suite[2]),
    'champs enregistrés : réussites avec aide et différées cumulées, date de la dernière tentative ; aucun champ à zéro écrit ; autonomes = réussites − avec aide');
  const ancien = { essais: 3, reussites: 2, recents: '011' };
  t.ok(R.reussiSeul(ancien) && R.autonomes(ancien) === 2 && !R.reussiSeul({ essais: 2, reussites: 0 }),
    'non rétroactif : les réussites d\'avant le suivi de l\'aide (sans champ « assistees ») comptent comme autonomes');

  const element = x => controler({ version: 3, stats: { banc: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { 'fu1-fondu': x } } } });
  const valide = element({ essais: 4, reussites: 3, recents: '1011', assistees: 1, differees: 1, transfert: T0, derniere: T0 + 40 * H });
  const refus = [
    [{ essais: 2, reussites: 1, assistees: 2 }, 'réussites avec aide'],
    [{ essais: 3, reussites: 2, assistees: 1, differees: 2 }, 'réussites différées'],
    [{ essais: 1, reussites: 1, transfert: 'hier' }, 'réussite de transfert'],
    [{ essais: 1, reussites: 1, derniere: -5 }, 'dernière tentative']
  ].map(([x, mot]) => ({ r: element(x), mot }));
  t.ok(valide.anomalies.length === 0 && isDeepStrictEqual(valide.etat.stats.banc.elements['fu1-fondu'], { essais: 4, reussites: 3, recents: '1011', assistees: 1, differees: 1, transfert: T0, derniere: T0 + 40 * H })
    && refus.every(({ r, mot }) => r.anomalies.some(a => a.includes(mot)) && r.etat.stats.banc.elements['fu1-fondu'].essais >= 1),
    'sauvegarde : champs relus tels quels, sans changer de version ni migrer ; incohérents (plus d\'aides que de réussites, plus de différées que d\'autonomes, dates invalides) signalés et écartés, le reste de l\'exercice gardé');

  // Maîtrise : I01 (questions, calculs, 5 cas, 3 pannes de banc).
  const i01 = P.moduleParId('I01');
  const pb = `banc:${i01.banc[0]}`;
  const avecAide = P.etatModule(presqueMaitrise(i01, { [pb]: { essais: 1, reussites: 1, assistees: 1, derniere: T0 + 30 * H } }), i01);
  const sansAide2 = P.etatModule(presqueMaitrise(i01, { [pb]: { essais: 2, reussites: 2, assistees: 1, derniere: T0 + 31 * H } }), i01);
  const avant23 = P.etatModule(presqueMaitrise(i01, { [pb]: { essais: 1, reussites: 1 } }), i01);
  const rien = P.etatModule(presqueMaitrise(i01), i01);
  t.ok(!avecAide.maitrise && avecAide.statut === 'en-cours' && !avecAide.pratiqueReussie && avecAide.pratiqueAssistee && avecAide.etoiles === 2
    && sansAide2.maitrise && sansAide2.pratiqueReussie && !sansAide2.pratiqueAssistee
    && avant23.maitrise && avant23.statut === 'maitrise' && !rien.maitrise && !rien.pratiqueAssistee,
    'maîtrise : une panne de banc réussie seulement avec indices ne suffit pas (I01 « en cours ») ; réussie ensuite sans indice → maîtrisé ; réussite d\'avant le suivi → maîtrisé comme avant ; aucune pratique → pas maîtrisé');
  // Caractérisation avant D4 (docs/decisions.md) : une AUTRE panne du module, réussie sans indice une heure après une
  // panne réussie avec indices, donne la mise en pratique ; la règle des 24 h ne vise que la même panne.
  const enregistrer = (mode, reussi, opts, quand) => ({ essais: 1, reussites: reussi ? 1 : 0, ...R.champsApres(undefined, R.qualifier(mode, undefined, { reussi, maintenant: quand, ...opts }), quand) });
  const autrePanne = P.etatModule(presqueMaitrise(i01, {
    [pb]: enregistrer('banc', true, { assiste: true }, T0 + 30 * H),
    [`banc:${i01.banc[1]}`]: enregistrer('banc', true, {}, T0 + 31 * H)
  }), i01);
  t.ok(i01.banc[1] && autrePanne.maitrise && autrePanne.pratiqueReussie && !autrePanne.pratiqueAssistee,
    `maîtrise : ${i01.banc[0]} réussie avec indices, puis une autre panne (${i01.banc[1]}) réussie sans indice une heure après → mise en pratique réussie, I01 maîtrisé`);
  t.ok(net(P.texteManque(avecAide)).includes('une mise en pratique à réussir sans aide (réussie avec indices)')
    && net(P.texteManque(rien)).includes('une mise en pratique à réussir (cas, banc, mesure ou dépannage)'),
    `ce qui manque : « ${P.texteManque(avecAide)} »`);
  const etatAide = { ...presqueMaitrise(i01, { [pb]: { essais: 1, reussites: 1, assistees: 1 } }), positionnement: { niveau: 3, score: 12, date: T0 } };
  const pAide = P.prochaineSeance(etatAide, { maintenant: T0 + 50 * H });
  t.ok(pAide.module?.id === 'I01' && pAide.href === '#/entrainement/module?m=I01' && pAide.desc.includes('sans aide'),
    `prochaine séance : « ${pAide.desc} » → fiche du module I01`);

  const bilan = R.bilanReussites({ stats: { banc: { elements: { a: suite[3], b: { essais: 2, reussites: 1 } } }, panne: { elements: { c: { essais: 1, reussites: 1, transfert: T0, derniere: T0 } } } } });
  t.ok(isDeepStrictEqual(bilan, { reussites: 5, autonomes: 4, assistees: 1, differees: 1, transferts: 1, suivis: 2 }) && isDeepStrictEqual(R.bilanReussites({}), { reussites: 0, autonomes: 0, assistees: 0, differees: 0, transferts: 0, suivis: 0 }),
    `bilan (Carnet) : ${JSON.stringify(bilan)} ; sauvegarde vide : tout à zéro`);
  const importeurs = fs.readdirSync(path.join(RACINE, 'js')).filter(f => f.endsWith('.js') && /from\s+['"]\.\/reussites\.js['"]/.test(fs.readFileSync(path.join(RACINE, 'js', f), 'utf8'))).sort();
  t.ok(importeurs.join() === 'carte.js,profil.js,progression.js,xp.js',
    `reussites.js lu par xp.js (enregistrement), progression.js (maîtrise), la fiche du module et le Carnet (${importeurs.join(', ')}) ; validation.js (parcours, niveaux) n'en dépend pas`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Q2 bis. D4 (Node) : l\'aide reçue sur une mise en pratique compte 24 h, même sur une tentative ratée');
  const AIDE = SEUILS.module.aideHeures;
  const reussiApres = (mode, heures, opts = {}) => R.qualifier(mode, { essais: 1, reussites: 1, assistees: 1, aide: M - heures * H, derniere: M - heures * H }, { reussi: true, maintenant: M, ...opts });
  const avecAideD4 = { autonome: false, assistee: true, differee: false, transfert: false };
  const casD4 = [
    ['banc, indices il y a 2 h', reussiApres('banc', 2), avecAideD4],
    [`banc, indices il y a ${AIDE - 1} h`, reussiApres('banc', AIDE - 1), avecAideD4],
    [`banc, indices il y a ${AIDE} h tout juste`, reussiApres('banc', AIDE), { autonome: true, assistee: false, differee: true, transfert: false }],
    ['banc, indices il y a 30 h', reussiApres('banc', 30), { autonome: true, assistee: false, differee: true, transfert: false }],
    ['cas de panne (mise en pratique), aide il y a 2 h', reussiApres('panne', 2), avecAideD4],
    ['question (pas une mise en pratique), aide il y a 2 h', reussiApres('reco', 2), { autonome: true, assistee: false, differee: false, transfert: false }],
    ['banc raté, aide il y a 2 h', reussiApres('banc', 2, { reussi: false }), { autonome: false, assistee: false, differee: false, transfert: false }]
  ];
  const fauxD4 = casD4.filter(([, obtenu, attendu]) => !isDeepStrictEqual(obtenu, attendu));
  t.ok(AIDE === 24 && fauxD4.length === 0 && R.aideRecente('banc', { aide: M - 1 }, M) && !R.aideRecente('banc', { aide: M - AIDE * H }, M)
    && !R.aideRecente('banc', {}, M) && !R.aideRecente('banc', undefined, M) && !R.aideRecente('reco', { aide: M - 1 }, M),
    `qualification D4 (seuil ${AIDE} h, js/seuils.js) : ${casD4.map(c => c[0]).join(' ; ')}${fauxD4.length ? ` — faux : ${fauxD4.map(c => `${c[0]} ${JSON.stringify(c[1])}`).join(' | ')}` : ''}`);

  // D2 bis (remarque de Sourcery sur la PR #19) : une date d'aide dans le futur (horloge de l'appareil reculée, sauvegarde
  // importée d'un autre appareil) ne bloque pas la maîtrise jusqu'à cette date : elle n'est pas une aide récente.
  const futur = R.qualifier('banc', { essais: 1, reussites: 0, aide: M + 48 * H, derniere: M - H }, { reussi: true, maintenant: M });
  t.ok(!R.aideRecente('banc', { aide: M + 1 }, M) && !R.aideRecente('banc', { aide: M + 48 * H }, M) && R.aideRecente('banc', { aide: M }, M)
    && isDeepStrictEqual(futur, { autonome: true, assistee: false, differee: false, transfert: false }),
    `D4, date de l'aide dans le futur (horloge reculée, sauvegarde importée) : pas une aide récente, la réussite reste autonome (${JSON.stringify(futur)}) ; aide à l'instant même : récente`);

  // Le chemin de l'app (xp.noterReponse) : qualifier, puis champsApres avec le mode et l'aide de la tentative.
  const jouerD4 = (mode, el, reussi, assiste, quand) => ({ essais: (el?.essais ?? 0) + 1, reussites: (el?.reussites ?? 0) + (reussi ? 1 : 0),
    ...R.champsApres(el, R.qualifier(mode, el, { reussi, assiste, maintenant: quand }), quand, { mode, assiste }) });
  const rate = jouerD4('banc', undefined, false, true, T0 + 30 * H);              // indices vus, panne pas réparée
  const tot = jouerD4('banc', rate, true, false, T0 + 31 * H);                    // réparée sans indice une heure après
  const tard = jouerD4('banc', tot, true, false, T0 + 30 * H + AIDE * H);         // de nouveau, 24 h après les indices
  const reco = jouerD4('reco', undefined, true, true, T0);
  t.ok(isDeepStrictEqual(rate, { essais: 1, reussites: 0, aide: T0 + 30 * H, derniere: T0 + 30 * H })
    && isDeepStrictEqual(tot, { essais: 2, reussites: 1, assistees: 1, aide: T0 + 30 * H, derniere: T0 + 31 * H })
    && isDeepStrictEqual(tard, { essais: 3, reussites: 2, assistees: 1, aide: T0 + 30 * H, derniere: T0 + 30 * H + AIDE * H })
    && !('aide' in reco) && reco.assistees === 1 && !('aide' in R.champsApres(undefined, { autonome: false, assistee: true, differee: false, transfert: false }, T0)),
    'champs D4 : indices vus sur une tentative ratée → date de l\'aide notée ; réussite sans indice une heure après → avec aide ; 24 h après → autonome ; hors mise en pratique (socle, questions) ou sans le mode : pas de date d\'aide');

  const moduleAvec = el => P.etatModule(presqueMaitrise(i01, { [pb]: el }), i01);
  const totM = moduleAvec(tot); const tardM = moduleAvec(tard);
  t.ok(!totM.maitrise && !totM.pratiqueReussie && totM.pratiqueAssistee && tardM.maitrise && tardM.pratiqueReussie,
    `maîtrise D4 : indices vus (tentative ratée), la même panne réparée sans indice une heure après → I01 « ${totM.statut} », mise en pratique avec aide ; de nouveau ${AIDE} h après les indices → maîtrisé`);

  const avecDate = element({ essais: 2, reussites: 1, assistees: 1, aide: T0, derniere: T0 + H });
  const dateFausse = element({ essais: 2, reussites: 1, assistees: 1, aide: 'hier', derniere: T0 + H });
  t.ok(avecDate.anomalies.length === 0 && avecDate.etat.stats.banc.elements['fu1-fondu'].aide === T0
    && dateFausse.anomalies.some(a => a.includes('dernière aide reçue')) && !('aide' in dateFausse.etat.stats.banc.elements['fu1-fondu'])
    && dateFausse.etat.stats.banc.elements['fu1-fondu'].reussites === 1,
    'sauvegarde D4 : la date de l\'aide est relue telle quelle ; une date invalide est signalée et écartée, le reste de l\'exercice gardé');

  // Correctif (remarque de Sourcery sur la 2.3, docs/etat.md) : à l'import, une date de transfert sans réussite, ou hors
  // mise en pratique (question, calcul), est incohérente : signalée (l'import est alors refusé) et écartée au démarrage.
  const avecTransfert = (mode, el) => controler({ version: 3, stats: { [mode]: { sessions: 1, meilleurScore: 0, derniereSession: null, elements: { x: el } } } });
  const sansReussite = avecTransfert('banc', { essais: 1, reussites: 0, transfert: T0 });
  const horsPratique = avecTransfert('reco', { essais: 1, reussites: 1, transfert: T0 });
  const coherents = R.MODES_TRANSFERT.map(mode => avecTransfert(mode, { essais: 1, reussites: 1, transfert: T0 }));
  t.ok(sansReussite.anomalies.some(a => a.includes('transfert')) && !('transfert' in sansReussite.etat.stats.banc.elements.x) && sansReussite.etat.stats.banc.elements.x.essais === 1
    && horsPratique.anomalies.some(a => a.includes('transfert')) && !('transfert' in horsPratique.etat.stats.reco.elements.x) && horsPratique.etat.stats.reco.elements.x.reussites === 1
    && coherents.every((r, i) => r.anomalies.length === 0 && r.etat.stats[R.MODES_TRANSFERT[i]].elements.x.transfert === T0)
    && isDeepStrictEqual([...MODES_PRATIQUE], [...R.MODES_TRANSFERT]),
    `sauvegarde : transfert sans réussite (${sansReussite.anomalies.join(' ; ') || 'accepté'}) ou sur une question (${horsPratique.anomalies.join(' ; ') || 'accepté'}) : signalé et écarté, le reste gardé ; transfert réussi en panne, banc, isolement : gardé ; modes de sauvegarde.js = MODES_TRANSFERT de reussites.js`);

  // Remarque de Sourcery sur la #23 : le transfert est une réussite autonome ; si toutes les réussites sont « avec
  // aide », il est aussi incohérent. Une réussite autonome sur deux suffit à le garder.
  const toutesAidees = avecTransfert('panne', { essais: 2, reussites: 2, assistees: 2, transfert: T0 });
  const uneAutonome = avecTransfert('panne', { essais: 2, reussites: 2, assistees: 1, transfert: T0 });
  t.ok(toutesAidees.anomalies.some(a => a.includes('transfert')) && !('transfert' in toutesAidees.etat.stats.panne.elements.x)
    && toutesAidees.etat.stats.panne.elements.x.assistees === 2
    && uneAutonome.anomalies.length === 0 && uneAutonome.etat.stats.panne.elements.x.transfert === T0,
    `sauvegarde : transfert dont toutes les réussites sont avec aide (${toutesAidees.anomalies.join(' ; ') || 'accepté'}) : signalé et écarté, le reste gardé ; avec une réussite autonome : gardé`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Q3. Écrans (navigateur) : réussite avec aide au banc, sans aide, transfert, différée, socle, Carnet');
  const pannes = lire('data/pannes.json');
  const statsDe = p => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')).stats ?? {});
  const recent = v => Number.isFinite(v) && Math.abs(Date.now() - v) < 10 * 60_000;
  // Page au banc, guide déjà vu (Q3, Q4), et ses gestes.
  const pageBanc = async () => {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.addInitScript(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1') ?? '{"version":1}');
      if (e.preferences?.tutoBanc) return;
      e.preferences = { ...e.preferences, tutoBanc: true };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    const deplier = async () => { if (await p.$('.poignee-console[aria-expanded="false"]')) await p.click('.poignee-console'); };
    const onglet = async o => { await deplier(); await p.click(`[data-onglet-banc="${o}"]`); };
    const action = async (a, choix) => {
      await onglet('actions');
      if (a === 'controlerFusible') await p.selectOption('#fusible', choix);
      if (a === 'remplacer') await p.selectOption('#piece', choix);
      await p.click(`[data-action="${a}"]`); await confiance(p);
    };
    const ouvrir = async id => { await p.goto(U + '#/entrainement'); await p.goto(U + `#/entrainement/banc?panne=${id}`); await p.waitForSelector('.tableau-bord'); };
    return { contexte, p, action, ouvrir };
  };
  {
    const { contexte, p, action, ouvrir } = await pageBanc();

    // Banc avec indices : fu1-fondu réparée en suivant les indices.
    await ouvrir('fu1-fondu');
    let gestes = 0;
    while (!(await p.$('.bilan')) && gestes < 20) {
      await p.click('.bouton-indice');
      const suggere = await p.$('[data-suggere="true"]');
      if (suggere) await suggere.click(); else await p.click('#mesurer');
      gestes++;
    }
    const aide = (await statsDe(p)).banc.elements['fu1-fondu'];
    const rapport = net(await p.textContent('.objectif-suivant'));
    t.ok(aide.reussites === 1 && aide.assistees === 1 && recent(aide.derniere) && !('transfert' in aide)
      && rapport.includes('Intervention validée') && rapport.includes('réussite avec aide') && rapport.includes('Pour la maîtrise du module, il faut une panne réparée sans indice'),
      `banc « fu1-fondu » réparé avec indices (${gestes} gestes) : réussite avec aide enregistrée, pas de transfert ; rapport : « ${rapport.slice(0, 150)}… »`);
    await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.module-tete');
    const jauge = () => p.$eval('.module-jauges .jauge-ligne:last-child', l => `${l.children[0].textContent} : ${l.children[1].textContent}`);
    const ficheAide = { jauge: net(await jauge()), ligne: net(await p.textContent(`.liste-pratique a[href="#/entrainement/banc?panne=fu1-fondu"] .ligne-fin`)), manque: net(await p.textContent('.module-manque')) };
    t.ok(ficheAide.jauge === 'Mise en pratique sans aide : réussie avec aide' && ficheAide.ligne === 'Réussi avec aide' && ficheAide.manque.includes('à réussir sans aide'),
      `fiche I01 : « ${ficheAide.jauge} », panne « ${ficheAide.ligne} », « ${ficheAide.manque} »`);

    // La même panne sans indice, quelques minutes plus tard : encore « avec aide » (D4 de docs/decisions.md : les indices
    // de cette panne datent de moins de 24 h). Assertion modifiée avec l'accord du porteur (2026-12-06, D4).
    const sansIndice = async () => {
      await ouvrir('fu1-fondu');
      await action('consigner'); await action('controlerFusible', 'fu1'); await action('remplacer', 'fu1'); await action('consigner'); await action('essai');
      await p.waitForSelector('.bilan');
      const note = await p.$('.aide-recente') ? net(await p.textContent('.aide-recente')) : '';
      const element = (await statsDe(p)).banc.elements['fu1-fondu'];
      await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.module-tete');
      return { element, note, jauge: net(await jauge()), ligne: net(await p.textContent(`.liste-pratique a[href="#/entrainement/banc?panne=fu1-fondu"] .ligne-fin`)) };
    };
    const seul = await sansIndice();
    t.ok(recent(aide.aide) && seul.element.reussites === 2 && seul.element.assistees === 2 && seul.element.aide === aide.aide && !('differees' in seul.element)
      && seul.note.includes('Réparée sans indice, mais tu as vu les indices de cette panne il y a moins de 24 h') && seul.note.includes('Répare une autre panne du module sans indice')
      && seul.jauge === 'Mise en pratique sans aide : réussie avec aide' && seul.ligne === 'Réussi avec aide',
      `la même panne sans indice, quelques minutes plus tard : encore « avec aide » (indices vus il y a moins de 24 h, D4) ; rapport « ${seul.note.slice(0, 90)}… » ; fiche « ${seul.jauge} », « ${seul.ligne} »`);

    // 25 h après les indices (la date de l'aide recule, celle de la dernière tentative non) : réussite autonome.
    await p.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats.banc.elements['fu1-fondu'].aide -= 25 * 3_600_000;
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.reload();
    const lendemain = await sansIndice();
    t.ok(lendemain.element.reussites === 3 && lendemain.element.assistees === 2 && !('differees' in lendemain.element) && lendemain.note === ''
      && lendemain.jauge === 'Mise en pratique : réussie' && lendemain.ligne === 'Réussi',
      `la même panne sans indice, 25 h après les indices : réussite autonome, sans note d'aide ; fiche « ${lendemain.jauge} », « ${lendemain.ligne} »`);

    // Cas de panne jamais vu, réussi du premier coup : transfert. Puis rejoué 2 jours après sa dernière tentative : différée.
    const cas = pannes.find(c => c.id === 'commande-hs');
    const jouer = async () => {
      await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/panne?c=commande-hs'); await p.waitForSelector('.etape');
      for (const e of cas.etapes) { await p.waitForSelector('.etape .choix-btn:not([disabled])'); await p.click(`.choix-btn[data-i="${e.choix.findIndex(x => x.verdict === 'bon')}"]`); await confiance(p); await p.click('#suite'); }
      await p.waitForSelector('.rapport-panne');
      return (await statsDe(p)).panne.elements['commande-hs'];
    };
    const premier = await jouer();
    t.ok(premier.reussites === 1 && !('assistees' in premier) && recent(premier.transfert) && recent(premier.derniere),
      'cas « commande-hs » jamais vu, réussi du premier coup sans aide : transfert enregistré');
    await p.evaluate(() => {   // la dernière tentative recule de 48 h (le temps a passé)
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats.panne.elements['commande-hs'].derniere -= 48 * 3_600_000;
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.reload();
    const differe = await jouer();
    t.ok(differe.reussites === 2 && differe.differees === 1 && differe.transfert === premier.transfert,
      'le même cas réussi 48 h après la tentative précédente : réussite différée ; la date du transfert reste celle de la première réussite');

    // Socle : la bonne réponse juste après la leçon est une réussite avec aide.
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/socle?p=4');
    await p.click('[data-conducteur="neutre"]'); await p.click('#socle-suivant'); await p.waitForSelector('[data-choix]');
    await p.click('[data-choix="0"]'); await p.waitForSelector('.est-juste');
    const socle = (await statsDe(p)).reco.elements['reco-decouverte-courant'];
    t.ok(socle.reussites === 1 && socle.assistees === 1 && !('transfert' in socle),
      'mini-quiz du socle, bonne réponse juste après la leçon : réussite avec aide (la révision la vérifiera plus tard, sans aide)');

    // Carnet › Qualité des réussites : les mêmes nombres que le calcul sur la sauvegarde.
    await p.goto(U + '#/profil'); await p.waitForSelector('.reussites-liste li');
    const vu = await p.$$eval('.reussites-liste li', l => Object.fromEntries(l.map(li => [li.dataset.reussite, Number(li.children[1].textContent)])));
    const sauvegarde = await p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    const { bilanReussites } = R;
    const attendu = bilanReussites(sauvegarde);
    const note = net(await p.textContent('.reussites'));
    t.ok(vu.autonomes === attendu.autonomes && vu.assistees === attendu.assistees && vu.differees === attendu.differees && vu.transferts === attendu.transferts
      && attendu.assistees === 3 && attendu.differees === 1 && attendu.transferts === 1
      && note.includes('la mise en pratique doit être réussie sans aide') && note.includes('à valider avec ton formateur'),
      `Carnet › Qualité des réussites : sans aide ${vu.autonomes}, avec aide ${vu.assistees}, différées ${vu.differees}, transferts ${vu.transferts} — identique au calcul ; règles présentées comme à valider`);
    const detailAide = net(await p.textContent('.reussites-liste li[data-reussite="assistees"] .reussite-detail'));
    t.ok(detailAide.includes('indices au banc') && detailAide.includes(`la même panne dans les ${SEUILS.module.aideHeures} h qui suivent`),
      `Carnet › « Avec aide » : « ${detailAide} » (D4)`);
    t.ok(p.erreurs.length === 0, `aucune erreur dans la console${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Page à part : le Carnet de Q3 n'en voit rien.
  t.section('Q4. D2 bis (navigateur) : aide notée dès l\'indice, même sans débrief ; indices puis abandon ; guide du banc');
  {
    const { contexte, p, action, ouvrir } = await pageBanc();
    const sansIndice = async () => {
      await ouvrir('fu1-fondu');
      await action('consigner'); await action('controlerFusible', 'fu1'); await action('remplacer', 'fu1'); await action('consigner'); await action('essai');
      await p.waitForSelector('.bilan');
      return { element: (await statsDe(p)).banc.elements['fu1-fondu'], note: await p.$('.aide-recente') ? net(await p.textContent('.aide-recente')) : '' };
    };
    const oublierBanc = async () => {
      await p.evaluate(() => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); delete e.stats.banc; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); });
      await p.reload();
    };
    const NOTE = 'tu as vu les indices de cette panne il y a moins de 24 h';

    // Un indice affiché, puis le banc quitté sans réparer ni abandonner (pas de débrief), et l'app relancée : le contrôle
    // de la sauvegarde au démarrage garde l'élément à 0 essai.
    await ouvrir('fu1-fondu');
    await p.click('.bouton-indice');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.tableau-bord', { state: 'detached' });
    await p.reload();
    const quitte = (await statsDe(p)).banc?.elements?.['fu1-fondu'];
    const apresQuitte = await sansIndice();
    t.ok(quitte?.essais === 0 && quitte.reussites === 0 && recent(quitte.aide)
      && apresQuitte.element.reussites === 1 && apresQuitte.element.assistees === 1 && apresQuitte.element.aide === quitte.aide
      && !('transfert' in apresQuitte.element) && apresQuitte.note.includes(NOTE),
      `indice affiché, banc quitté sans débrief, app relancée : aide notée (${JSON.stringify(quitte)}) ; la même panne réparée sans indice juste après : « avec aide », note au rapport`);

    // Un indice, puis « Abandonner et voir la panne » : tentative aidée ratée, par le chemin de l'app.
    await oublierBanc();
    await ouvrir('fu1-fondu');
    await p.click('.bouton-indice');
    await action('abandonner'); await p.waitForSelector('.bilan');
    const abandon = (await statsDe(p)).banc.elements['fu1-fondu'];
    const apresAbandon = await sansIndice();
    t.ok(abandon.essais === 1 && abandon.reussites === 0 && recent(abandon.aide)
      && apresAbandon.element.reussites === 1 && apresAbandon.element.assistees === 1 && apresAbandon.element.aide === abandon.aide && apresAbandon.note.includes(NOTE),
      'indice affiché puis « Abandonner et voir la panne » : tentative ratée, aide notée ; la même panne réparée sans indice juste après : « avec aide », note au rapport');

    // Un indice de plus sur cette panne déjà travaillée, 23 h après l'aide précédente : ses compteurs restent, la date de
    // l'aide devient celle de ce nouvel indice (les 24 h repartent de lui, pas de l'aide précédente).
    await p.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats.banc.elements['fu1-fondu'].aide -= 23 * 3_600_000;
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.reload();
    const { aide: aideAvant, ...compteurs } = (await statsDe(p)).banc.elements['fu1-fondu'];
    await ouvrir('fu1-fondu');
    await p.click('.bouton-indice');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.tableau-bord', { state: 'detached' });
    const { aide: aideApres, ...gardes } = (await statsDe(p)).banc.elements['fu1-fondu'];
    t.ok(isDeepStrictEqual(gardes, compteurs) && isDeepStrictEqual({ ...compteurs, aide: apresAbandon.element.aide }, apresAbandon.element)
      && aideApres > aideAvant && recent(aideApres) && !recent(aideAvant),
      `indice affiché sur une panne déjà travaillée, 23 h après l'aide précédente : compteurs et révision gardés (${JSON.stringify(gardes)}), date de l'aide = ce nouvel indice (les ${SEUILS.module.aideHeures} h repartent de lui)`);

    // Le guide du banc ne compte rien (ergonomie.mjs), ses indices non plus.
    await oublierBanc();
    await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?tuto=1'); await p.waitForSelector('.tuto-carte');
    await p.click('.bouton-indice');
    const indicesGuide = await p.evaluate(async () => (await import('/js/banc.js')).interventionEnCours().indices);
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.tuto-carte', { state: 'detached' });
    t.ok(!(await statsDe(p)).banc && indicesGuide === 1,
      `guide du banc : un indice affiché (${indicesGuide} compté par le guide) n'est pas noté (aucune statistique du banc)`);
    t.ok(p.erreurs.length === 0, `Q4 : aucune erreur dans la console${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
    await contexte.close();
  }
}
