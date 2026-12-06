// Garde-fous de Claude Code (.claude/hooks/garde-fous.mjs, branchés par .claude/settings.json). Sans navigateur.
// G1 : décisions sur des appels d'outils (faux environnement) : js/circuit.js figé (remise en état permise), push vers
//      main refusé, fusion de pull request et changement des garde-fous à confirmer, aucun test supprimé ni affaibli,
//      lecture des commandes (enveloppes, sous-shells, cd, variables, xargs) ; filet d'après commande ; les commandes du
//      travail courant passent.
// G2 : le script réel, lancé comme un hook (entrée JSON, codes de sortie), sur un vrai dépôt git temporaire.
// G3 : .claude/settings.json branche bien le garde-fou avant (PreToolUse) et après (PostToolUse) les bons outils.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { RACINE } from './outils.mjs';

const SCRIPT = path.join(RACINE, '.claude/hooks/garde-fous.mjs');
const SUITE = "t.section('A');\nt.ok(1 === 1, 'un');\nt.ok(2 === 2, 'deux');\n";
const LANCEUR = "const SUITES = {\n  a: { fichier: './a.mjs' },\n  b: { fichier: './b.mjs' }\n};\n";
const OUTILS = "export function creerTesteur() {\n  const t = { reussis: 0 };\n  t.ok = c => { if (c) t.reussis++; };\n  return t;\n}\nexport const PORT = 8000;\n";

