// Données de la logique câblée : schémas du bâtiment et exercices, chargés une fois (service sans DOM).
// Fichier à part (et non un export de donnees.js) : juste après un déploiement, un ancien donnees.js en cache
// ne casserait pas l'import de carte.js.

let donnees = null;
const FICHIERS = ['data/schemas-batiment.json', 'data/logique-batiment.json', 'data/schemas-industrie.json', 'data/logique-industrie.json', 'data/logique-automate.json'];
/** Schémas et exercices du bâtiment puis de l'industrie (automate compris), chargés une fois. */
export function chargerLogique() {
  donnees ??= Promise.all(FICHIERS.map(f => fetch(f).then(r => {
    if (!r.ok) throw new Error(`${f} : ${r.status}`);
    return r.json();
  }))).then(([sb, lb, si, li, la]) => ({ schemas: [...sb.schemas, ...si.schemas], exercices: [...lb.exercices, ...li.exercices, ...la.exercices] }))
    .catch(e => { donnees = null; throw e; });
  return donnees;
}

/** Exercices de logique câblée d'un module (fiche du module). */
export async function exercicesDuModule(module) {
  return (await chargerLogique()).exercices.filter(e => e.module === module);
}
