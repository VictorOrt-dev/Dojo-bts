// Contrôle strict des données de l'utilisateur (sauvegarde importée ou contenu de localStorage).
// Module pur : aucun accès au DOM ni au stockage, testable directement avec Node (tests/unitaires.mjs).
//
// controler(donnees) renvoie { etat, anomalies } :
// - etat : une copie propre, construite champ par champ ; tout champ mal typé est remplacé par sa valeur par défaut ;
// - anomalies : la liste lisible de ce qui a été refusé.
// storage.js REFUSE une sauvegarde importée dès qu'il y a une anomalie (rien n'est modifié), et se contente
// de NETTOYER le contenu de localStorage au démarrage (l'app ne doit jamais planter sur des données abîmées).

import { dateValide, joursValides } from './badges.js';
import { SEUILS } from './seuils.js';
import { MODES_JOURNAL, GESTE_MAX, elaguer } from './journal.js';
import { estPrudente } from './prudentes.js';

// v2 : validation durcie (journal des séances, jours de réussite, acquis de l'ancienne règle : voir storage.migrer).
// v3 : modules (journal des séances de module, acquis antérieurs), parcours choisi, objectif quotidien, jokers de série.
// v4 : suivi du dépannage en 7 étapes (stats.depannage, lot 4 · 4.4). Rien à convertir : le numéro sert à ce qu'un
// onglet resté en v3, qui effacerait ce suivi inconnu, passe en lecture seule (« version plus récente ») sans écrire.
export const VERSION = 4;
export const MODES = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage', 'examen', 'schema'];
export const MATIERES = ['auto', 'bakelite', 'porcelaine'];   // auto = suit le réglage clair / sombre du téléphone
export const PROFILS = ['debutant', 'formation', 'confirme'];
export const XP_MAX = 10_000_000;      // très au-delà du dernier rang (3 000 XP) : au-delà, c'est une donnée trafiquée
export const TAILLE_MAX = 2_000_000;   // octets : une vraie sauvegarde fait quelques dizaines de Ko
const ID_MAX = 100;                    // longueur maximale d'un identifiant de question, de calcul ou de panne
const CLES_INTERDITES = new Set(['__proto__', 'constructor', 'prototype']);

export function etatParDefaut() {
  return {
    version: VERSION,
    xp: 0,
    stats: {},               // résultats des exercices, par mode
    derniereSauvegarde: null, // horodatage du dernier export
    preferences: { matiere: 'auto', visiteBanc: false, tutoBanc: false, consoleBanc: false },
    profil: null,            // 'debutant' | 'formation' | 'confirme' ; null = premier lancement pas encore fait
    positionnement: null,    // { niveau: 0 à 3, score: 0 à 12, date, niveaux?: { reco, calcul, panne } } : test de positionnement
    socle: null,             // { fait, score: 0 à 3, date } : les 4 piliers et leur mini-quiz (grand débutant)
    activite: { jours: [] }, // jours d'entraînement (« AAAA-MM-JJ », heure locale) : séries
    jalons: { memosApresErreur: 0, isolementPropre: [] },   // accomplissements suivis pour les insignes
    badges: {},              // insignes obtenus : { id: date d'obtention }
    acquisAncienneRegle: null, // migration v1 → v2 : { reco, calcul, casNiveaux: [niveaux], cas: [ids], banc } validés avant
    modules: {},              // v3 : { S01: { seances: [{ t, score, total, mode }], acquis?: 'anterieur', depuis?: date } }
    migrationModules: false,  // v3 : acquis antérieurs à convertir en modules dès que le contenu est chargé (progression.js)
    ajoutsModules: 0,         // D6 : nombre d'ajouts de contenu (ajouts-modules.js) déjà pris en compte (progression.js)
    parcoursChoisi: null,     // v3 : 'habitat' | 'industrie' | 'les-deux' ; null = pas encore choisi (les deux)
    objectif: { quotidien: 2, atteints: [] }, // v3 : séances par jour visées (1 à 5), jours où l'objectif a été atteint
    quotidien: null,          // v3 : { jour: « AAAA-MM-JJ », seances } : les séances du jour
    jokers: [],               // v3 : jours de série couverts par un joker (« AAAA-MM-JJ »), un par semaine au plus
    celebres: {},             // v3 : moments déjà célébrés (module maîtrisé, rang…) : { clé: date }
    exemples: {},             // P19 : exemples guidés déjà montrés, par type de calcul : { id du générateur: date }
    journal: []               // 2.4 : journal des erreurs (journal.js), 60 au plus : [{ mode, id, t, secu?, sur?, geste?, corrige? }]
  };
}

