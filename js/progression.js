// Progression par modules (phase 3) : maîtrise, étoiles, états, déblocage, prochaine séance, migration des acquis.
// Logique pure : elle reçoit l'état sauvegardé et renvoie des objets ; aucune interface, aucun stockage. Vérifiée par
// tests/unitaires.mjs (U20) et par la vérification de types (npm run types).
//
// Maîtrise d'un module (seuils.js › module) :
//   1. tout son contenu de questions rapides (reconnaissance + calculs) vu au moins une fois ;
//   2. au moins 80 % sur 2 séances du module, espacées d'au moins 24 h ;
//   3. au moins un cas de panne, une panne de banc ou une mesure d'isolement du module réussi SANS AIDE, s'il en a
//      (lot 2 · étape 2.3, reussites.js : une réussite avec indices ne suffit pas ; les réussites enregistrées avant
//      l'étape 2.3 comptent comme autonomes).
// Un module maîtrisé repasse « à revoir » quand ses révisions espacées échouent (2 erreurs après la maîtrise).
//
// Sécurité non compensable (lot 2 · étape 2.2, securite.js) : une erreur critique en attente sur un exercice du module
// (erreur de sécurité pas encore rattrapée par une réussite de ce même exercice) :
//   - survenue avant la maîtrise : empêche la maîtrise, quels que soient les autres résultats ;
//   - survenue après la maîtrise (ou sur un acquis antérieur) : le module repasse « à revoir ». La maîtrise reste
//     acquise : ni rang, ni insigne, ni XP ne sont retirés.

import { MODULES } from './modules-donnees.js';
import { SEUILS } from './seuils.js';
import { seancesEspacees, etatNiveau, etatCas, etatBanc, quand } from './validation.js';
import { statutDe } from './statuts.js';
import { reussiSeul } from './reussites.js';
import { AJOUTS_MODULES } from './ajouts-modules.js';

/** @typedef {typeof MODULES[number]} Module */
/** @typedef {'verrouille' | 'ouvert' | 'en-cours' | 'maitrise' | 'a-revoir'} Statut */
/** @typedef {{ mode: typeof MODES_MODULE[number] | 'logique', id: string, t: number }} Critique */
/**
 * @typedef {{ module: Module, vus: number, total: number, seancesReussies: number, seancesRequises: number,
 *   pratiqueRequise: boolean, pratiqueReussie: boolean, maitrise: boolean, maitriseLe: number | null, ancien: boolean,
 *   aRevoir: boolean, etoiles: number, ouvert: boolean, prerequisFaits: boolean, statut: Statut, prochaineLe: number | null,
 *   confirme: boolean, aValider: number, critiques: Critique[], bloqueSecurite: boolean, pratiqueAssistee: boolean,
 *   aDecouvrir: number }} EtatModule
 */

const H = 3_600_000;
const RAPIDES = /** @type {const} */ (['reco', 'calcul']);
// D8 (docs/decisions.md) : un dépannage en 7 étapes réussi est une mise en pratique, comme un cas, une panne ou une mesure.
const PRATIQUE = /** @type {const} */ (['panne', 'banc', 'isolement', 'depannage']);
export const MODES_MODULE = /** @type {const} */ (['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage']);

export const moduleParId = id => MODULES.find(m => m.id === id) ?? null;

// Module auquel appartient un élément (identifiant de question, de calcul, de cas, de panne de banc ou de mesure).
/** @type {Map<string, string>} */
const INDEX = new Map(MODULES.flatMap(m => MODES_MODULE.flatMap(mode => m[mode].map(id => /** @type {[string, string]} */ ([`${mode}:${id}`, m.id])))));
export const moduleDe = (mode, id) => INDEX.get(`${mode}:${id}`) ?? null;

const element = (etat, mode, id) => etat.stats?.[mode]?.elements?.[id];
const vu = (etat, mode, id) => element(etat, mode, id)?.essais > 0;
const reussi = (etat, mode, id) => element(etat, mode, id)?.reussites > 0;

/** Clés de statut de tout le contenu d'un module : ses objectifs (module:S01) et chacun de ses éléments. */
export const contenusModule = m => [`module:${m.id}`, ...MODES_MODULE.flatMap(mode => m[mode].map(id => `${mode}:${id}`))];

