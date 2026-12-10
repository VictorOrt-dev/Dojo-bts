// Doutes signalés par l'apprenant (audit du 6 décembre 2026, D4 ; décisions du porteur, 10 décembre). Sous chaque
// correction pas encore validée par un formateur, « Signaler un doute » garde le contenu de côté, sur le téléphone ; le
// Carnet en fait la liste et la copie, pour l'envoyer à un formateur. Logique pure, ni DOM ni stockage : storage.js garde
// les doutes (clé à part), doutes-ecran.js les affiche.

export const DOUTES_MAX = 200;
const CLE = /^[a-z]+:[\w-]+$/;          // « mode:identifiant », comme le registre des statuts
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Une vraie date du calendrier : « 2026-99-99 » ou « 2025-02-29 » sont refusées.
const dateValide = s => typeof s === 'string' && DATE.test(s) && ((t => Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s)(Date.parse(`${s}T00:00:00Z`)));
const TITRE_MAX = 200;

/**
 * Doutes lus dans le stockage, nettoyés : { notice (la notice « à vérifier » a été montrée), liste [{ cle, titre, le }] },
 * le plus récent d'abord, sans doublon. Une valeur illisible donne une liste vide.
 * @param {any} d
 * @returns {{ notice: boolean, liste: { cle: string, titre: string, le: string }[] }}
 */
export function normaliserDoutes(d) {
  const brut = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  const vues = new Set();
  const liste = [];
  for (const x of Array.isArray(brut.liste) ? brut.liste : []) {
    if (!x || typeof x !== 'object' || typeof x.cle !== 'string' || !CLE.test(x.cle) || !dateValide(x.le) || vues.has(x.cle)) continue;
    vues.add(x.cle);
    liste.push({ cle: x.cle, titre: typeof x.titre === 'string' ? x.titre.slice(0, TITRE_MAX) : '', le: x.le });
  }
  return { notice: brut.notice === true, liste: liste.slice(0, DOUTES_MAX) };
}

/**
 * Ajoute un doute en tête de liste. Un contenu déjà signalé n'est pas ajouté deux fois ; au-delà de DOUTES_MAX, les plus
 * anciens tombent.
 * @param {any} doutes @param {{ cle: string, titre?: string, le: string }} doute
 */
export function ajouterDoute(doutes, { cle, titre = '', le }) {
  const d = normaliserDoutes(doutes);
  if (typeof cle !== 'string' || !CLE.test(cle) || !dateValide(le) || d.liste.some(x => x.cle === cle)) return d;
  return { ...d, liste: [{ cle, titre: String(titre ?? '').slice(0, TITRE_MAX), le }, ...d.liste].slice(0, DOUTES_MAX) };
}

/** Retire un doute de la liste. @param {any} doutes @param {string} cle */
export function retirerDoute(doutes, cle) {
  const d = normaliserDoutes(doutes);
  return { ...d, liste: d.liste.filter(x => x.cle !== cle) };
}

/**
 * Texte copié par « Copier la liste » : une ligne par doute, avec la date, le titre et la clé du contenu (le formateur
 * retrouve ainsi l'exercice exact). Liste vide : chaîne vide.
 * @param {{ cle: string, titre: string, le: string }[]} liste
 */
export function texteDoutes(liste) {
  if (!liste.length) return '';
  return [`Doutes signalés dans Elec learning (${liste.length}) :`, ...liste.map(x => `- ${x.le} · ${x.titre || x.cle} (${x.cle})`)].join('\n');
}

/** Valeur sûre dans un attribut HTML entre guillemets doubles. @param {any} s */
export const attribut = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
