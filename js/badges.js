// Insignes de terrain et séries de jours d'entraînement : logique pure (aucun accès au DOM ni au stockage),
// vérifiée par tests/unitaires.mjs. L'enregistrement est dans recompenses.js, l'affichage dans insignes.js.
//
// L'état lu : stats (réponses par mode), activite.jours (jours d'entraînement, « AAAA-MM-JJ », heure locale),
// jalons (memosApresErreur : fiches ouvertes après une erreur ; isolementPropre : mesures réussies sans dégât),
// badges ({ id: date d'obtention }).

import { carte } from './progression.js';
import { statutDe, clesStatuts } from './statuts.js';
import { MODULES } from './modules-donnees.js';

// Cas de niveau III à embranchements et scénarios d'isolement (le test U8 vérifie qu'ils suivent les données).
export const CAS_EMBRANCHEMENTS = ['pompe-thermique-rearme', 'tgbt-reenclenchement'];
export const SCENARIOS_ISOLEMENT = ['iso-prises-neuves', 'iso-eclairage-clou', 'iso-moteur-variateur', 'iso-commande-24v', 'iso-neutre-terre', 'iso-cable-vieillissant', 'iso-alternateur-humide', 'iso-moteur-vernis'];
export const CAS_CONSIGNATION = ['consignation-contacteur', 'vat-procedure'];
const JOURS_GARDES = 400;

// ---------- Jours d'activité et séries ----------

const deux = n => String(n).padStart(2, '0');
export const jourLocal = (d = new Date()) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const versDate = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d); };
const ecartJours = (a, b) => Math.round((versDate(b).getTime() - versDate(a).getTime()) / 86_400_000);   // b − a, en jours

// Une vraie date du calendrier (« 2026-13-45 » ou « 2026-02-30 » refusées).
export function dateValide(j) {
  if (typeof j !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j)) return false;
  const [a, m, d] = j.split('-').map(Number);
  const date = new Date(a, m - 1, d);
  return date.getFullYear() === a && date.getMonth() === m - 1 && date.getDate() === d && a >= 2000;
}

// Jours comptables : dates réelles, jamais dans le futur (horloge avancée puis remise à l'heure).
export const joursValides = (jours = [], aujourdhui = jourLocal()) =>
  [...new Set(jours)].filter(j => dateValide(j) && j <= aujourdhui).sort();

export function ajouterJour(jours = [], jour = jourLocal()) {
  return [...new Set([...jours.filter(dateValide), ...(dateValide(jour) ? [jour] : [])])].sort().slice(-JOURS_GARDES);
}

// Série en cours : jours consécutifs jusqu'à aujourd'hui (ou hier, tant que la journée n'est pas finie).
export function serieEnCours(jours = [], aujourdhui = jourLocal()) {
  const tries = joursValides(jours, aujourdhui);
  let dernier = tries.at(-1);
  if (!dernier || ecartJours(dernier, aujourdhui) > 1) return 0;
  let n = 1;
  for (let i = tries.length - 2; i >= 0; i--) {
    if (ecartJours(tries[i], dernier) !== 1) break;
    n++; dernier = tries[i];
  }
  return n;
}

export function meilleureSerie(jours = [], aujourdhui = jourLocal()) {
  const tries = joursValides(jours, aujourdhui);
  let meilleure = 0, courante = 0;
  tries.forEach((j, i) => { courante = i && ecartJours(tries[i - 1], j) === 1 ? courante + 1 : 1; meilleure = Math.max(meilleure, courante); });
  return meilleure;
}

// ---------- Insignes ----------

const elements = (etat, mode) => Object.entries(etat.stats?.[mode]?.elements ?? {});
const reussi = (etat, mode, id) => etat.stats?.[mode]?.elements?.[id]?.reussites > 0;

// Icônes 48 × 48, trait seul (currentColor) : des pictogrammes d'armoire, pas des médailles.
const svg = corps => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;