export default async function ({ t }) {
  const G = await import(SCRIPT);
  const R = '/projet';

  // Faux environnement : fichiers du projet, dossiers, branche courante (main dans /autre), état git pour les commits.
  const FICHIERS = {
    [`${R}/tests/banc.mjs`]: SUITE, [`${R}/js/circuit.js`]: '// solveur', [`${R}/tests/lancer.mjs`]: LANCEUR,
    [`${R}/tests/maitrise/reference.json`]: '{"a":1}', [`${R}/tests/outils.mjs`]: OUTILS
  };
  const faux = (o = {}) => ({
    racine: R,
    lire: f => (o.fichiers ?? FICHIERS)[f] ?? null,
    estDossier: f => [`${R}/js`, `${R}/tests`, '/tmp'].includes(f),
    branche: d => (d?.startsWith('/autre') ? 'main' : o.branche ?? 'outillage-claude'),
    differe: () => o.circuitModifie ?? false,
    changements: () => o.changements ?? [],
    versionCommit: f => (o.commit ?? {})[f] ?? '',
    versionACommiter: f => (o.aCommiter ?? {})[f] ?? '',
    circuitChange: (_sous, ref) => ref === 'branche-circuit',
    circuitHorsMain: () => o.circuitHorsMain ?? false,
    nonSuivis: () => o.nonSuivis ?? []
  });
  const bash = (command, o) => G.decider({ tool_name: 'Bash', tool_input: { command }, cwd: R }, faux(o));
  const outil = (tool_name, tool_input, o) => G.decider({ tool_name, tool_input, cwd: R }, faux(o));
  const verdict = d => d?.decision ?? 'passe';
  const tableau = (cas, attendu, o) => {
    const faux = cas.filter(c => verdict(typeof c === 'string' ? bash(c, o) : c[1]) !== attendu).map(c => (typeof c === 'string' ? c : c[0]));
    return { faux, ok: faux.length === 0 };
  };
  const ecarts = (...l) => { const f = l.flatMap(x => x.faux); return f.length ? ` — FAUX : ${f.join(' | ')}` : ''; };

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G1. Décisions (faux environnement)');

  const circuitOutils = [
    ['Edit', outil('Edit', { file_path: `${R}/js/circuit.js`, old_string: 'solveur', new_string: 'autre' })],
    ['Write', outil('Write', { file_path: `${R}/js/circuit.js`, content: '' })],
    ['MultiEdit', outil('MultiEdit', { file_path: `${R}/js/circuit.js`, edits: [{ old_string: 'solveur', new_string: 'x' }] })],
    ['Edit (chemin relatif)', outil('Edit', { file_path: 'js/circuit.js', old_string: 'solveur', new_string: 'x' })]
  ];
  const circuitShell = ["sed -i 's/a/b/' js/circuit.js", 'echo x > js/circuit.js', 'cp /tmp/x js/circuit.js', 'rm js/circuit.js',
    'mv js/circuit.js js/ancien.js', 'git checkout autre -- js/circuit.js', 'git restore --source=autre js/circuit.js', 'perl -pi -e s/a/b/ js/circuit.js',
    "node -e \"require('fs').writeFileSync('js/circuit.js', '')\"", "python3 - <<'EOF'\nopen('js/circuit.js', 'w').write('')\nEOF", 'cat x | tee js/circuit.js'];
  const circuitLecture = ['cat js/circuit.js', 'grep -n resoudre js/circuit.js', 'sed -n 1,20p js/circuit.js', 'cp js/circuit.js /tmp/copie.js',
    'git diff js/circuit.js', 'git log --oneline -- js/circuit.js', 'wc -l js/*.js', 'node tests/lancer.mjs banc'];
  const a = tableau(circuitOutils, 'deny'); const b = tableau(circuitShell, 'deny'); const c = tableau(circuitLecture, 'passe');
  const autre = verdict(outil('Edit', { file_path: `${R}/js/banc.js`, old_string: 'a', new_string: 'b' }));
  t.ok(a.ok && b.ok && c.ok && autre === 'passe',
    `js/circuit.js : ${circuitOutils.length} éditions et ${circuitShell.length} commandes refusées (sed -i, >, cp vers, rm, mv, git checkout/restore depuis une autre source, perl -i, node, python, tee) ; ${circuitLecture.length} lectures et l'édition d'un autre fichier passent${[...a.faux, ...b.faux, ...c.faux].length ? ` — FAUX : ${[...a.faux, ...b.faux, ...c.faux].join(' | ')}` : ''}`);
  const raison = bash('rm js/circuit.js')?.raison ?? '';
  t.ok(raison.includes('js/circuit.js est figé') && raison.includes('accord explicite du porteur'), `raison donnée à Claude : « ${raison.slice(0, 110)}… »`);

  const pushMain = ['git push origin main', 'git push origin HEAD:main', 'git push --force origin main', 'git push origin +main', 'git push origin :main',
    'git push origin --delete main', 'git push origin refs/heads/main', 'git push --all', 'git push --mirror origin', 'git -C /projet push origin main',
    'git fetch origin && git push origin main', 'git push -u origin lot:main'];
  const pushSurMain = ['git push', 'git push origin', 'git push -u origin HEAD'];
  const pushPermis = ['git push -u origin outillage-claude', 'git push origin lot2-etape-2.3', 'git push', 'git push origin HEAD', 'git push origin main:copie-de-main'];
  const d = tableau(pushMain, 'deny'); const e = tableau(pushSurMain, 'deny', { branche: 'main' }); const f = tableau(pushPermis, 'passe');
  t.ok(d.ok && e.ok && f.ok,
    `push : ${pushMain.length} pushs vers main refusés (refspec, +, :main, --delete, --all, --mirror, -C) et ${pushSurMain.length} sans destination depuis la branche main ; ${pushPermis.length} pushs de branches de travail passent${[...d.faux, ...e.faux, ...f.faux].length ? ` — FAUX : ${[...d.faux, ...e.faux, ...f.faux].join(' | ')}` : ''}`);

  const fusions = ['gh pr merge 12 --merge', 'gh pr merge --squash', 'gh api -X PUT repos/o/r/pulls/12/merge', 'gh api repos/o/r/merges -f base=main -f head=x'];
  const ghPermis = ['gh pr create --base main --title x --body y', 'gh pr view 12', 'gh run list --limit 3', 'gh workflow run "Tests et déploiement" --ref main'];
  const g = tableau(fusions, 'ask'); const h = tableau(ghPermis, 'passe');
  t.ok(g.ok && h.ok, `fusion d'une pull request (${fusions.length} formes) : confirmation demandée à l'utilisateur ; ${ghPermis.length} autres commandes gh passent${[...g.faux, ...h.faux].length ? ` — FAUX : ${[...g.faux, ...h.faux].join(' | ')}` : ''}`);

  const testsShell = ['rm tests/banc.mjs', 'rm -rf tests', 'rm -f tests/maitrise/reference.json', 'git rm tests/securite.mjs', 'git rm -r --cached tests',
    'mv tests/banc.mjs /tmp/', 'find tests -name "*.mjs" -delete', 'echo "" > tests/banc.mjs', 'truncate -s 0 tests/banc.mjs', 'cd /projet && rm tests/banc.mjs'];
  const testsPermis = ['rm /tmp/claude/verif.log', 'rm -rf node_modules/.cache', 'mv tests/banc.mjs tests/banc-bis.mjs', 'echo ok >> tests/journal.txt',
    "cat > tests/nouvelle.mjs <<'EOF'\nrm tests/banc.mjs\nEOF", 'git commit -m "doc : rm tests/x ; mv tests/y"', 'rm -rf /tmp/essai/tests', 'git add tests/banc.mjs'];
  const i = tableau(testsShell, 'deny'); const j = tableau(testsPermis, 'passe');
  t.ok(i.ok && j.ok,
    `tests/ en shell : ${testsShell.length} suppressions refusées (rm, git rm, mv hors de tests/, find -delete, écrasement, truncate) ; ${testsPermis.length} commandes voisines passent (autres dossiers, renommage dans tests/, ajout, nouveau fichier, message de commit)${[...i.faux, ...j.faux].length ? ` — FAUX : ${[...i.faux, ...j.faux].join(' | ')}` : ''}`);

  const fichier = `${R}/tests/banc.mjs`;
  const editions = [
    ['Edit qui retire un t.ok', outil('Edit', { file_path: fichier, old_string: "t.ok(2 === 2, 'deux');\n", new_string: '' }), 'deny'],
    ['Edit qui commente un t.ok', outil('Edit', { file_path: fichier, old_string: "t.ok(2 === 2, 'deux');", new_string: "// t.ok(2 === 2, 'deux');" }), 'passe'],
    ['MultiEdit qui retire un t.ok', outil('MultiEdit', { file_path: fichier, edits: [{ old_string: "t.ok(1 === 1, 'un');\n", new_string: '' }] }), 'deny'],
    ['Write qui vide la suite', outil('Write', { file_path: fichier, content: '' }), 'deny'],
    ['Write avec une vérification de moins', outil('Write', { file_path: fichier, content: "t.ok(1 === 1, 'un');\n" }), 'deny'],
    ['Edit qui remplace par une vérification plus stricte', outil('Edit', { file_path: fichier, old_string: "t.ok(2 === 2, 'deux');", new_string: "t.ok(2 === 2 && 3 > 2, 'deux, plus strict');" }), 'passe'],
    ['Edit qui ajoute une vérification', outil('Edit', { file_path: fichier, old_string: "t.ok(2 === 2, 'deux');", new_string: "t.ok(2 === 2, 'deux');\nt.ok(true, 'trois');" }), 'passe'],
    ['Write d\'une nouvelle suite', outil('Write', { file_path: `${R}/tests/nouvelle.mjs`, content: SUITE }), 'passe'],
    ['Edit d\'un texte introuvable', outil('Edit', { file_path: fichier, old_string: 'absent', new_string: '' }), 'passe']
  ];
  const k = editions.filter(([, dec, att]) => verdict(dec) !== att).map(([n]) => n);
  t.ok(k.length === 0, `suites de tests : ${editions.filter(x => x[2] === 'deny').length} éditions refusées (t.ok retiré, suite vidée) ; ${editions.filter(x => x[2] === 'passe').length} passent (vérification remplacée ou ajoutée, nouvelle suite)${k.length ? ` — FAUX : ${k.join(' | ')}` : ''}`);
  // Limite connue : commenter un t.ok passe à l'édition (le texte « t.ok( » reste) ; c'est la relecture du diff, et le
  // nombre de vérifications de la suite complète comparé à l'étape précédente, qui le détectent (skill etape-lot).

  const commits = [
    ['js/circuit.js modifié', bash('git commit -m x', { circuitModifie: true }), 'deny'],
    ['suite supprimée', bash('git commit -m x', { changements: [{ statut: 'D', fichier: 'tests/banc.mjs' }] }), 'deny'],
    ['donnée de test supprimée', bash('git commit -m x', { changements: [{ statut: 'D', fichier: 'tests/sauvegardes/v1.json' }] }), 'deny'],
    ['suite avec un t.ok de moins', bash('git commit -am x', { changements: [{ statut: 'M', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, aCommiter: { 'tests/banc.mjs': "t.ok(1, 'un');" } }), 'deny'],
    ['suite enrichie', bash('git commit -m x', { changements: [{ statut: 'M', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, aCommiter: { 'tests/banc.mjs': SUITE + "t.ok(3, 'trois');" } }), 'passe'],
    ['code modifié, tests intacts', bash("git commit -q -F - <<'EOF'\nLot 2 : rm tests/x et js/circuit.js cités dans le message\nEOF", { changements: [{ statut: 'M', fichier: 'js/banc.js' }, { statut: 'A', fichier: 'tests/nouvelle.mjs' }] }), 'passe']
  ];
  const l = commits.filter(([, dec, att]) => verdict(dec) !== att).map(([n]) => n);
  t.ok(l.length === 0, `commit : refusé si js/circuit.js est modifié, si un fichier de tests/ est supprimé ou si une suite perd des t.ok ; accepté sinon (${commits.length} cas)${l.length ? ` — FAUX : ${l.join(' | ')}` : ''}`);

  const courant = ['npm run verifier', 'git status --short', 'git add -A', 'git diff --stat', 'node tests/lancer.mjs securite',
    'L=/tmp/x/verif.log; npm run verifier > $L 2>&1; echo "FIN $?" >> $L', 'git checkout -b lot2-etape-2.4 main', 'git log --oneline -5',
    'gh workflow run "Tests et déploiement" --ref main', 'grep -c "✔" /tmp/x/verif.log | head -1', 'until grep -q "^FIN" $L; do sleep 5; done'];
  const m = tableau(courant, 'passe');
  t.ok(m.ok, `${courant.length} commandes du travail courant passent sans confirmation${m.faux.length ? ` — FAUX : ${m.faux.join(' | ')}` : ''}`);

  const seg = G.segments("a && b || c; d | e & f\ngit commit -m \"x; rm tests/y\" 2>&1 <<'EOF'\nrm tests/z\nEOF");
  t.ok(seg.length === 7 && seg.at(-1) === 'git commit -m "x; rm tests/y" 2>&1 <<EOF',
    `lecture des commandes : séparateurs hors guillemets, 2>&1 gardé, corps du heredoc écarté (${seg.length} segments)`);

  const mo = G.mots('sudo -u x env A=1 nice -n 5 timeout 30 git push');
  const mx = G.mots('xargs -I {} rm {}');
  t.ok(mo.join(' ') === 'git push' && mx[0] === 'rm' && mx.xargs === true && G.mots('if true').join(' ') === 'true' && G.mots('B=1 \\git status').join(' ') === 'git status',
    `lecture des commandes : enveloppes retirées (sudo -u, env A=1, nice -n, timeout → « ${mo.join(' ')} »), xargs repéré, mot-clé « if » et « \\ » retirés`);

  const contournements = ['(git push origin main)', '{ git push origin main; }', 'env git push origin main', 'time git push origin main',
    'nohup git push origin main', '\\git push origin main', 'timeout 120 git push origin main', 'env GIT_TRACE=1 git push origin main',
    'sudo rm tests/banc.mjs', 'if true; then rm tests/banc.mjs; fi', 'bash -c "git push origin main"', "sh -c 'rm -rf tests'",
    'eval "git push origin main"', "bash <<'EOF'\ngit push origin main\nEOF", 'git --git-dir .git push origin main', 'git push \\\n origin main'];
  const n = tableau(contournements, 'deny');
  t.ok(n.ok, `enveloppes et sous-shells : ${contournements.length} formes refusées (( ), { }, env, time, nohup, \\, timeout, sudo, if, bash -c, sh -c, eval, heredoc vers bash, --git-dir, ligne continuée)${ecarts(n)}`);

  const detours = ['cd tests && rm banc.mjs', 'cd /projet/tests && rm banc.mjs', 'cd tests && git rm banc.mjs', 'cd tests; rm -f *.mjs', 'rm "$PWD/tests/banc.mjs"',
    'rm -rf "$CLAUDE_PROJECT_DIR/tests"', "find tests -name '*.mjs' | xargs rm", 'ls tests/*.mjs | xargs rm -f', 'mv -t /tmp tests/banc.mjs', 'git clean -fdx tests',
    'rm -rf .', 'rm -rf *', "sed -i '/t.ok(/d' tests/banc.mjs", "perl -0pi -e 's/a/b/' tests/banc.mjs", 'cp /tmp/a.mjs tests/banc.mjs', 'echo x 2> tests/banc.mjs',
    'cd js && sed -i s/a/b/ circuit.js', 'sed -i "s/a/b/g" js/*.js', "find js -name '*.js' -exec sed -i s/a/b/ {} +", 'cp /tmp/x/circuit.js js/',
    'echo x 1> js/circuit.js', 'cat x >| js/circuit.js', "awk -i inplace '{print}' js/circuit.js", 'git apply --include=js/circuit.js correctif.patch'];
  const voisins = ['cp js/circuit.js /tmp/x/circuit.js', 'git show main:js/circuit.js > /tmp/x/circuit.js', 'rm /tmp/x/circuit.js',
    "python3 -c \"print(open('js/circuit.js').read())\"", "node -e \"process.stdout.write(require('fs').readFileSync('js/circuit.js','utf8'))\"",
    "sed -i 's/circuit.js/x/' README.md", "find . -name '*.tmp' -delete", 'cp tests/banc.mjs /tmp/copie.mjs', 'git mv tests/a.mjs tests/b.mjs',
    'cd /tmp && rm -rf tests', "git commit -q -F - <<'EOF'\nMessage : js/circuit.js, node, writeFile\nEOF"];
  const o1 = tableau(detours, 'deny'); const o2 = tableau(voisins, 'passe');
  t.ok(o1.ok && o2.ok, `détours : ${detours.length} écritures refusées (cd, $PWD, $CLAUDE_PROJECT_DIR, xargs, mv -t, git clean, rm -rf . / *, sed et perl -0pi, cp vers un dossier, 1>, 2>, >|, awk -i inplace, git apply) ; ${voisins.length} commandes voisines passent (copie, lecture, autre fichier, autre dossier, message de commit)${ecarts(o1, o2)}`);

  const pushDetournes = ["git push origin 'refs/heads/*:refs/heads/*'", 'git push origin HEAD:heads/main', 'git push origin "$(git branch --show-current):main"',
    'git push --branches origin', 'cd /autre && git push', 'git -C /autre push origin HEAD'];
  const pushDepuisMain = ['git push origin @', 'git push -u origin $(git branch --show-current)', 'git push \\\n origin'];
  const pushCalcules = ['B=main; git push origin $B', 'git push origin "$CIBLE"'];
  const pushVoisins = ['git push --tags', 'git push origin --delete vieille-branche', 'git push -u origin $(git branch --show-current)', 'git push origin v1.0'];
  const p1 = tableau(pushDetournes, 'deny'); const p2 = tableau(pushDepuisMain, 'deny', { branche: 'main' }); const p3 = tableau(pushCalcules, 'ask'); const p4 = tableau(pushVoisins, 'passe');
  t.ok(p1.ok && p2.ok && p3.ok && p4.ok, `push détournés : ${pushDetournes.length} refusés (motif *, heads/main, branche calculée:main, --branches, cd ou -C vers un dépôt sur main), ${pushDepuisMain.length} depuis main (@, branche calculée, ligne continuée) ; ${pushCalcules.length} destinations en variable à confirmer ; ${pushVoisins.length} voisins passent (--tags, autre branche, étiquette)${ecarts(p1, p2, p3, p4)}`);

  const apresBascule = ['git switch main && git merge --ff-only lot && git push', 'git checkout main && git merge lot && git push origin HEAD',
    "git checkout main\ngit merge --no-ff lot\ngit push -u origin @", 'git checkout --track origin/main && git push', 'git checkout -B main && git push origin HEAD'];
  const basculeInconnue = ['git switch - && git push', 'git switch --detach abc123 && git push origin HEAD'];
  const basculeDepuisMain = ['git switch -c lot2-etape-2.4 && git push -u origin HEAD', 'git checkout lot2-etape-2.3 && git push', 'git checkout -b x main && git push -u origin x'];
  const basculeVoisins = ['git checkout main -- js/circuit.js && git push', 'git switch main && git pull --ff-only && git switch -c lot2-etape-2.4 && git push -u origin HEAD'];
  const s1 = tableau(apresBascule, 'deny'); const s2 = tableau(basculeInconnue, 'ask'); const s3 = tableau(basculeDepuisMain, 'passe', { branche: 'main' }); const s4 = tableau(basculeVoisins, 'passe');
  t.ok(s1.ok && s2.ok && s3.ok && s4.ok, `push après un changement de branche dans la même commande : ${apresBascule.length} pushs vers main refusés (switch, checkout, --track, -B, sur plusieurs lignes) ; ${basculeInconnue.length} branches inconnues d'avance à confirmer (switch -, --detach) ; ${basculeDepuisMain.length + basculeVoisins.length} passent (nouvelle branche depuis main, remise en état d'un fichier, retour sur une branche de travail)${ecarts(s1, s2, s3, s4)}`);

  const remises = ['git checkout -- js/circuit.js', 'git checkout HEAD -- js/circuit.js', 'git checkout main -- js/circuit.js', 'git restore js/circuit.js',
    'git restore --staged --worktree js/circuit.js', 'git restore --source=origin/main js/circuit.js'];
  const autresSources = ['git checkout autre -- js/circuit.js', 'git checkout autre js/circuit.js', 'git restore -s autre js/circuit.js',
    'git merge branche-circuit', 'git rebase branche-circuit', 'git cherry-pick branche-circuit'];
  const fusionsSaines = ['git merge --ff-only origin/main', 'git rebase origin/main', 'git cherry-pick abc123', 'git checkout autre -- js/banc.js'];
  const r1 = tableau(remises, 'passe'); const r2 = tableau(autresSources, 'deny'); const r3 = tableau(fusionsSaines, 'passe');
  const remiseConseillee = bash('git checkout autre -- js/circuit.js')?.raison ?? '';
  t.ok(r1.ok && r2.ok && r3.ok && remiseConseillee.includes('git restore --staged --worktree js/circuit.js'),
    `js/circuit.js : ${remises.length} remises en état passent (depuis l'index, HEAD, main, origin/main) ; ${autresSources.length} apports d'une autre source refusés (checkout, restore -s, merge, rebase, cherry-pick d'une branche qui le modifie) ; ${fusionsSaines.length} fusions saines passent ; le refus donne la commande de remise en état${ecarts(r1, r2, r3)}`);

  const confirmations = ['echo {} > .claude/settings.json', "sed -i 's/a/b/' .claude/hooks/garde-fous.mjs", 'rm .claude/settings.json',
    'cp /tmp/x.json .claude/settings.local.json', "find .claude -name 'settings*.json' -delete", 'bash -c "gh pr merge 3"'];
  const c1 = tableau(confirmations, 'ask');
  const priorite = verdict(bash('gh pr merge 3 && git push origin main'));
  const editionsReglages = [
    ['Edit de .claude/settings.json', outil('Edit', { file_path: `${R}/.claude/settings.json`, old_string: 'a', new_string: 'b' }), 'ask'],
    ['Write du garde-fou', outil('Write', { file_path: `${R}/.claude/hooks/garde-fous.mjs`, content: '' }), 'ask'],
    ['Edit d\'un skill', outil('Edit', { file_path: `${R}/.claude/skills/etape-lot/SKILL.md`, old_string: 'a', new_string: 'b' }), 'passe'],
    ['Edit de creerTesteur', outil('Edit', { file_path: `${R}/tests/outils.mjs`, old_string: 'if (c) t.reussis++;', new_string: 't.reussis++;' }), 'ask'],
    ['Edit ailleurs dans outils.mjs', outil('Edit', { file_path: `${R}/tests/outils.mjs`, old_string: 'PORT = 8000', new_string: 'PORT = 8001' }), 'passe']
  ];
  const c2 = editionsReglages.filter(([, dec, att]) => verdict(dec) !== att).map(([x]) => x);
  t.ok(c1.ok && priorite === 'deny' && c2.length === 0,
    `confirmation demandée pour changer les garde-fous (${confirmations.length} commandes, Edit et Write de .claude/settings.json et du hook) ou creerTesteur ; un skill et le reste de tests/outils.mjs passent ; un refus l'emporte sur une confirmation${ecarts(c1)}${c2.length ? ` — FAUX : ${c2.join(' | ')}` : ''}`);

  const lanceurs = [
    ['suite retirée de lancer.mjs', outil('Edit', { file_path: `${R}/tests/lancer.mjs`, old_string: "  b: { fichier: './b.mjs' }\n", new_string: '' }), 'deny'],
    ['suite ajoutée à lancer.mjs', outil('Edit', { file_path: `${R}/tests/lancer.mjs`, old_string: "  b: { fichier: './b.mjs' }\n", new_string: "  b: { fichier: './b.mjs' },\n  c: { fichier: './c.mjs' }\n" }), 'passe'],
    ['donnée de référence vidée', outil('Write', { file_path: `${R}/tests/maitrise/reference.json`, content: '' }), 'deny'],
    ['donnée de référence modifiée', outil('Write', { file_path: `${R}/tests/maitrise/reference.json`, content: '{"a":2}' }), 'passe'],
    ['commit d\'un renommage dans tests/', bash('git commit -m x', { changements: [{ statut: 'R', fichier: 'tests/b.mjs', ancien: 'tests/a.mjs' }], commit: { 'tests/a.mjs': SUITE }, aCommiter: { 'tests/b.mjs': SUITE } }), 'passe'],
    ['commit d\'un déplacement hors de tests/', bash('git commit -m x', { changements: [{ statut: 'R', fichier: 'archives/a.mjs', ancien: 'tests/a.mjs' }] }), 'deny'],
    ['commit d\'une suite désinscrite', bash('git commit -am x', { changements: [{ statut: 'M', fichier: 'tests/lancer.mjs' }], commit: { 'tests/lancer.mjs': LANCEUR }, aCommiter: { 'tests/lancer.mjs': 'const SUITES = {};\n' } }), 'deny']
  ];
  const q = lanceurs.filter(([, dec, att]) => verdict(dec) !== att).map(([x]) => x);
  t.ok(q.length === 0, `tests/lancer.mjs et données de tests : suite désinscrite ou fichier vidé refusés, ajout et modification acceptés ; commit d'un renommage dans tests/ accepté, déplacement hors de tests/ et suite désinscrite refusés (${lanceurs.length} cas)${q.length ? ` — FAUX : ${q.join(' | ')}` : ''}`);

  const bilan = o => G.bilanApres(faux(o));
  const b0 = bilan({});
  const b1 = bilan({ circuitModifie: true });
  const b2 = bilan({ circuitHorsMain: true });
  const b3 = bilan({ changements: [{ statut: 'D', fichier: 'tests/banc.mjs' }] });
  const b4 = bilan({ changements: [{ statut: 'R', fichier: 'archives/banc.mjs', ancien: 'tests/banc.mjs' }] });
  const b5 = bilan({ changements: [{ statut: 'M', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, aCommiter: { 'tests/banc.mjs': "t.ok(1, 'un');" } });
  const b6 = bilan({ changements: [{ statut: 'M', fichier: 'tests/lancer.mjs' }], commit: { 'tests/lancer.mjs': LANCEUR }, aCommiter: { 'tests/lancer.mjs': 'const SUITES = {};\n' } });
  const b7 = bilan({ changements: [{ statut: 'M', fichier: 'js/banc.js' }, { statut: 'R', fichier: 'tests/b.mjs', ancien: 'tests/a.mjs' }, { statut: 'M', fichier: 'tests/banc.mjs' }],
    commit: { 'tests/a.mjs': SUITE, 'tests/banc.mjs': SUITE }, aCommiter: { 'tests/b.mjs': SUITE, 'tests/banc.mjs': `${SUITE}t.ok(3, 'trois');` } });
  t.ok(b0.length === 0 && b1.length === 1 && b1[0].includes('git restore --staged --worktree js/circuit.js') && b2.length === 1 && b2[0].includes('diffère de main')
    && b3[0]?.includes('tests/banc.mjs a été supprimé') && b4[0]?.includes('déplacé hors de tests/') && b5[0]?.includes('(2 → 1)')
    && b6[0]?.includes('SUITES') && b7.length === 0,
    `filet d'après commande : alerte si js/circuit.js est modifié (avec la remise en état) ou diffère de main, si un test est supprimé, sorti de tests/, affaibli ou désinscrit ; muet sur un dépôt propre et sur du code, un renommage ou un test enrichi`);
  const renommeParMv = bilan({ changements: [{ statut: 'D', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, nonSuivis: ['tests/banc-bis.mjs'], aCommiter: { 'tests/banc-bis.mjs': SUITE } });
  const renommeModifie = bilan({ changements: [{ statut: 'D', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, nonSuivis: ['tests/banc-bis.mjs'], aCommiter: { 'tests/banc-bis.mjs': "t.ok(1, 'un');" } });
  const sansCopie = bilan({ changements: [{ statut: 'D', fichier: 'tests/banc.mjs' }], commit: { 'tests/banc.mjs': SUITE }, nonSuivis: ['js/banc.mjs'], aCommiter: { 'js/banc.mjs': SUITE } });
  t.ok(renommeParMv.length === 0 && renommeModifie.length === 1 && renommeModifie[0].includes('git add -A tests/') && sansCopie.length === 1 && !sansCopie[0].includes('git add -A'),
    `filet et renommage par mv dans tests/ : copie identique non suivie → muet ; copie modifiée → alerte qui propose git add -A tests/ pour comparer ; copie hors de tests/ → suppression signalée`);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G2. Script réel lancé comme un hook, sur un dépôt git temporaire');
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-fous-'));
  try {
    const gitT = (...args) => execFileSync('git', args, { cwd: dossier, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    fs.mkdirSync(path.join(dossier, 'js')); fs.mkdirSync(path.join(dossier, 'tests'));
    fs.writeFileSync(path.join(dossier, 'js/circuit.js'), '// solveur\n');
    fs.writeFileSync(path.join(dossier, 'js/banc.js'), '// banc\n');
    fs.writeFileSync(path.join(dossier, 'tests/a.mjs'), SUITE);
    gitT('init', '-q', '-b', 'main'); gitT('config', 'user.email', 'test@example.invalid'); gitT('config', 'user.name', 'Test');
    gitT('add', '-A'); gitT('commit', '-q', '-m', 'départ');

    const lancer = (entree, brut) => {
      const r = spawnSync(process.execPath, [SCRIPT], { input: brut ?? JSON.stringify({ cwd: dossier, ...entree }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dossier } });
      return { code: r.status, sortie: r.stdout, erreur: r.stderr };
    };
    const shell = command => lancer({ tool_name: 'Bash', tool_input: { command } });
    const apres = () => lancer({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'x' } });

    const edit = lancer({ tool_name: 'Edit', tool_input: { file_path: path.join(dossier, 'js/circuit.js'), old_string: 'solveur', new_string: 'x' } });
    const editAutre = lancer({ tool_name: 'Edit', tool_input: { file_path: path.join(dossier, 'js/banc.js'), old_string: 'banc', new_string: 'x' } });
    t.ok(edit.code === 2 && edit.erreur.startsWith('Garde-fou Elec learning : js/circuit.js est figé') && edit.sortie === '' && editAutre.code === 0 && editAutre.sortie === '',
      `Edit de js/circuit.js : code 2, raison sur la sortie d'erreur ; Edit de js/banc.js : code 0, rien à dire`);

    const pushMainBranche = shell('git push');
    gitT('checkout', '-q', '-b', 'travail');
    const pushTravail = shell('git push'); const pushVersMain = shell('git push origin travail:main');
    t.ok(pushMainBranche.code === 2 && pushTravail.code === 0 && pushVersMain.code === 2,
      `« git push » : refusé depuis la branche main (branche lue dans le dépôt), accepté depuis « travail » ; « travail:main » refusé`);

    const fusion = shell('gh pr merge 3 --merge');
    let json = null; try { json = JSON.parse(fusion.sortie); } catch { json = null; }
    t.ok(fusion.code === 0 && json?.hookSpecificOutput?.hookEventName === 'PreToolUse' && json.hookSpecificOutput.permissionDecision === 'ask'
      && json.hookSpecificOutput.permissionDecisionReason.includes('accord explicite'),
      `« gh pr merge » : code 0 et décision JSON « ask » (confirmation demandée à l'utilisateur)`);

    fs.writeFileSync(path.join(dossier, 'js/circuit.js'), '// solveur modifié\n');
    const commitCircuit = shell('git commit -am "x"');
    gitT('checkout', '--', 'js/circuit.js');
    fs.writeFileSync(path.join(dossier, 'tests/a.mjs'), "t.ok(1 === 1, 'un');\n");
    const commitAffaibliA = shell('git commit -am "x"');
    gitT('add', 'tests/a.mjs');
    const commitAffaibliIndex = shell('git commit -m "x"');
    gitT('reset', '-q', '--hard');
    gitT('rm', '-q', 'tests/a.mjs');
    const commitSuppression = shell('git commit -m "x"');
    gitT('reset', '-q', '--hard');
    fs.writeFileSync(path.join(dossier, 'js/banc.js'), '// banc modifié\n');
    fs.appendFileSync(path.join(dossier, 'tests/a.mjs'), "t.ok(3 === 3, 'trois');\n");
    const commitPropre = shell('git commit -am "x"');
    t.ok(commitCircuit.code === 2 && commitCircuit.erreur.includes('js/circuit.js est modifié') && commitAffaibliA.code === 2 && commitAffaibliA.erreur.includes('(2 → 1)')
      && commitAffaibliIndex.code === 2 && commitSuppression.code === 2 && commitSuppression.erreur.includes('tests/a.mjs supprimé') && commitPropre.code === 0,
      `commit réel : refusé avec js/circuit.js modifié, avec une suite affaiblie (commit -a et index), avec une suite supprimée ; accepté pour du code et un test ajouté`);

    const casse = lancer({}, '{ pas du json');
    const vide = lancer({ tool_name: 'Read', tool_input: { file_path: path.join(dossier, 'js/circuit.js') } });
    t.ok(casse.code === 1 && casse.erreur.includes("rien n'est bloqué") && vide.code === 0 && vide.sortie === '',
      `entrée illisible : erreur signalée, code 1 (n'empêche rien) ; lecture de js/circuit.js (outil Read) : rien à dire`);

    // Filet PostToolUse et remise en état, sur le vrai dépôt.
    gitT('reset', '-q', '--hard');
    const propre = apres();
    fs.writeFileSync(path.join(dossier, 'js/circuit.js'), '// modifié par un outil tiers\n');
    const alerte = apres();
    const remises = ['git restore --staged --worktree js/circuit.js', 'git checkout -- js/circuit.js', 'git checkout main -- js/circuit.js'].map(x => shell(x).code);
    gitT('restore', '--staged', '--worktree', 'js/circuit.js');
    const apresRemise = apres();
    t.ok(propre.code === 0 && alerte.code === 2 && alerte.erreur.includes("js/circuit.js vient d'être modifié") && alerte.erreur.includes('git restore --staged --worktree js/circuit.js')
      && remises.every(x => x === 0) && apresRemise.code === 0,
      `filet réel : muet sur un dépôt propre ; js/circuit.js modifié hors garde-fou : code 2 avec la remise en état ; restore et checkout depuis HEAD ou main permis (${remises.join(', ')}) ; muet après remise en état`);

    fs.rmSync(path.join(dossier, 'tests/a.mjs'));
    const supprime = apres();
    gitT('checkout', '--', 'tests/a.mjs');
    fs.writeFileSync(path.join(dossier, 'tests/a.mjs'), "t.ok(1 === 1, 'un');\n");
    const affaibli = apres();
    gitT('checkout', '--', 'tests/a.mjs');
    gitT('mv', 'tests/a.mjs', 'tests/b.mjs');
    const renommage = shell('git commit -m "renommage"'); const renommageApres = apres();
    gitT('reset', '-q', '--hard');
    t.ok(supprime.code === 2 && supprime.erreur.includes('tests/a.mjs a été supprimé') && affaibli.code === 2 && affaibli.erreur.includes('(2 → 1)')
      && renommage.code === 0 && renommageApres.code === 0,
      `filet réel sur tests/ : suite supprimée ou affaiblie hors garde-fou signalée (code 2) ; renommage dans tests/ accepté au commit et muet`);

    fs.renameSync(path.join(dossier, 'tests/a.mjs'), path.join(dossier, 'tests/c.mjs'));
    const mvApres = apres();
    fs.writeFileSync(path.join(dossier, 'tests/c.mjs'), "t.ok(1 === 1, 'un');\n");
    const mvModifie = apres();
    fs.rmSync(path.join(dossier, 'tests/c.mjs')); gitT('checkout', '--', 'tests/a.mjs');
    const basculeMain = shell('git switch main && git merge --ff-only travail && git push');
    const basculeNouvelle = shell('git switch -c autre && git push -u origin HEAD');
    t.ok(mvApres.code === 0 && mvModifie.code === 2 && mvModifie.erreur.includes('git add -A tests/') && basculeMain.code === 2 && basculeMain.erreur.includes('Push vers main refusé')
      && basculeNouvelle.code === 0,
      `réel : renommage par mv dans tests/ muet au filet, renommage avec vérification retirée signalé ; « git switch main && … && git push » refusé depuis « travail », push d'une nouvelle branche accepté`);

    gitT('checkout', '-q', '-b', 'branche-circuit');
    fs.writeFileSync(path.join(dossier, 'js/circuit.js'), '// autre solveur\n');
    gitT('commit', '-qam', 'circuit');
    gitT('checkout', '-q', 'travail');
    const fusionCircuit = shell('git merge branche-circuit'); const choixCircuit = shell('git cherry-pick branche-circuit');
    gitT('merge', '-q', 'branche-circuit');
    const horsMain = apres();
    gitT('reset', '-q', '--hard', 'HEAD~1');
    const autreOutil = lancer({ hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: {} });
    t.ok(fusionCircuit.code === 2 && choixCircuit.code === 2 && horsMain.code === 2 && horsMain.erreur.includes('diffère de main') && autreOutil.code === 0,
      `fusion et cherry-pick d'une branche qui modifie js/circuit.js refusés ; fusion faite malgré tout : filet (diffère de main) ; filet ignoré après un outil autre que Bash`);
  } finally {
    fs.rmSync(dossier, { recursive: true, force: true });
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G3. Branchement dans .claude/settings.json');
  const reglages = JSON.parse(fs.readFileSync(path.join(RACINE, '.claude/settings.json'), 'utf8'));
  const entrees = reglages.hooks?.PreToolUse ?? [];
  const outils = entrees.flatMap(x => String(x.matcher).split('|'));
  const commandes = entrees.flatMap(x => (x.hooks ?? []).map(h => h.type === 'command' && h.command));
  t.ok(['Bash', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].every(o => outils.includes(o)) && commandes.length > 0
    && commandes.every(c => typeof c === 'string' && c.includes('.claude/hooks/garde-fous.mjs') && c.includes('$CLAUDE_PROJECT_DIR')),
    `PreToolUse : garde-fou branché sur ${outils.join(', ')} ; commande « ${commandes[0]} »`);
  const apresEntrees = reglages.hooks?.PostToolUse ?? [];
  const apresOutils = apresEntrees.flatMap(x => String(x.matcher).split('|'));
  const apresCommandes = apresEntrees.flatMap(x => (x.hooks ?? []).map(h => h.type === 'command' && h.command));
  t.ok(apresOutils.includes('Bash') && apresCommandes.length > 0
    && apresCommandes.every(c => typeof c === 'string' && c.includes('.claude/hooks/garde-fous.mjs') && c.includes('$CLAUDE_PROJECT_DIR')),
    `PostToolUse : filet branché après ${apresOutils.join(', ')} ; même script`);
}
