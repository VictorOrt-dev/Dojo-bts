// Sans navigateur. U20 : progression par modules (maîtrise, étoiles, déblocage, prochaine séance, à revoir) et
// migration v2 → v3 (option A). U21 : gamification (rangs par modules, XP pondérée, série protégée, objectif du jour),
// réserve de l'examen d'entraînement, nouveaux insignes.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { RACINE } from './outils.mjs';

const H = 3_600_000;
const T0 = Date.UTC(2026, 10, 2, 8);

export default async function ({ t }) {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const P = await import('../js/progression.js');
  const G = await import('../js/gamification.js');
  const { MODULES } = await import('../js/modules-donnees.js');
  const { etatParDefaut, controler } = await import('../js/sauvegarde.js');
  const { migrer } = await import('../js/storage.js');
  const { serieEnCours, badgesMerites } = await import('../js/badges.js');
  const { GENERATEURS } = await import('../js/calcul.js');
  const E = await import('../js/examen.js');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const reco = lire('data/reconnaissance.json');
  const reduire = l => l.map(e => ({ id: e.id, niveau: e.niveau, domaines: e.domaines }));
  const contenu = { reco: reduire(reco), calcul: reduire(GENERATEURS), panne: reduire(lire('data/pannes.json')) };

  const M = id => MODULES.find(m => m.id === id);
  const etat = (autres = {}) => ({ ...etatParDefaut(), ...structuredClone(autres) });
  const toutVu = (m, e = {}) => {
    const s = structuredClone(e.stats ?? {});
    for (const mode of ['reco', 'calcul']) for (const id of m[mode]) { s[mode] ??= { sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} }; s[mode].elements[id] = { essais: 1, reussites: 1 }; }
    return { ...e, stats: s };
  };
  const seances = (id, heures, score = 9, total = 10) => ({ [id]: { seances: heures.map((h, i) => ({ t: T0 + h * H, score, total, mode: i % 2 ? 'calcul' : 'reco' })) } });
  const maitriser = (id, e = {}) => ({ ...toutVu(M(id), e), modules: { ...(e.modules ?? {}), ...seances(id, [0, 30]) } });
  const statut = (e, id) => P.carte(etat(e)).find(x => x.module.id === id);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('U20. Progression par modules : maîtrise, étoiles, déblocage, prochaine séance, migration v2 → v3');

  t.ok(MODULES.length === 14 && MODULES.every(m => m.objectifs.length >= 2 && m.objectifs.every(o => o.startsWith('Je sais')) && m.competenceReferentiel === ''),
    '14 modules, chacun avec 2 à 4 objectifs « Je sais… » et un champ competenceReferentiel vide');
  const tous = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage'].flatMap(mode => MODULES.flatMap(m => m[mode].map(id => `${mode}:${id}`)));
  t.ok(new Set(tous).size === tous.length && reco.every(q => P.moduleDe('reco', q.id)) && GENERATEURS.every(g => P.moduleDe('calcul', g.id)),
    `chaque question et chaque calcul appartient à un module, et à un seul (${tous.length} éléments rattachés)`);
  t.ok(P.moduleDe('reco', 'sym-contact-no') === 'S06' && P.moduleDe('panne', 'telerupteur-couloir') === 'H02' && P.moduleDe('calcul', 'boucherot') === 'I03',
    'rattachement conforme au plan validé (S06, H02, I03)');

  const neuf = P.carte(etat());
  t.ok(neuf.find(x => x.module.id === 'S01').statut === 'ouvert' && neuf.find(x => x.module.id === 'S02').statut === 'verrouille' && neuf.every(x => x.etoiles === 0),
    'nouvel apprenti : S01 à découvrir, S02 conseillé plus tard (prérequis S01), aucune étoile');
  const s01 = M('S01');
  const partiel = { stats: { reco: { sessions: 0, meilleurScore: 0, derniereSession: null, elements: { [s01.reco[0]]: { essais: 1, reussites: 0 } } } } };
  t.ok(statut(partiel, 'S01').statut === 'en-cours' && statut(partiel, 'S01').etoiles === 1 && statut(partiel, 'S01').vus === 1, 'une question vue : en cours, une étoile');
  const unSeance = { ...toutVu(s01), modules: seances('S01', [0]) };
  t.ok(statut(unSeance, 'S01').etoiles === 2 && !statut(unSeance, 'S01').maitrise, 'tout vu et une séance réussie : deux étoiles, pas encore maîtrisé');
  t.ok(!statut({ ...toutVu(s01), modules: seances('S01', [0, 20]) }, 'S01').maitrise, 'deux séances réussies à 20 h d\'écart : pas encore maîtrisé (24 h)');
  const sansCas01 = maitriser('S01');
  t.ok(!statut(sansCas01, 'S01').maitrise && statut(sansCas01, 'S01').pratiqueRequise, 'S01 (depuis ses cas de panne) : tout vu et deux séances ne suffisent pas, un cas réussi est requis');
  const debut01 = statut(partiel, 'S01');
  const finCas01 = P.prochaineSeance(etat(sansCas01));
  t.ok(P.texteManque(debut01).endsWith(' · une mise en pratique à réussir (cas, banc, mesure ou dépannage)') && !P.texteManque(debut01, { etape: true }).includes('pratique')
    && !P.texteManque(statut(unSeance, 'S01'), { etape: true }).includes('pratique')
    && P.texteManque({ total: 0, vus: 0, seancesReussies: 0, seancesRequises: 2, pratiqueRequise: true, pratiqueReussie: false }, { etape: true }) === 'une mise en pratique à réussir (cas, banc, mesure ou dépannage)'
    && P.prochaineSeance(etat(partiel)).manque === P.texteManque(debut01, { etape: true })
    && finCas01.manque.endsWith(' · une mise en pratique à réussir (cas, banc, mesure ou dépannage)') && finCas01.href === '#/entrainement/module?m=S01',
    `accueil (D5) : la mise en pratique s'annonce une fois questions et séances faites (« ${P.prochaineSeance(etat(partiel)).manque} », puis « ${finCas01.manque} ») ; la fiche du module la dit toujours`);
  const ok01 = structuredClone(sansCas01);
  ok01.stats.panne = { sessions: 1, meilleurScore: 3, derniereSession: T0, elements: { [s01.panne[0]]: { essais: 1, reussites: 1 } } };
  t.ok(statut(ok01, 'S01').maitrise && statut(ok01, 'S01').etoiles === 3 && statut(ok01, 'S01').statut === 'maitrise', 'tout vu + deux séances réussies à 30 h d\'écart + un cas réussi : maîtrisé, trois étoiles');
  t.ok(!statut({ ...toutVu(s01), modules: seances('S01', [0, 30], 7) }, 'S01').maitrise && !statut({ ...toutVu(s01), modules: seances('S01', [0, 30], 2, 2) }, 'S01').maitrise,
    'séances à 70 %, ou de moins de 3 questions : elles ne comptent pas');
  t.ok(['S02', 'S04', 'S06'].every(id => statut(ok01, id).statut === 'ouvert') && statut(ok01, 'S03').statut === 'verrouille', 'S01 maîtrisé : S02, S04 et S06 se débloquent ; S03 attend S02');
  const s03 = maitriser('S03', ok01);
  t.ok(!statut(s03, 'S03').maitrise && statut(s03, 'S03').pratiqueRequise, 'S03 (consignation) : tout vu et deux séances ne suffisent pas, une mise en pratique est requise');
  s03.stats.panne = { sessions: 1, meilleurScore: 3, derniereSession: T0, elements: { 'vat-procedure': { essais: 1, reussites: 1 } } };
  t.ok(statut(s03, 'S03').maitrise, 'un cas de panne du module réussi : S03 maîtrisé');
  // D8 (lot 4 · 4.4) : un dépannage en 7 étapes réussi (cause prouvée, sans geste dangereux) met le module en pratique.
  const s05 = maitriser('S05');
  const avecDep = reussites => ({ ...s05, stats: { ...s05.stats, depannage: { sessions: 1, meilleurScore: reussites, derniereSession: T0, elements: { 'differentiel-heures-creuses': { essais: 1, reussites } } } } });
  const garde = controler({ ...avecDep(1), version: 4 });
  t.ok(statut(s05, 'S05').pratiqueRequise && !statut(s05, 'S05').maitrise && statut(avecDep(1), 'S05').maitrise && !statut(avecDep(0), 'S05').maitrise
    && P.moduleDe('depannage', 'differentiel-heures-creuses') === 'S05' && P.moduleDe('depannage', 'convoyeur-thermique-roulement') === 'I02'
    && garde.anomalies.length === 0 && garde.etat.stats.depannage?.elements['differentiel-heures-creuses']?.reussites === 1,
    'D8 : un dépannage réussi du module suffit à sa mise en pratique (S05), un dépannage raté non ; rattachement S05 et I02 ; stats.depannage gardées par controler()');
  t.ok(statut({ stats: { reco: { elements: { [M('I02').reco[0]]: { essais: 1, reussites: 1 } } } } }, 'I02').statut === 'en-cours'
    && statut(etat({ positionnement: { niveau: 1, score: 6, date: T0, niveaux: { reco: 1, calcul: 1, panne: 0 } } }), 'S05').statut === 'ouvert',
    'déblocage souple : un module déjà commencé reste ouvert ; le positionnement ouvre le socle');

  // À revoir
  const revoir = structuredClone(ok01);
  const maitriseLe = statut(ok01, 'S01').maitriseLe;
  for (const id of s01.reco.slice(0, 2)) revoir.stats.reco.elements[id] = { essais: 2, reussites: 1, boite: 1, revoir: maitriseLe + 5 * H };
  t.ok(statut(revoir, 'S01').statut === 'a-revoir' && P.prochaineSeance(etat(revoir)).type === 'a-revoir', 'deux erreurs de révision après la maîtrise : S01 « à revoir », et c\'est la prochaine séance');

  // Prochaine séance
  const p0 = P.prochaineSeance(etat());
  t.ok(p0.type === 'decouverte' && p0.module.id === 'S01' && p0.href === '#/entrainement/reco?m=S01', `nouvel apprenti : prochaine séance ${p0.href}`);
  t.ok(P.prochaineSeance(etat(), { revisionDue: 9 }).type === 'revision' && P.prochaineSeance(etat(partiel)).type === 'en-cours', 'révision qui déborde (9 erreurs) avant une découverte ; un module en cours avant un nouveau');
  // Grand débutant (porteur, 2026-12-16) : la séance proposée suit l'ordre du parcours, prérequis faits ; un module commencé
  // hors parcours (S05, par un dépannage) n'est jamais verrouillé, mais il n'est pas proposé. Les autres profils : inchangé.
  const horsParcours = { stats: { depannage: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { 'differentiel-heures-creuses': { essais: 1, reussites: 1 } } } } };
  const s05h = statut(horsParcours, 'S05');
  const pDeb = P.prochaineSeance(etat({ ...horsParcours, profil: 'debutant' }));
  const pAutre = P.prochaineSeance(etat({ ...horsParcours, profil: 'formation' }));
  t.ok(s05h.statut === 'en-cours' && s05h.ouvert && !s05h.prerequisFaits && statut(horsParcours, 'S01').prerequisFaits
    && pDeb.type === 'decouverte' && pDeb.module.id === 'S01' && pAutre.type === 'en-cours' && pAutre.module.id === 'S05'
    && P.prochaineSeance(etat({ ...partiel, profil: 'debutant' })).module.id === 'S01'
    && P.prochaineSeance(etat({ ...horsParcours, profil: 'debutant', positionnement: { niveau: 2, score: 10, date: T0, niveaux: { reco: 2, calcul: 2, panne: 2 } } })).module.id === 'S05',
    `grand débutant : S05 commencé hors parcours reste ouvert, mais la séance proposée suit le parcours (${pDeb.module.id}) ; autre profil : ${pAutre.module.id}, inchangé ; placé par le positionnement : proposé`);
  t.ok(P.lienSeance(etat(toutVu(s01, { modules: seances('S01', [0]) })), s01) === '#/entrainement/calcul?m=S01', 'tout vu : les séances alternent questions et calculs');
  const ordre = P.ordreDecouverte();
  t.ok(ordre[0] === 'S01' && MODULES.every(m => m.prerequis.every(p => ordre.indexOf(p) < ordre.indexOf(m.id))) && !P.ordreDecouverte(['socle', 'habitat']).some(id => id.startsWith('I')),
    `ordre de découverte cohérent avec les prérequis (${ordre.join(' → ')}) ; parcours Habitat seul : aucun module Industrie`);
  t.ok(isDeepStrictEqual(P.parcoursSuivis(etat()), ['socle', 'habitat', 'industrie']) && isDeepStrictEqual(P.parcoursSuivis(etat({ parcoursChoisi: 'industrie' })), ['socle', 'industrie']),
    'parcours suivis : les deux par défaut, ou un seul au choix');

  // Migration v2 → v3 (option A)
  const ancien = etat({ ...toutVu(s01), acquisAncienneRegle: { reco: [1], calcul: [1], casNiveaux: [], cas: [], banc: false } });
  const mods = P.migrerModules(ancien, contenu, T0);
  t.ok(mods.S01?.acquis === 'anterieur' && Object.keys(mods).length === 1, 'migration A : S01 tout vu et ses niveaux validés → « maîtrisé (acquis antérieur) », rien d\'autre');
  const apres = etat({ ...ancien, modules: mods });
  t.ok(statut(apres, 'S01').maitrise && statut(apres, 'S01').ancien && P.texteManque(statut(apres, 'S01')) === 'Maîtrisé (acquis antérieur).', 'après migration : S01 maîtrisé, marqué acquis antérieur');
  t.ok(isDeepStrictEqual(P.migrerModules(apres, contenu, T0 + H), mods) && isDeepStrictEqual(apres.stats, ancien.stats), 'migration idempotente, réponses intactes');
  t.ok(!P.migrerModules(etat(toutVu(s01)), contenu).S01, 'tout vu mais niveaux non validés : S01 reste en cours (aucune maîtrise offerte)');
  t.ok(migrer({ version: 2, profil: 'formation' }).etat.migrationModules === true && migrer({ version: 3, profil: 'formation' }).etat.migrationModules === false && migrer({ version: 2 }).etat.version === 4,
    'storage.migrer : une sauvegarde v2 est marquée « à convertir », une v3 non ; la version passe à 4');
  const v3 = migrer({ version: 3, profil: 'formation', xp: 42, stats: { panne: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { 'vat-procedure': { essais: 1, reussites: 1 } } } } });
  t.ok(v3.anomalies.length === 0 && v3.etat.version === 4 && v3.etat.xp === 42 && v3.etat.stats.panne.elements['vat-procedure'].reussites === 1 && !v3.etat.stats.depannage,
    'migration v3 → v4 (lot 4 · 4.4) : rien à convertir, XP et suivi gardés, aucun suivi du dépannage inventé');
  const refus = d => controler({ version: 3, ...d }).anomalies.length > 0;
  t.ok(refus({ modules: { X99: { seances: [] } } }) && refus({ modules: { S01: { seances: [{ t: T0, score: 11, total: 10 }] } } }) && refus({ parcoursChoisi: 'tertiaire' })
    && refus({ objectif: { quotidien: 9 } }) && refus({ jokers: ['2026-02-30'] }) && !refus({ modules: { S01: { seances: [{ t: T0, score: 8, total: 10, mode: 'reco' }], acquis: 'anterieur', depuis: T0 } }, parcoursChoisi: 'habitat', objectif: { quotidien: 3, atteints: ['2026-11-30'] }, jokers: ['2026-11-29'], quotidien: { jour: '2026-12-01', seances: 2 } }),
    'sauvegarde v3 contrôlée : module inconnu, score > total, parcours inconnu, objectif hors bornes, date impossible refusés ; une v3 conforme passe');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('U21. Gamification : rangs par modules, XP pondérée, série protégée, objectif du jour, examen, insignes');

  t.ok(G.rangPour(0).nom === 'Apprenti' && G.rangPour(2).nom === 'Compagnon' && G.rangPour(4).reste === 1 && G.rangPour(14).nom === 'Expert' && G.rangPour(14).suivant === null,
    'rangs gagnés par modules maîtrisés : Apprenti (0), Compagnon (2), … Expert (14) ; plus achetables avec de l\'XP');
  t.ok(G.xpPondere(10, undefined) === 15 && G.xpPondere(10, { essais: 3, reussites: 2, boite: 3, revoir: 0 }) === 10
    && G.xpPondere(10, { essais: 5, reussites: 5, recents: '01111' }) === 5 && G.xpPondere(10, { essais: 2, reussites: 1, recents: '10' }) === 10,
    'XP pondérée : découverte × 1,5 ; notion déjà acquise × 0,5 ; sinon × 1, révision comprise (corriger une erreur : 0 XP, suite journal)');
  t.ok(G.jokerAAppliquer(['2026-12-01'], [], '2026-12-03') === '2026-12-02' && G.jokerAAppliquer(['2026-12-01'], ['2026-11-29'], '2026-12-03') === null
    && G.jokerAAppliquer(['2026-12-02'], [], '2026-12-03') === null && G.jokerAAppliquer(['2026-11-30'], [], '2026-12-03') === null,
    'joker : couvre hier si la série ne casse que d\'un jour, un seul par 7 jours, jamais pour deux jours manqués');
  t.ok(serieEnCours(G.joursDeSerie({ activite: { jours: ['2026-11-30', '2026-12-01', '2026-12-03'] }, jokers: ['2026-12-02'] }), '2026-12-03') === 4, 'série protégée : 4 jours avec le joker du 2 décembre');
  const o = G.compterSeance({ objectif: { quotidien: 2 }, quotidien: { jour: '2026-12-03', seances: 1 } }, '2026-12-03');
  t.ok(o.vientDAtteindre && o.quotidien.seances === 2 && !G.compterSeance({ objectif: { quotidien: 2 }, quotidien: { jour: '2026-12-02', seances: 5 } }, '2026-12-03').vientDAtteindre
    && G.objectifDuJour({ objectif: { quotidien: 3 }, quotidien: { jour: '2026-12-02', seances: 3 } }, '2026-12-03').fait === 0,
    'objectif du jour : atteint à la 2e séance, remis à zéro chaque jour');
  const reserveNeuve = E.reserveExamen(etat(), reco, GENERATEURS);
  const engage = etat(maitriser('I02', maitriser('I01', maitriser('S06'))));
  const reserve = E.reserveExamen(engage, reco, GENERATEURS);
  t.ok(reserveNeuve.modules === 0 && reserveNeuve.questions.length === reco.length && reserve.modules >= 3
    && reserve.questions.every(q => ['S06', 'I01', 'I02'].includes(P.moduleDe('reco', q.id))) && reserve.questions.length + reserve.generateurs.length >= 15,
    `examen d'entraînement : pioche dans les modules en cours ou maîtrisés (${reserve.modules} modules, ${reserve.questions.length + reserve.generateurs.length} éléments), tout le contenu sinon`);
  const insignes = badgesMerites(etat(ok01));
  t.ok(insignes.includes('premier-module') && !insignes.includes('socle-complet') && badgesMerites(etat({ objectif: { quotidien: 2, atteints: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'] } })).includes('objectif-tenu'),
    'nouveaux insignes : « Premier module », « Objectif tenu » (5 jours) ; « Socle solide » demande les 7 modules du socle');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('U22. Banc « tableau d\'un logement » : la logique de diagnostic, sans interface (solveur + banc-logement.js)');
  const { tension, resistance } = await import('../js/circuit.js');
  const L = await import('../js/banc-logement.js');
  const banc = lire('data/banc-tableau-logement.json');
  const fermes = e => banc.elements.filter(el => !e.ouverts.has(el.id) && (!el.commande || (el.commande === 'q1' && !e.consigne)
    || (el.commande === 'relais' && !e.relais) || (el.commande === 'tl' && e.tl) || L.commande(el.commande, e)))
    .map(el => (e.modifies.has(el.id) ? { ...el, R: e.modifies.get(el.id) } : el));
  const depart = p => ({ ouverts: new Set(p?.ouvre ?? []), modifies: new Map(Object.entries(p?.resistances ?? {})), relais: !!p?.relaisDeclenche, consigne: false, tl: false, marche: false, resolu: false });
  const ctx = e => ({ etat: e, lire: (a, b, mode, x = e) => tension(banc, fermes(x), a, b, mode) });
  const V = (e, a, b) => Math.round(tension(banc, fermes(e), a, b).valeur);
  const panne = id => banc.pannes.find(p => p.id === id);

  const sain = depart();
  t.ok(L.essai(ctx(sain)).texte.includes('fonctionne') && sain.resolu && V(sain, 'r', 'hn') > 225 && V(sain, 'pp', 'pn') > 220,
    'installation saine : le séjour s\'allume, le radiateur chauffe (227 V à la prise : 4,3 A dans 0,6 Ω de câble), essai réussi');
  const p1 = depart(panne('interrupteur-hs')); L.essai(ctx(p1));
  t.ok(!p1.resolu && V(p1, 's', 'hn') === 230 && V(p1, 'r', 'hn') === 0 && L.recepteurs(ctx(p1)).radiateur,
    'interrupteur hors service : 230 V à son arrivée, 0 V au retour lampe, interrupteur basculé ; le radiateur chauffe');
  const p2 = depart(panne('neutre-prise'));
  t.ok(V(p2, 'pp', 'pn') === 0 && V(p2, 'pp', 'pt') === 230 && V(p2, 'pn', 'pt') === 230 && !L.recepteurs(ctx(p2)).radiateur,
    'neutre desserré : 0 V entre phase et neutre, mais 230 V entre neutre et terre (le neutre coupé est au potentiel de la phase)');
  const p3 = depart(panne('radiateur-isolement'));
  t.ok(p3.relais && L.essai(ctx(p3)).texte.includes('déclenché'), 'défaut d\'isolement : différentiel déclenché, rien ne fonctionne');
  p3.relais = false;
  t.ok(L.apresRearmer(p3)?.includes('redéclenche') && p3.relais, 'réarmé : il redéclenche aussitôt, le défaut est toujours là');
  p3.consigne = true;
  const fuite = resistance(banc, fermes(p3), 'pp', 'pt');
  t.ok(Math.abs(fuite - 2300) < 5 && resistance(banc, fermes(sain), 'pp', 'pt') === Infinity, `consigné : ${Math.round(fuite)} Ω entre phase et terre à la prise (OL sur une installation saine)`);
  p3.modifies.delete('fuite'); p3.consigne = false; p3.relais = false;
  t.ok(L.apresRearmer(p3) === null && !p3.relais && (L.essai(ctx(p3)), p3.resolu), 'radiateur remplacé : le différentiel tient, lumière et chauffage fonctionnent');
  t.ok(banc.pannes.every(p => p.relecture) && L.voyants(ctx(sain)).every(v => v.libelle && v.valeur && ['ok', 'neutre', 'alerte'].includes(v.etat)),
    'les 3 pannes sont balisées « en relecture » ; les voyants sont des données (aucun HTML dans la logique)');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('U23. Mode Schéma électrique : catalogue des 24 appareils et séances générées');
  const { APPAREILS } = await import('../js/schema-donnees.js');
  const S = await import('../js/schema.js');
  const roles = Object.fromEntries(reco.map(q => [q.id, q.role]));
  const existe = f => !f || fs.existsSync(path.join(RACINE, f));
  t.ok(APPAREILS.length === 24 && APPAREILS.every(a => existe(a.symbole) && existe(a.materiel) && MODULES.some(m => m.id === a.module) && S.fonctionDe(a, roles).length > 20),
    'catalogue : 24 appareils, images présentes, module existant, une fonction chacun (reprise d\'une question ou nouvelle, en relecture)');
  const tirages = Array.from({ length: 40 }, () => S.genererSeance(APPAREILS, roles));
  const ok = tirages.every(se => se.length === 10 && new Set(se.map(q => q.id)).size === 10 && se.every(q => q.choix.length === 4
    && q.choix.filter(c => c.valeur === q.bonne).length === 1 && new Set(q.choix.map(c => c.valeur)).size === 4));
  t.ok(ok, '40 séances : 10 questions distinctes, 4 propositions distinctes dont une seule bonne');
  const jumeaux = tirages.flat().filter(q => q.type.startsWith('symbole')).every(q => q.choix.every(c => c.valeur === q.bonne || APPAREILS.find(a => a.id === c.valeur).symbole !== q.appareil.symbole));
  t.ok(jumeaux && new Set(tirages.flat().map(q => q.type)).size === 4, 'les 4 types de questions apparaissent ; jamais deux appareils au même symbole (voyant / lampe) l\'un contre l\'autre');
  t.ok(tirages.flat().filter(q => q.type === 'symbole-aspect').every(q => q.choix.every(c => existe(c.image))) && !S.typesPossibles(APPAREILS.find(a => a.id === 'telerupteur')).some(t => t.startsWith('symbole')),
    'symbole → aspect : 4 images au choix ; télérupteur sans symbole (à fournir par le formateur) : aucune question sur son symbole');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('U24. Contenu ajouté à un module (D6) : une maîtrise acquise avant l\'ajout reste, rien ne se reverrouille');
  // Apprenant qui a tout fait sur les modules d'avant l'ajout du 2026-12-11 (instantané de tests/maitrise) : questions
  // vues, deux séances réussies espacées, première mise en pratique réussie, à partir de `debut`.
  const { MODULES: AVANT } = await import('./maitrise/modules-figes.js');
  const { AJOUTS_MODULES } = await import('../js/ajouts-modules.js');
  const horsModule = AJOUTS_MODULES.flatMap(a => P.MODES_MODULE.flatMap(mode => (a[mode] ?? []).filter(id => !M(a.module)?.[mode].includes(id)).map(id => `${a.module} ${mode}:${id}`)));
  t.ok(AJOUTS_MODULES.length >= 4 && AJOUTS_MODULES.every(a => /^\d{4}-\d{2}-\d{2}$/.test(a.le) && Number.isFinite(Date.parse(a.le))) && horsModule.length === 0,
    `ajouts-modules.js : ${AJOUTS_MODULES.length} ajouts datés (AAAA-MM-JJ), chaque identifiant présent dans son module${horsModule.length ? ` — absents : ${horsModule.join(', ')}` : ''}`);
  const surContenuAvant = (debut, sauf = []) => {
    const e = { stats: {}, modules: {} };
    const mettre = (mode, id) => { ((e.stats[mode] ??= { sessions: 1, meilleurScore: 9, derniereSession: debut, elements: {} }).elements)[id] = { essais: 1, reussites: 1, recents: '1' }; };
    for (const m of AVANT.filter(x => !sauf.includes(x.id))) {
      for (const mode of ['reco', 'calcul']) for (const id of m[mode]) mettre(mode, id);
      const pratique = ['panne', 'banc', 'isolement'].find(mode => m[mode].length);
      if (pratique) mettre(pratique, m[pratique][0]);
      e.modules[m.id] = { seances: [{ t: debut, score: 9, total: 10, mode: 'reco' }, { t: debut + 25 * H, score: 9, total: 10, mode: 'calcul' }] };
    }
    return e;
  };
  // Première ouverture de la version qui apporte les ajouts (contenu.js › assurerMigration).
  const ouvrir = e => { const x = etat(e); return { ...x, modules: P.appliquerAjouts(x), ajoutsModules: AJOUTS_MODULES.length }; };
  const converti = ouvrir(surContenuAvant(T0));
  const ajoutAvant = P.carte(converti);
  const s03Ajout = ajoutAvant.find(x => x.module.id === 'S03');
  t.ok(ajoutAvant.every(x => x.statut === 'maitrise') && s03Ajout.vus === 4 && s03Ajout.total === 8 && s03Ajout.maitriseLe === T0 + 25 * H
    && P.texteManque(s03Ajout) === 'Maîtrisé (acquis antérieur). 4 questions nouvelles à découvrir.'
    && P.texteManque(ajoutAvant.find(x => x.module.id === 'H02')) === 'Maîtrisé (acquis antérieur). 3 questions nouvelles à découvrir.',
    `maîtrisés avant l'ajout : les 14 modules restent maîtrisés (${ajoutAvant.filter(x => x.statut !== 'maitrise').map(x => `${x.module.id} ${x.statut}`).join(', ') || 'aucun écart'}) ; S03 « ${P.texteManque(s03Ajout)} » (${s03Ajout.vus}/${s03Ajout.total}), daté de sa 2e séance`);
  // H03 n'avait aucune mise en pratique : ses premiers cas (ajout) ne la rendent pas exigible pour la maîtrise d'avant.
  const h03 = ajoutAvant.find(x => x.module.id === 'H03');
  const casH03 = AJOUTS_MODULES.find(a => a.module === 'H03')?.panne ?? [];
  t.ok(AVANT.find(x => x.id === 'H03').panne.length === 0 && casH03.length === 2 && casH03.every(id => M('H03').panne.includes(id))
    && converti.modules.H03.acquis === 'anterieur' && h03.statut === 'maitrise' && P.texteManque(h03) === 'Maîtrisé (acquis antérieur). 1 question nouvelle à découvrir.',
    `premiers cas ajoutés à un module sans pratique : H03 reste maîtrisé (${h03.statut}), « ${P.texteManque(h03)} » ; les cas ne sont pas « à découvrir »`);
  // I03 et I04 au seuil V1 (2026-12-24) : 8 et 3 questions de plus, un module déjà maîtrisé le reste.
  const [i03, i04] = ['I03', 'I04'].map(id => ajoutAvant.find(x => x.module.id === id));
  t.ok(i03.statut === 'maitrise' && i03.vus === 10 && i03.total === 18 && P.texteManque(i03) === 'Maîtrisé (acquis antérieur). 8 questions nouvelles à découvrir.'
    && i04.statut === 'maitrise' && i04.vus === 9 && i04.total === 12 && P.texteManque(i04) === 'Maîtrisé (acquis antérieur). 3 questions nouvelles à découvrir.',
    `I03 et I04 maîtrisés avant l'ajout le restent : I03 « ${P.texteManque(i03)} » (${i03.vus}/${i03.total}), I04 « ${P.texteManque(i04)} » (${i04.vus}/${i04.total})`);
  // Renvois (I01, I02) : de simples liens vers des mesures de S07, qui comptent toujours dans S07 et nulle part ailleurs.
  const renvois = MODULES.flatMap(m => (m.renvois ?? []).map(id => ({ module: m.id, id })));
  t.ok(isDeepStrictEqual([...new Set(renvois.map(r => r.module))], ['I01', 'I02']) && renvois.length === 4
    && renvois.every(r => P.moduleDe('isolement', r.id) === 'S07' && !M(r.module).isolement.includes(r.id)),
    `renvois vers les mesures d'isolement : ${renvois.map(r => `${r.module} → ${r.id}`).join(', ')}, toutes rattachées à S07 seul`);
  const sansS07 = P.carte(ouvrir(surContenuAvant(T0, ['S07', 'I04']))).filter(x => ['S07', 'I04'].includes(x.module.id)).map(x => x.statut);
  t.ok(isDeepStrictEqual(sansS07, ['ouvert', 'ouvert']), `aucun module ne se reverrouille : S07 (après S03 et S05) et I04 (après S03), pas encore commencés, restent ouverts (${sansS07.join(', ')})`);
  const dejaPris = etat({ ...surContenuAvant(T0), ajoutsModules: AJOUTS_MODULES.length });
  const ajoutApres = P.carte(dejaPris).filter(x => ['S03', 'S04', 'S05', 'H02'].includes(x.module.id)).map(x => x.statut);
  t.ok(isDeepStrictEqual(P.appliquerAjouts(dejaPris), dejaPris.modules) && isDeepStrictEqual(ajoutApres, ['en-cours', 'en-cours', 'en-cours', 'en-cours']),
    `ajouts déjà pris en compte : rien n'est réenregistré, S03, S04, S05 et H02 demandent tout leur contenu actuel (${ajoutApres.join(', ')})`);
  const avecCritique = surContenuAvant(T0);
  avecCritique.stats.reco.elements['reco-cadenas-pancarte'].critique = T0 + H;   // erreur de sécurité avant la maîtrise (D2)
  const critiqueS03 = P.carte(ouvrir(avecCritique)).find(x => x.module.id === 'S03');
  t.ok(critiqueS03.statut === 'en-cours' && critiqueS03.critiques.length === 1,
    `sécurité non compensable (D2) : une erreur critique d'avant la maîtrise empêche aussi la maîtrise d'avant l'ajout (S03 ${critiqueS03.statut})`);
  // Revue de la PR #24 : ce qui est fait après l'ajout (ici la mise en pratique) ne complète pas le contenu d'avant.
  const sansPratique = surContenuAvant(T0);
  const panneS03 = AVANT.find(x => x.id === 'S03').panne[0];
  delete sansPratique.stats.panne.elements[panneS03];
  const pratiqueApres = ouvrir(sansPratique);
  pratiqueApres.stats.panne.elements[panneS03] = { essais: 1, reussites: 1, recents: '1' };
  const s03Pratique = P.carte(pratiqueApres).find(x => x.module.id === 'S03');
  t.ok(pratiqueApres.modules.S03.acquis === undefined && s03Pratique.statut === 'en-cours' && s03Pratique.vus === 4,
    `mise en pratique réussie après l'ajout : S03 n'était pas maîtrisé avant, il demande ses nouvelles questions (${s03Pratique.statut}, ${s03Pratique.vus}/${s03Pratique.total})`);
  // Revue de la PR #24 : la maîtrise enregistrée ne dépend plus du journal des séances (60 au plus, les plus anciennes évincées).
  const evince = structuredClone(converti);
  evince.modules.S03.seances = [];
  const s03Evince = P.carte(evince).find(x => x.module.id === 'S03');
  t.ok(s03Evince.statut === 'maitrise' && s03Evince.maitriseLe === T0 + 25 * H,
    `séances d'avant l'ajout évincées du journal : S03 reste maîtrisé depuis sa 2e séance (${s03Evince.statut})`);
  const decouverte = structuredClone(converti);
  const [nouvelle, ...autres] = AJOUTS_MODULES.find(a => a.module === 'S03').reco;
  decouverte.stats.reco.elements[nouvelle] = { essais: 1, reussites: 1, recents: '1' };
  const uneVue = P.texteManque(P.carte(decouverte).find(x => x.module.id === 'S03'));
  for (const id of autres) decouverte.stats.reco.elements[id] = { essais: 1, reussites: 0, recents: '0' };
  const toutesVues = P.texteManque(P.carte(decouverte).find(x => x.module.id === 'S03'));
  t.ok(uneVue === 'Maîtrisé (acquis antérieur). 3 questions nouvelles à découvrir.' && toutesVues === 'Maîtrisé.',
    `découverte des nouvelles questions de S03 : « ${uneVue} », puis toutes vues : « ${toutesVues} »`);
  const contenuEntier = surContenuAvant(T0);
  for (const a of AJOUTS_MODULES) for (const mode of P.MODES_MODULE) for (const id of a[mode] ?? []) (contenuEntier.stats[mode] ??= { elements: {} }).elements[id] = { essais: 1, reussites: 1, recents: '1' };
  t.ok(isDeepStrictEqual(P.appliquerAjouts(etat(contenuEntier)), contenuEntier.modules),
    'contenu actuel déjà maîtrisé en entier à l\'ouverture : rien n\'est enregistré comme acquis antérieur');
  const controle = v => controler({ ...etatParDefaut(), ajoutsModules: v });
  t.ok(etatParDefaut().ajoutsModules === 0 && controle(4).etat.ajoutsModules === 4 && controle(4).anomalies.length === 0
    && [-1, 1.5, '4'].every(v => controle(v).etat.ajoutsModules === 0 && controle(v).anomalies.length === 1),
    'sauvegarde : ajoutsModules vaut 0 par défaut, un entier positif est gardé, -1, 1,5 ou « 4 » sont refusés et signalés');
  // Branchement : assurerMigration (accueil, carte) applique les ajouts une seule fois, sur la sauvegarde en mémoire.
  const stockage = await import('../js/storage.js');
  const { assurerMigration } = await import('../js/contenu.js');
  stockage.modifier(e => { Object.assign(e, etat(surContenuAvant(T0))); });
  await assurerMigration();
  const branche = structuredClone(stockage.lire());
  const brancheS03 = P.carte(branche).find(x => x.module.id === 'S03');
  stockage.modifier(e => { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, etatParDefaut()); });
  t.ok(branche.ajoutsModules === AJOUTS_MODULES.length && branche.modules.S03.acquis === 'anterieur' && brancheS03.statut === 'maitrise',
    `assurerMigration : ajouts pris en compte (${branche.ajoutsModules}/${AJOUTS_MODULES.length}), S03 ${brancheS03.statut}`);
}