export const BADGES = [
  {
    id: 'habilite-banc', nom: 'Première panne diagnostiquée', critere: 'Réparer une première panne au banc sans alerte de sécurité.',
    icone: svg('<rect x="13" y="6" width="22" height="34" rx="4"/><rect x="17" y="10" width="14" height="8" rx="1.5"/><circle cx="24" cy="27" r="5"/><path d="M24 27l3-3"/><path d="M18 40v4M30 40v4"/>'),
    progression: e => ({ valeur: elements(e, 'banc').some(([, s]) => s.reussites > 0) ? 1 : 0, cible: 1 })
  },
  {
    id: 'megohmmetre', nom: 'Maître du mégohmmètre', critere: `Réussir les ${SCENARIOS_ISOLEMENT.length} mesures d'isolement sans endommager de matériel.`,
    icone: svg('<rect x="6" y="10" width="36" height="28" rx="4"/><path d="M13 28a11 11 0 0 1 22 0"/><path d="M24 28l6-8"/><path d="M10 38v4M38 38v4"/>'),
    progression: e => ({ valeur: SCENARIOS_ISOLEMENT.filter(id => e.jalons?.isolementPropre?.includes(id)).length, cible: SCENARIOS_ISOLEMENT.length })
  },
  {
    id: 'chasseur-pannes', nom: 'Chasseur de pannes', critere: 'Mener 5 cas de panne différents jusqu\'au diagnostic final.',
    icone: svg('<circle cx="20" cy="20" r="12"/><path d="M29 29l12 12"/><path d="M22 12l-5 9h6l-4 8"/>'),
    progression: e => ({ valeur: Math.min(5, elements(e, 'panne').filter(([, s]) => s.essais > 0).length), cible: 5 })
  },
  {
    id: 'rigueur-normative', nom: 'Rigueur normative', critere: 'Ouvrir 10 fiches mémo après une erreur.',
    icone: svg('<path d="M12 6h17l7 7v29H12z"/><path d="M29 6v7h7"/><path d="M17 22h14M17 28h14"/><path d="M18 35l3 3 6-6"/>'),
    progression: e => ({ valeur: Math.min(10, e.jalons?.memosApresErreur ?? 0), cible: 10 })
  },
  {
    id: 'zero-piege', nom: 'Zéro piège', critere: 'Réussir sans faute, du premier coup, un cas de niveau III à embranchements.',
    icone: svg('<path d="M24 42V26"/><path d="M24 26L12 12M24 26l12-14"/><circle cx="12" cy="10" r="3"/><path d="M33 9l3 3 5-6"/>'),
    progression: e => ({ valeur: CAS_EMBRANCHEMENTS.some(id => { const s = e.stats?.panne?.elements?.[id]; return s?.essais === 1 && s?.reussites === 1; }) || e.badges?.['zero-piege'] ? 1 : 0, cible: 1 })
  },
  {
    id: 'regularite', nom: 'Régularité de chantier', critere: 'S\'entraîner 3 jours de suite.',
    icone: svg('<rect x="7" y="10" width="34" height="30" rx="3"/><path d="M7 18h34M16 6v8M32 6v8"/><path d="M14 30l3 3 4-5M22 30l3 3 4-5M30 30l3 3 4-5"/>'),
    progression: e => ({ valeur: Math.min(3, meilleureSerie(e.activite?.jours)), cible: 3 })
  },
  {
    id: 'consignateur', nom: 'Consignateur', critere: 'Réussir sans faute les deux cas de consignation et de VAT.',
    icone: svg('<path d="M16 22v-6a8 8 0 0 1 16 0v6"/><rect x="11" y="22" width="26" height="20" rx="3"/><path d="M24 30v5"/>'),
    progression: e => ({ valeur: CAS_CONSIGNATION.filter(id => reussi(e, 'panne', id)).length, cible: CAS_CONSIGNATION.length })
  },
  {
    id: 'sans-faute', nom: 'Sans faute', critere: 'Terminer une séance de 10 questions ou de 10 calculs à 10/10.',
    icone: svg('<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10"/><path d="M19 24l4 4 7-8"/>'),
    progression: e => ({ valeur: Math.max(e.stats?.reco?.meilleurScore ?? 0, e.stats?.calcul?.meilleurScore ?? 0) >= 10 ? 1 : 0, cible: 1 })
  }
];

