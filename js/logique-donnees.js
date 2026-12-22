// Données de la logique câblée : schémas du bâtiment et exercices, chargés une fois (service sans DOM).
// Fichier à part (et non un export de donnees.js) : juste après un déploiement, un ancien donnees.js en cache
// ne casserait pas l'import de carte.js.

let donnees = null;
/** Schémas du bâtiment et exercices, chargés une fois. */
export function chargerLogique() {
  donnees ??= Promise.all(['data/schemas-batiment.json', 'data/logique-batiment.json'].map(f => fetch(f).then(r => {
    if (!r.ok) throw new Error(`${f} : ${r.status}`);
    return r.json();
  }))).then(([s, l]) => ({ schemas: s.schemas, exercices: l.exercices })).catch(e => { donnees = null; throw e; });
  return donnees;
}

/** Exercices de logique câblée d'un module (fiche du module). */
export async function exercicesDuModule(module) {
  return (await chargerLogique()).exercices.filter(e => e.module === module);
}
