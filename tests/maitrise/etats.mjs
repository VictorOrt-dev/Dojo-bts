// Sauvegardes de caractérisation (lot 2 · étape 2.2) : tirées avec une graine fixe, donc identiques à chaque exécution.
// Partagé par generer.mjs (qui écrit la référence) et tests/securite.mjs (qui la vérifie).
// Modules figés (fige.mjs) : un ajout de contenu ne change ni les sauvegardes tirées ni la référence.
import { chargerFige } from './fige.mjs';

const { MODULES } = await chargerFige('modules-donnees.js');

export const GRAINE = 20261205;
export const NOMBRE = 300;
export const T0 = Date.UTC(2026, 0, 1);
const H = 3_600_000;

// Générateur pseudo-aléatoire à graine fixe (mulberry32).
function hasard(graine) {
  return () => { graine |= 0; graine = (graine + 0x6D2B79F5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function sauvegarde(r) {
  const etat = { stats: {}, modules: {} };
  if (r() < 0.2) etat.positionnement = { niveau: Math.floor(r() * 4), score: 6, date: T0 };
  const intensite = r();
  for (const m of MODULES) {
    if (r() > intensite + 0.15) continue;   // module jamais touché
    for (const mode of ['reco', 'calcul', 'panne', 'banc', 'isolement']) {
      for (const id of m[mode]) {
        if (r() < 0.35) continue;
        const essais = 1 + Math.floor(r() * 5);
        const reussites = Math.floor(r() * (essais + 1));
        const e = { essais, reussites, recents: '1'.repeat(reussites).padStart(Math.min(essais, 10), '0').slice(-10) };
        if (r() < 0.3) { e.boite = 1 + Math.floor(r() * 5); e.revoir = T0 + Math.floor(r() * 400) * H; }
        ((etat.stats[mode] ??= { sessions: 1, meilleurScore: 5, derniereSession: T0, elements: {} }).elements)[id] = e;
      }
    }
    const seances = [];
    const n = Math.floor(r() * 4);
    for (let k = 0; k < n; k++) seances.push({ t: T0 + Math.floor(r() * 200) * H, score: 2 + Math.floor(r() * 9), total: 10, mode: r() < 0.5 ? 'reco' : 'calcul' });
    seances.sort((a, b) => a.t - b.t);
    if (seances.length || r() < 0.1) etat.modules[m.id] = { seances };
    if (r() < 0.08) etat.modules[m.id] = { ...(etat.modules[m.id] ?? { seances: [] }), acquis: 'anterieur', depuis: T0 + Math.floor(r() * 100) * H };
  }
  return etat;
}

/** Les NOMBRE sauvegardes, toujours les mêmes. */
export function etatsDeReference() {
  const r = hasard(GRAINE);
  return Array.from({ length: NOMBRE }, () => sauvegarde(r));
}