// ---------- Prédicats ----------

const estObjet = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const estPositif = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;  // refuse "100", NaN, Infinity, -5
const estEntierPositif = v => Number.isSafeInteger(v) && v >= 0;
const estHorodatage = v => estPositif(v) && v <= 8.64e15;                       // borne des dates JavaScript
const apercu = v => (typeof v === 'string' ? `« ${v.slice(0, 20)} » (texte)` : String(v).slice(0, 30));
const cleValide = c => typeof c === 'string' && c.length > 0 && c.length <= ID_MAX && !CLES_INTERDITES.has(c);

// Parcourt un objet clé → valeur ; ne garde que les entrées valides (Object.fromEntries : pas de pollution de prototype).
function filtrerEntrees(objet, chemin, anomalies, valider) {
  if (objet === undefined) return {};
  if (!estObjet(objet)) { anomalies.push(`${chemin} n'est pas un objet`); return {}; }
  const garde = [];
  for (const [cle, valeur] of Object.entries(objet)) {
    if (!cleValide(cle)) { anomalies.push(`${chemin} : clé « ${String(cle).slice(0, 30)} » refusée`); continue; }
    const propre = valider(valeur, `${chemin}.${cle}`);
    if (propre !== undefined) garde.push([cle, propre]);
  }
  return Object.fromEntries(garde);
}

// ---------- Contrôle des stats d'un mode ----------

// Modes de mise en pratique, seuls à porter un transfert : la liste MODES_TRANSFERT de reussites.js, recopiée pour que
// sauvegarde.js n'importe pas reussites.js (tests/reussites.mjs vérifie que les deux listes restent identiques).
export const MODES_PRATIQUE = Object.freeze(['panne', 'banc', 'isolement', 'depannage']);