/** « Maîtrisé · confirmé » ou « Maîtrisé · provisoire » (null si le module n'est pas maîtrisé). @param {EtatModule} e */
export const libelleMaitrise = e => (!e.maitrise ? null : e.confirme ? 'Maîtrisé · confirmé' : 'Maîtrisé · provisoire');

/** Modules maîtrisés et confirmés, pour les rangs et les insignes. */
export function comptesMaitrise(etat) {
  const etats = carte(etat);
  return { maitrises: etats.filter(e => e.maitrise).length, confirmes: etats.filter(e => e.confirme).length };
}

/** Questions rapides d'un module (ce qui est tiré dans ses séances). */
export const questionsRapides = m => RAPIDES.flatMap(mode => m[mode].map(id => ({ mode, id })));

// D6 : contenu ajouté à un module (ajouts-modules.js : questions, cas, pannes, mesures), sous la forme « mode:id ».
const ajoutesDe = (m, ajouts = AJOUTS_MODULES) => new Set(ajouts.filter(a => a.module === m.id)
  .flatMap(a => MODES_MODULE.flatMap(mode => (a[mode] ?? []).map(id => `${mode}:${id}`))));

/**
 * État détaillé d'un module, sans le déblocage (voir carte()).
 * @param {any} etat @param {Module} m
 */
export function etatModule(etat, m) {
  const S = SEUILS.module;
  const rapides = questionsRapides(m);
  const vus = rapides.filter(q => vu(etat, q.mode, q.id)).length;
  const suivi = etat.modules?.[m.id] ?? {};
  const reussies = (suivi.seances ?? []).filter(s => s.total >= S.seanceMin && s.score / s.total >= S.taux).map(s => s.t);
  const comptees = seancesEspacees(reussies, S.ecartHeures);
  const pratiqueRequise = PRATIQUE.some(mode => m[mode].length > 0);
  const pratiqueReussie = PRATIQUE.some(mode => m[mode].some(id => reussiSeul(element(etat, mode, id))));
  // Mise en pratique réussie, mais seulement avec de l'aide (indices) : elle ne compte pas encore pour la maîtrise.
  const pratiqueAssistee = !pratiqueReussie && PRATIQUE.some(mode => m[mode].some(id => reussi(etat, mode, id)));
  const ancien = suivi.acquis === 'anterieur';
  const criteres = vus === rapides.length && (rapides.length === 0 || comptees.length >= S.seances) && (!pratiqueRequise || pratiqueReussie)
    && (rapides.length > 0 || pratiqueReussie);
  // Erreurs critiques en attente (securite.js), les plus anciennes d'abord.
  // Logique câblée : notée dans les statistiques du mode Schéma électrique, hors critères de maîtrise.
  const critiques = [...MODES_MODULE.flatMap(mode => m[mode].map(id => ({ mode, id, t: element(etat, mode, id)?.critique }))),
    ...(m.logique ?? []).map(id => ({ mode: /** @type {const} */ ('logique'), id, t: element(etat, 'schema', id)?.critique }))]
    .filter(c => Number.isFinite(c.t)).sort((a, b) => a.t - b.t);
  const dateCriteres = criteres && comptees.length >= S.seances ? comptees[S.seances - 1] : null;
  // Une erreur critique antérieure à la date où les critères sont remplis (ou sans date de maîtrise) l'empêche.
  const nouveau = criteres && !critiques.some(c => dateCriteres === null || c.t <= dateCriteres);
  const maitrise = ancien || nouveau;
  const maitriseLe = !maitrise ? null : nouveau && comptees.length >= S.seances ? comptees[S.seances - 1] : suivi.depuis ?? null;
  // À revoir : des erreurs de révision sur ce module après la date de maîtrise, ou une erreur critique en attente
  // (pour un module maîtrisé, elle est forcément postérieure à la maîtrise, ou porte sur un acquis antérieur).
  const erreursApres = maitriseLe === null ? 0 : MODES_MODULE.flatMap(mode => m[mode].map(id => element(etat, mode, id)))
    .filter(e => e?.boite === 1 && e.revoir >= maitriseLe).length;
  const aRevoir = maitrise && (erreursApres >= S.erreursARevoir || critiques.length > 0);
  const commence = vus > 0 || PRATIQUE.some(mode => m[mode].some(id => vu(etat, mode, id))) || (suivi.seances?.length ?? 0) > 0;
  const etoiles = maitrise ? 3 : vus === rapides.length && rapides.length > 0 && comptees.length >= 1 ? 2 : commence ? 1 : 0;
  // Fiabilité (lot 1) : les critères ci-dessus décident de la maîtrise ; elle n'est « confirmée » que si tout le contenu
  // du module (objectifs compris) est validé sur les deux dimensions, pédagogique et technique (data/statuts.json).
  const aValider = contenusModule(m).filter(k => !statutDe(k).valide).length;
  // D6 : questions ajoutées au module (ajouts-modules.js) pas encore vues (texteManque les annonce une fois maîtrisé).
  const ajoutes = ajoutesDe(m);
  const aDecouvrir = rapides.filter(q => ajoutes.has(`${q.mode}:${q.id}`) && !vu(etat, q.mode, q.id)).length;
  return {
    module: m, vus, total: rapides.length, seancesReussies: Math.min(comptees.length, S.seances), seancesRequises: S.seances,
    pratiqueRequise, pratiqueReussie, maitrise, maitriseLe, ancien: ancien && !nouveau, aRevoir, etoiles,
    ouvert: true, prerequisFaits: true, statut: /** @type {Statut} */ (aRevoir ? 'a-revoir' : maitrise ? 'maitrise' : commence ? 'en-cours' : 'ouvert'),
    prochaineLe: comptees.length && comptees.length < S.seances ? comptees.at(-1) + S.ecartHeures * H : null,
    confirme: maitrise && aValider === 0, aValider,
    critiques, bloqueSecurite: criteres && !maitrise, pratiqueAssistee, aDecouvrir
  };
}

