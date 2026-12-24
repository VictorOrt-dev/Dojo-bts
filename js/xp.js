// Points d'expérience, rangs et statistiques des exercices. Service sans DOM.
// Tout est enregistré via storage.js : e.xp (nombre) et e.stats[mode]. Les moments à célébrer (joker, objectif du
// jour) sont émis sur le bus (evenements.js) ; l'interface s'y abonne (celebration.js).

import * as stockage from './storage.js';
import { appliquerResultat } from './leitner.js';
import { ajouterJour } from './badges.js';
import { decernerBadges } from './recompenses.js';
import { emettre } from './evenements.js';
import { critiqueApres } from './securite.js';
import { qualifier, champsApres } from './reussites.js';
import { SEUILS } from './seuils.js';
import { jourDe } from './validation.js';
import { moduleParId, etatModule } from './progression.js';
import { jokerAAppliquer, compterSeance, xpPondere, facteurXP } from './gamification.js';
import { jourLocal } from './badges.js';
import { noterAuJournal, aCorriger } from './journal.js';

export const NIVEAUX = [
  { nom: 'Apprenti', seuil: 0, icone: '🔰' },
  { nom: 'Compagnon', seuil: 200, icone: '🔧' },
  { nom: 'Technicien', seuil: 600, icone: '⚡' },
  { nom: 'Technicien Confirmé', seuil: 1500, icone: '🛠️' },
  { nom: 'Expert Senior', seuil: 3000, icone: '🏆' }
];

// Pas de bonus de vitesse : le score ne dépend que de la justesse.
// Les XP par bonne réponse dépendent du niveau de difficulté (voir difficulte.js : 10, 15, 20).
export const BAREME = {
  bonneReponse: 10,     // valeur par défaut (niveau I)
  sessionParfaite: 20   // 10/10 sur une séance
};

export function lireXP() {
  return stockage.lire().xp ?? 0;
}

// Niveau atteint pour un total d'XP, avec la progression vers le suivant (0 → 1).
export function niveauPour(xp) {
  const rang = NIVEAUX.findLastIndex(n => xp >= n.seuil);
  const niveau = NIVEAUX[rang];
  const suivant = NIVEAUX[rang + 1] ?? null;
  return {
    ...niveau,
    rang,
    suivant,
    progression: suivant ? (xp - niveau.seuil) / (suivant.seuil - niveau.seuil) : 1,
    reste: suivant ? suivant.seuil - xp : 0
  };
}

// Ajoute des XP. Retourne le nouveau niveau, et `montee` si un niveau vient d'être franchi.
export function gagnerXP(points) {
  stockage.relire();   // un autre onglet a pu écrire : « avant » et « après » sur la même sauvegarde
  const avant = niveauPour(lireXP());
  stockage.modifier(e => { e.xp = (e.xp ?? 0) + points; });
  const apres = niveauPour(lireXP());
  return { points, niveau: apres, montee: apres.rang > avant.rang ? apres : null };
}

function statsVides() {
  return { sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} };
}

// « Je ne sais pas encore » (D12) : la bonne réponse d'après garde le tarif normal, une seule fois par exercice. 'du' : dit
// sans erreur en attente, à verser ; 'verse' : déjà versé. Une vraie erreur entre-temps annule ce qui était dû.
const promesse = (avant, reussi, decouverte, enAttente) => {
  if (avant?.nsp === 'verse' || (reussi && avant?.nsp)) return 'verse';
  return !reussi && decouverte && (avant?.nsp === 'du' || !enAttente) ? 'du' : undefined;
};