function controlerElement(valeur, chemin, anomalies, mode) {
  if (!estObjet(valeur) || !estEntierPositif(valeur.essais) || !estEntierPositif(valeur.reussites) || valeur.reussites > valeur.essais) {
    anomalies.push(`${chemin} : attendu { essais, reussites } entiers, avec reussites ≤ essais`);
    return undefined;
  }
  const base = { essais: valeur.essais, reussites: valeur.reussites };
  // Réponses récentes (aiguillage) : jusqu'à 10 caractères « 0 » ou « 1 », jamais plus que d'essais.
  if (valeur.recents !== undefined) {
    if (typeof valeur.recents === 'string' && /^[01]{0,10}$/.test(valeur.recents) && valeur.recents.length <= valeur.essais) base.recents = valeur.recents;
    else anomalies.push(`${chemin} : réponses récentes attendues (« 0 » / « 1 », 10 au plus)`);
  }
  if (valeur.joursReussis !== undefined) {
    const jours = controlerJours(valeur.joursReussis, `${chemin}.joursReussis`, anomalies);
    if (jours?.length) base.joursReussis = jours;
  }
  // Qualité des réussites (lot 2 · 2.3, reussites.js) : réussites avec aide et différées (comptes bornés par les
  // réussites), date de la réussite de transfert, date de la dernière tentative.
  if (valeur.assistees !== undefined) {
    if (estEntierPositif(valeur.assistees) && valeur.assistees <= valeur.reussites) { if (valeur.assistees) base.assistees = valeur.assistees; }
    else anomalies.push(`${chemin} : réussites avec aide attendues (entier, au plus le nombre de réussites)`);
  }
  if (valeur.differees !== undefined) {
    if (estEntierPositif(valeur.differees) && valeur.differees <= valeur.reussites - (base.assistees ?? 0)) { if (valeur.differees) base.differees = valeur.differees; }
    else anomalies.push(`${chemin} : réussites différées attendues (entier, au plus le nombre de réussites autonomes)`);
  }
  // aide (D4, reussites.js) : date de la dernière aide reçue sur une mise en pratique (indice affiché ou tentative aidée).
  const NOMS_DATES = { transfert: 'réussite de transfert', derniere: 'dernière tentative', aide: 'dernière aide reçue' };
  for (const [champ, nom] of Object.entries(NOMS_DATES)) {
    if (valeur[champ] === undefined) continue;
    if (!estHorodatage(valeur[champ])) anomalies.push(`${chemin} : ${nom} attendue sous forme de date`);
    // Un transfert est une mise en pratique réussie sans aide du premier coup (reussites.js) : jamais sans réussite
    // autonome, ni ailleurs.
    else if (champ === 'transfert' && !(valeur.reussites - (base.assistees ?? 0) > 0 && MODES_PRATIQUE.includes(mode))) {
      anomalies.push(`${chemin} : réussite de transfert incohérente (il faut une réussite sans aide, sur un cas de panne, le banc ou une mesure d'isolement)`);
    } else base[champ] = valeur[champ];
  }
  // Erreur critique en attente (lot 2 · 2.2, securite.js) : la date de l'erreur de sécurité, effacée par une réussite.
  if (valeur.critique !== undefined) {
    if (estHorodatage(valeur.critique)) base.critique = valeur.critique;
    else anomalies.push(`${chemin} : erreur critique attendue sous forme de date`);
  }
  // « Je ne sais pas encore » (D12, xp.js) : tarif normal dû à la prochaine réussite, ou déjà versé.
  if (valeur.nsp !== undefined) {
    if (['du', 'verse'].includes(valeur.nsp)) base.nsp = valeur.nsp;
    else anomalies.push(`${chemin} : « Je ne sais pas encore » attendu (« du » ou « verse »)`);
  }
  // Révision (Leitner) : boîte 1 à 5 et date de prochaine révision, toujours ensemble.
  if (valeur.boite === undefined && valeur.revoir === undefined) return base;
  if (!(Number.isSafeInteger(valeur.boite) && valeur.boite >= 1 && valeur.boite <= 5 && estHorodatage(valeur.revoir))) {
    anomalies.push(`${chemin} : révision attendue { boite 1 à 5, revoir (date) }`);
    return base;
  }
  return { ...base, boite: valeur.boite, revoir: valeur.revoir };
}

// Jours de réussite (cas de panne, banc) : dates réelles « AAAA-MM-JJ » ; seules les plus récentes sont gardées.
function controlerJours(valeur, chemin, anomalies) {
  if (Array.isArray(valeur) && valeur.length <= 1000 && valeur.every(dateValide)) return [...new Set(valeur)].slice(-SEUILS.journal.joursReussisMax);
  anomalies.push(`${chemin} : jours de réussite attendus (dates « AAAA-MM-JJ »)`);
  return undefined;
}

// Journal des séances complètes d'un niveau : [{ n: 1 à 3, t: date, score, total }].
function controlerSeances(valeur, chemin, anomalies) {
  const ok = s => estObjet(s) && [1, 2, 3].includes(s.n) && estHorodatage(s.t) && Number.isSafeInteger(s.total) && s.total >= 1 && s.total <= 100
    && estEntierPositif(s.score) && s.score <= s.total;
  if (Array.isArray(valeur) && valeur.length <= 1000 && valeur.every(ok)) return valeur.slice(-SEUILS.journal.seancesMax).map(s => ({ n: s.n, t: s.t, score: s.score, total: s.total }));
  anomalies.push(`${chemin} : journal des séances attendu [{ n 1 à 3, t (date), score ≤ total }]`);
  return undefined;
}