// Parcours suivis : « les deux » par défaut (sauvegarde existante ou nouvelle).
export const parcoursSuivis = etat => etat.parcoursChoisi === 'habitat' ? ['socle', 'habitat']
  : etat.parcoursChoisi === 'industrie' ? ['socle', 'industrie'] : ['socle', 'habitat', 'industrie'];

/**
 * Carte des modules : l'état de chacun, avec le déblocage. Un module est ouvert si ses prérequis sont maîtrisés,
 * s'il a déjà été commencé, ou si le test de positionnement l'a placé au-dessus. Le verrou est souple : l'écran le
 * montre, mais on peut toujours entrer (« Conseillé après… »).
 * @param {any} etat @returns {EtatModule[]}
 */
export function carte(etat) {
  const etats = new Map(MODULES.map(m => [m.id, etatModule(etat, m)]));
  const niveauTest = etat.positionnement?.niveau ?? 0;
  for (const e of etats.values()) {
    const prerequisOk = e.module.prerequis.every(p => etats.get(p)?.maitrise);
    const place = niveauTest >= 2 || (niveauTest >= 1 && e.module.parcours === 'socle');
    e.prerequisFaits = prerequisOk || place;
    e.ouvert = prerequisOk || e.statut !== 'ouvert' || place;
    if (!e.ouvert) e.statut = 'verrouille';
  }
  return MODULES.map(m => etats.get(m.id));
}

// Ordre de première découverte : socle, puis habitat, puis industrie, en respectant les prérequis (tri topologique).
export function ordreDecouverte(suivis = ['socle', 'habitat', 'industrie']) {
  const liste = MODULES.filter(m => suivis.includes(m.parcours));
  const ordre = [];
  const restants = [...liste];
  while (restants.length) {
    const i = restants.findIndex(m => m.prerequis.every(p => ordre.includes(p) || !liste.some(x => x.id === p)));
    const [m] = restants.splice(i === -1 ? 0 : i, 1);
    ordre.push(m.id);
  }
  return ordre;
}

