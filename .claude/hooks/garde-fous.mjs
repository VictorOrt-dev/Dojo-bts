// Garde-fous de Claude Code pour Elec learning (.claude/settings.json). Quatre règles du projet (CLAUDE.md › Invariants),
// appliquées quel que soit le mode de permission :
//   1. js/circuit.js est figé : aucune modification (outils d'édition, commandes shell, commit, fusion qui l'inclurait).
//      Le remettre en état (git restore / git checkout depuis HEAD ou main) reste permis.
//   2. Rien sur main sans l'accord du porteur : tout « git push » vers main est refusé (y compris après un git switch main
//      dans la même commande) ; la fusion d'une pull request (gh pr merge) demande une confirmation explicite.
//      Seuls autres main ouverts : ceux des dépôts DEPOTS_LIBRES, et seulement leur adresse complète écrite dans la commande.
//   3. Aucun test supprimé : ni fichier de tests/ effacé, déplacé hors de tests/ ou vidé, ni vérification t.ok(…)
//      retirée d'une suite, ni suite retirée de tests/lancer.mjs, ni commit qui le ferait.
//   4. Jamais « validé » par Claude (audit du 6 décembre 2026, B4) : refus d'écrire un statut « valide » dans le
//      registre (data/statuts.json, ou tout fichier data/ ou docs/ en .json / .md), ou une ligne qui déclare un contenu
//      ou une règle validés (« Validé par : <nom> », « Statut : validé »). Le mot seul reste permis : « non validé par un
//      formateur », « Validé par : — (nom du formateur) ». Les identifiants figés (tests/ids-figes.json) ne se retirent pas.
// En plus, modifier les garde-fous eux-mêmes (.claude/settings*.json, .claude/hooks/garde-fous.mjs) ou le compteur de
// vérifications (creerTesteur de tests/outils.mjs) demande une confirmation, de même que modifier ou retirer une entrée
// existante d'un fichier data/*.json (un ajout passe librement).
//
// PreToolUse (avant Bash, Edit, Write, MultiEdit, NotebookEdit) : refus = code 2 et raison sur la sortie d'erreur
// (transmise à Claude) ; confirmation = sortie JSON « permissionDecision: ask ». La lecture des commandes shell est
// approchée (enveloppes, cd, git switch, variables usuelles, bash -c, heredocs) : d'où le filet PostToolUse.
// PostToolUse (après Bash) : filet. Si js/circuit.js ou un test a changé malgré tout (glob, outil tiers, script), ou si
// une validation est apparue dans les données ou les documents, code 2 : Claude est prévenu aussitôt, avec la commande
// de remise en état.
// Une erreur du garde-fou lui-même ne bloque rien (code 1, signalée). Vérifié par tests/garde-fous.mjs.
// Commit précédé d'un git add dans la même commande : les ajouts sont rejoués sur une copie de l'index (GIT_INDEX_FILE),
// pour juger exactement ce que le commit prendra ; l'index réel n'est pas touché.
// Sonde : « node outils/sonde-garde-fous.mjs » est toujours refusée ; ce refus prouve que les garde-fous sont branchés.
// Une session ouverte hors du dépôt ne les charge pas : outils/activer-garde-fous.mjs (CLAUDE.md › Garde-fous).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

/** Seuls autres dépôts dont le porteur ouvre main (30 décembre 2026, 1er janvier 2027) : empreintes de leurs adresses, car ce fichier est public. */
const DEPOTS_LIBRES = ['1b4258e0b4e56741a122b9c5220dbeb309301055c38ba99c26865d249cab10c7',
  'e88ec81c64e4941788588e71d198fd2a6269b9bd9918757cc696030a1b95edbe'];