// Journal des erreurs (lot 2 · 2.4, journal.js) : une entrée mal formée ou en double est écartée, les autres restent.
function controlerJournal(valeur, anomalies) {
  if (!Array.isArray(valeur) || valeur.length > 300) { anomalies.push('journal : liste d\'erreurs attendue (300 au plus)'); return []; }
  const vrai = v => v === undefined || v === true;
  const garde = new Map();
  for (const e of valeur) {
    if (!(estObjet(e) && MODES_JOURNAL.includes(e.mode) && cleValide(e.id) && estHorodatage(e.t) && vrai(e.secu) && vrai(e.sur)
      && (e.geste === undefined || (typeof e.geste === 'string' && e.geste.length > 0 && e.geste.length <= GESTE_MAX))
      && (e.corrige === undefined || estHorodatage(e.corrige))) || garde.has(`${e.mode}:${e.id}`)) {
      anomalies.push('journal : attendu une seule fois { mode, id, t (date), secu, sur (vrai), geste (160 caractères), corrige (date) }');
      continue;
    }
    garde.set(`${e.mode}:${e.id}`, { mode: e.mode, id: e.id, t: e.t, ...(e.secu ? { secu: true } : {}), ...(e.sur ? { sur: true } : {}),
      ...(e.geste ? { geste: e.geste } : {}), ...(e.corrige !== undefined ? { corrige: e.corrige } : {}) });
  }
  return elaguer([...garde.values()]);
}

function controlerMode(m, chemin, anomalies, mode) {
  if (!estObjet(m)) { anomalies.push(`${chemin} n'est pas un objet`); return undefined; }
  const propre = { sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} };
  if (m.sessions !== undefined) {
    if (estEntierPositif(m.sessions)) propre.sessions = m.sessions;
    else anomalies.push(`${chemin}.sessions doit être un entier positif`);
  }
  if (m.meilleurScore !== undefined) {
    if (estPositif(m.meilleurScore)) propre.meilleurScore = m.meilleurScore;
    else anomalies.push(`${chemin}.meilleurScore doit être un nombre positif`);
  }
  if (m.derniereSession !== undefined && m.derniereSession !== null) {
    if (estHorodatage(m.derniereSession)) propre.derniereSession = m.derniereSession;
    else anomalies.push(`${chemin}.derniereSession doit être une date (horodatage)`);
  }
  if (m.niveaux !== undefined) {
    propre.niveaux = filtrerEntrees(m.niveaux, `${chemin}.niveaux`, anomalies, (v, c) => {
      if (!['1', '2', '3'].includes(c.split('.').pop()) || !estPositif(v)) { anomalies.push(`${c} : niveau 1 à 3 et score positif attendus`); return undefined; }
      return v;
    });
  }
  if (m.seances !== undefined) {
    const seances = controlerSeances(m.seances, `${chemin}.seances`, anomalies);
    if (seances) propre.seances = seances;
  }
  propre.elements = filtrerEntrees(m.elements, `${chemin}.elements`, anomalies, (v, c) => controlerElement(v, c, anomalies, mode));
  return propre;
}

// D15 (2026-12-24) : le court-circuit de cet exercice n'est plus une erreur de sécurité, et aucun autre de ses choix n'en
// est une. Celle qui attendait devient une erreur ordinaire, toujours à corriger ; une erreur déjà corrigée ne change pas.
function rendreOrdinaire(etat, mode, id) {
  delete etat.stats[mode]?.elements[id]?.critique;
  for (const e of etat.journal ?? []) if (e.mode === mode && e.id === id && !e.corrige) delete e.secu;
}

// ---------- Point d'entrée ----------