// Adresse de la prochaine séance d'un module : questions de reconnaissance tant qu'il en reste à voir, sinon calculs,
// en alternant une fois tout vu (la séance de calculs compte autant que celle de questions).
export function lienSeance(etat, m) {
  const aVoir = mode => m[mode].some(id => !vu(etat, mode, id));
  if (m.reco.length && (aVoir('reco') || !m.calcul.length)) return `#/entrainement/reco?m=${m.id}`;
  if (m.calcul.length && (aVoir('calcul') || !m.reco.length)) return `#/entrainement/calcul?m=${m.id}`;
  if (!m.reco.length && !m.calcul.length) return `#/entrainement/module?m=${m.id}`;
  const derniere = etat.modules?.[m.id]?.seances?.at(-1);
  return `#/entrainement/${derniere?.mode === 'reco' ? 'calcul' : 'reco'}?m=${m.id}`;
}

/**
 * Ce qui manque pour maîtriser le module, en clair. `etape` (carte « Ta prochaine séance » de l'accueil, D5) : la mise
 * en pratique n'est annoncée qu'une fois les questions et les séances faites (ou la séance suivante pas encore comptée,
 * D14), quand elle devient la prochaine étape.
 * @param {EtatModule} e @param {{ etape?: boolean }} [options]
 */
export function texteManque(e, { etape = false } = {}) {
  const n = e.critiques?.length ?? 0;
  if (e.aRevoir && n) return `À revoir : ${texteCritiques(n)} depuis la maîtrise. Réussis de nouveau l'exercice concerné, sans erreur ; ta maîtrise et tes récompenses restent acquises.`;
  if (e.aRevoir) return 'À revoir : des erreurs de révision depuis la maîtrise. Une séance du module le remet d\'aplomb.';
  if (e.maitrise) {
    const n = e.aDecouvrir ?? 0, s = n > 1 ? 's' : '';
    return (e.ancien ? 'Maîtrisé (acquis antérieur).' : 'Maîtrisé.') + (n ? ` ${n} question${s} nouvelle${s} à découvrir.` : '');
  }
  const parts = [];
  if (n) parts.push(`${texteCritiques(n)} à corriger (exercice à réussir de nouveau, sans erreur)`);
  if (e.total) parts.push(`${e.vus}/${e.total} questions vues`);
  if (e.total) parts.push(`${e.seancesReussies}/${e.seancesRequises} séances réussies`);
  if (e.pratiqueRequise && !(etape && questionsAFaire(e))) parts.push(e.pratiqueReussie ? 'mise en pratique réussie' : e.pratiqueAssistee ? 'une mise en pratique à réussir sans aide (réussie avec indices)' : 'une mise en pratique à réussir (cas, banc, mesure ou dépannage)');
  let t = parts.join(' · ');
  if (e.prochaineLe && e.prochaineLe > Date.now()) t += ` · la prochaine séance compte à partir ${`de ${quand(e.prochaineLe)}`.replace('de auj', "d'auj")}`;
  return t;
}

/** Des questions à voir, ou une séance qui compterait dès maintenant. @param {EtatModule} e */
const questionsAFaire = (e, maintenant = Date.now()) => e.total > 0 && (e.vus < e.total || (e.seancesReussies < e.seancesRequises && !(e.prochaineLe && e.prochaineLe > maintenant)));

/** « 1 erreur de sécurité », « 2 erreurs de sécurité ». */
export const texteCritiques = n => `${n} erreur${n > 1 ? 's' : ''} de sécurité`;

/** Adresse de la fiche d'un module (on y trouve les exercices à refaire). */
export const lienModule = m => `#/entrainement/module?m=${m.id}`;

/**
 * La prochaine séance recommandée : un module à revoir d'abord, puis la révision espacée si elle déborde, puis le
 * module en cours le plus avancé dans l'ordre de découverte, puis le premier module ouvert pas encore commencé.
 * @param {any} etat @param {{ revisionDue?: number, maintenant?: number }} [options]
 */