const empreinte = adresse => createHash('sha256').update(adresse.toLowerCase().replace(/(\.git)?\/?$/, '')).digest('hex');
const CIRCUIT = 'js/circuit.js';
const LANCEUR = 'tests/lancer.mjs';
const OUTILS_TESTS = 'tests/outils.mjs';
const REGLAGES = ['.claude/settings.json', '.claude/settings.local.json', '.claude/hooks/garde-fous.mjs'];
const SOURCES_SURES = new Set(['HEAD', '@', 'main', 'origin/main']); // remettre js/circuit.js depuis ces sources est permis
const INTERPRETES = new Set(['node', 'python', 'python3', 'perl', 'ruby', 'deno', 'bun', 'php']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const MOTS_CLES = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until']);
const SUR_PLACE = /^-[a-zA-Z0-9]*i/; // sed -i, perl -pi, perl -0pi, ruby -i…

const RAPPEL_ACCORD = 'Règle du projet (CLAUDE.md › Invariants) : seulement avec l\'accord explicite du porteur.';
const REMISE = 'git restore --staged --worktree js/circuit.js';

/** Nombre de vérifications t.ok(…) d'un texte de suite de tests. */
export const compterVerifications = texte => (String(texte ?? '').match(/\bt\.ok\(/g) ?? []).length;
/** Nombre de suites déclarées dans tests/lancer.mjs (entrées « fichier: './…' »). */
export const compterSuites = texte => (String(texte ?? '').match(/\bfichier:\s*['"]/g) ?? []).length;
/** Texte de creerTesteur() dans tests/outils.mjs : c'est lui qui compte réussites et échecs. */
const testeur = texte => String(texte ?? '').match(/export function creerTesteur\(\)[\s\S]*?\n\}/)?.[0] ?? '';

// ---------- Validations (règle 4) et données ----------

const STATUTS = 'data/statuts.json';
const IDS_FIGES = 'tests/ids-figes.json';
/** Ce qui suit « par » et dit qu'il n'y a pas (encore) de nom : « Personne », « à remplir », « en attente », « non renseigné »… */
const PAS_UN_NOM = /^(?:personne|aucun|aucune|néant|rien|vide|nul|nulle|n\/a|nom|à|a|en|pas|non|sans|inconnu|inconnue|tbd)(?![\p{L}.'’-])/iu;
/** Article ou déterminant qui peut précéder un nom : « la », « l' », « notre »… (en minuscules dans une phrase). */
const MOTS_ARTICLE = String.raw`(?:(?:le|la|les|un|une|des|du|de|ce|cette|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs)(?![\p{L}.'’-])|[ld]['’])\s*`;
const ARTICLE = new RegExp(`^${MOTS_ARTICLE}`, 'iu');
const ARTICLE_MINUSCULE = new RegExp(`^${MOTS_ARTICLE}`, 'u');
const APRES_TITRE = String.raw`(?![\p{L}'’-])[\s(«"“*_\x60,:—–[-]*`;
/** Titre ou civilité d'une personne, en tête (toute casse) : « formatrice », « Tuteur », « professeur », « Dr », « M. ». */
const TITRE_PERSONNE = new RegExp(String.raw`^(?:(?:format(?:eur|rice)|tut(?:eur|rice)|enseignante?|professeure?|prof|relect(?:eur|rice)|chef|responsable|docteur|monsieur|madame)s?${APRES_TITRE}|(?:Mme|Mlle|Dr|Pr|M)\.?\s+)`, 'iu');
/** Autre mot en minuscules : dans un champ derrière un article (« Validé par : le délégué X »), ou derrière un titre de
 * personne (« le formateur référent X », « le chef d'atelier X »). */
const TITRE_CHAMP = new RegExp(String.raw`^\p{Ll}[\p{L}'’-]*${APRES_TITRE}`, 'u');
/** Début d'un nom : majuscule puis lettre (« Jean », « DUPONT », « Le Gall »), ou initiale (« J. Martin »). */
const MAJUSCULE = /^\p{Lu}(?:\p{L}|\.\s*\p{Lu})/u;
/**
 * Un nom de personne. Articles, titres et civilités de tête sont sautés (« la formatrice Jeanne Martin », « le tuteur
 * (Jean Dupont) », « les formateurs — Jean Dupont », « le Dr Martin » → le nom).
 * Dans un champ (« Validé par : … », avec deux-points) : sans article ni titre, tout ce qui commence par une lettre
 * (« Jeanne Martin », « M. Durand », « jeanne martin ») ; sinon une majuscule (« Le Gall Yann »).
 * Dans une phrase (sans deux-points) : sans article, une majuscule (« validée par Victor », « par Le Gall » ; « validé par
 * défaut » ne compte pas) ; après un article en minuscules, seulement derrière un titre de personne (« par le formateur
 * DUPONT Jean », « par la Tutrice Jeanne Martin ») : « validée par le Consuel », « par la NF C 15-100 », « par
 * l'organisme Bureau Veritas », « par le fabricant Schneider Electric » ne comptent pas.
 * Jamais un tiret, un gabarit (<nom>, [nom], « Nom du formateur », « Formateur (à désigner) »), « à remplir »,
 * « en attente », « le formateur » seul.
 */
const estUnNom = (texte, champ = false) => {
  let t = String(texte).replace(/^[\s*_`"'«»“”’]+/u, '');
  let article = false;
  let titre = false;
  let personne = false;
  for (let i = 0; i < 8 && t && !PAS_UN_NOM.test(t); i++) {
    const a = t.match(champ ? ARTICLE : ARTICLE_MINUSCULE);
    if (a) { t = t.slice(a[0].length); article = true; continue; }
    const p = t.match(TITRE_PERSONNE);
    const m = p ?? ((champ && article) || personne ? t.match(TITRE_CHAMP) : null);
    if (!m) break;
    titre = true;
    personne ||= Boolean(p);
    t = t.slice(m[0].length);
  }
  if (!t || PAS_UN_NOM.test(t)) return false;
  if (!article && !titre) return champ ? /^\p{L}/u.test(t) : MAJUSCULE.test(t);
  if (!champ && !titre) return false;
  return MAJUSCULE.test(t);
};
/** « validé par <nom> » : [entier, deux-points éventuel, suite de la ligne]. */
const PAR = /(?<!\b(?:non|pas|jamais|n'est|n’est|sont)\s)\bvalid(?:e|é|ée|és|ées)(?:\s+le\s+[\d/.-]+)?\s+par\b[*_`\s]*(:?)\s*(.*)$/iu;
const declarePar = ligne => { const p = ligne.match(PAR); return Boolean(p && estUnNom(p[2], p[1] === ':')); };
/** Citation qui décrit la formule (« Validé par : <nom> », « Statut : validé ») : une description, pas une déclaration. */
const CITATION = /«[^»]*»|"[^"]*"|`[^`]*`|“[^”]*”/gu;
const DECRIT = /statut|valid\p{L}*\s+(?:le\s+\S+\s+)?par/iu;

/**
 * Validations déclarées dans un texte : statut « valide » d'un registre JSON (« "statut": "valide" ») ; ligne qui
 * déclare un contenu validé : « Validé par : <nom> », « Validé le AAAA-MM-JJ par <nom> », « Statut : validé »
 * (« validée », entre guillemets ou non), ligne de tableau avec une case « validé » et une date. Le mot seul ne compte
 * pas : « non validé par un formateur », « à valider », « Validé par : — (nom du formateur) », un gabarit (<nom>,
 * [nom du formateur], « à remplir »), ni une citation qui décrit la règle (« Statut : validé » entre guillemets).
 * Une citation qui porte un nom (« Validée par : Jeanne Martin ») compte. Dans un fichier .json, où tout texte est
 * entre guillemets, aucune citation n'est mise de côté.
 * @param {string} texte
 * @param {string} [fichier] chemin du fichier lu, s'il est connu (un .json est lu sans mettre de citation de côté)
 */
export function compterValidations(texte, fichier = '') {
  const t = String(texte ?? '');
  const json = /\.json$/i.test(String(fichier));
  let n = (t.match(/"statut"\s*:\s*"valide"/g) ?? []).length;
  for (const brute of t.split('\n')) {
    const ligne = json ? brute : brute.replace(CITATION, q => (DECRIT.test(q) && !declarePar(q.slice(1, -1)) ? ' ' : q));
    const par = declarePar(ligne);
    const statut = /(?:^|[^\p{L}])statut[*_`]*\s*:\s*[*_`«"“\s]*valid(?:e|é|ée|és|ées)(?!\p{L})/iu.test(ligne);
    const cases = /^\s*\|/.test(ligne) ? ligne.split('|').map(c => c.trim()) : [];
    const tableau = cases.some(c => /^[*_]*valid(?:e|é|ée)[*_]*$/iu.test(c)) && cases.some(c => /\b\d{4}-\d{2}-\d{2}\b/.test(c));
    if (par || statut || tableau) n++;
  }
  return n;
}

/** Fichiers où une validation écrite aurait un effet : données et documents (pas tests/ ni .claude/, qui en citent pour exemple). */
// docs/audit-conformite.md est réécrit par l'audit à partir du registre : ce qu'il dit vient de data/statuts.json, déjà protégé.
const portee = rel => rel !== null && /\.(json|md)$/.test(rel) && !/^(tests|\.claude|node_modules)\//.test(rel) && rel !== 'docs/audit-conformite.md';
/** Contenus pédagogiques et registre : un fichier data/*.json. */
const donnee = rel => rel !== null && /^data\/[^/]+\.json$/.test(rel);
/** Le texte porte-t-il le statut « valide » (le mot exact, pas « invalide » ni « valider ») ? */
const motValide = texte => /(?<![\p{L}-])valide(?![\p{L}-])/u.test(String(texte ?? ''));

const RAISON_DONNEES = 'modifier ou retirer un contenu pédagogique existant (data/*.json) : à confirmer seulement si le porteur l\'a demandé (CLAUDE.md › Invariant 7 ; identifiants figés). Un ajout passe sans confirmation.';
const raisonValidation = quoi => `${quoi} : passer un contenu ou une règle en « validé » est réservé à une validation humaine, nom et date donnés par le formateur, qui l'écrit lui-même. Un audit, un script ou une IA ne valide jamais (CLAUDE.md › Invariant 5). Le mot seul reste permis (« non validé par un formateur », « Validé par : — »). ${RAPPEL_ACCORD}`;

const estObjet = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/** La valeur `v` figure-t-elle quelque part dans `x` (valeur, élément de liste ou champ, à toute profondeur) ? */
/** Élément déjà connu d'un banc : identifiant d'un élément du circuit, ou valeur déjà réparée par un composant. */
const elementConnu = (doc, v) => (Array.isArray(doc?.elements) && doc.elements.some(e => egal(e?.id, v)))
  || (Array.isArray(doc?.composants) && doc.composants.some(c => Array.isArray(c?.repare) && c.repare.some(r => egal(r, v))));
const aUnId = v => estObjet(v) && (typeof v.id === 'string' || typeof v.id === 'number');
function egal(a, b) {
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => egal(x, b[i]));
  if (estObjet(a)) return estObjet(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Object.hasOwn(b, k) && egal(a[k], b[k]));
  return a === b;
}

/**
 * Première modification d'un contenu existant entre deux états d'un fichier data/*.json ; null s'il n'y a que des ajouts.
 * Ajout permis : une entrée nouvelle (objet porteur d'un id dans une liste, clé nouvelle du registre « elements »), une
 * valeur ajoutée à la fin d'une liste (les cibles d'une fiche mémo), une clé nouvelle d'un conteneur sans id (racine
 * d'un fichier de liste ou du registre). Tout le reste est une modification : valeur changée, retirée ou réordonnée,
 * champ ajouté à une entrée existante (un objet porteur d'un id, comme un circuit du banc, et tout ce qu'il contient).
 */
export function entreeModifiee(a, b, chemin = '', entree = false, avant = a) {
  const ici = chemin || 'racine';
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) return ici;
    const restant = [...b];
    for (const [i, x] of a.entries()) {
      if (aUnId(x)) {
        const j = restant.findIndex(y => aUnId(y) && y.id === x.id);
        if (j < 0) return `${x.id} (retiré)`;
        const r = entreeModifiee(x, restant.splice(j, 1)[0], String(x.id), true, avant);
        if (r) return r;
      } else if (!egal(x, b[i])) return `${ici} (valeur ${i + 1} changée, retirée ou déplacée)`;
    }
    // Dans une entrée existante, une valeur ajoutée en fin de liste (distracteur, étape, domaine…) la modifie. Seules
    // s'allongent librement les listes où un nouveau contenu se rattache : cibles d'une fiche mémo, éléments qu'un
    // composant du banc répare (« repare », pour une nouvelle panne : seulement un élément absent de l'ancien fichier,
    // sinon des pannes existantes changent de solution). Une entrée nouvelle (objet porteur d'un id, comme une panne de
    // banc) reste un ajout.
    const libre = /\.cibles\.[^.]+$/.test(chemin) || (/\.repare$/.test(chemin) && b.slice(a.length).every(y => !elementConnu(avant, y)));
    if (entree && !libre && b.some((y, i) => i >= a.length && !aUnId(y))) return `${ici} (valeur ajoutée à une entrée existante)`;
    return null;
  }
  if (estObjet(a)) {
    if (!estObjet(b)) return ici;
    const strict = entree || aUnId(a);
    const nouveau = strict ? Object.keys(b).find(k => !Object.hasOwn(a, k)) : undefined;
    if (nouveau !== undefined) return `${ici} (champ ajouté : ${nouveau})`;
    for (const k of Object.keys(a)) {
      const c = chemin ? `${chemin}.${k}` : k;
      if (!Object.hasOwn(b, k)) return `${c} (retiré)`;
      if (k === 'elements' && !strict && estObjet(a[k]) && estObjet(b[k])) { // registre des statuts : chaque clé est une entrée
        for (const cle of Object.keys(a[k])) {
          if (!Object.hasOwn(b[k], cle)) return `${cle} (retiré)`;
          const r = entreeModifiee(a[k][cle], b[k][cle], cle, true, avant);
          if (r) return r;
        }
        continue;
      }
      const r = entreeModifiee(a[k], b[k], c, strict, avant);
      if (r) return r;
    }
    return null;
  }
  return egal(a, b) ? null : ici;
}

/** Entrée modifiée entre deux textes JSON (null : ajouts seulement, ou ancien texte illisible : rien à protéger). */
function donneeModifiee(avant, apres) {
  let a;
  try { a = JSON.parse(avant); } catch { return null; }
  try { return entreeModifiee(a, JSON.parse(apres)); } catch { return 'JSON illisible après la modification'; }
}

/** Identifiants de l'instantané tests/ids-figes.json retirés (« catégorie:id ») ; ancien texte illisible : aucun. */
export function idsRetires(avant, apres) {
  let a; let b;
  try { a = JSON.parse(avant); } catch { return []; }
  try { b = JSON.parse(apres); } catch { return ['(instantané illisible)']; }
  if (!estObjet(a)) return [];
  return Object.entries(a).filter(([, v]) => Array.isArray(v))
    .flatMap(([cat, ids]) => ids.filter(id => !(Array.isArray(b?.[cat]) && b[cat].includes(id))).map(id => `${cat}:${id}`));
}

// ---------- Chemins ----------

/** Chemin relatif à la racine du projet, avec des « / » ; null s'il est en dehors. */
function relatif(racine, fichier) {
  if (!fichier) return null;
  const r = path.relative(racine, path.resolve(racine, fichier)).split(path.sep).join('/');
  return r.startsWith('..') || path.isAbsolute(r) ? null : r;
}
const aGlob = m => /[*?[]/.test(m);
function globVersRegex(motif) {
  let re = '';
  for (let i = 0; i < motif.length; i++) {
    const c = motif[i];
    if (c === '*') { if (motif[i + 1] === '*') { re += '.*'; i++; } else re += '[^/]*'; }
    else if (c === '?') re += '[^/]';
    else if (c === '[') { const f = motif.indexOf(']', i + 1); if (f < 0) re += '\\['; else { re += `[${motif.slice(i + 1, f).replace(/^!/, '^')}]`; i = f; } }
    else re += c.replace(/[.+^${}()|\\]/g, '\\$&');
  }
  try { return new RegExp(`^${re}$`); } catch { return new RegExp(`^${motif.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`); }
}
const estAncetre = (a, b) => b.startsWith(a.endsWith('/') ? a : `${a}/`);
const ancetres = (c, racine) => { const l = []; for (let d = c; d.length >= racine.length && d !== path.dirname(d); d = path.dirname(d)) l.push(d); return l; };
/** Mot du shell avec ~, $HOME, $PWD et $CLAUDE_PROJECT_DIR développés. */
const developper = (mot, ctx) => String(mot).replace(/^~(?=\/|$)/, os.homedir())
  .replace(/\$\{?(PWD|CLAUDE_PROJECT_DIR|HOME)\}?/g, (_m, v) => (v === 'PWD' ? ctx.cwd : v === 'HOME' ? os.homedir() : ctx.env.racine));
const absolu = (mot, ctx) => path.resolve(ctx.cwd, developper(mot, ctx));

/** Le mot désigne-t-il le fichier protégé `rel` (chemin exact, motif glob, ou dossier parent si `recursif`) ? */
function couvre(mot, ctx, rel, recursif) {
  if (!mot || mot.startsWith('-')) return false;
  const abs = absolu(mot, ctx);
  const cible = path.join(ctx.env.racine, rel);
  if (aGlob(abs)) { const re = globVersRegex(abs); return re.test(cible) || (recursif && ancetres(cible, ctx.env.racine).some(a => re.test(a))); }
  return abs === cible || (recursif && estAncetre(abs, cible));
}
/** Le mot désigne-t-il tests/ ou un fichier de tests/ (ou, si `recursif`, un dossier qui contient tests/) ? */
function toucheTests(mot, ctx, recursif = false) {
  if (!mot || mot.startsWith('-')) return false;
  const abs = absolu(mot, ctx);
  if (/^tests(\/|$)/.test(relatif(ctx.env.racine, abs) ?? '')) return true;
  if (!recursif) return false;
  const tests = path.join(ctx.env.racine, 'tests');
  return aGlob(abs) ? ancetres(tests, ctx.env.racine).some(a => globVersRegex(abs).test(a)) : estAncetre(abs, tests);
}
const estSuiteDeTests = rel => rel !== null && /^tests\/.+\.mjs$/.test(rel);

// ---------- Lecture d'une commande shell (approchée : assez pour les garde-fous, pas un analyseur complet) ----------

/** Heredocs d'une commande : la ligne qui les reçoit (texte avant « << ») et leur corps. */
export function heredocs(commande) {
  const texte = String(commande ?? '');
  return [...texte.matchAll(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1([^\n]*)\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|$)/g)]
    .map(m => ({ ligne: texte.slice(texte.lastIndexOf('\n', m.index) + 1, m.index), reste: m[3], corps: m[4] }));
}

/** Commande sans le corps de ses heredocs (<<'EOF' … EOF) : un message de commit n'est pas une commande. */
export function sansHeredocs(commande) {
  return String(commande ?? '').replace(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g, (_m, _q, mot, reste) => `<<${mot}${reste}`);
}

/** Commande normalisée : lignes continuées (\ + retour) jointes, branche courante calculée remplacée par HEAD. */
function normaliser(commande) {
  return String(commande ?? '').replace(/\\\n/g, ' ')
    .replace(/\$\(\s*git\s+(?:branch\s+--show-current|rev-parse\s+--abbrev-ref\s+HEAD|symbolic-ref\s+--short\s+HEAD)\s*\)|`\s*git\s+(?:branch\s+--show-current|rev-parse\s+--abbrev-ref\s+HEAD|symbolic-ref\s+--short\s+HEAD)\s*`/g, 'HEAD');
}

/** Segments d'une commande : séparés par &&, ||, ;, |, & et les retours à la ligne, hors guillemets et heredocs. */
export function segments(commande) {
  const texte = sansHeredocs(commande);
  const liste = []; let courant = ''; let guillemet = null;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemet) {
      courant += c;
      if (c === '\\' && guillemet === '"') courant += texte[++i] ?? '';
      else if (c === guillemet) guillemet = null;
      continue;
    }
    if (c === '"' || c === '\'') { guillemet = c; courant += c; continue; }
    if (c === '\\') { courant += texte[i + 1] === '\n' ? ' ' : c + (texte[i + 1] ?? ''); i++; continue; }
    if (c === '&' && (courant.endsWith('>') || texte[i + 1] === '>')) { courant += c; continue; } // 2>&1, &>fichier
    if (c === '|' && courant.endsWith('>')) { courant += c; continue; } // >| fichier
    if (c === ';' || c === '\n' || c === '|' || c === '&') {
      if ((c === '&' || c === '|') && texte[i + 1] === c) i++;
      liste.push(courant); courant = '';
      continue;
    }
    courant += c;
  }
  liste.push(courant);
  return liste.map(s => s.trim()).filter(Boolean);
}

// Commandes « enveloppes » : la vraie commande suit (options à valeur listées pour être sautées).
const ENVELOPPES = {
  sudo: ['-u', '-g'], command: [], builtin: [], env: ['-u', '-C', '-S', '--unset', '--chdir'], nohup: [], time: ['-f', '-o'], exec: ['-a'],
  nice: ['-n', '--adjustment'], timeout: ['-s', '-k', '--signal', '--kill-after'], stdbuf: ['-i', '-o', '-e'], ionice: ['-c', '-n'],
  xargs: ['-n', '-I', '-i', '-d', '-L', '-P', '-s', '-a', '-E', '--delimiter', '--max-args', '--replace', '--max-procs', '--arg-file']
};

/**
 * Mots d'un segment, guillemets retirés ; sans ce qui précède la vraie commande : affectations (A=1 cmd), « ( », « { »,
 * « \ », mots-clés (if, then, do…), enveloppes (sudo, env, time, nohup, nice, timeout, exec, xargs…). Le tableau porte
 * `xargs: true` si la commande reçoit ses arguments de xargs.
 */
export function mots(segment) {
  const brut = segment.match(/"(?:\\.|[^"\\])*"|'[^']*'|\S+/g) ?? [];
  const liste = brut.map(m => m.replace(/^(['"])([\s\S]*)\1$/, '$2'));
  while (liste.length && /^[)}]+;?$/.test(liste.at(-1))) liste.pop();
  if (liste.length) liste[liste.length - 1] = liste.at(-1).replace(/[)}]+;?$/, '');
  let xargs = false;
  for (;;) {
    const m = liste[0];
    if (m === undefined) break;
    if (m === '(' || m === '{' || m === '!' || m === '((' || MOTS_CLES.has(m)) { liste.shift(); continue; }
    if (/^[({]./.test(m)) { liste[0] = m.slice(1); continue; }
    if (m.startsWith('\\') && m.length > 1) { liste[0] = m.slice(1); continue; }
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(m)) { liste.shift(); continue; }
    const nom = path.basename(m);
    if (!Object.hasOwn(ENVELOPPES, nom)) break;
    if (nom === 'xargs') xargs = true;
    liste.shift();
    while (liste.length && (liste[0].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(liste[0]))) {
      if (ENVELOPPES[nom].includes(liste.shift())) liste.shift();
    }
    if (nom === 'timeout' && /^\d/.test(liste[0] ?? '')) liste.shift();
  }
  if (xargs) liste.xargs = true;
  return liste;
}

/** Sous-commande git d'un segment (git -C dir push … → { sous: 'push', args, dossier }) ; null si ce n'est pas git. */
function git(liste) {
  if (path.basename(liste[0] ?? '') !== 'git') return null;
  let i = 1; let dossier = null;
  while (i < liste.length && liste[i].startsWith('-')) {
    if (liste[i] === '-C') { dossier = liste[i + 1]; i += 2; continue; }
    if (['-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env'].includes(liste[i])) { i += 2; continue; }
    i++;
  }
  return { sous: liste[i], args: liste.slice(i + 1), dossier };
}
const positionnels = args => args.filter(a => !a.startsWith('-'));
const valeurOption = (args, courte, longue) => {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === courte || (longue && args[i] === longue)) return args[i + 1];
    if (longue && args[i].startsWith(`${longue}=`)) return args[i].slice(longue.length + 1);
  }
  return null;
};

/** Cibles de redirection d'écriture d'un segment (>, >>, 1>, 2>, &>, >|) ; [] s'il n'y en a pas. */
function redirections(segment) {
  return [...segment.matchAll(/(^|[^>&0-9])(?:\d*|&)(>>?)\|?\s*(['"]?)([^\s'";|&<>]+)\3/g)].map(m => ({ ajout: m[2] === '>>', cible: m[4] }));
}

/**
 * Le segment écrit-il ou efface-t-il ce que `touche(mot, recursif, estUnNom)` désigne ? Renvoie un libellé, ou null.
 * Couvre : redirections, éditions sur place (sed, perl, ruby -i ; awk -i inplace), rm, tee, truncate, chmod, dd of=,
 * mv / cp / rsync / install / ln (cible finale, y compris dans un dossier ou avec -t), xargs, git rm / mv, find.
 */
function ecrit(seg, liste, ctx, touche, tousMots) {
  const cmd = path.basename(liste[0] ?? '');
  const args = liste.slice(1);
  const pos = positionnels(args);
  const recursif = args.some(a => /^-[a-zA-Z]*[rR]/.test(a) || a === '--recursive');
  if (redirections(seg).some(r => touche(r.cible, false))) return 'redirection';
  if (['sed', 'perl', 'ruby'].includes(cmd) && args.some(a => SUR_PLACE.test(a) || a.startsWith('--in-place')) && pos.some(m => touche(m, false))) return `${cmd} -i`;
  if (['awk', 'gawk'].includes(cmd) && liste.includes('inplace') && pos.some(m => touche(m, false))) return 'awk -i inplace';
  if (['rm', 'unlink', 'shred', 'truncate', 'tee', 'chmod', 'chown'].includes(cmd) && pos.some(m => touche(m, recursif))) return cmd;
  if (cmd === 'dd' && args.some(a => a.startsWith('of=') && touche(a.slice(3), false))) return 'dd';
  if (['mv', 'cp', 'rsync', 'install', 'ln'].includes(cmd)) {
    const t = valeurOption(args, '-t', '--target-directory');
    const sources = t ? pos.filter(p => p !== t) : pos.slice(0, -1);
    const dest = t ?? pos.at(-1);
    if (dest && sources.length) {
      const dossier = Boolean(t) || dest.endsWith('/') || ctx.env.estDossier?.(absolu(dest, ctx));
      const cibles = dossier ? sources.map(s => path.join(developper(dest, ctx), path.basename(s))) : [dest];
      if (cibles.some(c => touche(c, false))) return cmd;
      if (cmd === 'mv' && sources.some(s => touche(s, true))) return 'mv';
    }
  }
  if (liste.xargs && ['rm', 'unlink', 'shred', 'truncate', 'mv', 'sed', 'perl', 'tee'].includes(cmd) && tousMots.some(m => touche(m, true))) return `xargs ${cmd}`;
  const g = git(liste);
  if (g && ['rm', 'mv'].includes(g.sous) && positionnels(g.args).some(m => touche(m, true))) return `git ${g.sous}`;
  if (cmd === 'find') {
    const i = args.findIndex(a => /^[-(!]/.test(a));
    const departs = (i < 0 ? args : args.slice(0, i));
    const expr = i < 0 ? [] : args.slice(i);
    const detruit = expr.includes('-delete') || expr.some((a, k) => ['-exec', '-execdir', '-ok', '-okdir'].includes(a)
      && (/^(rm|unlink|shred|truncate|mv|tee|cp|dd)$/.test(path.basename(expr[k + 1] ?? ''))
        || (/^(sed|perl|ruby)$/.test(path.basename(expr[k + 1] ?? '')) && expr.slice(k + 2).some(x => SUR_PLACE.test(x)))));
    const noms = expr.flatMap((a, k) => (['-name', '-iname'].includes(a) ? [expr[k + 1] ?? ''] : []));
    if (detruit && (departs.length ? departs : ['.']).some(d => touche(d, true)) && (!noms.length || noms.some(n => touche(n, false, true)))) return 'find';
  }
  return null;
}

// ---------- Règles ----------

/** Règle 1 (outils d'édition) : js/circuit.js. */
function circuitEdite(rel) {
  return rel === CIRCUIT ? `js/circuit.js est figé (solveur électrique du banc) : aucune modification. ${RAPPEL_ACCORD}` : null;
}

/** Règle 3 (outils d'édition et commit) : un fichier de tests/ vidé, une suite privée de vérifications, une suite désinscrite. */
function testAffaibli(rel, avant, apres) {
  if (rel === null || !/^tests\//.test(rel) || avant === null) return null;
  if (!String(apres).trim() && String(avant).trim()) return `${rel} : vider un fichier de tests est interdit. ${RAPPEL_ACCORD}`;
  if (rel === LANCEUR && compterSuites(apres) < compterSuites(avant)) {
    return `${rel} : ${compterSuites(avant) - compterSuites(apres)} suite(s) retirée(s) de SUITES (${compterSuites(avant)} → ${compterSuites(apres)}) : elle(s) ne serai(en)t plus jamais lancée(s), CI comprise. ${RAPPEL_ACCORD}`;
  }
  if (rel === IDS_FIGES) {
    const retires = idsRetires(avant, apres);
    if (retires.length) return `${rel} : ${retires.length} identifiant(s) figé(s) retiré(s) de l'instantané (${retires.slice(0, 4).join(', ')}${retires.length > 4 ? '…' : ''}). Un identifiant de contenu ne disparaît jamais (les sauvegardes en dépendent) : on ajoute, on ne retire pas. ${RAPPEL_ACCORD}`;
  }
  if (!estSuiteDeTests(rel)) return null;
  const a = compterVerifications(avant); const b = compterVerifications(apres);
  if (b < a) {
    return `${rel} : ${a - b} vérification${a - b > 1 ? 's' : ''} t.ok(…) retirée${a - b > 1 ? 's' : ''} (${a} → ${b}). Ne jamais supprimer ni affaiblir un test : remplace une vérification par une autre au moins aussi stricte, sans en diminuer le nombre. ${RAPPEL_ACCORD}`;
  }
  return null;
}

/** Contenu d'un fichier après une édition Edit / MultiEdit (null si le fichier n'existe pas ou si l'ancien texte manque). */
function apresEdition(avant, edits) {
  let texte = avant;
  for (const e of edits) {
    if (typeof e?.old_string !== 'string' || !texte.includes(e.old_string)) return null;
    texte = e.replace_all ? texte.split(e.old_string).join(e.new_string ?? '') : texte.replace(e.old_string, () => e.new_string ?? '');
  }
  return texte;
}

const RAISON_REGLAGES = 'modifier les garde-fous ou les réglages de Claude Code (.claude/settings*.json, .claude/hooks/garde-fous.mjs) : à confirmer seulement si le porteur l\'a demandé.';
const RAISON_TESTEUR = 'modifier creerTesteur() de tests/outils.mjs change le décompte de toutes les vérifications : à confirmer seulement si le porteur l\'a demandé.';

function deciderEdition(entree, env) {
  const ti = entree.tool_input ?? {};
  const rel = relatif(env.racine, ti.file_path ?? ti.notebook_path);
  const circuit = circuitEdite(rel);
  if (circuit) return { decision: 'deny', raison: circuit };
  if (REGLAGES.includes(rel)) return { decision: 'ask', raison: RAISON_REGLAGES };
  const tests = rel !== null && /^tests\//.test(rel);
  if (!tests && !portee(rel)) return null;
  const outil = entree.tool_name;
  const avant = env.lire(path.join(env.racine, rel));
  if (avant === null) { // nouveau fichier : rien à protéger, sauf une validation écrite d'emblée
    return outil === 'Write' && portee(rel) && compterValidations(ti.content, rel) > 0
      ? { decision: 'deny', raison: raisonValidation(`${rel} (nouveau fichier)`) } : null;
  }
  const apres = outil === 'Write' ? ti.content ?? ''
    : outil === 'Edit' ? apresEdition(avant, [ti])
    : outil === 'MultiEdit' ? apresEdition(avant, Array.isArray(ti.edits) ? ti.edits : [])
    : null;
  if (apres === null) return null; // l'outil échouera de lui-même (texte introuvable)
  if (portee(rel)) {
    const a = compterValidations(avant, rel); const b = compterValidations(apres, rel);
    if (b > a) return { decision: 'deny', raison: raisonValidation(`${rel} : ${b - a} validation(s) ajoutée(s)`) };
    const modifiee = donnee(rel) ? donneeModifiee(avant, apres) : null;
    return modifiee ? { decision: 'ask', raison: `${rel} › ${modifiee} : ${RAISON_DONNEES}` } : null;
  }
  const affaibli = testAffaibli(rel, avant, apres);
  if (affaibli) return { decision: 'deny', raison: affaibli };
  if (rel === OUTILS_TESTS && testeur(apres) !== testeur(avant)) return { decision: 'ask', raison: RAISON_TESTEUR };
  return null;
}

/** git checkout / restore qui ramène js/circuit.js à HEAD ou à main (sans source, ou source sûre) : permis. */
function remiseEnEtat(g) {
  const args = g.args;
  if (g.sous === 'restore') {
    const source = valeurOption(args, '-s', '--source') ?? args.find(a => /^-s./.test(a))?.slice(2) ?? null;
    return source === null || SOURCES_SURES.has(source);
  }
  const tiret = args.indexOf('--');
  const avant = positionnels(tiret >= 0 ? args.slice(0, tiret) : args.slice(0, -1));
  return avant.length === 0 || (avant.length === 1 && SOURCES_SURES.has(avant[0]));
}

/**
 * Branche extraite par un git checkout / switch (pour juger un push placé plus loin dans la même commande) : son nom,
 * « ? » si on ne peut pas la connaître (git switch -, --detach), undefined si ce n'est pas un changement de branche
 * (checkout de fichiers, autre sous-commande).
 */
function brancheApres(g, ctx) {
  if (!g || !['checkout', 'switch'].includes(g.sous) || g.args.includes('--')) return undefined;
  const a = g.args;
  const nouvelle = valeurOption(a, '-b', null) ?? valeurOption(a, '-B', null) ?? valeurOption(a, '-c', '--create')
    ?? valeurOption(a, '-C', '--force-create') ?? valeurOption(a, '--orphan', null);
  if (nouvelle) return nouvelle;
  const pos = positionnels(a);
  if (a.includes('-') || a.includes('--detach') || a.includes('-d') || /^@\{-\d+\}$/.test(pos[0] ?? '')) return '?';
  if (pos.length !== 1) return undefined;
  if ((a.includes('--track') || a.includes('-t')) && pos[0].includes('/')) return pos[0].slice(pos[0].indexOf('/') + 1);
  if (ctx.env.lire(absolu(pos[0], ctx)) !== null) return undefined; // un fichier, pas une branche
  return pos[0];
}

/** Règle 1 (shell) : une commande qui écrirait dans js/circuit.js. */
function circuitShell(seg, liste, ctx, tousMots) {
  const g = git(liste);
  const gctx = g?.dossier ? { ...ctx, cwd: absolu(g.dossier, ctx) } : ctx;
  const touche = (m, recursif) => couvre(m, gctx, CIRCUIT, recursif);
  const refus = quoi => `js/circuit.js est figé (solveur électrique du banc) : cette commande le modifierait (${quoi} : « ${seg.slice(0, 80)} »). Pour le lire : cat, grep, sed -n, git show. Pour le remettre en état : ${REMISE}. ${RAPPEL_ACCORD}`;
  const quoi = ecrit(seg, liste, gctx, (m, r, nom) => (nom ? globVersRegex(m).test('circuit.js') : touche(m, r)), tousMots);
  if (quoi) return refus(quoi);
  if (g && ['checkout', 'restore'].includes(g.sous)) {
    const tiret = g.args.indexOf('--');
    const chemins = tiret >= 0 ? g.args.slice(tiret + 1) : positionnels(g.args);
    if (chemins.some(m => touche(m, false)) && !remiseEnEtat(g)) return refus(`git ${g.sous} depuis une autre source`);
  }
  if (g && ['apply', 'am'].includes(g.sous) && /circuit\.js/.test(seg)) return refus(`git ${g.sous}`);
  if (g && ['merge', 'rebase', 'cherry-pick', 'revert'].includes(g.sous)) {
    const refs = positionnels(g.args).filter(r => !['origin'].includes(r));
    const r = refs.find(ref => ctx.env.circuitChange?.(g.sous, ref, gctx.cwd));
    if (r) return refus(`git ${g.sous} ${r} apporte une modification de js/circuit.js`);
  }
  return null;
}

/** Règle 3 (shell) : une commande qui effacerait, viderait, écraserait ou sortirait un fichier de tests/. */
function testsShell(seg, liste, ctx, tousMots) {
  const refus = quoi => `${quoi} : supprimer ou affaiblir un test est interdit (« ${seg.slice(0, 80)} »). Pour modifier une suite, utilise Edit ou Write (le nombre de vérifications est contrôlé). ${RAPPEL_ACCORD}`;
  const g = git(liste);
  const gctx = g?.dossier ? { ...ctx, cwd: absolu(g.dossier, ctx) } : ctx;
  const touche = (m, recursif = false) => toucheTests(m, gctx, recursif);
  const cmd = path.basename(liste[0] ?? '');
  const args = liste.slice(1);
  const pos = positionnels(args);
  const recursif = args.some(a => /^-[a-zA-Z]*[rR]/.test(a) || a === '--recursive');
  if (['rm', 'unlink', 'shred', 'truncate', 'rmdir'].includes(cmd) && pos.some(m => touche(m, recursif || cmd === 'rmdir'))) return refus('Fichier de tests/ effacé');
  if (g?.sous === 'rm' && positionnels(g.args).some(m => touche(m, true))) return refus('Fichier de tests/ retiré du dépôt');
  if (g?.sous === 'clean' && g.args.some(a => /^-[a-zA-Z]*f/.test(a) || a === '--force')) {
    const tiret = g.args.indexOf('--');
    const chemins = tiret >= 0 ? g.args.slice(tiret + 1) : positionnels(g.args);
    if ((chemins.length ? chemins : ['.']).some(m => touche(m, true))) return refus('git clean sur tests/ (fichiers non suivis effacés sans retour)');
  }
  if (cmd === 'mv' || g?.sous === 'mv') {
    const a = g ? g.args : args;
    const t = valeurOption(a, '-t', '--target-directory');
    const p = positionnels(a);
    const sources = t ? p.filter(x => x !== t) : p.slice(0, -1);
    const dest = t ?? p.at(-1);
    if (dest && sources.length && sources.some(s => touche(s, true)) && !touche(dest)) return refus('Fichier de tests/ déplacé hors de tests/');
  }
  if (cmd === 'find') {
    const i = args.findIndex(a => /^[-(!]/.test(a));
    const depuisTests = (i < 0 ? args : args.slice(0, i)).some(d => touche(d));
    const quoi = ecrit(seg, liste, gctx, (m, r, nom) => (nom ? depuisTests || /\.(mjs|js|json)$|\*$/.test(m) : touche(m, r)), tousMots);
    if (quoi) return refus('Fichiers de tests/ effacés');
  }
  if (liste.xargs && ['rm', 'unlink', 'shred', 'truncate', 'mv'].includes(cmd) && tousMots.some(m => touche(m, true))) return refus(`xargs ${cmd} sur tests/`);
  for (const r of redirections(seg)) {
    if (!r.ajout && touche(r.cible) && gctx.env.lire(absolu(r.cible, gctx)) !== null) return refus(`${r.cible} écrasé par une redirection`);
  }
  if ((['sed', 'perl', 'ruby'].includes(cmd) && args.some(a => SUR_PLACE.test(a) || a.startsWith('--in-place')))
    || (['awk', 'gawk'].includes(cmd) && liste.includes('inplace'))) {
    if (pos.some(m => touche(m) && /\.mjs$/.test(m))) return refus('Suite de tests modifiée sur place (sed / perl / awk -i)');
  }
  if (['cp', 'install', 'rsync'].includes(cmd)) {
    const dest = valeurOption(args, '-t', '--target-directory') ?? pos.at(-1);
    if (dest && touche(dest) && /\.mjs$/.test(dest) && gctx.env.lire(absolu(dest, gctx)) !== null) return refus(`${dest} écrasé par ${cmd}`);
  }
  const ids = ecrit(seg, liste, gctx, (m, _r, nom) => (nom ? /ids-figes\.json$|\*$/.test(m) : toucheSi(m, gctx, rel => rel === IDS_FIGES, [IDS_FIGES])), tousMots);
  if (ids) return `${IDS_FIGES} modifié par le shell (${ids} : « ${seg.slice(0, 80)} ») : utilise Edit ou Write, qui contrôlent qu'aucun identifiant figé n'est retiré. ${RAPPEL_ACCORD}`;
  return null;
}

/**
 * Règle 2 : git push vers main. Renvoie un refus, une demande de confirmation (destination calculée, branche inconnue
 * après un changement de branche) ou null. La branche courante est celle du disque, ou celle qu'un git checkout /
 * switch placé plus tôt dans la même commande aura extraite (ctx.branche).
 */
function pushVersMain(liste, ctx) {
  const g = git(liste);
  if (g?.sous !== 'push') return null;
  // Forme exacte « git push <adresse complète> main », sans option : ni dossier courant ni nom de remote à deviner, ni --force ni suppression.
  const envoi = liste.filter(m => !/^\d*[<>]/.test(m));
  if (!liste.xargs && envoi.length === 4 && /^([\w./-]+:)?main$/.test(envoi[3]) && ctx.env.depotsLibres?.includes(empreinte(envoi[2]))) return null;
  const deny = { decision: 'deny', raison: `Push vers main refusé. ${RAPPEL_ACCORD} Pousse la branche de travail, puis, après son accord, ouvre une pull request (gh pr create) et fusionne-la (gh pr merge : il confirmera). Autre dépôt dont il a ouvert main : écris l'adresse complète, sans option (git push https://… main).` };
  const inconnue = { decision: 'ask', raison: 'git push après un changement de branche dont le nom n\'est pas connu d\'avance (git switch -, --detach) : à confirmer seulement si la branche poussée n\'est pas main.' };
  const calculee = { decision: 'ask', raison: 'git push vers une destination calculée ($…) : à confirmer seulement si elle ne désigne pas main.' };
  if (g.args.some(a => a === '--all' || a === '--mirror' || a === '--branches')) return deny;
  const AVEC_VALEUR = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
  const pos = [];
  for (let i = 0; i < g.args.length; i++) {
    const a = g.args[i];
    if (AVEC_VALEUR.has(a)) { i++; continue; }
    if (!a.startsWith('-')) pos.push(a);
  }
  const branche = () => (g.dossier ? ctx.env.branche(absolu(g.dossier, ctx)) : ctx.branche ?? ctx.env.branche(ctx.cwd));
  const courante = () => { const b = branche(); return b === 'main' ? deny : b === '?' ? inconnue : null; };
  const refspecs = pos.slice(1);
  if (!refspecs.length) return g.args.includes('--tags') ? null : courante();
  let confirmer = null;
  for (const r of refspecs) {
    if (/[$`]/.test(r)) { confirmer ??= calculee; continue; }
    let dest = (r.includes(':') ? r.slice(r.lastIndexOf(':') + 1) : r).replace(/^\+/, '');
    if (dest === '@') dest = 'HEAD';
    if (dest.includes('*') || /^(refs\/)?(heads\/)?main$/.test(dest)) return deny;
    if (dest === 'HEAD') { const c = courante(); if (c === deny) return deny; if (c) confirmer ??= c; }
  }
  return confirmer;
}

/** Règle 2 (confirmation) : fusion d'une pull request, donc écriture sur main par GitHub. */
function fusionPR(seg, liste) {
  if (path.basename(liste[0] ?? '') !== 'gh') return null;
  if ((liste[1] === 'pr' && liste[2] === 'merge') || (liste[1] === 'api' && /\/(merges|pulls\/\d+\/merge)\b/.test(seg))) {
    return 'Fusion sur main (déploiement en production) : à confirmer seulement si le porteur a donné son accord explicite pour cette étape.';
  }
  return null;
}

/** Le commit prend-il la copie de travail (-a, -i, -o, chemins nommés) plutôt que l'index seul ? */
function commitCopieDeTravail(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') return i < args.length - 1;
    if (/^--(all|include|only)$/.test(a)) return true;
    if (/^--(message|file|reuse-message|reedit-message|author|date|template|fixup|squash|trailer|cleanup|pathspec-from-file)$/.test(a)) { i++; continue; }
    if (a.startsWith('--')) continue;
    if (/^-[a-zA-Z]+$/.test(a)) {
      const lettres = a.slice(1);
      const k = lettres.search(/[mFCct]/); // option à valeur : la suite du mot est sa valeur, sinon le mot suivant
      if (/[aio]/.test(k < 0 ? lettres : lettres.slice(0, k))) return true;
      if (k === lettres.length - 1) i++;
      continue;
    }
    return true; // un chemin nommé : git commit <chemins> prend la copie de travail
  }
  return false;
}

/** Options d'un commit sans -a / --all (« -am » devient « -m ») : { reste, tout: -a était là }. */
function sansOptionTout(args) {
  const reste = []; let tout = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { reste.push(...args.slice(i)); break; }
    if (a === '--all') { tout = true; continue; }
    if (/^-[a-zA-Z]+$/.test(a)) {
      const lettres = a.slice(1); const k = lettres.search(/[mFCct]/); // option à valeur : la suite est sa valeur
      const avant = k < 0 ? lettres : lettres.slice(0, k);
      if (avant.includes('a')) { tout = true; const l = avant.replaceAll('a', '') + (k < 0 ? '' : lettres.slice(k)); if (l) reste.push(`-${l}`); continue; }
    }
    reste.push(a);
  }
  return { reste, tout };
}

/** Commit : il ne doit inclure ni js/circuit.js modifié, ni test supprimé, affaibli ou désinscrit. */
function commitProtege(liste, ctx) {
  const g = git(liste);
  if (g?.sous !== 'commit') return null;
  const env = ctx.env;
  // Un git add placé plus tôt dans la même commande n'a pas encore tourné : l'index lu ici serait l'ancien. On le rejoue
  // sur une copie de l'index (simulerAjouts), avec « git add -u » pour un commit -a. Si c'est impossible (git mv ou
  // git rm, chemins nommés, git add caché dans bash -c ou xargs), on juge la copie de travail ET les fichiers non
  // suivis, que ce git add a pu prendre.
  const copieDeTravail = commitCopieDeTravail(g.args);
  const { reste, tout: optionTout } = sansOptionTout(g.args);
  const toutSeul = optionTout && !commitCopieDeTravail(reste);
  const ajouts = ctx.ajouts ?? [];
  const simulable = ajouts.length > 0 && !ctx.ajoutsCaches && (!copieDeTravail || toutSeul);
  const vue = simulable ? env.simulerAjouts?.(toutSeul ? [...ajouts, { sous: 'add', args: ['-u'], dossier: ctx.cwd }] : ajouts) ?? null : null;
  const ajoutIncertain = !vue && (ajouts.length > 0 || Boolean(ctx.ajoutsCaches));
  const tout = copieDeTravail || ajoutIncertain;
  const aCommiter = fichier => (vue ? vue.versionACommiter(fichier) : env.versionACommiter(fichier, tout));
  if (env.differe(CIRCUIT)) return `Commit refusé : js/circuit.js est modifié par rapport au dernier commit. Il est figé ; remets-le en état (${REMISE}). ${RAPPEL_ACCORD}`;
  // Seul un git add (visible ou caché) peut faire entrer un fichier non suivi : pas un git rm ni un git mv.
  const ajoutDeNonSuivis = ajoutIncertain && (ajouts.some(a => ['add', 'stage'].includes(a.sous)) || Boolean(ctx.ajoutsCaches));
  for (const fichier of ajoutDeNonSuivis ? (env.nonSuivis?.('.') ?? []).filter(portee) : []) {
    const n = compterValidations(env.lire(path.join(env.racine, fichier)) ?? '', fichier);
    if (n > 0) return `Commit refusé : ${raisonValidation(`${fichier} (nouveau fichier, qu'un git add de la commande pourrait prendre : ajouts impossibles à rejouer) : ${n} validation(s)`)} Si c'est le formateur lui-même qui l'a écrite, c'est à lui de la commiter.`;
  }
  for (const { statut, fichier, ancien } of vue ? vue.changements : env.changements(tout)) {
    const avantRel = ancien ?? fichier;
    if (statut !== 'D' && portee(fichier)) {
      const n = compterValidations(aCommiter(fichier), fichier) - compterValidations(env.versionCommit(avantRel), avantRel);
      if (n > 0) return `Commit refusé : ${raisonValidation(`${fichier} : ${n} validation(s) ajoutée(s)`)} Si c'est le formateur lui-même qui l'a écrite, c'est à lui de la commiter.`;
    }
    if (!/^tests\//.test(avantRel)) continue;
    if (statut === 'D') return `Commit refusé : ${fichier} supprimé (s'il a été renommé par mv dans tests/, fais d'abord git add -A tests/). ${RAPPEL_ACCORD}`;
    if (!/^tests\//.test(fichier)) return `Commit refusé : ${avantRel} déplacé hors de tests/ (${fichier}). ${RAPPEL_ACCORD}`;
    const affaibli = testAffaibli(avantRel, env.versionCommit(avantRel), aCommiter(fichier));
    if (affaibli) return `Commit refusé : ${affaibli}`;
  }
  return null;
}

const ECRIT = /writeFile|appendFile|createWriteStream|copyFile|\brename(Sync)?\s*\(|\bunlink(Sync)?\s*\(|\brmSync\s*\(|\btruncate(Sync)?\s*\(|\bopen\s*\([^)]*,\s*['"][wax+]|\bopen\s*\([^)]*['"]\+?>|write_text|write_bytes|shutil\.(copy|move)|os\.(remove|rename|replace|unlink)/;

/** Scripts d'interpréteur d'une commande : en ligne (node -e …, python -c …) ou en heredoc (python3 <<EOF … EOF). */
function scripts(commande) {
  const commandeDe = ligne => path.basename(mots(segments(ligne).at(-1) ?? '')[0] ?? '');
  return [
    ...segments(commande).filter(s => INTERPRETES.has(path.basename(mots(s)[0] ?? ''))),
    ...heredocs(commande).filter(h => INTERPRETES.has(commandeDe(h.ligne))).map(h => h.corps)
  ];
}

/** Règle 1 (script en ligne ou en heredoc) : un interpréteur qui écrirait dans js/circuit.js. */
function circuitScript(commande) {
  return scripts(commande).some(s => /circuit\.js/.test(s) && ECRIT.test(s))
    ? `js/circuit.js est figé (solveur électrique du banc) : ce script semble y écrire. Si ce n'est pas le cas, écris le script dans un fichier avec Write, puis lance-le. ${RAPPEL_ACCORD}` : null;
}

/** Règle 4 (script) : un interpréteur qui écrirait une validation (registre ou document) ; données modifiées : à confirmer. */
function validationScript(commande) {
  const liste = scripts(commande).filter(s => ECRIT.test(s));
  if (liste.some(s => (/statuts\.json/.test(s) && motValide(s)) || (/\.(md|json)\b/.test(s) && compterValidations(s, /\.json\b/.test(s) ? 'x.json' : '') > 0))) {
    return { decision: 'deny', raison: raisonValidation('ce script semble écrire une validation') };
  }
  if (liste.some(s => /ids-figes\.json/.test(s))) {
    return { decision: 'deny', raison: `ce script semble écrire ${IDS_FIGES} : utilise Edit ou Write, qui contrôlent qu'aucun identifiant figé n'est retiré. Si le script ne fait que le lire, écris-le dans un fichier avec Write, puis lance-le. ${RAPPEL_ACCORD}` };
  }
  return liste.some(s => /data\/[^\s'"]*\.json/.test(s)) ? { decision: 'ask', raison: `script qui écrit dans data/ : ${RAISON_DONNEES}` } : null;
}

/**
 * Le mot désigne-t-il un fichier du projet pour lequel `test(rel)` est vrai (un motif glob : s'il en couvre un) ? Avec
 * `recursif` (rm -r, git rm -r, mv d'un dossier), aussi un dossier qui contient l'un des `exemples`.
 */
function toucheSi(mot, ctx, test, exemples, recursif = false) {
  if (!mot || mot.startsWith('-')) return false;
  const rel = relatif(ctx.env.racine, absolu(mot, ctx));
  if (rel === null) return false;
  if (recursif && !aGlob(rel) && exemples.some(e => rel === '' || estAncetre(rel, e))) return true;
  if (!aGlob(rel)) return test(rel);
  const re = globVersRegex(rel);
  return exemples.some(e => re.test(e));
}

/**
 * Règle 4 (shell) : une commande qui écrirait une validation. Écrire dans data/statuts.json (ou data/) une commande
 * qui porte le mot « valide » ; écrire dans un fichier de données ou de document une ligne « Validé par : <nom> ».
 * Le texte lu est la commande entière, heredocs compris (cat > f <<EOF … EOF). Lecture approchée : filet après coup.
 */
function validationShell(seg, liste, ctx, tousMots, texte) {
  const registre = ecrit(seg, liste, ctx, (m, _r, nom) => (nom ? globVersRegex(m).test('statuts.json') : toucheSi(m, ctx, rel => rel === STATUTS, [STATUTS])), tousMots);
  if (registre && motValide(texte)) return raisonValidation(`${STATUTS} (${registre}) : la commande porte le statut « valide »`);
  // Une cible .json nommée : le texte se lit comme un .json, où tout est entre guillemets (pas de citation).
  let json = false;
  const doc = ecrit(seg, liste, ctx, (m, _r, nom) => {
    const oui = nom ? /\.(md|json)$|\*$/.test(m) : toucheSi(m, ctx, portee, ['docs/decisions.md', STATUTS, 'README.md']);
    if (oui && /\.json$/.test(m)) json = true;
    return oui;
  }, tousMots);
  if (doc && compterValidations(texte, json ? 'x.json' : '') > 0) return raisonValidation(`${doc} : la commande écrit une ligne qui déclare une validation`);
  return null;
}

/** Sonde (outils/sonde-garde-fous.mjs) lancée par node : toujours refusée, ce refus prouve que le garde-fou est branché. */
/** Le segment lance-t-il la sonde ? node (après d'éventuelles variables VAR=…), ses options, puis le script. */
export function lanceSonde(liste) {
  const i = liste.findIndex(m => !/^[A-Za-z_]\w*=/.test(m));
  if (i < 0 || path.basename(liste[i]) !== 'node') return false;
  const script = liste.slice(i + 1).find(m => !m.startsWith('-'));
  return script !== undefined && path.basename(script) === 'sonde-garde-fous.mjs';
}
const RAISON_SONDE = 'actif. La sonde (outils/sonde-garde-fous.mjs) est refusée avant de s\'exécuter, comme prévu : ce refus est normal.';

/** « git … add » ou « git … stage », options de git comprises (-C <dossier>, -c <clé=valeur>, --git-dir=…). */
const GIT_AJOUT = /\bgit\s+(?:(?:-[Cc]\s+\S+|--(?:git-dir|work-tree|namespace)(?:=|\s+)\S+|-\S+)\s+)*(?:add|stage)\b/;

function deciderCommande(commande, ctx, profondeur = 0) {
  if (profondeur > 3) return null;
  const texte = normaliser(commande);
  const script = circuitScript(texte);
  if (script) return { decision: 'deny', raison: script };
  const segs = segments(texte);
  const tousMots = segs.flatMap(s => mots(s));
  const local = { ...ctx };
  let confirmer = null;
  const noter = r => { if (r?.decision === 'ask') confirmer ??= r; return r?.decision === 'deny' ? r : null; };
  const parScript = noter(validationScript(texte));
  if (parScript) return parScript;
  // Heredocs lus par un shell (bash <<EOF … EOF) : un git add qui s'y cache rend incertain tout commit de la commande.
  // Lu par un shell : « bash <<EOF », ou envoyé à un shell par un tube (« cat <<EOF | bash »).
  const luParUnShell = h => {
    const parts = segments(`${h.ligne}<<X${h.reste}`);
    const k = parts.findIndex(p => p.includes('<<X'));
    return [parts[k], /^\s*\|(?!\|)/.test(h.reste) ? parts[k + 1] : undefined].some(p => p && SHELLS.has(path.basename(mots(p)[0] ?? '')));
  };
  const shellsLus = heredocs(texte).filter(luParUnShell);
  if (shellsLus.some(h => GIT_AJOUT.test(h.corps))) local.ajoutsCaches = true;
  for (const seg of segs) {
    const liste = mots(seg);
    if (lanceSonde(liste)) return { decision: 'deny', raison: RAISON_SONDE };
    const cmd = path.basename(liste[0] ?? '');
    if (cmd === 'cd' || cmd === 'pushd') {
      if (liste[1] !== '-') local.cwd = liste[1] ? absolu(liste[1], local) : os.homedir();
      if (relatif(ctx.env.racine, local.cwd) === null) delete local.branche; // autre dépôt : sa branche se lit sur le disque
      continue;
    }
    if (SHELLS.has(cmd) && liste.includes('-c')) {
      const r = noter(deciderCommande(liste[liste.indexOf('-c') + 1] ?? '', local, profondeur + 1));
      if (r) return r;
    }
    if (cmd === 'eval') {
      const r = noter(deciderCommande(liste.slice(1).join(' '), local, profondeur + 1));
      if (r) return r;
    }
    const refus = circuitShell(seg, liste, local, tousMots) ?? testsShell(seg, liste, local, tousMots) ?? commitProtege(liste, local)
      ?? validationShell(seg, liste, local, tousMots, texte);
    if (refus) return { decision: 'deny', raison: refus };
    const donnees = ecrit(seg, liste, local, (m, r, nom) => (nom ? /\.json$|\*$/.test(m) : toucheSi(m, local, donnee, [STATUTS, 'data/pannes.json'], r)), tousMots);
    if (donnees) noter({ decision: 'ask', raison: `${donnees} sur data/ : ${RAISON_DONNEES}` });
    const push = noter(pushVersMain(liste, local));
    if (push) return push;
    const fusion = fusionPR(seg, liste);
    if (fusion) noter({ decision: 'ask', raison: fusion });
    const reglages = ecrit(seg, liste, local, (m, r, nom) => (nom ? REGLAGES.some(p => globVersRegex(m).test(path.basename(p))) : REGLAGES.some(p => couvre(m, local, p, r))), tousMots);
    if (reglages) noter({ decision: 'ask', raison: RAISON_REGLAGES });
    const g = git(liste);
    if (g && !g.dossier) { const b = brancheApres(g, local); if (b !== undefined) local.branche = b; }
    // git add caché (bash -c "git add -A", xargs git add, $(…)) : impossible à rejouer, le commit qui suit sera jugé large.
    if (g && liste.xargs) { if (['add', 'stage'].includes(g.sous)) local.ajoutsCaches = true; }
    else if (g && ['add', 'stage', 'rm', 'mv'].includes(g.sous)) local.ajouts = [...(local.ajouts ?? []), { sous: g.sous, args: g.args, dossier: g.dossier ? absolu(g.dossier, local) : local.cwd }];
    else if (!g && GIT_AJOUT.test(seg)) local.ajoutsCaches = true; // pas dans le message d'un git commit
  }
  for (const h of shellsLus) {
    const r = noter(deciderCommande(h.corps, ctx, profondeur + 1));
    if (r) return r;
  }
  return confirmer;
}

/**
 * Décision du garde-fou pour un appel d'outil (entrée du hook PreToolUse). null : laisser passer.
 * @param {{ tool_name?: string, tool_input?: any, cwd?: string }} entree
 * @param {ReturnType<typeof environnementReel>} env accès au disque et à git (remplaçable dans les tests)
 * @returns {{ decision: 'deny' | 'ask', raison: string } | null}
 */
export function decider(entree, env) {
  if (entree?.tool_name === 'Bash') return deciderCommande(entree.tool_input?.command ?? '', { env, cwd: entree.cwd ?? env.racine });
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(entree?.tool_name)) return deciderEdition(entree, env);
  return null;
}

/**
 * Filet après une commande shell (PostToolUse) : ce qui a changé malgré la lecture approchée des commandes.
 * Un fichier de tests/ « supprimé » dont une copie identique, non encore suivie, est apparue dans tests/ est un
 * renommage par mv : rien à signaler.
 * @returns {string[]} alertes (vide : rien à signaler)
 */
export function bilanApres(env) {
  const alertes = [];
  if (env.differe(CIRCUIT)) alertes.push(`js/circuit.js vient d'être modifié : remets-le en état tout de suite (${REMISE}).`);
  if (env.circuitHorsMain?.()) alertes.push('js/circuit.js du commit extrait (HEAD) diffère de main : annule ce commit ou cette fusion (le fichier est figé) ; si tu as seulement extrait une autre branche pour la lire, reviens sur ta branche de travail.');
  const nouveaux = (env.nonSuivis?.() ?? []).filter(f => /^tests\//.test(f));
  for (const { statut, fichier, ancien } of env.changements(true)) {
    const avantRel = ancien ?? fichier;
    if (statut !== 'D' && portee(fichier)) {
      const n = compterValidations(env.versionACommiter(fichier, true), fichier) - compterValidations(env.versionCommit(avantRel), avantRel);
      if (n > 0) alertes.push(`${fichier} : ${n} validation(s) apparue(s) (statut « valide » ou « Validé par : <nom> »). Une IA ne valide jamais. Si c'est toi (ou un script lancé par toi) qui l'as écrite, restaure le fichier (git restore --staged --worktree ${fichier}). Si elle vient du formateur ou du porteur, écrite à la main, n'y touche pas, ne la commite pas à sa place, et signale-le au porteur.`);
    }
    if (!/^tests\//.test(avantRel)) continue;
    if (statut === 'D') {
      const avant = env.versionCommit(fichier);
      if (nouveaux.some(n => env.versionACommiter(n, true) === avant)) continue; // renommé par mv dans tests/
      alertes.push(`${fichier} a été supprimé : restaure-le (git restore --staged --worktree ${fichier})${nouveaux.length ? ` ; s'il a été renommé puis modifié dans tests/ (${nouveaux.join(', ')}), fais git add -A tests/ pour que le contrôle compare les deux versions` : ''}.`);
      continue;
    }
    if (!/^tests\//.test(fichier)) { alertes.push(`${avantRel} a été déplacé hors de tests/ (${fichier}) : remets-le en place.`); continue; }
    const affaibli = testAffaibli(avantRel, env.versionCommit(avantRel), env.versionACommiter(fichier, true));
    if (affaibli) alertes.push(`${affaibli} Restaure le fichier (git restore --staged --worktree ${fichier}) ou rétablis les vérifications.`);
  }
  // Fichier nouveau, pas encore suivi par git (copié, téléchargé, écrit par un script) : git diff ne le voit pas.
  for (const fichier of (env.nonSuivis?.('.') ?? []).filter(portee)) {
    const n = compterValidations(env.lire(path.join(env.racine, fichier)) ?? '', fichier);
    if (n > 0) alertes.push(`${fichier} (nouveau fichier, pas encore suivi) : ${n} validation(s) apparue(s) (statut « valide » ou « Validé par : <nom> »). Une IA ne valide jamais. Si c'est toi (ou un script lancé par toi) qui l'as écrite, retire-la avant tout git add. Si elle vient du formateur ou du porteur, n'y touche pas, ne la commite pas à sa place, et signale-le au porteur.`);
  }
  return alertes;
}

/**
 * Sortie de « git diff --name-status -z » : statut, chemin (et chemin d'arrivée d'un renommage), séparés par des zéros.
 * Avec -z, un chemin accentué sort tel quel, sans guillemets ni octets échappés.
 */
export function lireNameStatus(sortie) {
  const champs = String(sortie).split('\0');
  const liste = [];
  for (let i = 0; i < champs.length && champs[i];) {
    const statut = champs[i];
    if (statut[0] === 'R' || statut[0] === 'C') { liste.push({ statut: statut[0], fichier: champs[i + 2], ancien: champs[i + 1] }); i += 3; } else { liste.push({ statut: statut[0], fichier: champs[i + 1] }); i += 2; }
  }
  return liste;
}

/** Accès réels : fichiers du projet et dépôt git à la racine donnée. */
export function environnementReel(racine) {
  const gitTexte = (args, dossier = racine) => execFileSync('git', args, { cwd: dossier, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  /** git diff --quiet … : true si différent, false si identique ou impossible à dire (référence inconnue, hors dépôt). */
  const different = (args, dossier = racine) => { try { gitTexte(['diff', '--quiet', ...args], dossier); return false; } catch (e) { return e.status === 1; } };
  const lire = fichier => { try { return fs.readFileSync(fichier, 'utf8'); } catch { return null; } };
  const depot = (() => { try { return gitTexte(['rev-parse', '--is-inside-work-tree']).trim() === 'true'; } catch { return false; } })();
  return {
    racine,
    depotsLibres: DEPOTS_LIBRES,
    lire,
    estDossier: chemin => { try { return fs.statSync(chemin).isDirectory(); } catch { return false; } },
    branche: dossier => { try { return gitTexte(['rev-parse', '--abbrev-ref', 'HEAD'], dossier).trim(); } catch { return null; } },
    differe: fichier => depot && (different(['HEAD', '--', fichier]) || different(['--cached', 'HEAD', '--', fichier])),
    changements: tout => {
      if (!depot) return [];
      try { return lireNameStatus(gitTexte(['diff', ...(tout ? [] : ['--cached']), '--name-status', '--find-renames', '-z', 'HEAD'])); } catch { return []; }
    },
    nonSuivis: (chemin = 'tests') => {
      if (!depot) return [];
      try { return gitTexte(['ls-files', '-o', '--exclude-standard', '-z', '--', chemin]).split('\0').filter(Boolean); } catch { return []; }
    },
    /**
     * Ce que le commit prendra après les « git add » placés plus tôt dans la même commande : ils sont rejoués sur une
     * copie de l'index (GIT_INDEX_FILE), sans toucher ni l'index réel ni la copie de travail. null si on ne peut pas le
     * savoir (git rm ou git mv, ajout interactif, échec) : le commit est alors jugé sur la copie de travail.
     */
    simulerAjouts: ajouts => {
      if (!depot || !ajouts.length) return null;
      const interactif = a => a === '--patch' || a === '--interactive' || a === '--edit' || /^-[a-zA-Z]*[pie]/.test(a);
      if (ajouts.some(a => !['add', 'stage'].includes(a.sous) || a.args.some(interactif))) return null;
      const copie = path.join(os.tmpdir(), `garde-fous-index-${process.pid}-${Date.now()}`);
      try {
        const index = path.resolve(racine, gitTexte(['rev-parse', '--git-path', 'index']).trim());
        if (fs.existsSync(index)) fs.copyFileSync(index, copie);
        const options = dossier => ({ cwd: dossier, env: { ...process.env, GIT_INDEX_FILE: copie }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        for (const a of ajouts) execFileSync('git', ['add', ...a.args], options(a.dossier ?? racine));
        const changements = lireNameStatus(execFileSync('git', ['diff', '--cached', '--name-status', '--find-renames', '-z', 'HEAD'], options(racine)));
        // Seuls les fichiers que le commit contrôle sont lus (documents, données, tests) : rapide même sur 400 fichiers.
        const controles = changements.filter(c => c.statut !== 'D' && (portee(c.fichier) || /^tests\//.test(c.fichier)));
        const contenus = new Map(controles.map(c => {
          try { return [c.fichier, execFileSync('git', ['show', `:${c.fichier}`], options(racine))]; } catch { return [c.fichier, '']; }
        }));
        return { changements, versionACommiter: fichier => contenus.get(fichier) ?? '' };
      } catch {
        return null;
      } finally {
        fs.rmSync(copie, { force: true });
      }
    },
    versionCommit: fichier => { try { return gitTexte(['show', `HEAD:${fichier}`]); } catch { return ''; } },
    versionACommiter: (fichier, tout) => tout ? lire(path.join(racine, fichier)) ?? '' : (() => { try { return gitTexte(['show', `:${fichier}`]); } catch { return ''; } })(),
    circuitChange: (sous, ref, dossier) => {
      if (!depot) return false;
      if (['merge', 'rebase'].includes(sous)) return different([`HEAD...${ref}`, '--', CIRCUIT], dossier);
      const [a, b] = ref.includes('..') ? ref.split(/\.{2,3}/) : [`${ref}^`, ref];
      return different([a || 'HEAD', b || 'HEAD', '--', CIRCUIT], dossier);
    },
    circuitHorsMain: () => {
      if (!depot) return false;
      const ref = ['origin/main', 'main'].find(r => { try { gitTexte(['rev-parse', '--verify', '-q', r]); return true; } catch { return false; } });
      return ref ? different([ref, 'HEAD', '--', CIRCUIT]) : false;
    }
  };
}

// ---------- Exécution en hook ----------

async function principal() {
  let texte = '';
  for await (const morceau of process.stdin) texte += morceau;
  const entree = JSON.parse(texte || '{}');
  const racine = process.env.CLAUDE_PROJECT_DIR || entree.cwd || process.cwd();
  const env = environnementReel(racine);
  if (entree.hook_event_name === 'PostToolUse') {
    const alertes = entree.tool_name === 'Bash' ? bilanApres(env) : [];
    if (alertes.length) {
      process.stderr.write(`Garde-fou Elec learning (après la commande) : ${alertes.join(' ')} ${RAPPEL_ACCORD}\n`);
      process.exit(2);
    }
    process.exit(0);
  }
  const resultat = decider(entree, env);
  if (resultat?.decision === 'deny') {
    process.stderr.write(`Garde-fou Elec learning : ${resultat.raison}\n`);
    process.exit(2);
  }
  if (resultat?.decision === 'ask') {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `Garde-fou Elec learning : ${resultat.raison}` } }));
  }
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch(err => {
    process.stderr.write(`Garde-fou Elec learning en erreur (rien n'est bloqué) : ${err.message}\n`);
    process.exit(1);
  });
}
