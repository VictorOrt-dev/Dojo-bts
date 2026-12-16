// Tableau de bord d'Elec learning : l'état réel du projet, lu à la source, en quelques lignes.
//
//   node outils/tableau-de-bord.mjs              tout (réseau compris : main sur GitHub, version en ligne, pull requests)
//   node outils/tableau-de-bord.mjs --hors-ligne sans aucun accès réseau
//
// Lancé à l'ouverture de chaque session de Claude Code (hook SessionStart de .claude/settings.json) : sa sortie entre
// dans le contexte. Il remplace les chiffres écrits à la main dans docs/etat.md, qui se périmaient à chaque fusion
// (audit du 6 décembre 2026, A3).
//
// Lecture seule : il n'écrit rien, ni dans le dépôt ni ailleurs. Il ne bloque jamais : chaque information qui manque
// (pas de réseau, pas de git, délai dépassé) s'affiche « inconnu », et le code de sortie vaut toujours 0.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Modules du projet chargés sans jamais faire échouer le tableau de bord (un fichier cassé : l'information manque).
const charger = async m => { try { return await import(m); } catch { return {}; } };
const { definirStatuts, compterStatuts } = await charger('../js/statuts.js');
const { MODULES } = await charger('../js/modules-donnees.js');
const { etatV1, resumeV1 } = await charger('./v1.mjs');
// Même lecture des validations que le garde-fou de Claude Code (règle 4), pour que les deux comptent pareil.
const { compterValidations } = await charger('../.claude/hooks/garde-fous.mjs');

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEPOT = 'VictorOrt-dev/Dojo-bts';
const PRODUCTION = 'https://victorort-dev.github.io/Dojo-bts/';
const DELAI = 4000;   // ms par accès réseau
const MODES = [['reco', 'questions'], ['calcul', 'calculs'], ['panne', 'cas'], ['banc', 'pannes de banc'], ['isolement', 'isolement'], ['depannage', 'dépannages'], ['memo', 'mémos']];

// ---------- Logique pure (vérifiée par tests/outillage.mjs) ----------

/** Registre des statuts : nombre de contenus par mode, et par statut global (le moins avancé des deux dimensions). */
export function compterRegistre(elements) {
  if (!definirStatuts || !compterStatuts) throw new Error('js/statuts.js illisible');
  const cles = Object.keys(elements ?? {});
  definirStatuts(elements ?? {});
  const parMode = {};
  for (const k of cles) { const m = k.split(':')[0]; parMode[m] = (parMode[m] ?? 0) + 1; }
  return { total: cles.length, ...compterStatuts(cles), parMode };
}

/**
 * Règles de docs/decisions.md : chaque titre « ## D<n> · … », et celles qui déclarent une validation, lue comme le fait
 * le garde-fou (compterValidations : « Validé par : <un nom> » ; un tiret, un gabarit ou « non validé par un formateur »
 * ne comptent pas).
 */
export function compterDecisions(texte) {
  const blocs = String(texte ?? '').split(/^## (?=D\d+\b)/m).slice(1);
  const validees = blocs.filter(b => compterValidations?.(b) > 0);
  return { total: blocs.length, validees: validees.length, ids: blocs.map(b => b.match(/^D\d+/)[0]) };
}

const ou = (v, defaut = 'inconnu') => (v === null || v === undefined || v === '' ? defaut : v);

/** Les lignes du tableau de bord, à partir des informations rassemblées (toute information peut manquer). */
export function lignes(i) {
  const L = [];
  const quand = i.maintenant ? new Date(i.maintenant).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '';
  L.push(`Tableau de bord Elec learning (lecture seule${quand ? `, ${quand}` : ''}${i.horsLigne ? ', hors ligne' : ''})`);
  const g = i.git ?? {};
  const etatLocal = g.branche
    ? `${g.branche} @ ${ou(g.tete)} · ${g.modifies ? `${g.modifies} fichier${g.modifies > 1 ? 's' : ''} modifié${g.modifies > 1 ? 's' : ''} non commité${g.modifies > 1 ? 's' : ''}` : 'rien à commiter'}`
      + (g.nonPousses === null || g.nonPousses === undefined ? ' · jamais poussée' : g.nonPousses ? ` · ${g.nonPousses} commit${g.nonPousses > 1 ? 's' : ''} non poussé${g.nonPousses > 1 ? 's' : ''}` : ' · poussée')
    : 'inconnue (git indisponible)';
  L.push(`- Branche : ${etatLocal}`);
  const reseau = v => (i.horsLigne ? 'non consulté' : ou(v));
  const main = i.main ? i.main.slice(0, 7) : null;
  const servie = i.production ?? null;
  const accord = !i.main || !servie ? '' : i.main.startsWith(servie) ? ' (à jour)' : ' (différente de main : déploiement en cours ou en échec ?)';
  L.push(`- main sur GitHub : ${reseau(main)}${i.mainLocal && !i.main ? ` (copie locale : ${i.mainLocal.slice(0, 7)}, peut-être ancienne)` : ''} · version en ligne : ${reseau(servie)}${accord}`);
  L.push(`- Pull requests ouvertes : ${i.horsLigne ? 'non consulté' : i.prs ? (i.prs.length ? i.prs.map(p => `#${p.numero} ${p.branche}`).join(', ') : 'aucune') : 'inconnu'}`);
  const r = i.registre;
  if (r) {
    L.push(`- Contenu : ${ou(i.modules?.nombre)} modules, ${ou(i.modules?.elements)} éléments rattachés · ${MODES.map(([m, nom]) => `${nom} ${r.parMode[m] ?? 0}`).join(', ')}`);
    L.push(`- Registre des statuts : ${r.total} contenus · ${r.valide} validé${r.valide > 1 ? 's' : ''} · ${r['en-relecture']} en relecture · ${r['a-verifier']} à vérifier`);
  } else L.push('- Contenu et registre : inconnus (data/statuts.json illisible)');
  const d = i.decisions;
  L.push(`- V1 bâtiment : ${i.v1 ?? 'inconnu (données du contenu illisibles)'}`);
  L.push(`- Règles pédagogiques (docs/decisions.md) : ${d ? `${d.total} (${d.ids.join(', ')}), dont ${d.validees} validée${d.validees > 1 ? 's' : ''} par un formateur` : 'inconnu'}`);
  L.push(`- Suites de tests : ${ou(i.suites)} (node tests/lancer.mjs) · décisions et prochaine étape : docs/etat.md`);
  return L;
}

// ---------- Collecte (git, fichiers, réseau) ----------

function git(args) {
  try {
    return execFileSync('git', args, { cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: DELAI }).trim();
  } catch { return null; }
}

async function lireUrl(url, type = 'text') {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(DELAI), headers: { 'User-Agent': 'tableau-de-bord' } });
    if (!r.ok) return null;
    return type === 'json' ? await r.json() : await r.text();
  } catch { return null; }
}