export function prochaineSeance(etat, { revisionDue = 0, maintenant = Date.now() } = {}) {
  const etats = carte(etat);
  const ordre = ordreDecouverte(parcoursSuivis(etat));
  // Grand débutant (porteur, 2026-12-16) : la séance proposée suit l'ordre du parcours, prérequis faits. Un module commencé
  // hors parcours n'est jamais verrouillé : il reste dans « Tout voir » et la carte des modules, sans être proposé.
  const dans = ordre.map(id => etats.find(e => e.module.id === id)).filter(e => etat.profil !== 'debutant' || e.prerequisFaits);
  const base = e => ({ module: e.module, etat: e, href: lienSeance(etat, e.module), manque: texteManque(e, { etape: true }) });
  const aRevoir = dans.find(e => e.statut === 'a-revoir');
  if (aRevoir && aRevoir.critiques.length) return { type: 'a-revoir', titre: aRevoir.module.titre, desc: 'Module maîtrisé, mais une erreur de sécurité attend : refais l\'exercice concerné, sans erreur.', ...base(aRevoir), href: lienModule(aRevoir.module) };
  if (aRevoir) return { type: 'a-revoir', titre: aRevoir.module.titre, desc: 'Module maîtrisé, mais des erreurs reviennent : une séance pour le consolider.', ...base(aRevoir) };
  if (revisionDue >= 8) return { type: 'revision', titre: 'À réviser', desc: `${revisionDue} erreurs passées à revoir aujourd'hui, tous modules mélangés.`, href: '#/entrainement/revision', module: null, etat: null, manque: null };
  const enCours = dans.filter(e => e.statut === 'en-cours');
  const pret = enCours.find(e => !e.prochaineLe || e.prochaineLe <= maintenant) ?? enCours[0];
  if (pret?.bloqueSecurite) return { type: 'en-cours', titre: pret.module.titre, desc: 'Il ne manque qu\'une chose : corriger l\'erreur de sécurité, en refaisant l\'exercice concerné sans erreur.', ...base(pret), href: lienModule(pret.module) };
  if (pret) {
    const pratique = !questionsAFaire(pret, maintenant) && pret.pratiqueRequise && !pret.pratiqueReussie;
    const descPratique = pret.seancesReussies < pret.seancesRequises ? 'Ta séance est réussie. En attendant que la suivante compte, passe à la pratique : un cas, une panne ou une mesure du module.' : pret.pratiqueAssistee ? 'Il reste une mise en pratique à réussir sans aide : un cas, une panne, une mesure ou un dépannage du module, sans indice.' : 'Il reste une mise en pratique : un cas, une panne, une mesure ou un dépannage du module.';
    return { type: 'en-cours', titre: pret.module.titre, desc: pratique ? descPratique : pret.module.objectifs[0], ...base(pret), href: pratique ? `#/entrainement/module?m=${pret.module.id}` : lienSeance(etat, pret.module) };
  }
  const nouveau = dans.find(e => e.statut === 'ouvert');
  if (nouveau) return { type: 'decouverte', titre: nouveau.module.titre, desc: nouveau.module.objectifs[0], ...base(nouveau) };
  const termine = parcoursTermine(etats, etat.parcoursChoisi);
  if (termine) {
    const autre = etats.some(e => e.module.parcours !== 'socle' && !e.maitrise) && NOMS_FIN[etat.parcoursChoisi === 'habitat' ? 'industrie' : 'habitat'];
    return { type: 'libre', titre: termine.titre, desc: `${termine.compte}. ${autre ? `Pour continuer, choisis le parcours ${autre} en haut de la carte des modules.` : 'Continue à t\'exercer : banc, examen d\'entraînement, révision.'}`, href: autre ? '#/entrainement/carte' : '#/entrainement/banc', module: null, etat: null, manque: null };
  }
  return { type: 'libre', titre: 'Entraînement libre', desc: 'Tous tes modules sont maîtrisés ou attendent leurs prérequis : banc, examen d\'entraînement, révision.', href: '#/entrainement/banc', module: null, etat: null, manque: null };
}

const NOMS_FIN = { habitat: 'Habitat', industrie: 'Industrie' };
/** Habitat ou Industrie entièrement maîtrisé : de quoi le dire, sinon null. @param {EtatModule[]} etats @param {string | null | undefined} parcours */
function parcoursTermine(etats, parcours) {
  const l = etats.filter(e => e.module.parcours === parcours);
  return parcours && parcours in NOMS_FIN && l.every(e => e.maitrise) ? { titre: `Parcours ${NOMS_FIN[parcours]} terminé`, compte: `${l.length} modules sur ${l.length} maîtrisés` } : null;
}

