// Garde-fous de Claude Code pour Elec learning : hook PreToolUse (.claude/settings.json), appelé avant chaque appel
// des outils Bash, Edit, Write, MultiEdit et NotebookEdit. Trois règles du projet (CLAUDE.md › Invariants), appliquées
// quel que soit le mode de permission :
//   1. js/circuit.js est figé : aucune modification (outils d'édition, commandes shell, commit qui l'inclurait).
//   2. Rien sur main sans l'accord du porteur : tout « git push » vers main est refusé ; la fusion d'une pull request
//      (gh pr merge) demande une confirmation explicite à l'utilisateur.
//   3. Aucun test supprimé : ni fichier de tests/ effacé, déplacé hors de tests/ ou vidé, ni vérification t.ok(…)
//      retirée d'une suite (tests/*.mjs), ni commit qui le ferait.
// Refus : code de sortie 2, la raison sur la sortie d'erreur (transmise à Claude). Confirmation : sortie JSON
// « permissionDecision: ask ». Une erreur du garde-fou lui-même ne bloque rien (code 1, signalée).
// Vérifié par tests/garde-fous.mjs (suite « garde-fous » de npm test).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CIRCUIT = 'js/circuit.js';
const ASSERTION = /\bt\.ok\(/g;

const RAPPEL_ACCORD = 'Règle du projet (CLAUDE.md › Invariants) : seulement avec l\'accord explicite du porteur.';

/** Nombre de vérifications t.ok(…) d'un texte de suite de tests. */
export const compterVerifications = texte => (String(texte ?? '').match(ASSERTION) ?? []).length;

/** Chemin relatif à la racine du projet, avec des « / » ; null s'il est en dehors. */
function relatif(racine, fichier) {
  if (!fichier) return null;
  const r = path.relative(racine, path.resolve(racine, fichier)).split(path.sep).join('/');
  return r.startsWith('..') || path.isAbsolute(r) ? null : r;
}

const estSuiteDeTests = rel => rel !== null && /^tests\/.+\.mjs$/.test(rel);
/** Le mot désigne-t-il tests/ ou un fichier de tests/ du projet (chemin résolu depuis le dossier de la commande) ? */
const dansTests = (mot, env, cwd) => /^tests(\/|$)/.test(relatif(env.racine, path.resolve(cwd, mot)) ?? '');

// ---------- Lecture d'une commande shell (approchée : assez pour les garde-fous, pas un analyseur complet) ----------

/** Commande sans le corps de ses heredocs (<<'EOF' … EOF) : un message de commit n'est pas une commande. */
export function sansHeredocs(commande) {
  return String(commande ?? '').replace(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g, (_m, _q, mot, reste) => `<<${mot}${reste}`);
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
    if (c === '\\') { courant += c + (texte[++i] ?? ''); continue; }
    if (c === '&' && (courant.endsWith('>') || texte[i + 1] === '>')) { courant += c; continue; } // 2>&1, &>fichier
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

/** Mots d'un segment, guillemets retirés ; sans les affectations de variables en tête (A=1 cmd) ni sudo. */
export function mots(segment) {
  const brut = segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  const liste = brut.map(m => m.replace(/^(['"])(.*)\1$/, '$2'));
  while (liste.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(liste[0]) || liste[0] === 'sudo' || liste[0] === 'command')) liste.shift();
  return liste;
}

/** Sous-commande git d'un segment (git -C dir push … → { sous: 'push', args, dossier }) ; null si ce n'est pas git. */
function git(liste) {
  if (path.basename(liste[0] ?? '') !== 'git') return null;
  let i = 1; let dossier = null;
  while (i < liste.length && liste[i].startsWith('-')) {
    if (liste[i] === '-C') { dossier = liste[i + 1]; i += 2; continue; }
    if (liste[i] === '-c') { i += 2; continue; }
    i++;
  }
  return { sous: liste[i], args: liste.slice(i + 1), dossier };
}

/** Cible de redirection d'écriture d'un segment (> fichier, sans >>) ; null s'il n'y en a pas. */
function redirections(segment) {
  return [...segment.matchAll(/(^|[^>&0-9])(>>?)\s*(['"]?)([^\s'";|&<>]+)\3/g)].map(m => ({ ajout: m[2] === '>>', cible: m[4] }));
}

// ---------- Règles ----------

/** Règle 1 (outils d'édition) : js/circuit.js. */
function circuitEdite(rel) {
  return rel === CIRCUIT ? `js/circuit.js est figé (solveur électrique du banc) : aucune modification. ${RAPPEL_ACCORD}` : null;
}

/** Règle 3 (outils d'édition) : une suite de tests vidée ou privée de vérifications. */
function testAffaibli(rel, avant, apres) {
  if (!estSuiteDeTests(rel) || avant === null) return null;
  if (!String(apres).trim()) return `${rel} : vider une suite de tests est interdit. ${RAPPEL_ACCORD}`;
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

function deciderEdition(entree, env) {
  const ti = entree.tool_input ?? {};
  const rel = relatif(env.racine, ti.file_path ?? ti.notebook_path);
  const circuit = circuitEdite(rel);
  if (circuit) return { decision: 'deny', raison: circuit };
  if (!estSuiteDeTests(rel)) return null;
  const avant = env.lire(path.join(env.racine, rel));
  if (avant === null) return null; // nouveau fichier de test : rien à protéger
  const outil = entree.tool_name;
  const apres = outil === 'Write' ? ti.content ?? ''
    : outil === 'Edit' ? apresEdition(avant, [ti])
    : outil === 'MultiEdit' ? apresEdition(avant, ti.edits ?? [])
    : null;
  if (apres === null) return null; // l'outil échouera de lui-même (texte introuvable)
  const affaibli = testAffaibli(rel, avant, apres);
  return affaibli ? { decision: 'deny', raison: affaibli } : null;
}

/** Règle 1 (shell) : une commande qui écrirait dans js/circuit.js. */
function circuitShell(seg, liste) {
  if (!/circuit\.js/.test(seg)) return null;
  const refus = `js/circuit.js est figé (solveur électrique du banc) : cette commande le modifierait (« ${seg.slice(0, 80)} »). Pour le lire, utilise cat, grep, sed -n ou git show. ${RAPPEL_ACCORD}`;
  const cmd = path.basename(liste[0] ?? '');
  const g = git(liste);
  if (redirections(seg).some(r => /circuit\.js$/.test(r.cible))) return refus;
  if (['sed', 'perl'].includes(cmd) && liste.some(m => /^-[a-zA-Z]*i/.test(m) || m.startsWith('--in-place'))) return refus;
  if (['tee', 'mv', 'rm', 'unlink', 'truncate', 'ln', 'chmod', 'shred', 'dd'].includes(cmd)) return refus;
  if (['cp', 'rsync', 'install'].includes(cmd) && /circuit\.js$/.test(liste.filter(m => !m.startsWith('-')).at(-1) ?? '')) return refus;
  if (g && ['checkout', 'restore', 'rm', 'mv', 'apply'].includes(g.sous)) return refus;
  if (['node', 'python', 'python3', 'deno', 'bun'].includes(cmd) && /writeFile|appendFile|createWriteStream|open\s*\(/.test(seg)) return refus;
  return null;
}

/** Règle 3 (shell) : une commande qui effacerait, viderait ou sortirait un fichier de tests/. */
function testsShell(seg, liste, env, cwd) {
  const refus = quoi => `${quoi} : supprimer un test est interdit (« ${seg.slice(0, 80)} »). ${RAPPEL_ACCORD}`;
  const cmd = path.basename(liste[0] ?? '');
  const g = git(liste);
  const args = liste.slice(1);
  const tests = m => !m.startsWith('-') && dansTests(m, env, g?.dossier ? path.resolve(cwd, g.dossier) : cwd);
  if (['rm', 'unlink', 'shred', 'truncate', 'rmdir'].includes(cmd) && args.some(tests)) return refus('Fichier de tests/ effacé');
  if (g?.sous === 'rm' && g.args.some(tests)) return refus('Fichier de tests/ retiré du dépôt');
  if (cmd === 'mv' || g?.sous === 'mv') {
    const pos = (g ? g.args : args).filter(m => !m.startsWith('-'));
    if (pos.length >= 2 && pos.slice(0, -1).some(tests) && !tests(pos.at(-1))) return refus('Fichier de tests/ déplacé hors de tests/');
  }
  if (cmd === 'find' && args.some(tests) && args.some(m => m === '-delete' || m === 'rm' || m === 'unlink')) return refus('Fichiers de tests/ effacés');
  for (const r of redirections(seg)) {
    if (!r.ajout && tests(r.cible) && env.lire(path.resolve(cwd, r.cible)) !== null) return refus(`${r.cible} écrasé par une redirection`);
  }
  return null;
}

/** Règle 2 : git push vers main. */
function pushVersMain(liste, env, cwd) {
  const g = git(liste);
  if (g?.sous !== 'push') return null;
  const refus = `Push vers main refusé. ${RAPPEL_ACCORD} Pousse la branche de travail, puis, après son accord, ouvre une pull request (gh pr create) et fusionne-la (gh pr merge : il confirmera).`;
  if (g.args.some(a => a === '--all' || a === '--mirror')) return refus;
  const AVEC_VALEUR = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
  const positionnels = [];
  for (let i = 0; i < g.args.length; i++) {
    const a = g.args[i];
    if (AVEC_VALEUR.has(a)) { i++; continue; }
    if (!a.startsWith('-')) positionnels.push(a);
  }
  const branche = () => env.branche(g.dossier ? path.resolve(cwd, g.dossier) : cwd);
  const refspecs = positionnels.slice(1);
  if (!refspecs.length) return branche() === 'main' ? refus : null;
  for (const r of refspecs) {
    const dest = (r.includes(':') ? r.split(':').pop() : r).replace(/^\+/, '');
    if (/^(refs\/heads\/)?main$/.test(dest)) return refus;
    if (dest === 'HEAD' && branche() === 'main') return refus;
  }
  return null;
}

/** Règle 2 (confirmation) : fusion d'une pull request, donc écriture sur main par GitHub. */
function fusionPR(seg, liste) {
  if (path.basename(liste[0] ?? '') !== 'gh') return null;
  if ((liste[1] === 'pr' && liste[2] === 'merge') || (liste[1] === 'api' && /\/(merges|pulls\/\d+\/merge)\b/.test(seg))) {
    return 'Fusion sur main (déploiement en production) : à confirmer seulement si le porteur a donné son accord explicite pour cette étape.';
  }
  return null;
}

/** Commit : il ne doit inclure ni js/circuit.js modifié, ni test supprimé ou affaibli. */
function commitProtege(liste, env) {
  const g = git(liste);
  if (g?.sous !== 'commit') return null;
  const tout = g.args.some(a => a === '-a' || a === '--all' || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a));
  if (env.differe(CIRCUIT)) return `Commit refusé : js/circuit.js est modifié par rapport au dernier commit. Il est figé ; remets-le en état (git checkout -- js/circuit.js). ${RAPPEL_ACCORD}`;
  for (const { statut, fichier } of env.changements(tout)) {
    if (!/^tests\//.test(fichier)) continue;
    if (statut === 'D') return `Commit refusé : ${fichier} supprimé. ${RAPPEL_ACCORD}`;
    if (estSuiteDeTests(fichier)) {
      const a = compterVerifications(env.versionCommit(fichier)); const b = compterVerifications(env.versionACommiter(fichier, tout));
      if (b < a) return `Commit refusé : ${fichier} perd ${a - b} vérification${a - b > 1 ? 's' : ''} t.ok(…) (${a} → ${b}). ${RAPPEL_ACCORD}`;
    }
  }
  return null;
}

/** Règle 1 (script passé en heredoc ou en -e) : un interpréteur qui écrirait dans js/circuit.js. */
function circuitScript(commande) {
  return /circuit\.js/.test(commande) && /\b(node|python3?|perl|ruby|deno|bun)\b/.test(commande)
    && /writeFile|appendFile|createWriteStream|\bopen\s*\([^)]*['"][wa]|write_text|\.write\(/.test(commande)
    ? 'js/circuit.js est figé (solveur électrique du banc) : ce script semble y écrire. ' + RAPPEL_ACCORD : null;
}

function deciderShell(entree, env) {
  const cwd = entree.cwd ?? env.racine;
  const script = circuitScript(entree.tool_input?.command ?? '');
  if (script) return { decision: 'deny', raison: script };
  for (const seg of segments(entree.tool_input?.command)) {
    const liste = mots(seg);
    const refus = circuitShell(seg, liste) ?? testsShell(seg, liste, env, cwd) ?? pushVersMain(liste, env, cwd) ?? commitProtege(liste, env);
    if (refus) return { decision: 'deny', raison: refus };
  }
  for (const seg of segments(entree.tool_input?.command)) {
    const confirmer = fusionPR(seg, mots(seg));
    if (confirmer) return { decision: 'ask', raison: confirmer };
  }
  return null;
}

/**
 * Décision du garde-fou pour un appel d'outil (entrée du hook PreToolUse). null : laisser passer.
 * @param {{ tool_name?: string, tool_input?: any, cwd?: string }} entree
 * @param {ReturnType<typeof environnementReel>} env accès au disque et à git (remplaçable dans les tests)
 * @returns {{ decision: 'deny' | 'ask', raison: string } | null}
 */
export function decider(entree, env) {
  if (entree?.tool_name === 'Bash') return deciderShell(entree, env);
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(entree?.tool_name)) return deciderEdition(entree, env);
  return null;
}

/** Accès réels : fichiers du projet et dépôt git à la racine donnée. */
export function environnementReel(racine) {
  const gitTexte = (args, dossier = racine) => execFileSync('git', args, { cwd: dossier, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const lire = fichier => { try { return fs.readFileSync(fichier, 'utf8'); } catch { return null; } };
  return {
    racine,
    lire,
    branche: dossier => { try { return gitTexte(['rev-parse', '--abbrev-ref', 'HEAD'], dossier).trim(); } catch { return null; } },
    differe: fichier => {
      const change = args => { try { gitTexte(['diff', '--quiet', ...args, 'HEAD', '--', fichier]); return false; } catch (e) { return e.status === 1; } };
      return change([]) || change(['--cached']);
    },
    changements: tout => {
      const sortie = (() => { try { return gitTexte(['diff', ...(tout ? [] : ['--cached']), '--name-status', '--no-renames', 'HEAD']); } catch { return ''; } })();
      return sortie.split('\n').filter(Boolean).map(l => { const [statut, fichier] = l.split('\t'); return { statut: statut[0], fichier }; });
    },
    versionCommit: fichier => { try { return gitTexte(['show', `HEAD:${fichier}`]); } catch { return ''; } },
    versionACommiter: (fichier, tout) => tout ? lire(path.join(racine, fichier)) ?? '' : (() => { try { return gitTexte(['show', `:${fichier}`]); } catch { return ''; } })()
  };
}

// ---------- Exécution en hook ----------

async function principal() {
  let texte = '';
  for await (const morceau of process.stdin) texte += morceau;
  const entree = JSON.parse(texte || '{}');
  const racine = process.env.CLAUDE_PROJECT_DIR || entree.cwd || process.cwd();
  const resultat = decider(entree, environnementReel(racine));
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