function lireFichier(f) {
  try { return fs.readFileSync(path.join(RACINE, f), 'utf8'); } catch { return null; }
}

export async function recueillir({ horsLigne = false, maintenant = Date.now() } = {}) {
  const branche = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const statut = git(['status', '--porcelain']);
  const amont = branche ? git(['rev-list', '--count', `origin/${branche}..HEAD`]) : null;
  const infos = {
    maintenant, horsLigne,
    git: branche ? { branche, tete: git(['rev-parse', '--short', 'HEAD']), modifies: statut ? statut.split('\n').filter(Boolean).length : 0, nonPousses: amont === null ? null : Number(amont) } : null,
    mainLocal: git(['rev-parse', 'origin/main'])
  };
  try { infos.registre = compterRegistre(JSON.parse(lireFichier('data/statuts.json')).elements); } catch { infos.registre = null; }
  infos.modules = Array.isArray(MODULES) ? { nombre: MODULES.length, elements: MODULES.reduce((n, m) => n + ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage'].reduce((s, mode) => s + (m[mode]?.length ?? 0), 0), 0) } : null;
  try {
    const cas = JSON.parse(lireFichier('data/pannes.json'));
    const pannesBanc = fs.readdirSync(path.join(RACINE, 'data')).filter(f => /^banc-.*\.json$/.test(f)).flatMap(f => JSON.parse(lireFichier(`data/${f}`)).pannes ?? []);
    const memos = JSON.parse(lireFichier('data/memos.json'));
    infos.v1 = resumeV1(etatV1(MODULES, (mode, id) => (mode === 'panne' ? cas.find(c => c.id === id) : pannesBanc.find(p => p.id === id))?.niveau,
      id => memos.some(f => f.id === id)), false);
  } catch { infos.v1 = null; }
  const decisions = lireFichier('docs/decisions.md');
  infos.decisions = decisions === null || !compterValidations ? null : compterDecisions(decisions);
  const lanceur = lireFichier('tests/lancer.mjs');
  infos.suites = lanceur === null ? null : (lanceur.match(/\bfichier:\s*['"]/g) ?? []).length;
  if (!horsLigne) {
    const [distant, sw, prs] = await Promise.all([
      Promise.resolve(git(['ls-remote', 'origin', 'refs/heads/main'])),
      lireUrl(`${PRODUCTION}sw.js`),
      lireUrl(`https://api.github.com/repos/${DEPOT}/pulls?state=open`, 'json')
    ]);
    infos.main = distant?.split(/\s/)[0] || null;
    infos.production = sw?.match(/^const VERSION = '([^']+)';/m)?.[1] ?? null;
    // Repli sur gh (session cloud : l'API passe par le proxy de gh, pas par fetch).
    let liste = prs;
    if (!Array.isArray(liste)) {
      try {
        liste = JSON.parse(execFileSync('gh', ['api', `repos/${DEPOT}/pulls?state=open`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: DELAI }));
      } catch { liste = null; }
    }
    infos.prs = Array.isArray(liste) ? liste.map(p => ({ numero: p.number, branche: p.head?.ref ?? '?' })) : null;
  }
  return infos;
}

// ---------- Lancement direct ----------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const infos = await recueillir({ horsLigne: process.argv.includes('--hors-ligne') });
    console.log(lignes(infos).join('\n'));
  } catch (err) {
    console.log(`Tableau de bord Elec learning : indisponible (${err?.message ?? err}).`);
  }
  process.exit(0);
}