/** Résumé par parcours : modules maîtrisés / total. */
export function resumeParcours(etat) {
  const etats = carte(etat);
  return ['socle', 'habitat', 'industrie'].map(p => {
    const l = etats.filter(e => e.module.parcours === p);
    return { parcours: p, maitrises: l.filter(e => e.maitrise).length, confirmes: l.filter(e => e.confirme).length, total: l.length, etoiles: l.reduce((t, e) => t + e.etoiles, 0) };
  });
}

/**
 * Migration v2 → v3, option A (validée le 03/12/2026) : un module dont tout le contenu a déjà été vu, et dont tous
 * les niveaux concernés étaient validés (règle de la phase 1 ou ancienne règle), devient « maîtrisé (acquis
 * antérieur) ». Les autres restent « en cours » avec ce qui a été vu. Rien d'autre n'est touché.
 * Demande le contenu (niveaux des questions, calculs et cas) : appliquée dès qu'il est chargé.
 * @param {any} etat @param {{ reco: any[], calcul: any[], panne: any[] }} contenu @param {number} [maintenant]
 */
export function migrerModules(etat, contenu, maintenant = Date.now()) {
  const niveau = (mode, id) => contenu[mode]?.find(e => e.id === id)?.niveau;
  const modules = { ...(etat.modules ?? {}) };
  for (const m of MODULES) {
    if (modules[m.id]?.acquis) continue;
    const rapides = questionsRapides(m);
    if (!rapides.length || !rapides.every(q => vu(etat, q.mode, q.id))) continue;
    const niveauxOk = RAPIDES.every(mode => [...new Set(m[mode].map(id => niveau(mode, id)))].filter(Boolean)
      .every(n => etatNiveau(etat, mode, n, contenu).valide));
    const casOk = !m.panne.length || [...new Set(m.panne.map(id => niveau('panne', id)))].filter(Boolean).some(n => etatCas(etat, n, contenu).valide)
      || m.panne.some(id => reussi(etat, 'panne', id));
    const bancOk = !m.banc.length || etatBanc(etat).valide || m.banc.some(id => reussi(etat, 'banc', id));
    const pratiqueOk = !PRATIQUE.some(mode => m[mode].length) || casOk || bancOk || ['isolement', 'depannage'].some(mode => m[mode].some(id => reussi(etat, mode, id)));
    if (niveauxOk && pratiqueOk) modules[m.id] = { ...(modules[m.id] ?? { seances: [] }), acquis: 'anterieur', depuis: maintenant };
  }
  return modules;
}

/**
 * D6 (porteur, 2026-12-11) : du contenu ajouté à un module ne retire pas sa maîtrise. Appliqué une seule fois par
 * ajout, à la première ouverture de la version qui l'apporte (contenu.js › assurerMigration ; `ajoutsModules` compte
 * les ajouts déjà pris en compte) : un module maîtrisé sur son contenu d'avant, mais plus sur son contenu actuel,
 * devient « maîtrisé (acquis antérieur) », daté de sa maîtrise ; ses nouvelles questions sont « à découvrir ».
 * Ce qui est fait ensuite (mise en pratique, questions d'avant) ne compte plus pour ce contenu d'avant.
 * @param {any} etat @param {number} [maintenant]
 */
export function appliquerAjouts(etat, maintenant = Date.now()) {
  const enAttente = AJOUTS_MODULES.slice(etat.ajoutsModules ?? 0);
  const modules = { ...(etat.modules ?? {}) };
  for (const m of MODULES.filter(x => enAttente.some(a => a.module === x.id))) {
    const ajoutes = ajoutesDe(m, enAttente);
    // Contenu d'avant : sans les questions ajoutées, ni la mise en pratique ajoutée (un premier cas la rendrait exigible).
    const avant = { ...m, ...Object.fromEntries(MODES_MODULE.map(mode => [mode, m[mode].filter(id => !ajoutes.has(`${mode}:${id}`))])) };
    const e = etatModule(etat, avant);
    if (e.maitrise && !etatModule(etat, m).maitrise) modules[m.id] = { ...(modules[m.id] ?? { seances: [] }), acquis: 'anterieur', depuis: e.maitriseLe ?? maintenant };
  }
  return modules;
}