// Insignes de la progression par modules (phase 3) et de la régularité (objectif du jour, série protégée).
const maitrises = (e, parcours) => carte(e).filter(x => x.maitrise && (!parcours || x.module.parcours === parcours)).length;
const totalParcours = parcours => MODULES.filter(m => m.parcours === parcours).length;
const joursSerie = e => [...new Set([...(e.activite?.jours ?? []), ...(e.jokers ?? [])])];
BADGES.push(
  {
    id: 'premier-module', nom: 'Premier module', critere: 'Maîtriser un premier module : tout vu, deux séances réussies, une mise en pratique.',
    icone: svg('<circle cx="24" cy="24" r="16"/><path d="M24 14l3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1z"/>'),
    progression: e => ({ valeur: Math.min(1, maitrises(e)), cible: 1 })
  },
  {
    id: 'socle-complet', nom: 'Socle solide', critere: `Maîtriser les ${totalParcours('socle')} modules du socle commun.`,
    icone: svg('<rect x="8" y="30" width="32" height="10" rx="2"/><rect x="12" y="20" width="24" height="10" rx="2"/><rect x="16" y="10" width="16" height="10" rx="2"/>'),
    progression: e => ({ valeur: maitrises(e, 'socle'), cible: totalParcours('socle') })
  },
  {
    id: 'habitat-complet', nom: 'Électricien de l\'habitat', critere: `Maîtriser les ${totalParcours('habitat')} modules du parcours Bâtiment.`,
    icone: svg('<path d="M8 24L24 10l16 14"/><path d="M13 21v19h22V21"/><path d="M25 25l-4 7h5l-3 6"/>'),
    progression: e => ({ valeur: maitrises(e, 'habitat'), cible: totalParcours('habitat') })
  },
  {
    id: 'industrie-complet', nom: 'Électricien industriel', critere: `Maîtriser les ${totalParcours('industrie')} modules du parcours Industrie.`,
    icone: svg('<path d="M6 40V22l10 6v-6l10 6v-6l10 6V10h6v30z"/><path d="M12 34h4M22 34h4M32 34h4"/>'),
    progression: e => ({ valeur: maitrises(e, 'industrie'), cible: totalParcours('industrie') })
  },
  {
    id: 'objectif-tenu', nom: 'Objectif tenu', critere: 'Atteindre ton objectif du jour 5 jours différents.',
    icone: svg('<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="3"/><path d="M36 12l-9 9"/>'),
    progression: e => ({ valeur: Math.min(5, e.objectif?.atteints?.length ?? 0), cible: 5 })
  },
  {
    id: 'serie-7', nom: 'Semaine de chantier', critere: 'Tenir une série de 7 jours (le joker de la semaine compte).',
    icone: svg('<rect x="7" y="10" width="34" height="30" rx="3"/><path d="M7 18h34M16 6v8M32 6v8"/><path d="M15 29l6 6 12-12"/>'),
    progression: e => ({ valeur: Math.min(7, meilleureSerie(joursSerie(e))), cible: 7 })
  }
);

export const badge = id => BADGES.find(b => b.id === id) ?? null;

// ---------- Fiabilité des insignes (lot 1) ----------
// Un insigne obtenu sur du contenu non validé reste acquis, mais « provisoire ». Il est « confirmé » quand sa condition
// tient sur du contenu validé (deux dimensions). Les insignes de régularité ne dépendent d'aucun contenu : confirmés.
const valide = cle => statutDe(cle).valide;
const tousValides = prefixe => { const k = clesStatuts().filter(x => x.startsWith(prefixe)); return k.length > 0 && k.every(valide); };
const confirmes = (e, parcours) => carte(e).filter(x => x.confirme && (!parcours || x.module.parcours === parcours)).length;
const FIABILITE = {
  'habilite-banc': e => elements(e, 'banc').some(([id, s]) => s.reussites > 0 && valide(`banc:${id}`)),
  megohmmetre: () => SCENARIOS_ISOLEMENT.every(id => valide(`isolement:${id}`)),
  'chasseur-pannes': e => elements(e, 'panne').filter(([id, s]) => s.essais > 0 && valide(`panne:${id}`)).length >= 5,
  'rigueur-normative': () => tousValides('memo:'),
  'zero-piege': e => CAS_EMBRANCHEMENTS.some(id => valide(`panne:${id}`) && e.stats?.panne?.elements?.[id]?.reussites > 0),
  regularite: () => true,
  consignateur: () => CAS_CONSIGNATION.every(id => valide(`panne:${id}`)),
  'sans-faute': () => tousValides('reco:') && tousValides('calcul:'),
  'premier-module': e => confirmes(e) >= 1,
  'socle-complet': e => confirmes(e, 'socle') >= totalParcours('socle'),
  'habitat-complet': e => confirmes(e, 'habitat') >= totalParcours('habitat'),
  'industrie-complet': e => confirmes(e, 'industrie') >= totalParcours('industrie'),
  'objectif-tenu': () => true,
  'serie-7': () => true
};
/** L'insigne est-il confirmé (condition tenue sur du contenu validé) ? */
export const badgeConfirme = (etat, id) => !!FIABILITE[id]?.(etat);

// Insignes dont la condition est remplie dans l'état donné.
export function badgesMerites(etat) {
  return BADGES.filter(b => { const p = b.progression(etat); return p.valeur >= p.cible; }).map(b => b.id);
}

// Insignes à décerner maintenant (mérités et pas encore enregistrés).
export const nouveauxBadges = etat => badgesMerites(etat).filter(id => !etat.badges?.[id]);