export function controler(donnees) {
  const anomalies = [];
  const etat = etatParDefaut();
  if (!estObjet(donnees)) return { etat, anomalies: ['le contenu n\'est pas un objet JSON'] };

  if (donnees.version !== undefined && !(estEntierPositif(donnees.version) && donnees.version >= 1)) {
    anomalies.push('version doit être un entier ≥ 1');
  }

  if (donnees.xp !== undefined) {
    if (estPositif(donnees.xp) && donnees.xp <= XP_MAX) etat.xp = Math.round(donnees.xp);
    else anomalies.push(`xp doit être un nombre positif (au plus ${XP_MAX}), reçu : ${apercu(donnees.xp)}`);
  }

  // « fichesVues » (module Cours, retiré) : présent dans les anciennes sauvegardes, simplement ignoré.

  etat.stats = filtrerEntrees(donnees.stats, 'stats', anomalies, (v, c) => {
    const mode = c.slice('stats.'.length);
    if (!MODES.includes(mode)) { anomalies.push(`stats : mode inconnu « ${mode} »`); return undefined; }
    return controlerMode(v, c, anomalies, mode);
  });

  if (donnees.derniereSauvegarde !== undefined && donnees.derniereSauvegarde !== null) {
    if (estHorodatage(donnees.derniereSauvegarde)) etat.derniereSauvegarde = donnees.derniereSauvegarde;
    else anomalies.push('derniereSauvegarde doit être une date (horodatage)');
  }

  if (donnees.preferences !== undefined) {
    if (!estObjet(donnees.preferences)) anomalies.push('preferences n\'est pas un objet');
    else if (donnees.preferences.matiere !== undefined) {
      if (MATIERES.includes(donnees.preferences.matiere)) etat.preferences.matiere = donnees.preferences.matiere;
      else anomalies.push(`preferences.matiere doit valoir ${MATIERES.join(' ou ')}`);
    }
    const rs = estObjet(donnees.preferences) ? donnees.preferences.rappelSauvegarde : undefined;
    if (rs !== undefined && rs !== null) {
      if (estHorodatage(rs)) etat.preferences.rappelSauvegarde = rs;
      else anomalies.push('preferences.rappelSauvegarde doit être une date (horodatage)');
    }
    for (const cle of ['visiteBanc', 'tutoBanc', 'consoleBanc', 'conseilInstall']) {
      if (!estObjet(donnees.preferences) || donnees.preferences[cle] === undefined) continue;
      if (typeof donnees.preferences[cle] === 'boolean') etat.preferences[cle] = donnees.preferences[cle];
      else anomalies.push(`preferences.${cle} doit être vrai ou faux`);
    }
  }

  if (donnees.profil !== undefined && donnees.profil !== null) {
    if (PROFILS.includes(donnees.profil)) etat.profil = donnees.profil;
    else anomalies.push(`profil doit valoir ${PROFILS.join(', ')}`);
  }

  if (donnees.positionnement !== undefined && donnees.positionnement !== null) {
    const p = donnees.positionnement;
    const niveauMode = v => Number.isSafeInteger(v) && v >= 0 && v <= p.niveau;
    const niveauxOk = p.niveaux === undefined
      || (estObjet(p.niveaux) && Object.keys(p.niveaux).every(k => ['reco', 'calcul', 'panne'].includes(k)) && Object.values(p.niveaux).every(niveauMode));
    if (estObjet(p) && Number.isSafeInteger(p.niveau) && p.niveau >= 0 && p.niveau <= 3
      && Number.isSafeInteger(p.score) && p.score >= 0 && p.score <= 12 && estHorodatage(p.date) && niveauxOk) {
      etat.positionnement = { niveau: p.niveau, score: p.score, date: p.date };
      if (p.niveaux) etat.positionnement.niveaux = { reco: p.niveaux.reco ?? 0, calcul: p.niveaux.calcul ?? 0, panne: p.niveaux.panne ?? 0 };
    } else anomalies.push('positionnement : attendu { niveau 0 à 3, score 0 à 12, date, niveaux { reco, calcul, panne } ≤ niveau }');
  }

  if (donnees.socle !== undefined && donnees.socle !== null) {
    const c = donnees.socle;
    if (estObjet(c) && typeof c.fait === 'boolean' && Number.isSafeInteger(c.score) && c.score >= 0 && c.score <= 3 && estHorodatage(c.date)) {
      etat.socle = { fait: c.fait, score: c.score, date: c.date };
    } else anomalies.push('socle : attendu { fait (vrai / faux), score 0 à 3, date }');
  }

  // Jours d'entraînement (séries) : dates « AAAA-MM-JJ », au plus 400.
  // Date impossible : fichier abîmé, refusé. Date future (horloge avancée) : ignorée, elle ne compte jamais.
  if (donnees.activite !== undefined) {
    const j = donnees.activite?.jours;
    if (estObjet(donnees.activite) && Array.isArray(j) && j.length <= 400 && j.every(dateValide)) {
      etat.activite = { jours: joursValides(j) };
    } else anomalies.push('activite : attendu { jours: [dates réelles « AAAA-MM-JJ »…] } (400 au plus)');
  }

  // Jalons des insignes.
  if (donnees.jalons !== undefined) {
    const j = donnees.jalons;
    const memosOk = j?.memosApresErreur === undefined || (estEntierPositif(j.memosApresErreur) && j.memosApresErreur <= 1_000_000);
    const isoOk = j?.isolementPropre === undefined || (Array.isArray(j.isolementPropre) && j.isolementPropre.length <= 100 && j.isolementPropre.every(cleValide));
    if (estObjet(j) && memosOk && isoOk) {
      etat.jalons = { memosApresErreur: j.memosApresErreur ?? 0, isolementPropre: [...new Set(j.isolementPropre ?? [])] };
    } else anomalies.push('jalons : attendu { memosApresErreur (entier), isolementPropre [identifiants] }');
  }

  // Insignes obtenus : identifiant → date d'obtention.
  if (donnees.badges !== undefined) {
    if (!estObjet(donnees.badges) || Object.keys(donnees.badges).length > 50) anomalies.push('badges : attendu { identifiant: date }');
    else etat.badges = filtrerEntrees(donnees.badges, 'badges', anomalies, (v, c) => {
      if (!estHorodatage(v)) { anomalies.push(`${c} : date d'obtention attendue`); return undefined; }
      return v;
    });
  }

  // Acquis de l'ancienne règle (migration v1 → v2).
  if (donnees.acquisAncienneRegle !== undefined && donnees.acquisAncienneRegle !== null) {
    const a = donnees.acquisAncienneRegle;
    const niveaux = v => v === undefined || (Array.isArray(v) && v.length <= 3 && v.every(n => [1, 2, 3].includes(n)));
    if (estObjet(a) && niveaux(a.reco) && niveaux(a.calcul) && niveaux(a.casNiveaux)
      && (a.cas === undefined || (Array.isArray(a.cas) && a.cas.length <= 500 && a.cas.every(cleValide)))
      && (a.banc === undefined || typeof a.banc === 'boolean')) {
      etat.acquisAncienneRegle = { reco: [...new Set(a.reco ?? [])], calcul: [...new Set(a.calcul ?? [])], casNiveaux: [...new Set(a.casNiveaux ?? [])], cas: [...new Set(a.cas ?? [])], banc: a.banc ?? false };
    } else anomalies.push('acquisAncienneRegle : attendu { reco, calcul, casNiveaux: [niveaux 1 à 3], cas: [identifiants], banc (vrai / faux) }');
  }

  // v3 : modules, parcours, objectif quotidien, jokers, célébrations.
  if (donnees.modules !== undefined) {
    etat.modules = filtrerEntrees(donnees.modules, 'modules', anomalies, (v, c) => {
      if (!/^[SHI]\d{2}$/.test(c.split('.').pop()) || !estObjet(v)) { anomalies.push(`${c} : module inconnu ou mal formé`); return undefined; }
      const propre = { seances: [] };
      if (v.seances !== undefined) {
        const ok = s => estObjet(s) && estHorodatage(s.t) && Number.isSafeInteger(s.total) && s.total >= 1 && s.total <= 100 && estEntierPositif(s.score) && s.score <= s.total
          && (s.mode === undefined || ['reco', 'calcul'].includes(s.mode));
        if (Array.isArray(v.seances) && v.seances.length <= 1000 && v.seances.every(ok)) {
          propre.seances = v.seances.slice(-SEUILS.journal.seancesMax).map(s => ({ t: s.t, score: s.score, total: s.total, ...(s.mode ? { mode: s.mode } : {}) }));
        } else anomalies.push(`${c}.seances : journal attendu [{ t (date), score ≤ total, mode }]`);
      }
      if (v.acquis !== undefined) { if (v.acquis === 'anterieur') propre.acquis = 'anterieur'; else anomalies.push(`${c}.acquis : « anterieur » attendu`); }
      if (v.depuis !== undefined) { if (estHorodatage(v.depuis)) propre.depuis = v.depuis; else anomalies.push(`${c}.depuis : date attendue`); }
      return propre;
    });
  }
  if (donnees.migrationModules !== undefined) {
    if (typeof donnees.migrationModules === 'boolean') etat.migrationModules = donnees.migrationModules;
    else anomalies.push('migrationModules doit être vrai ou faux');
  }
  if (donnees.ajoutsModules !== undefined) {
    if (estEntierPositif(donnees.ajoutsModules)) etat.ajoutsModules = donnees.ajoutsModules;
    else anomalies.push('ajoutsModules doit être un nombre entier positif');
  }
  if (donnees.parcoursChoisi !== undefined && donnees.parcoursChoisi !== null) {
    if (['habitat', 'industrie', 'les-deux'].includes(donnees.parcoursChoisi)) etat.parcoursChoisi = donnees.parcoursChoisi;
    else anomalies.push('parcoursChoisi doit valoir habitat, industrie ou les-deux');
  }
  if (donnees.objectif !== undefined) {
    const q = donnees.objectif?.quotidien;
    const a = donnees.objectif?.atteints;
    if (estObjet(donnees.objectif) && Number.isSafeInteger(q) && q >= 1 && q <= 5 && (a === undefined || (Array.isArray(a) && a.length <= 400 && a.every(dateValide)))) {
      etat.objectif = { quotidien: q, atteints: [...new Set(a ?? [])].sort() };
    } else anomalies.push('objectif : attendu { quotidien : 1 à 5 séances, atteints : [dates] }');
  }
  if (donnees.quotidien !== undefined && donnees.quotidien !== null) {
    const d = donnees.quotidien;
    if (estObjet(d) && dateValide(d.jour) && Number.isSafeInteger(d.seances) && d.seances >= 0 && d.seances <= 1000) etat.quotidien = { jour: d.jour, seances: d.seances };
    else anomalies.push('quotidien : attendu { jour (date), seances }');
  }
  if (donnees.jokers !== undefined) {
    if (Array.isArray(donnees.jokers) && donnees.jokers.length <= 200 && donnees.jokers.every(dateValide)) etat.jokers = [...new Set(donnees.jokers)].sort();
    else anomalies.push('jokers : attendu [dates « AAAA-MM-JJ »]');
  }
  if (donnees.celebres !== undefined) {
    if (!estObjet(donnees.celebres) || Object.keys(donnees.celebres).length > 300) anomalies.push('celebres : attendu { clé: date }');
    else etat.celebres = filtrerEntrees(donnees.celebres, 'celebres', anomalies, (v, c) => {
      if (!estHorodatage(v)) { anomalies.push(`${c} : date attendue`); return undefined; }
      return v;
    });
  }
  if (donnees.exemples !== undefined) {
    if (!estObjet(donnees.exemples) || Object.keys(donnees.exemples).length > 300) anomalies.push('exemples : attendu { calcul: date }');
    else etat.exemples = filtrerEntrees(donnees.exemples, 'exemples', anomalies, (v, c) => {
      if (!estHorodatage(v)) { anomalies.push(`${c} : date attendue`); return undefined; }
      return v;
    });
  }
  if (donnees.journal !== undefined) etat.journal = controlerJournal(donnees.journal, anomalies);
  rendreOrdinaire(etat, 'schema', 'logique-temporisations');
  // D18 (2026-12-25) : idem pour une réponse plus prudente que la norme. Le journal garde le dernier choix : sans lui, si
  // c'était un autre choix, ou si plusieurs échecs se suivent (le premier a pu être dangereux), l'erreur reste de sécurité.
  for (const e of (etat.journal ?? []).filter(x => x.mode === 'reco' && !x.corrige && estPrudente(x.id, x.geste))) {
    if (/(^|1)0$/.test(etat.stats.reco?.elements[e.id]?.recents ?? '')) rendreOrdinaire(etat, e.mode, e.id);
  }

  return { etat, anomalies };
}