// Résultat d'une réponse (id de la question, du générateur de calcul, du cas, de la panne ou de la mesure) :
// compteurs, 10 dernières réponses (aiguillage de l'accueil) et boîte de révision (leitner.js), jour d'activité (séries).
// critique : erreur de sécurité (securite.js › estCritique). Sa date reste sur l'élément jusqu'à la prochaine réussite.
// assiste : réussite obtenue avec une aide (indices au banc, quiz du socle juste après la leçon) ; inedit : faux si la
// situation a déjà été vue hors statistiques (panne du guide du banc). Qualité de la réussite : reussites.js.
// decouverte : « Je ne sais pas encore », ou mini-quiz du socle (D12, voir promesse).
// geste : le choix dangereux, rappelé dans « Mes erreurs » ; surFaux : « Sûr », mais faux (journal.js, 2.4).
/** @param {string} mode @param {string} id @param {boolean} reussi @param {{ critique?: boolean, assiste?: boolean, inedit?: boolean, geste?: string, surFaux?: boolean, decouverte?: boolean }} [options] */
export function noterReponse(mode, id, reussi, { critique = false, assiste = false, inedit = true, geste, surFaux = false, decouverte = false } = {}) {
  let joker = null;
  /** @type {import('./reussites.js').Qualite | null} */
  let qualite = null;
  stockage.modifier(e => {
    e.stats ??= {};
    const m = (e.stats[mode] ??= statsVides());
    const avant = m.elements[id];
    const enAttente = aCorriger(e, mode, id);
    const maintenant = Date.now();
    qualite = qualifier(mode, avant, { reussi, assiste, inedit, maintenant });
    m.elements[id] = { ...appliquerResultat(avant, reussi, maintenant), ...champsApres(avant, qualite, maintenant, { mode, assiste }) };   // compteurs, révision (leitner.js), qualité
    const date = critiqueApres(avant?.critique, reussi, critique, maintenant);
    if (date !== undefined) m.elements[id].critique = date;
    const nsp = promesse(avant, reussi, decouverte, enAttente);
    if (nsp) m.elements[id].nsp = nsp;
    e.journal = noterAuJournal(e.journal ?? [], { mode, id, reussi, critique, surFaux, geste, maintenant }, avant);
    // Cas de panne et banc : les jours de réussite (règle « sur au moins 2 jours différents », validation.js).
    const jours = avant?.joursReussis ?? [];
    if (reussi && (mode === 'panne' || mode === 'banc')) {
      m.elements[id].joursReussis = [...new Set([...jours, jourDe()])].slice(-SEUILS.journal.joursReussisMax);
    } else if (jours.length) m.elements[id].joursReussis = jours;
    // Série protégée : hier manqué, mais un joker disponible (un par semaine) couvre le trou.
    joker = jokerAAppliquer(e.activite?.jours ?? [], e.jokers ?? [], jourLocal());
    if (joker) e.jokers = [...(e.jokers ?? []), joker].sort();
    e.activite = { jours: ajouterJour(e.activite?.jours) };       // un jour d'entraînement de plus pour la série
  });
  if (joker) emettre('joker', { jour: joker });
  decernerBadges();
  return qualite;   // qualité de la réponse (reussites.js) : le banc l'explique au rapport
}

// XP d'une bonne réponse, pondérée par la maîtrise (gamification.js) : à calculer AVANT noterReponse. Corriger une erreur
// ne rapporte rien (D12) : sinon se tromper exprès paierait plus que réussir. promis : tarif normal dû après « Je ne sais
// pas encore » (voir promesse).
export function gainPondere(mode, id, base) {
  stockage.relire();
  const element = stockage.lire().stats?.[mode]?.elements?.[id];
  const promis = element?.nsp === 'du';
  if (!promis && aCorriger(stockage.lire(), mode, id)) return { gain: 0, raison: 'Erreur corrigée', promis };
  return { gain: xpPondere(base, element), raison: facteurXP(element).raison, promis };
}

// niveau (1, 2 ou 3) : garde aussi le meilleur score par niveau de difficulté.
// total : séance complète d'un niveau (tous domaines, hors révision) en reconnaissance ou en calculs → elle entre
// dans le journal des séances, qui sert à la règle « 80 % sur 2 séances espacées d'au moins 24 h » (validation.js).
// danger : l'intervention finit avec une erreur de sécurité ; l'objectif du jour compte, sans félicitations (P23).
export function noterSession(mode, score, niveau, total, danger = false) {
  let atteint = null;
  stockage.modifier(e => {
    e.stats ??= {};
    const m = (e.stats[mode] ??= statsVides());
    m.sessions++;
    m.meilleurScore = Math.max(m.meilleurScore, score);
    m.derniereSession = Date.now();
    // Objectif du jour : une séance de plus aujourd'hui.
    const { quotidien, vientDAtteindre } = compterSeance(e, jourLocal());
    e.quotidien = quotidien;
    if (vientDAtteindre) {
      e.objectif = { ...(e.objectif ?? { quotidien: 2 }), atteints: [...new Set([...(e.objectif?.atteints ?? []), quotidien.jour])].slice(-400) };
      atteint = { jour: quotidien.jour, seances: quotidien.seances, danger };
    }
    if (niveau) {
      m.niveaux ??= {};
      m.niveaux[niveau] = Math.max(m.niveaux[niveau] ?? 0, score);
      if (total) m.seances = [...(m.seances ?? []), { n: niveau, t: Date.now(), score, total }].slice(-SEUILS.journal.seancesMax);
    }
  });
  if (atteint) emettre('objectif-atteint', atteint);
  decernerBadges();
}

// Séance d'un module (reconnaissance ou calculs restreints au module) : journal de validation du module.
// Renvoie { avant, apres } : l'état du module avant et après, pour célébrer une maîtrise toute neuve.
export function noterSeanceModule(id, mode, score, total) {
  const m = moduleParId(id);
  if (!m) return null;
  stockage.relire();
  const avant = etatModule(stockage.lire(), m);
  stockage.modifier(e => {
    e.modules ??= {};
    const suivi = (e.modules[id] ??= { seances: [] });
    suivi.seances = [...(suivi.seances ?? []), { t: Date.now(), score, total, mode }].slice(-SEUILS.journal.seancesMax);
  });
  decernerBadges();
  return { avant, apres: etatModule(stockage.lire(), m) };
}

export function statsMode(mode) {
  return stockage.lire().stats?.[mode] ?? statsVides();
}
