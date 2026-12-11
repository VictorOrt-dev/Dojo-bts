// V1 « bâtiment complet » (porteur, 2026-12-11) : critères de contenu des 10 modules du socle et de l'habitat.
// Logique pure : l'audit (outils/audit.mjs) et le tableau de bord (outils/tableau-de-bord.mjs) la lisent ; vérifiée par
// tests/outillage.mjs (O8). Un module est complet avec assez de questions, de dépannage (cas de panne ou banc, dont un de
// niveau I ou II pour commencer) et au moins une fiche mémo.

export const V1 = Object.freeze({
  modules: Object.freeze(['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'H01', 'H02', 'H03']),
  reco: 8,          // questions de reconnaissance
  depannage: 2,     // cas de panne + pannes de banc
  niveauFacile: 2,  // au moins un dépannage de niveau I ou II
  memos: 1          // fiches mémo
});

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/**
 * État V1 de chaque module du bâtiment.
 * @param {ReadonlyArray<{ id: string, reco: string[], panne: string[], banc: string[], memos?: string[] }>} modules
 * @param {(mode: 'panne' | 'banc', id: string) => number | undefined} niveauDe niveau (1 à 3) d'un cas ou d'une panne de banc
 */
export function etatV1(modules, niveauDe) {
  return V1.modules.map(id => {
    const m = modules.find(x => x.id === id);
    const depannage = m ? [...m.panne.map(x => niveauDe('panne', x)), ...m.banc.map(x => niveauDe('banc', x))] : [];
    const e = {
      id, reco: m?.reco.length ?? 0, depannage: depannage.length,
      facile: depannage.filter(n => n <= V1.niveauFacile).length, memos: m?.memos?.length ?? 0
    };
    const manque = [
      ...(m ? [] : ['module absent']),
      ...(e.reco < V1.reco ? [pluriel(V1.reco - e.reco, 'question')] : []),
      ...(e.depannage < V1.depannage ? [pluriel(V1.depannage - e.depannage, 'dépannage')] : []),
      ...(e.facile < 1 ? ['un dépannage de niveau I ou II'] : []),
      ...(e.memos < V1.memos ? ['une fiche mémo'] : [])
    ];
    return { ...e, manque, complet: manque.length === 0 };
  });
}

/**
 * « 4/10 modules complets » et ce qui manque, en une ligne : le détail par module, ou seulement les modules à compléter.
 * @param {ReturnType<typeof etatV1>} etats @param {boolean} [detail]
 */
export const resumeV1 = (etats, detail = true) => {
  const reste = etats.filter(e => !e.complet);
  const quoi = reste.map(e => (detail ? `${e.id} ${e.manque.join(', ')}` : e.id)).join(detail ? ' ; ' : ', ');
  return `${etats.length - reste.length}/${etats.length} modules complets${reste.length ? ` (${detail ? 'manque' : 'à compléter'} : ${quoi})` : ''}`;
};
