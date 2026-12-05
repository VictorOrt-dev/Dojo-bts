// Garde-fous de Claude Code (.claude/hooks/garde-fous.mjs, branchés par .claude/settings.json). Sans navigateur.
// G1 : décisions sur des appels d'outils (faux environnement) : js/circuit.js figé, push vers main refusé, fusion de
//      pull request à confirmer, aucun test supprimé ni affaibli ; les commandes du travail courant passent.
// G2 : le script réel, lancé comme un hook (entrée JSON, codes de sortie), sur un vrai dépôt git temporaire.
// G3 : .claude/settings.json branche bien le garde-fou sur les bons outils.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { RACINE } from './outils.mjs';

const SCRIPT = path.join(RACINE, '.claude/hooks/garde-fous.mjs');
const SUITE = "t.section('A');\nt.ok(1 === 1, 'un');\nt.ok(2 === 2, 'deux');\n";

export default async function ({ t }) {
  const G = await import(SCRIPT);
  const R = '/projet';

  // Faux environnement : fichiers du projet, branche courante, état git pour les commits.
  const faux = (o = {}) => ({
    racine: R,
    lire: f => (o.fichiers ?? { [`${R}/tests/banc.mjs`]: SUITE, [`${R}/js/circuit.js`]: '// solveur' })[f] ?? null,
    branche: () => o.branche ?? 'outillage-claude',
    differe: () => o.circuitModifie ?? false,
    changements: () => o.changements ?? [],
    versionCommit: f => (o.commit ?? {})[f] ?? '',
    versionACommiter: f => (o.aCommiter ?? {})[f] ?? ''
  });
  const bash = (command, o) => G.decider({ tool_name: 'Bash', tool_input: { command }, cwd: R }, faux(o));
  const outil = (tool_name, tool_input, o) => G.decider({ tool_name, tool_input, cwd: R }, faux(o));
  const verdict = d => d?.decision ?? 'passe';
  const tableau = (cas, attendu, o) => {
    const faux = cas.filter(c => verdict(typeof c === 'string' ? bash(c, o) : c[1]) !== attendu).map(c => (typeof c === 'string' ? c : c[0]));
    return { faux, ok: faux.length === 0 };
  };

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G1. Décisions (faux environnement)');

  const circuitOutils = [
    ['Edit', outil('Edit', { file_path: `${R}/js/circuit.js`, old_string: 'solveur', new_string: 'autre' })],
    ['Write', outil('Write', { file_path: `${R}/js/circuit.js`, content: '' })],
    ['MultiEdit', outil('MultiEdit', { file_path: `${R}/js/circuit.js`, edits: [{ old_string: 'solveur', new_string: 'x' }] })],
    ['Edit (chemin relatif)', outil('Edit', { file_path: 'js/circuit.js', old_string: 'solveur', new_string: 'x' })]
  ];
  const circuitShell = ["sed -i 's/a/b/' js/circuit.js", 'echo x > js/circuit.js', 'cp /tmp/x js/circuit.js', 'rm js/circuit.js',
    'mv js/circuit.js js/ancien.js', 'git checkout main -- js/circuit.js', 'git restore js/circuit.js', 'perl -pi -e s/a/b/ js/circuit.js',
    "node -e \"require('fs').writeFileSync('js/circuit.js', '')\"", "python3 - <<'EOF'\nopen('js/circuit.js', 'w').write('')\nEOF", 'cat x | tee js/circuit.js'];
  const circuitLecture = ['cat js/circuit.js', 'grep -n resoudre js/circuit.js', 'sed -n 1,20p js/circuit.js', 'cp js/circuit.js /tmp/copie.js',
    'git diff js/circuit.js', 'git log --oneline -- js/circuit.js', 'wc -l js/*.js', 'node tests/lancer.mjs banc'];
  const a = tableau(circuitOutils, 'deny'); const b = tableau(circuitShell, 'deny'); const c = tableau(circuitLecture, 'passe');
  const autre = verdict(outil('Edit', { file_path: `${R}/js/banc.js`, old_string: 'a', new_string: 'b' }));
  t.ok(a.ok && b.ok && c.ok && autre === 'passe',
    `js/circuit.js : ${circuitOutils.length} éditions et ${circuitShell.length} commandes refusées (sed -i, >, cp vers, rm, mv, git checkout/restore, perl -i, node, python, tee) ; ${circuitLecture.length} lectures et l'édition d'un autre fichier passent${[...a.faux, ...b.faux, ...c.faux].length ? ` — FAUX : ${[...a.faux, ...b.faux, ...c.faux].join(' | ')}` : ''}`);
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
}
