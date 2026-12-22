// Statut de validation de chaque contenu (data/statuts.json), sur deux dimensions :
//   - pédagogique : clarté, justesse pédagogique, niveau (formateur) ;
//   - technique : exactitude technique et normative, sécurité (formateur ou professionnel qualifié).
// Valeurs : 'valide' (avec « par » et « le », obligatoires), 'en-relecture', 'a-verifier'. Le statut global est le
// moins avancé des deux. Un contenu absent du registre est « à vérifier » : jamais présenté comme validé par défaut.
// Clés : « mode:identifiant » (reco, calcul, panne, banc, isolement, depannage, memo, appareil, module, logique).

import { attribut } from './doutes.js';

export const STATUTS = {
  valide: { libelle: 'Validé', rang: 0 },
  'en-relecture': { libelle: 'En relecture', rang: 1 },
  'a-verifier': { libelle: 'À vérifier', rang: 2 }
};
export const DIMENSIONS = { pedagogique: 'pédagogique', technique: 'technique et normative' };

let registre = null;
let promesse = null;

/** Registre fourni directement (tests, outils). */
export function definirStatuts(elements) { registre = elements ?? {}; }

export function chargerStatuts() {
  promesse ??= fetch('data/statuts.json')
    .then(r => { if (!r.ok) throw new Error(`data/statuts.json introuvable (HTTP ${r.status})`); return r.json(); })
    .then(d => { registre = d.elements ?? {}; return d; })
    .catch(err => { promesse = null; registre ??= {}; console.warn('Statuts des contenus indisponibles : tout est affiché « à vérifier ».', err); });
  return promesse;
}

const valeur = v => (STATUTS[v?.statut] ? v.statut : 'a-verifier');

/** Statut d'un contenu : { pedagogique, technique, global, valide }. */
export function statutDe(cle) {
  const e = registre?.[cle];
  const pedagogique = valeur(e?.pedagogique);
  const technique = valeur(e?.technique);
  const global = STATUTS[pedagogique].rang >= STATUTS[technique].rang ? pedagogique : technique;
  return { pedagogique, technique, global, valide: global === 'valide' };
}

/** Pastille de statut (rien pour un contenu validé sur les deux dimensions). */
export function badgeStatut(cle, { etiquette = '' } = {}) {
  const s = statutDe(cle);
  if (s.valide) return '';
  const titre = `Validation pédagogique : ${STATUTS[s.pedagogique].libelle.toLowerCase()} · technique et normative : ${STATUTS[s.technique].libelle.toLowerCase()}`;
  return `<p class="badge-relecture badge-statut statut-${s.global}" title="${titre}" data-statut="${s.global}">${etiquette ? `${etiquette} ` : ''}${STATUTS[s.global].libelle.toLowerCase().replace(/^./, c => c.toUpperCase())}</p>`;
}

/**
 * Mention sous une correction pas encore validée (audit D4) : une ligne courte et un bouton « Signaler un doute », qui
 * garde le contenu dans le Carnet (doutes-ecran.js). La notice complète n'est montrée qu'une fois, sur la première.
 * @param {string} cle @param {{ titre?: string }} [options] titre : ce que l'apprenant reconnaîtra dans sa liste
 */
export function noteCorrection(cle, { titre = '' } = {}) {
  const s = statutDe(cle);
  if (s.valide) return '';
  return `<div class="note-statut" data-statut="${s.global}"><p>Correction ${s.global === 'en-relecture' ? 'en relecture' : 'à vérifier'} : pas encore validée par un formateur.</p><button type="button" class="signaler-doute" data-cle="${attribut(cle)}" data-titre="${attribut(titre)}">Signaler un doute</button></div>`;
}

/** Résumé d'une liste de clés : combien de contenus validés, en relecture, à vérifier. */
export function compterStatuts(cles) {
  const c = { valide: 0, 'en-relecture': 0, 'a-verifier': 0 };
  for (const k of cles) c[statutDe(k).global]++;
  return c;
}

/**
 * Contrôle du registre (audit, tests) : chaque contenu a une entrée explicite, des valeurs connues sur les deux
 * dimensions, et un « validé » porte toujours qui (par) et quand (le, « AAAA-MM-JJ »). Renvoie la liste des anomalies.
 * @param {Record<string, any>} elements @param {string[]} cles
 */
// Un « validé » n'est jamais attribué par une machine : audit, script, outil, IA.
export const VALIDEURS_INTERDITS = /\b(audit|automatique|auto|script|outil|robot|bot|ia|ai|claude|gpt|chatgpt|llm|ci)\b/i;

/** Clés présentes au registre (insignes calculés sur tout un type de contenu). */
export const clesStatuts = () => Object.keys(registre ?? {});

export function controlerStatuts(elements, cles) {
  const anomalies = [];
  const connues = new Set(cles);
  for (const k of cles) {
    const e = elements[k];
    if (!e) { anomalies.push(`${k} : aucun statut (data/statuts.json)`); continue; }
    for (const d of Object.keys(DIMENSIONS)) {
      const v = e[d];
      if (!v || !STATUTS[v.statut]) anomalies.push(`${k} : statut ${d} absent ou inconnu`);
      else if (v.statut === 'valide' && !(typeof v.par === 'string' && v.par.trim() && /^\d{4}-\d{2}-\d{2}$/.test(v.le ?? ''))) {
        anomalies.push(`${k} : « validé » (${d}) sans « par » ni « le » : validation non traçable`);
      } else if (v.statut === 'valide' && VALIDEURS_INTERDITS.test(v.par)) {
        anomalies.push(`${k} : « validé » (${d}) par « ${v.par} » : seule une personne peut valider, jamais un audit, un script ou une IA`);
      }
    }
  }
  for (const k of Object.keys(elements)) if (!connues.has(k)) anomalies.push(`${k} : statut d'un contenu qui n'existe pas`);
  return anomalies;
}
