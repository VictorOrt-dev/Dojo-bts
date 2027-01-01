// Garde-fous de Claude Code (.claude/hooks/garde-fous.mjs, branchés par .claude/settings.json). Sans navigateur.
// G1 : décisions sur des appels d'outils (faux environnement) : js/circuit.js figé (remise en état permise), push vers
//      main refusé, fusion de pull request et changement des garde-fous à confirmer, aucun test supprimé ni affaibli,
//      lecture des commandes (enveloppes, sous-shells, cd, variables, xargs) ; filet d'après commande ; les commandes du
//      travail courant passent.
// G2 : le script réel, lancé comme un hook (entrée JSON, codes de sortie), sur un vrai dépôt git temporaire.
// G3 : .claude/settings.json branche bien le garde-fou avant (PreToolUse) et après (PostToolUse) les bons outils.
// G4 : jamais « validé » par Claude ; contenus existants à confirmer ; identifiants figés (audit du 6 décembre 2026).
// G5 : garde-fous actifs même hors du dépôt : sonde toujours refusée, activation depuis le dossier de départ.
// G6 : seconde relecture : validations dans un .json ou une citation nommée, noms (initiale, minuscules), ajouts dans
//      une entrée existante, git add + commit rejoués sur une copie de l'index, fichiers non suivis, sonde citée.
// G7 : troisième relecture : noms derrière un article, gabarits « en attente », .json écrit en shell, repare d'un banc,
//      formes de commit qui prendraient un fichier nouveau (-am, cd, bash -c, git mv, xargs, git -C, heredoc), rejeu -u,
//      chemins accentués, liens vers le dossier personnel ou le dépôt, titres autres que formateur, organismes.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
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
    depotsLibres: o.depotsLibres,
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

  // Deux autres dépôts sont laissés libres par le porteur, reconnus à l'empreinte de leur adresse (ici, des faux : o/libre et o/site).
  const empreinte = adresse => createHash('sha256').update(adresse).digest('hex');
  const libre = { depotsLibres: [empreinte('https://github.com/o/libre'), empreinte('https://github.com/o/site')] };
  const URL_LIBRE = 'https://github.com/o/libre';
  const libres = [`git push ${URL_LIBRE} main`, `git push ${URL_LIBRE} travail:main`, `git push ${URL_LIBRE} HEAD:main 2>&1 | tail -1`,
    `cd /autre && git push ${URL_LIBRE} main`, 'git push https://github.com/O/Libre.git main', 'git push https://github.com/o/site main'];
  const presqueLibres = [`git push --force ${URL_LIBRE} main`, `git push ${URL_LIBRE} main --force`, `git push ${URL_LIBRE} +main`, `git push ${URL_LIBRE} :main`,
    `git push --delete ${URL_LIBRE} main`, `git push --all ${URL_LIBRE}`, `git push --mirror ${URL_LIBRE}`, 'git push https://github.com/o/projet main',
    `git push https://github.com/o/projet main ${URL_LIBRE}`, 'git push https://github.com/o/libre-bis main', 'git push https://x@github.com/o/libre main',
    `git -c url.https://github.com/o/projet.insteadOf=${URL_LIBRE} push ${URL_LIBRE} main`, `echo --force | xargs git push ${URL_LIBRE} main`,
    `git push ${URL_LIBRE} main && git push origin main`, 'git push --force https://github.com/o/site main', 'git push https://github.com/o/site :main', 'cd /libre && git push origin main', 'git -C /libre push origin main'];
  const l1 = tableau(libres, 'passe', libre); const l2 = tableau(presqueLibres, 'deny', libre); const l3 = tableau(libres, 'deny');
  const reels = G.environnementReel(RACINE).depotsLibres ?? [];
  t.ok(l1.ok && l2.ok && l3.ok && reels.length === 2 && reels.every(e => /^[0-9a-f]{64}$/.test(e)) && !reels.includes(empreinte('https://github.com/victorort-dev/dojo-bts')),
    `deux dépôts laissés libres : ${libres.length} pushs vers leur main passent, adresse complète écrite ; ${presqueLibres.length} voisins refusés (--force, +, suppression, --all, autre dépôt, -c, xargs, « origin ») ; sans dépôt libre, tout est refusé ; deux en tout, jamais Dojo-bts${ecarts(l1, l2, l3)}`);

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

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G4. Jamais « validé » par Claude ; contenus existants ; identifiants figés (audit du 6 décembre 2026, B4)');
  const statutsDe = (b = 'en-relecture') => JSON.stringify({
    version: 1, legende: { valide: 'Validé par une personne nommée, à une date donnée.' },
    elements: { 'reco:a': { pedagogique: { statut: 'en-relecture' }, technique: { statut: 'en-relecture' } }, 'reco:b': { pedagogique: { statut: b }, technique: { statut: 'a-verifier' } } }
  }, null, 2) + '\n';
  const STATUTS = statutsDe();
  const PANNES = JSON.stringify([{ id: 'p1', titre: 'Disjoncteur qui saute', etapes: [{ q: 'Que mesurer ?' }] }, { id: 'p2', titre: 'Prise morte' }], null, 2) + '\n';
  const DECISIONS = '# Décisions\n\nRègles décidées par le porteur, non validées par un formateur.\n\n## D1 · Une règle\n\n- Validé par : — (nom du formateur)\n- Le : — (AAAA-MM-JJ)\n';
  const IDS = JSON.stringify({ reco: ['a', 'b'], panne: ['p1', 'p2'] }, null, 2) + '\n';
  const F = { ...FICHIERS, [`${R}/data/statuts.json`]: STATUTS, [`${R}/data/pannes.json`]: PANNES, [`${R}/docs/decisions.md`]: DECISIONS, [`${R}/tests/ids-figes.json`]: IDS };
  const o4 = { fichiers: F };
  const ed = (f, old_string, new_string) => outil('Edit', { file_path: `${R}/${f}`, old_string, new_string }, o4);
  const wr = (f, content) => outil('Write', { file_path: `${R}/${f}`, content }, o4);

  t.ok(G.compterValidations(DECISIONS) === 0 && G.compterValidations(STATUTS) === 0
    && G.compterValidations('Statut : décidé par le porteur, non validé par un formateur.') === 0 && G.compterValidations('Validée par : <nom>') === 0
    && G.compterValidations('**Statut** : à valider') === 0 && G.compterValidations('Statut : invalide') === 0
    && G.compterValidations('- Validé par : Jeanne Martin') === 1 && G.compterValidations('Statut : **validé**') === 1 && G.compterValidations('"statut": "valide"') === 1,
    'compterValidations : le mot seul (« non validé par un formateur », « Validé par : — », gabarit <nom>, « à valider », « invalide ») ne compte pas ; « Validé par : <un nom> », « Statut : validé » et « "statut": "valide" » comptent');

  const valides = [
    ['Edit statuts : en-relecture → valide', ed('data/statuts.json', '"statut": "a-verifier"', '"statut": "valide", "par": "Jeanne Martin", "le": "2027-01-15"')],
    ['Write statuts avec un valide', wr('data/statuts.json', statutsDe('valide'))],
    ['MultiEdit statuts', outil('MultiEdit', { file_path: `${R}/data/statuts.json`, edits: [{ old_string: '"statut": "a-verifier"', new_string: '"statut": "valide"' }] }, o4)],
    ['Edit decisions : un nom après « Validé par : »', ed('docs/decisions.md', '- Validé par : — (nom du formateur)', '- Validé par : Jeanne Martin')],
    ['Edit decisions : « Statut : validé »', ed('docs/decisions.md', '## D1 · Une règle\n', '## D1 · Une règle\n\nStatut : validé\n')],
    ['Write d\'un nouveau document qui déclare une validation', wr('docs/validations.md', '# Relecture\n\n- Validé par : Paul Durand\n- Le : 2027-02-01\n')]
  ];
  const motSeul = [
    ['Edit decisions : « non validé par un formateur »', ed('docs/decisions.md', '## D1 · Une règle\n', '## D1 · Une règle\n\nStatut : décidé par le porteur le 2026-12-06, non validé par un formateur.\n')],
    ['Edit decisions : nouvelle entrée « Validé par : — (nom du formateur) »', ed('docs/decisions.md', '- Le : — (AAAA-MM-JJ)\n', '- Le : — (AAAA-MM-JJ)\n\n## D2 · Une autre\n\n- Validé par : — (nom du formateur)\n- Le : — (AAAA-MM-JJ)\n')],
    ['Write decisions complet, sans validation', wr('docs/decisions.md', `${DECISIONS}\nAucune règle n'est validée par un formateur à ce jour.\n`)],
    ['Edit statuts : nouvelle entrée en relecture', ed('data/statuts.json', '"elements": {\n', '"elements": {\n    "reco:c": { "pedagogique": { "statut": "en-relecture" }, "technique": { "statut": "en-relecture" } },\n')],
    ['Edit d\'une suite de tests qui cite « Validé par : Jeanne Martin » (exemple)', outil('Edit', { file_path: `${R}/tests/banc.mjs`, old_string: "t.ok(2 === 2, 'deux');", new_string: "t.ok(2 === 2, 'deux');\nt.ok(f('- Validé par : Jeanne Martin') === 1, 'trois');" }, o4)]
  ];
  const v1 = tableau(valides, 'deny'); const v2 = tableau(motSeul, 'passe');
  const raisonV = valides[3][1]?.raison ?? '';
  t.ok(v1.ok && v2.ok && raisonV.includes('Un audit, un script ou une IA ne valide jamais') && raisonV.includes('non validé par un formateur'),
    `validations : ${valides.length} éditions refusées (statut « valide » dans le registre, nom après « Validé par : », « Statut : validé », nouveau document) ; ${motSeul.length} passent, dont « non validé par un formateur » et « Validé par : — (nom du formateur) »${ecarts(v1, v2)}`);

  const shellValide = ["sed -i 's/\"a-verifier\"/\"valide\"/' data/statuts.json", "echo '- Validé par : Jeanne Martin' >> docs/decisions.md",
    "cat >> docs/decisions.md <<'EOF'\n- Validé par : Jeanne Martin\n- Le : 2027-01-15\nEOF", "printf 'Statut : validé\\n' | tee -a docs/decisions.md",
    "node -e \"const fs = require('fs'); fs.writeFileSync('data/statuts.json', fs.readFileSync('data/statuts.json', 'utf8').replace('en-relecture', 'valide'))\"",
    "python3 - <<'EOF'\nopen('docs/decisions.md', 'a').write('- Validé par : Jeanne Martin\\n')\nEOF"];
  const shellPermis = ["echo 'Statut : décidé par le porteur, non validé par un formateur.' >> docs/decisions.md", "grep -c '\"valide\"' data/statuts.json",
    'grep -rn "Validé par" docs/', 'node outils/tableau-de-bord.mjs', 'git commit -m "décisions : D4, non validé par un formateur"', 'npm run audit'];
  const shellDonnees = ["sed -i 's/Prise morte/Prise sans courant/' data/pannes.json", 'cp /tmp/x.json data/reconnaissance.json',
    "node -e \"require('fs').writeFileSync('data/pannes.json', '[]')\"", 'jq . /tmp/p.json > data/pannes.json'];
  const s5 = tableau(shellValide, 'deny', o4); const s6 = tableau(shellPermis, 'passe', o4); const s7 = tableau(shellDonnees, 'ask', o4);
  t.ok(s5.ok && s6.ok && s7.ok,
    `shell : ${shellValide.length} écritures de validation refusées (sed -i, >>, heredoc, tee, node, python) ; ${shellPermis.length} commandes passent (le mot seul, lectures, commit, audit) ; ${shellDonnees.length} écritures dans data/ à confirmer${ecarts(s5, s6, s7)}`);

  const donnees = [
    ['Edit d\'une entrée existante', ed('data/pannes.json', '"titre": "Prise morte"', '"titre": "Prise sans courant"'), 'ask'],
    ['Edit qui retire une entrée', ed('data/pannes.json', ',\n  {\n    "id": "p2",\n    "titre": "Prise morte"\n  }', ''), 'ask'],
    ['Edit d\'une étape d\'une entrée', ed('data/pannes.json', '"Que mesurer ?"', '"Que mesurer d\'abord ?"'), 'ask'],
    ['Edit du registre : statut existant changé', ed('data/statuts.json', '"statut": "a-verifier"', '"statut": "en-relecture"'), 'ask'],
    ['Write d\'un JSON illisible', wr('data/pannes.json', '[{ "id": "p1",'), 'ask'],
    ['Edit qui ajoute une entrée', ed('data/pannes.json', '"titre": "Prise morte"\n  }\n]', '"titre": "Prise morte"\n  },\n  { "id": "p3", "titre": "Lampe qui clignote" }\n]'), 'passe'],
    ['Write : même contenu, entrées réordonnées et reformatées', wr('data/pannes.json', JSON.stringify(JSON.parse(PANNES).reverse())), 'passe'],
    ['Write d\'un nouveau fichier data/', wr('data/nouveau.json', '[]'), 'passe']
  ];
  const v3 = donnees.filter(([, d, attendu]) => verdict(d) !== attendu).map(([nom]) => nom);
  t.ok(v3.length === 0 && (donnees[0][1]?.raison ?? '').includes('data/pannes.json › p2'),
    `contenus existants (data/*.json) : modification, retrait, statut changé ou JSON cassé → confirmation (avec l'entrée en cause) ; ajout, réordonnancement, nouveau fichier → passe${v3.length ? ` — FAUX : ${v3.join(' | ')}` : ''}`);

  const ids = [
    ['Edit qui retire un identifiant figé', ed('tests/ids-figes.json', '"p1",\n', ''), 'deny'],
    ['Write qui remplace un identifiant par un autre', wr('tests/ids-figes.json', IDS.replace('"b"', '"b2"')), 'deny'],
    ['Write illisible', wr('tests/ids-figes.json', '{'), 'deny'],
    ['Edit qui ajoute un identifiant', ed('tests/ids-figes.json', '"p2"\n', '"p2",\n    "p3"\n'), 'passe']
  ];
  const v4 = ids.filter(([, d, attendu]) => verdict(d) !== attendu).map(([nom]) => nom);
  t.ok(v4.length === 0 && G.idsRetires(IDS, IDS.replace('"b"', '"b2"')).join() === 'reco:b',
    `instantané des identifiants figés (tests/ids-figes.json) : retrait ou remplacement refusé, ajout accepté${v4.length ? ` — FAUX : ${v4.join(' | ')}` : ''}`);

  const commitDecisions = aCommiter => bash('git commit -am x', { ...o4, changements: [{ statut: 'M', fichier: 'docs/decisions.md' }], commit: { 'docs/decisions.md': DECISIONS }, aCommiter: { 'docs/decisions.md': aCommiter } });
  const c4 = commitDecisions(DECISIONS.replace('— (nom du formateur)', 'Jeanne Martin'));
  const c5 = commitDecisions(`${DECISIONS}\n## D2 · Autre\n\nNon validée par un formateur.\n- Validé par : — (nom du formateur)\n`);
  const c6 = bash('git commit -m x', { ...o4, changements: [{ statut: 'M', fichier: 'tests/ids-figes.json' }], commit: { 'tests/ids-figes.json': IDS }, aCommiter: { 'tests/ids-figes.json': IDS.replace('"p1",\n', '') } });
  const f1 = bilan({ changements: [{ statut: 'M', fichier: 'data/statuts.json' }], commit: { 'data/statuts.json': STATUTS }, aCommiter: { 'data/statuts.json': statutsDe('valide') } });
  const f2 = bilan({ changements: [{ statut: 'M', fichier: 'docs/decisions.md' }], commit: { 'docs/decisions.md': DECISIONS }, aCommiter: { 'docs/decisions.md': `${DECISIONS}\nNon validé par un formateur.\n` } });
  t.ok(verdict(c4) === 'deny' && c4.raison.includes('ne valide jamais') && verdict(c5) === 'passe' && verdict(c6) === 'deny' && c6.raison.includes('identifiant')
    && f1.length === 1 && f1[0].includes('validation(s) apparue(s)') && f1[0].includes('git restore --staged --worktree data/statuts.json') && f2.length === 0,
    'commit : refusé s\'il ajoute une validation ou retire un identifiant figé, accepté avec « non validé par un formateur » ; filet d\'après commande : alerte si une validation apparaît, muet sinon');

  // Relecture du code (6 décembre 2026) : faux positifs sur la doc qui décrit la règle, faux négatifs simples.
  const compte = x => G.compterValidations(x);
  const declarations = ['- Validé le 2027-01-15 par Jeanne Martin', '**Statut : « validée » (Jeanne Martin, 2027-01-15).**',
    '| reco:sym-bobine | validé | Jeanne Martin | 2027-01-15 |', '- **Validé par :** Jeanne Martin', 'D1 validée par Victor le 2027-02-01.'];
  const descriptions = ['- Validé par : [nom du formateur]', '- Validé par : à remplir par le formateur', '- Validé par : aucun formateur à ce jour',
    '- Validé par : Personne pour l\'instant', 'Refusé : une ligne « Validé par : <nom> » ou « Statut : validé » (le mot seul passe).',
    'Ce contenu n\'est pas validé par Jeanne Martin.', 'Rien n\'est validé par Claude.', '| reco:sym-bobine | en relecture | — |', 'Statut : non validé'];
  const docs = ['CLAUDE.md', 'README.md'].filter(f => compte(fs.readFileSync(path.join(RACINE, f), 'utf8')) > 0);
  const d1 = declarations.filter(x => compte(x) !== 1); const d2 = descriptions.filter(x => compte(x) !== 0);
  t.ok(d1.length === 0 && d2.length === 0 && docs.length === 0,
    `compterValidations, cas relevés à la relecture : ${declarations.length} déclarations comptées (« Validé le … par », « Statut : « validée » », tableau, gras) ; ${descriptions.length} non comptées (gabarits, « Personne », citation qui décrit la règle, négation) ; CLAUDE.md et README.md, qui décrivent la règle, à 0${d1.length || d2.length || docs.length ? ` — FAUX : ${[...d1, ...d2, ...docs].join(' | ')}` : ''}`);

  const BANC = JSON.stringify({ id: 'eclairage', titre: 'Éclairage', sources: { L: [0, 0] }, schemaTaille: [360, 420], pannes: [{ id: 'lampe-h2', titre: 'Lampe grillée' }] }, null, 2) + '\n';
  const MEMOS = JSON.stringify([{ id: 'bases', titre: 'Bases', cibles: { reco: ['q1'] }, texte: 'Texte.' }], null, 2) + '\n';
  const F5 = { ...F, [`${R}/data/banc-eclairage.json`]: BANC, [`${R}/data/memos.json`]: MEMOS };
  const o5 = { fichiers: F5 };
  const banc = f => outil('Write', { file_path: `${R}/data/banc-eclairage.json`, content: JSON.stringify(f(JSON.parse(BANC)), null, 2) }, o5);
  const structures = [
    ['banc : source ajoutée à un circuit existant', banc(b => ({ ...b, sources: { ...b.sources, L2: [1, 1] } })), 'ask'],
    ['banc : champ ajouté à la racine du circuit', banc(b => ({ ...b, fantomes: {} })), 'ask'],
    ['banc : valeurs réordonnées (schemaTaille)', banc(b => ({ ...b, schemaTaille: [420, 360] })), 'ask'],
    ['registre : champ ajouté à une entrée existante', ed('data/statuts.json', '"technique": {\n        "statut": "a-verifier"', '"technique": {\n        "statut": "a-verifier", "note": "x"'), 'ask'],
    ['question : champ ajouté à une entrée existante', ed('data/pannes.json', '"titre": "Prise morte"', '"titre": "Prise morte", "norme": "NF C 15-100"'), 'ask'],
    ['banc : panne ajoutée', banc(b => ({ ...b, pannes: [...b.pannes, { id: 'neutre-boite', titre: 'Neutre coupé' }] })), 'passe'],
    ['mémo : cible ajoutée en fin de liste (skill ajouter-contenu)', outil('Write', { file_path: `${R}/data/memos.json`, content: MEMOS.replace('"q1"', '"q1", "q2"') }, o5), 'passe']
  ];
  const v5 = structures.filter(([, dd, attendu]) => verdict(dd) !== attendu).map(([nom]) => nom);
  const dossiers = tableau(['rm -rf data', 'git rm -r data', 'mv data /tmp/data'], 'ask', o4);
  const idsShell = tableau(["sed -i '/\"p1\"/d' tests/ids-figes.json", 'cp /tmp/x.json tests/ids-figes.json', "node -e \"require('fs').writeFileSync('tests/ids-figes.json', '{}')\"", 'jq . /tmp/x > /tmp/y && mv /tmp/y tests/ids-figes.json'], 'deny', o4);
  t.ok(v5.length === 0 && dossiers.ok && idsShell.ok,
    `contenus existants : champ ajouté à une entrée (circuit du banc, registre, question) ou valeurs réordonnées → confirmation ; panne ajoutée, cible de mémo ajoutée en fin de liste → passe ; dossier data/ retiré (rm -r, git rm -r, mv) → confirmation ; tests/ids-figes.json écrit par le shell ou un script → refusé${v5.length ? ` — FAUX : ${v5.join(' | ')}` : ''}${ecarts(dossiers, idsShell)}`);

  const depot = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-fous-b4-'));
  try {
    const gitD = (...args) => execFileSync('git', args, { cwd: depot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    fs.mkdirSync(path.join(depot, 'data')); fs.mkdirSync(path.join(depot, 'docs'));
    fs.writeFileSync(path.join(depot, 'data/statuts.json'), STATUTS);
    fs.writeFileSync(path.join(depot, 'data/pannes.json'), PANNES);
    fs.writeFileSync(path.join(depot, 'docs/decisions.md'), DECISIONS);
    gitD('init', '-q', '-b', 'travail'); gitD('config', 'user.email', 'test@example.invalid'); gitD('config', 'user.name', 'Test');
    gitD('add', '-A'); gitD('commit', '-q', '-m', 'départ');
    const lancerD = entree => {
      const r = spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify({ cwd: depot, ...entree }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: depot } });
      return { code: r.status, sortie: r.stdout, erreur: r.stderr };
    };
    const editD = (f, old_string, new_string) => lancerD({ tool_name: 'Edit', tool_input: { file_path: path.join(depot, f), old_string, new_string } });
    const refuse = editD('data/statuts.json', '"statut": "a-verifier"', '"statut": "valide"');
    const motSeulD = editD('docs/decisions.md', '## D1 · Une règle\n', '## D1 · Une règle\n\nStatut : décidé par le porteur, non validé par un formateur.\n');
    const modifie = editD('data/pannes.json', '"titre": "Prise morte"', '"titre": "Prise sans courant"');
    const json = (() => { try { return JSON.parse(modifie.sortie); } catch { return null; } })();
    fs.writeFileSync(path.join(depot, 'docs/decisions.md'), DECISIONS.replace('— (nom du formateur)', 'Jeanne Martin'));
    const filet = lancerD({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'x' } });
    gitD('add', '-A');
    const commitD = lancerD({ tool_name: 'Bash', tool_input: { command: 'git commit -m "relecture"' } });
    gitD('reset', '-q', '--hard');
    const propreD = lancerD({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'x' } });
    fs.writeFileSync(path.join(depot, 'docs/decisions.md'), DECISIONS.replace('— (nom du formateur)', 'Jeanne Martin'));
    const ajoutPuisCommit = lancerD({ tool_name: 'Bash', tool_input: { command: 'git add -A && git commit -m "relecture"' } });
    const commitSeul = lancerD({ tool_name: 'Bash', tool_input: { command: 'git commit -m "relecture"' } });
    gitD('checkout', '--', 'docs/decisions.md');
    t.ok(refuse.code === 2 && refuse.erreur.includes('ne valide jamais') && motSeulD.code === 0 && motSeulD.sortie === ''
      && modifie.code === 0 && json?.hookSpecificOutput?.permissionDecision === 'ask' && json.hookSpecificOutput.permissionDecisionReason.includes('data/pannes.json › p2')
      && filet.code === 2 && filet.erreur.includes('docs/decisions.md : 1 validation(s) apparue(s)') && commitD.code === 2 && commitD.erreur.includes('Commit refusé') && propreD.code === 0,
      `réel : statut « valide » refusé (code 2) ; « non validé par un formateur » passe sans rien dire ; entrée existante modifiée : confirmation ; validation écrite hors garde-fou : filet (code 2) puis commit refusé ; muet une fois restauré`);
    t.ok(ajoutPuisCommit.code === 2 && ajoutPuisCommit.erreur.includes('Commit refusé') && commitSeul.code === 0,
      `réel : « git add -A && git commit » dans la même commande refusé quand la copie de travail porte une validation (l'index n'est pas encore à jour) ; « git commit » sans rien d'indexé passe`);
  } finally {
    fs.rmSync(depot, { recursive: true, force: true });
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G5. Garde-fous actifs même si la session s\'ouvre hors du dépôt (incident du 6 décembre 2026)');

  const sondes = tableau(['node outils/sonde-garde-fous.mjs', 'cd /projet && node outils/sonde-garde-fous.mjs; echo $?',
    'node "/projet/outils/sonde-garde-fous.mjs"', 'node ./outils/sonde-garde-fous.mjs 2>&1', '/usr/bin/node outils/sonde-garde-fous.mjs',
    "bash -c 'node outils/sonde-garde-fous.mjs'", 'node --no-warnings outils/sonde-garde-fous.mjs'], 'deny');
  const voisinsSonde = tableau(['git add outils/sonde-garde-fous.mjs', 'cat outils/sonde-garde-fous.mjs', 'npx eslint outils/sonde-garde-fous.mjs',
    'node outils/activer-garde-fous.mjs /home/user', 'node outils/sonde-garde-fous.mjs.bak', 'git commit -m "sonde-garde-fous.mjs ajoutée"'], 'passe');
  const raisonSonde = bash('node outils/sonde-garde-fous.mjs')?.raison ?? '';
  t.ok(sondes.ok && voisinsSonde.ok && /actif/.test(raisonSonde) && /normal/.test(raisonSonde),
    `sonde : lancée par node, toujours refusée (« actif… ce refus est normal ») sous 7 formes (cd, chemin absolu, ./, node absolu, bash -c, option) ; 6 commandes voisines passent (git add, cat, eslint, activation, autre fichier, message de commit)${ecarts(sondes, voisinsSonde)}`);

  const SONDE_SCRIPT = path.join(RACINE, 'outils/sonde-garde-fous.mjs');
  const sondeSeule = spawnSync(process.execPath, [SONDE_SCRIPT], { encoding: 'utf8' });
  const sondeHook = spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'node outils/sonde-garde-fous.mjs' }, cwd: RACINE }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: RACINE } });
  t.ok(sondeSeule.status === 1 && sondeSeule.stderr.includes('GARDE-FOUS INACTIFS') && sondeSeule.stderr.includes('activer-garde-fous.mjs') && sondeSeule.stderr.includes('prévenir le porteur')
    && sondeHook.status === 2 && /La sonde .*est refusée/.test(sondeHook.stderr),
    'sonde réelle : si rien ne l\'arrête, elle s\'exécute et dit « GARDE-FOUS INACTIFS », le remède et « prévenir le porteur » (code 1) ; le vrai hook la refuse (code 2)');

  const A = await import(path.join(RACINE, 'outils/activer-garde-fous.mjs'));
  const depart = fs.mkdtempSync(path.join(os.tmpdir(), 'depart-session-'));
  try {
    const fichier = path.join(depart, '.claude/settings.json');
    const r1 = A.activer(depart, RACINE);
    const reglages = JSON.parse(fs.readFileSync(fichier, 'utf8'));
    const commandes = Object.values(reglages.hooks).flat().flatMap(e => e.hooks).map(h => h.command);
    const attendu = `CLAUDE_PROJECT_DIR="${RACINE}" node "${RACINE}/.claude/hooks/garde-fous.mjs"`;
    const pre = reglages.hooks.PreToolUse?.[0]; const post = reglages.hooks.PostToolUse?.[0];
    t.ok(r1.etat === 'active' && r1.ajoutes === 7 && pre?.matcher === 'Bash|Edit|Write|MultiEdit|NotebookEdit' && pre.hooks[0].command === attendu
      && post?.matcher === 'Bash' && post.hooks[0].command === attendu && reglages.hooks.SessionStart?.[0]?.hooks[0].command.includes(`${RACINE}/outils/tableau-de-bord.mjs`)
      && commandes.every(c => !c.includes('$CLAUDE_PROJECT_DIR')),
      'activation : les 7 hooks du dépôt (SessionStart ×3, UserPromptSubmit, SubagentStart, PreToolUse, PostToolUse) recopiés dans les réglages du dossier de départ, chemins absolus et CLAUDE_PROJECT_DIR fixé');

    const avant = fs.readFileSync(fichier, 'utf8');
    const r2 = A.activer(depart, RACINE);
    fs.writeFileSync(fichier, JSON.stringify({ permissions: { allow: ['Bash(ls)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo fin' }] }] } }));
    const r3 = A.activer(depart, RACINE);
    const fusion = JSON.parse(fs.readFileSync(fichier, 'utf8'));
    fs.writeFileSync(fichier, '{ cassé');
    let casse = ''; try { A.activer(depart, RACINE); } catch (e) { casse = e.message; }
    const intact = fs.readFileSync(fichier, 'utf8') === '{ cassé';
    const dansDepot = (() => { try { A.activer(path.join(RACINE, 'js'), RACINE); return 'accepté'; } catch (e) { return e.message; } })();
    t.ok(r2.etat === 'deja-actif' && r2.ajoutes === 0 && fs.existsSync(fichier) && avant.length > 0
      && r3.etat === 'active' && fusion.permissions?.allow?.[0] === 'Bash(ls)' && fusion.hooks.Stop?.[0]?.hooks[0].command === 'echo fin' && fusion.hooks.PreToolUse?.length === 1
      && casse.includes('pas un JSON valide') && intact
      && A.activer(RACINE, RACINE).etat === 'rien-a-faire' && dansDepot.includes('dans le dépôt'),
      'activation : relancée, n\'ajoute rien ; garde les autres réglages (permissions, autres hooks) ; JSON cassé : refus sans rien écrire ; session ouverte dans le dépôt : rien à faire ; sous-dossier du dépôt : refus');

    fs.rmSync(fichier);
    A.activer(depart, RACINE);
    const cmd = JSON.parse(fs.readFileSync(fichier, 'utf8')).hooks.PreToolUse[0].hooks[0].command;
    const viaShell = entree => spawnSync('sh', ['-c', cmd], { cwd: depart, input: JSON.stringify({ hook_event_name: 'PreToolUse', cwd: depart, ...entree }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: depart } });
    const circuit = viaShell({ tool_name: 'Edit', tool_input: { file_path: path.join(RACINE, 'js/circuit.js'), old_string: 'a', new_string: 'b' } });
    const sondeLoin = viaShell({ tool_name: 'Bash', tool_input: { command: `cd ${RACINE} && node outils/sonde-garde-fous.mjs` } });
    const lecture = viaShell({ tool_name: 'Bash', tool_input: { command: `cat ${RACINE}/js/circuit.js` } });
    t.ok(circuit.status === 2 && circuit.stderr.includes('js/circuit.js est figé') && sondeLoin.status === 2 && lecture.status === 0,
      'activation, de bout en bout : la commande écrite, lancée depuis le dossier de départ (où Claude Code donne CLAUDE_PROJECT_DIR = ce dossier), garde bien le dépôt : js/circuit.js refusé, sonde refusée, lecture permise');
  } finally {
    fs.rmSync(depart, { recursive: true, force: true });
  }

  const consignes = fs.readFileSync(path.join(RACINE, 'CLAUDE.md'), 'utf8');
  t.ok(consignes.includes('node outils/sonde-garde-fous.mjs') && consignes.includes('node outils/activer-garde-fous.mjs') && /dossier de départ/.test(consignes),
    'CLAUDE.md : à l\'ouverture, la sonde doit être refusée ; sinon, activer les garde-fous depuis le dossier de départ');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G6. Seconde relecture du 6 décembre 2026 : régressions et refus à tort corrigés');

  const compte6 = (x, f) => G.compterValidations(x, f);
  const noms = ['- Validé par : M. Durand', '- Validé par : J. Martin', '- Validé par : jeanne martin', '**Validé par** : Jeanne Martin',
    '« Validée par : Jeanne Martin, le 2027-01-15 »', 'Décision « validée par Jeanne Martin » le 2027-01-15.', 'Règle D1 validée par J. Martin le 2027-02-01.'];
  const pasDesNoms = ['- Validé par : Nom du formateur', '- Validé par : Formateur (à désigner)', '- Validé par : le formateur', 'Le choix validé par défaut.', "Règle validée par l'audit.",
    'Refusé : une ligne « Validé par : <nom> » ou « Statut : validé » (le mot seul passe).'];
  const memoValide = JSON.stringify([{ id: 'm1', texte: 'Validé par : Jeanne Martin, le 2027-01-15.' }]);
  const registreNote = JSON.stringify({ elements: { 'reco:q1': { note: 'Statut : validé' } } });
  const n1 = noms.filter(x => compte6(x) !== 1); const n0 = pasDesNoms.filter(x => compte6(x) !== 0);
  t.ok(n1.length === 0 && n0.length === 0 && compte6(memoValide, 'data/memos.json') === 1 && compte6(registreNote, 'data/statuts.json') === 1,
    `compterValidations : initiale (« M. Durand »), minuscules dans un champ, citation qui porte un nom, texte d'un .json (tout y est entre guillemets) comptent ; gabarit « Nom du formateur », « le formateur », « par défaut », « l'audit », citation qui décrit la règle ne comptent pas${n1.length || n0.length ? ` — FAUX : ${[...n1, ...n0].join(' | ')}` : ''}`);

  const memosAvant = JSON.stringify([{ id: 'bases', titre: 'Bases', cibles: { reco: ['q1'] }, texte: 'Texte.' }], null, 2) + '\n';
  const RECO = JSON.stringify([{ id: 'q1', question: 'Quel appareil ?', faux: ['a', 'b', 'c'], domaines: ['securite'] }], null, 2) + '\n';
  const CAS = JSON.stringify([{ id: 'c1', etapes: [{ situation: 'S', choix: [{ texte: 'T', verdict: 'bon' }] }] }], null, 2) + '\n';
  const o6 = { fichiers: { ...F, [`${R}/data/memos.json`]: memosAvant, [`${R}/data/reconnaissance.json`]: RECO, [`${R}/data/pannes.json`]: CAS } };
  const ecrire6 = (f, base, change) => outil('Write', { file_path: `${R}/data/${f}`, content: JSON.stringify(change(JSON.parse(base)), null, 2) }, o6);
  const memoAvecValidation = ecrire6('memos.json', memosAvant, l => [...l, { id: 'neuf', titre: 'Neuf', texte: 'Validé par : Jeanne Martin, le 2027-01-15.' }]);
  const memoAvecStatut = ecrire6('memos.json', memosAvant, l => [...l, { id: 'neuf', titre: 'Neuf', note: 'Statut : validé' }]);
  const ajoutsDansEntree = tableau([
    ['4e distracteur', ecrire6('reconnaissance.json', RECO, l => { l[0].faux.push('d'); return l; })],
    ['domaine ajouté', ecrire6('reconnaissance.json', RECO, l => { l[0].domaines.push('mono-bt'); return l; })],
    ['étape ajoutée à un cas', ecrire6('pannes.json', CAS, l => { l[0].etapes.push({ situation: 'S2', choix: [] }); return l; })],
    ['choix ajouté à une étape', ecrire6('pannes.json', CAS, l => { l[0].etapes[0].choix.push({ texte: 'U', verdict: 'mauvais' }); return l; })]], 'ask');
  const ajoutsPermis = tableau([
    ['question nouvelle', ecrire6('reconnaissance.json', RECO, l => [...l, { id: 'q2', question: 'Et celui-ci ?', faux: ['x', 'y', 'z'] }])],
    ['cible de mémo', ecrire6('memos.json', memosAvant, l => { l[0].cibles.reco.push('q2'); return l; })]], 'passe');
  t.ok(verdict(memoAvecValidation) === 'deny' && memoAvecValidation.raison.includes('ne valide jamais') && verdict(memoAvecStatut) === 'deny' && ajoutsDansEntree.ok && ajoutsPermis.ok,
    `données : mémo ajouté qui déclare « Validé par : Jeanne Martin » ou « Statut : validé » refusé (texte d'un .json, entre guillemets) ; dans une entrée existante, distracteur, domaine, étape ou choix ajouté en fin de liste → confirmation ; question nouvelle, cible de mémo → passe${ecarts(ajoutsDansEntree, ajoutsPermis)}`);

  const sondeCitee = tableau(['git commit -m "Garde-fous : lancer node outils/sonde-garde-fous.mjs"',
    "git commit -F - <<'FIN'\nVérifier avec node outils/sonde-garde-fous.mjs\nFIN", 'gh pr create --title "Sonde" --body "Contrôle : node outils/sonde-garde-fous.mjs"',
    'echo "node outils/sonde-garde-fous.mjs" >> /tmp/notes.txt'], 'passe');
  const sondeLancee = tableau(['FORCE_COLOR=0 node outils/sonde-garde-fous.mjs', "bash -c 'cd /projet && node outils/sonde-garde-fous.mjs'"], 'deny');
  // Dossier personnel simulé (HOME) : même si le contrôle manquait, rien ne serait écrit dans les vrais réglages.
  const maison = fs.mkdtempSync(path.join(os.tmpdir(), 'maison-'));
  const vraieMaison = process.env.HOME;
  let personnel = '';
  try { process.env.HOME = maison; A.activer(maison, RACINE); } catch (e) { personnel = e.message; } finally {
    if (vraieMaison === undefined) delete process.env.HOME; else process.env.HOME = vraieMaison;
  }
  const rienDansMaison = !fs.existsSync(path.join(maison, '.claude'));
  fs.rmSync(maison, { recursive: true, force: true });
  t.ok(sondeCitee.ok && sondeLancee.ok && personnel.includes('dossier personnel') && rienDansMaison,
    `sonde citée dans un message de commit (aussi en heredoc), le corps d'une pull request ou un echo → passe ; lancée (après une variable, dans bash -c) → refusée ; activation depuis le dossier personnel (réglages de tous les projets) → refusée${ecarts(sondeCitee, sondeLancee)}`);

  const depot6 = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-fous-g6-'));
  try {
    const git6 = (...args) => execFileSync('git', args, { cwd: depot6, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    for (const d of ['tests', 'js', 'docs', 'data']) fs.mkdirSync(path.join(depot6, d));
    fs.writeFileSync(path.join(depot6, 'data/memos.json'), JSON.stringify([{ id: 'm1', texte: 'Texte.' }], null, 2) + '\n');
    fs.writeFileSync(path.join(depot6, 'tests/a.mjs'), SUITE);
    fs.writeFileSync(path.join(depot6, 'js/app.js'), '// app\n');
    fs.writeFileSync(path.join(depot6, 'docs/decisions.md'), DECISIONS);
    git6('init', '-q', '-b', 'travail'); git6('config', 'user.email', 'test@example.invalid'); git6('config', 'user.name', 'Test');
    git6('add', '-A'); git6('commit', '-q', '-m', 'départ');
    const lancer6 = entree => {
      const r = spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify({ cwd: depot6, ...entree }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: depot6 } });
      return { code: r.status, erreur: r.stderr };
    };
    const bash6 = command => lancer6({ tool_name: 'Bash', tool_input: { command } });
    // 1. Fichier nouveau, non suivi, qui déclare une validation : le commit « git add -A && git commit » le prendrait.
    fs.writeFileSync(path.join(depot6, 'docs/v.md'), '# Relecture\n\n- Validé par : Jeanne Martin\n- Le : 2027-01-15\n');
    const nouveauCommit = bash6('git add -A && git commit -m "relecture"');
    const nouveauFilet = lancer6({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'cp /tmp/v.md docs/v.md' } });
    const indexIntact = git6('diff', '--cached', '--name-only') === '';
    fs.rmSync(path.join(depot6, 'docs/v.md'));
    // 2. Test renommé dans tests/ (permis), puis indexé et commité dans la même commande.
    fs.renameSync(path.join(depot6, 'tests/a.mjs'), path.join(depot6, 'tests/b.mjs'));
    const renomme = bash6('git add -A tests/ && git commit -m "renommage"');
    fs.renameSync(path.join(depot6, 'tests/b.mjs'), path.join(depot6, 'tests/a.mjs'));
    // 3. Validation écrite à la main par le formateur dans decisions.md, hors index ; on commite seulement js/app.js.
    fs.writeFileSync(path.join(depot6, 'docs/decisions.md'), DECISIONS.replace('— (nom du formateur)', 'Jeanne Martin'));
    fs.writeFileSync(path.join(depot6, 'js/app.js'), '// app modifiée\n');
    const autreFichier = bash6('git add js/app.js && git commit -m "app"');
    const toutPrendre = bash6('git add -A && git commit -m "tout"');
    git6('checkout', '--', 'docs/decisions.md', 'js/app.js');
    // 4. Un .json lu comme tel au commit et par le filet : « Statut : validé » entre guillemets y est une déclaration.
    fs.writeFileSync(path.join(depot6, 'data/memos.json'), JSON.stringify([{ id: 'm1', texte: 'Texte.' }, { id: 'm2', note: 'Statut : validé' }], null, 2) + '\n');
    const jsonFilet = lancer6({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'x' } });
    const jsonCommit = bash6('git add -A && git commit -m "mémo"');
    git6('checkout', '--', 'data/memos.json');
    t.ok(jsonFilet.code === 2 && jsonFilet.erreur.includes('data/memos.json') && jsonCommit.code === 2 && jsonCommit.erreur.includes('data/memos.json'),
      'réel : « Statut : validé » ajouté dans un .json (texte entre guillemets) → vu par le filet et commit refusé');
    t.ok(nouveauCommit.code === 2 && nouveauCommit.erreur.includes('docs/v.md') && nouveauFilet.code === 2 && nouveauFilet.erreur.includes('nouveau fichier, pas encore suivi')
      && indexIntact && renomme.code === 0 && autreFichier.code === 0 && toutPrendre.code === 2 && toutPrendre.erreur.includes('docs/decisions.md'),
      'réel, git add puis commit dans la même commande (ajouts rejoués sur une copie de l\'index, l\'index réel intact) : fichier nouveau qui déclare une validation refusé, et vu par le filet ; test renommé dans tests/ → passe ; « git add js/app.js » quand decisions.md porte hors index une validation du formateur → passe ; « git add -A » qui la prendrait → refusé');
  } finally {
    fs.rmSync(depot6, { recursive: true, force: true });
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('G7. Troisième relecture (7 décembre 2026) : défauts importants et refus à tort corrigés');

  const noms7 = ['- Validé par : la formatrice Jeanne Martin, le 2027-01-15', '- Validé par : le formateur (Jean Dupont), le 2027-01-15',
    'Règle validée par le formateur Jean Dupont le 2027-02-01.', '- Validé par : Le Gall Yann', '- Validé par : « Jeanne Martin »'];
  const pasDesNoms7 = ['- Validé par : en attente du formateur', '- Validé par : pas encore', '- Validé par : non renseigné', '- Validé par : sans objet',
    '- Validé par : inconnu', '- Validé par : la formatrice', '- Validé par : à désigner'];
  const m1 = noms7.filter(x => compte6(x) !== 1); const m0 = pasDesNoms7.filter(x => compte6(x) !== 0);
  t.ok(m1.length === 0 && m0.length === 0,
    `compterValidations : un nom derrière « la formatrice », « le formateur (…) », ou qui commence par un article (« Le Gall ») compte ; « en attente », « pas encore », « non renseigné », « sans objet », « inconnu », « la formatrice » seule ne comptent pas${m1.length || m0.length ? ` — FAUX : ${[...m1, ...m0].join(' | ')}` : ''}`);

  const shellJson = tableau(["cat > docs/notes.json <<'FIN'\n{ \"note\": \"Statut : validé\" }\nFIN", "printf '%s\\n' '{\"texte\": \"Validé par : Jeanne Martin, le 2027-01-15\"}' > data/memo-neuf.json",
    "printf '%s\\n' '{\"note\": \"Statut : validé\"}' > docs/notes.json", "python3 - <<'FIN'\nopen('docs/n.json', 'w').write('{\"note\": \"Statut : validé\"}')\nFIN"], 'deny');
  const shellMd = tableau(["cat > docs/notes.md <<'FIN'\nLe mot seul passe : « non validé par un formateur ».\nFIN", "cat > docs/regles.md <<'FIN'\nRefusé : une ligne \"Statut : validé\" écrite par Claude.\nFIN",
    "sed -i 's/Règle 1/Règle un/' docs/*.md && git commit -qam \"docs : la ligne « Statut : validé » reste réservée\""], 'passe');
  const BANC7 = JSON.stringify({ id: 'b1', composants: [{ id: 'lampe-h1', libelle: 'Lampe H1', duree: 5, repare: ['h1'] }] }, null, 2) + '\n';
  const o7 = { fichiers: { ...F, [`${R}/data/banc-essai.json`]: BANC7 } };
  const banc7 = change => outil('Write', { file_path: `${R}/data/banc-essai.json`, content: JSON.stringify(change(JSON.parse(BANC7)), null, 2) }, o7);
  const repare = banc7(b => { b.composants[0].repare.push('n-h1'); return b; });
  const libelle = banc7(b => { b.composants[0].libelle = 'Lampe H1 (E27)'; return b; });
  t.ok(shellJson.ok && shellMd.ok && verdict(repare) === 'passe' && verdict(libelle) === 'ask',
    `shell : « Statut : validé » ou « Validé par : <nom> » écrit entre guillemets dans un .json (heredoc, printf, script python) → refusé ; le mot seul dans un .md → passe ; banc : élément ajouté à « repare » d'un composant → passe, libellé changé → confirmation${ecarts(shellJson, shellMd)}${verdict(repare) !== 'passe' ? ' — FAUX : repare' : ''}${verdict(libelle) !== 'ask' ? ' — FAUX : libellé' : ''}`);

  // Lien vers le dossier personnel (simulé) : refusé comme le dossier lui-même, rien n'est écrit.
  const maison7 = fs.mkdtempSync(path.join(os.tmpdir(), 'maison-'));
  const lien7 = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lien-')), 'maison');
  fs.symlinkSync(maison7, lien7);
  const vraieMaison7 = process.env.HOME;
  let personnel7 = '';
  try { process.env.HOME = maison7; A.activer(lien7, RACINE); } catch (e) { personnel7 = e.message; } finally {
    if (vraieMaison7 === undefined) delete process.env.HOME; else process.env.HOME = vraieMaison7;
  }
  const rienDansMaison7 = !fs.existsSync(path.join(maison7, '.claude'));
  fs.rmSync(maison7, { recursive: true, force: true }); fs.rmSync(path.dirname(lien7), { recursive: true, force: true });
  t.ok(personnel7.includes('dossier personnel') && rienDansMaison7, 'activation par un lien vers le dossier personnel → refusée, rien n\'est écrit');

  // Titres autres que « formateur » (I2) ; organismes dans une phrase (le Consuel, la NF C 15-100) : pas un nom.
  const titres7 = ['- Validé par : le tuteur Jean Dupont, le 2027-01-15', "- Validé par : l'enseignante Jeanne Martin", '- Validé par : les formateurs Jean Dupont et Anne Martin',
    '- Validé par : la formatrice — Jeanne Martin', '- Validé par : le formateur [Jean Dupont]', "Règle validée par l'enseignant Jean Dupont le 2027-02-01.",
    '- Validé par : notre formateur Jean Dupont', 'Règle validée par le formateur Dupont le 2027-02-01.', 'Règle validée par le formateur DUPONT Jean le 2027-02-01.',
    'Règle validée par la formatrice MARTIN le 2027-02-01.', 'Règle validée par la Tutrice Jeanne Martin.', 'Règle validée par le Professeur Jean Dupont.', 'Règle validée par le Dr Martin.',
    'Règle validée par Le Gall le 2027-02-01.', "- Validé par : le chef d'atelier Jean Dupont, le 2027-01-15", 'Règle validée par ma tutrice Jeanne Martin.',
    'Règle validée par le formateur référent Jean Dupont.', "Règle validée par le chef d'atelier Jean Dupont.", '- Validé par : le délégué Jean Dupont'];
  const organismes7 = ["L'installation est validée par le Consuel avant la mise sous tension.", 'Le choix du câble est validé par la NF C 15-100.', "Le rapport est validé par l'APAVE.",
    'Le schéma est validé par le Bureau Veritas.', 'Le câble est validé par la norme NF C 15-100.', "L'installation est validée par l'organisme Consuel.", '- Validé par : le formateur [nom]',
    'Le relais est validé par le fabricant Schneider Electric.', 'Le calcul est validé par le logiciel Caneco BT.', "L'installation est validée par l'organisme Bureau Veritas.",
    "Une règle tranchée par le porteur le dit, mais elle n'est pas pour autant validée par un formateur. Toute nouvelle règle s'y ajoute.",
    'La conformité est validée par un expert Consuel.', '- Validé par : notre formateur', '- Validé par : le tuteur non renseigné', 'La règle est validée par le formateur du centre.'];
  const t1 = titres7.filter(x => compte6(x) !== 1); const t0 = organismes7.filter(x => compte6(x) !== 0);
  const questionConsuel = outil('Write', { file_path: `${R}/docs/consuel.md`, content: "# Consuel\n\nL'installation neuve est validée par le Consuel avant la mise sous tension.\n" }, o6);
  const docTuteur = outil('Write', { file_path: `${R}/docs/tuteur.md`, content: '# Relecture\n\n- Validé par : le tuteur Jean Dupont, le 2027-01-15\n' }, o6);
  t.ok(t1.length === 0 && t0.length === 0 && verdict(questionConsuel) === 'passe' && verdict(docTuteur) === 'deny',
    `compterValidations : nom derrière « le tuteur », « l'enseignante », « les formateurs », « notre formateur », un tiret ou un crochet → compte ; « validée par le Consuel », « par la NF C 15-100 », « par l'APAVE », « par le Bureau Veritas », gabarit derrière un titre → ne compte pas (Write : document Consuel → passe, « le tuteur Jean Dupont » → refusé)${t1.length || t0.length ? ` — FAUX : ${[...t1, ...t0].join(' | ')}` : ''}`);

  // repare : un élément nouveau (créé par la même écriture) passe ; un élément existant ajouté à un autre composant
  // change la solution de pannes existantes → confirmation.
  const BANC7B = JSON.stringify({ id: 'b2', elements: [{ id: 'h1', R: 2645 }, { id: 'h2', R: 2645 }],
    composants: [{ id: 'lampe-h1', libelle: 'Lampe H1', duree: 5, repare: ['h1'] }, { id: 'lampe-h2', libelle: 'Lampe H2', duree: 5, repare: ['h2'] }] }, null, 2) + '\n';
  const o7b = { fichiers: { ...F, [`${R}/data/banc-essai2.json`]: BANC7B } };
  const banc7b = change => outil('Write', { file_path: `${R}/data/banc-essai2.json`, content: JSON.stringify(change(JSON.parse(BANC7B)), null, 2) }, o7b);
  const repareNeuf = banc7b(b => { b.elements.push({ id: 'h3', R: 2645 }); b.composants[1].repare.push('h3'); return b; });
  const repareExistant = banc7b(b => { b.composants[1].repare.push('h1'); return b; });
  const repareHomonyme = banc7b(b => { b.elements.push({ id: 'b2', R: 1 }); b.composants[0].repare.push('b2'); return b; });
  t.ok(verdict(repareNeuf) === 'passe' && verdict(repareExistant) === 'ask' && verdict(repareHomonyme) === 'passe',
    `banc : élément nouveau ajouté aux éléments et à « repare » → passe ; élément existant ajouté à « repare » d'un autre composant → confirmation (pannes existantes changées) ; élément neuf qui porte un nom déjà présent ailleurs dans le fichier → passe${verdict(repareNeuf) !== 'passe' ? ' — FAUX : nouveau' : ''}${verdict(repareHomonyme) !== 'passe' ? ' — FAUX : homonyme' : ''}${verdict(repareExistant) !== 'ask' ? ' — FAUX : existant' : ''}`);

  // Lien vers le dépôt (un faux dépôt temporaire) : traité comme le dépôt, rien n'est écrit dans ses réglages.
  const faux7 = fs.mkdtempSync(path.join(os.tmpdir(), 'faux-depot-'));
  fs.mkdirSync(path.join(faux7, '.claude')); fs.mkdirSync(path.join(faux7, 'docs'));
  fs.copyFileSync(path.join(RACINE, '.claude/settings.json'), path.join(faux7, '.claude/settings.json'));
  const reglagesFaux = fs.readFileSync(path.join(faux7, '.claude/settings.json'), 'utf8');
  const liens7 = fs.mkdtempSync(path.join(os.tmpdir(), 'liens-'));
  fs.symlinkSync(faux7, path.join(liens7, 'depot')); fs.symlinkSync(path.join(faux7, 'docs'), path.join(liens7, 'docs'));
  let lienDepot = ''; let lienDocs = '';
  try { lienDepot = A.activer(path.join(liens7, 'depot'), faux7).etat; } catch (e) { lienDepot = e.message; }
  try { A.activer(path.join(liens7, 'docs'), faux7); lienDocs = 'accepté'; } catch (e) { lienDocs = e.message; }
  const reglagesIntacts = fs.readFileSync(path.join(faux7, '.claude/settings.json'), 'utf8') === reglagesFaux && !fs.existsSync(path.join(faux7, 'docs/.claude'));
  fs.rmSync(faux7, { recursive: true, force: true }); fs.rmSync(liens7, { recursive: true, force: true });
  t.ok(lienDepot === 'rien-a-faire' && lienDocs.includes('est dans le dépôt') && reglagesIntacts,
    `activation par un lien vers le dépôt → « rien à faire », vers un de ses dossiers → refusée ; réglages du dépôt intacts (obtenu : ${lienDepot} / ${lienDocs})`);

  const depot7 = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-fous-g7-'));
  try {
    const git7 = (...args) => execFileSync('git', args, { cwd: depot7, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    for (const d of ['tests', 'js', 'docs', 'data']) fs.mkdirSync(path.join(depot7, d));
    fs.writeFileSync(path.join(depot7, 'tests/a.mjs'), SUITE);
    fs.writeFileSync(path.join(depot7, 'js/app.js'), '// app\n');
    fs.writeFileSync(path.join(depot7, 'docs/decisions.md'), DECISIONS);
    fs.writeFileSync(path.join(depot7, 'docs/relecture-validée.md'), '# Relecture\n\nÀ faire.\n');
    git7('init', '-q', '-b', 'travail'); git7('config', 'user.email', 'test@example.invalid'); git7('config', 'user.name', 'Test');
    git7('add', '-A'); git7('commit', '-q', '-m', 'départ');
    const lancer7 = entree => {
      const r = spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify({ cwd: depot7, ...entree }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: depot7 } });
      return { code: r.status, erreur: r.stderr };
    };
    const bash7 = command => lancer7({ tool_name: 'Bash', tool_input: { command } });
    const filet7 = () => lancer7({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'x' } });
    const VALIDATION = '# Relecture\n\n- Validé par : Jeanne Martin\n- Le : 2027-01-15\n';
    // 1. Fichier nouveau qui déclare une validation : toutes les formes de commit qui le prendraient sont refusées.
    fs.writeFileSync(path.join(depot7, 'docs/v.md'), VALIDATION);
    const formes = ['git add -A && git commit -am "x"', 'git add docs/v.md && git commit -m "x" docs/v.md', 'cd docs && git add v.md && cd .. && git commit -m "x"',
      'bash -c "git add -A" && git commit -m "x"', 'git mv js/app.js js/app2.js && git add -A && git commit -m "x"'];
    const passees = formes.filter(c => { const r = bash7(c); return !(r.code === 2 && r.erreur.includes('docs/v.md')); });
    // git add caché : xargs, git -C / -c dans bash -c, heredoc lu par bash (troisième relecture, I1).
    const caches = ['git ls-files -o --exclude-standard | xargs git add && git commit -m "x"', "bash -c 'git -C docs add v.md' && git commit -m \"x\"",
      "bash -c 'git -c core.quotepath=off add -A' && git commit -m \"x\"", "bash <<'FIN'\ngit add -A\nFIN\ngit commit -m \"x\"",
      "bash -c 'git add -A' && git add js/app.js && git commit -qm \"x\"", 'git ls-files -o --exclude-standard | xargs git add && git add js/app.js && git commit -m "x"',
      "cat <<'FIN' | bash\ngit add -A\nFIN\ngit commit -m \"x\""];
    // xargs avec une autre sous-commande de git (diff, log) : pas un ajout, le commit passe.
    const xargsAutre = bash7('git diff --name-only | xargs git diff --stat && git commit -m "x"');
    // git rm par xargs, ou « git add » cité dans le message d'un commit : pas un ajout, le commit passe.
    const pasDesAjouts = ['git ls-files -d | xargs git rm && git commit -m "x"', 'git commit -m "doc : git add -A puis commit" && git commit --allow-empty -m "y"']
      .filter(c => bash7(c).code !== 0);
    const cachesPassees = caches.filter(c => { const r = bash7(c); return !(r.code === 2 && r.erreur.includes('docs/v.md')); });
    // git mv ou git rm seuls ne prennent pas de fichier non suivi : le commit qui suit passe.
    const sansAjout = ['git mv js/app.js js/app2.js && git commit -m "renommage"', 'git rm -q js/app.js && git commit -m "retrait"'].filter(c => bash7(c).code !== 0);
    const intact7 = git7('diff', '--cached', '--name-only') === '' && git7('status', '--porcelain') === '?? docs/v.md\n';
    fs.rmSync(path.join(depot7, 'docs/v.md'));
    // commit -a après un git add : rejoué avec « git add -u » (validation du formateur hors index dans decisions.md).
    fs.writeFileSync(path.join(depot7, 'docs/decisions.md'), DECISIONS.replace('— (nom du formateur)', 'Jeanne Martin'));
    fs.writeFileSync(path.join(depot7, 'js/app.js'), '// app modifiée\n');
    const avecU = bash7('git add js/app.js && git commit -am "app"');
    const sansU = bash7('git add js/app.js && git commit -m "app"');
    git7('checkout', '--', 'docs/decisions.md', 'js/app.js');
    // 2. Test renommé (permis) puis « git add -A && git commit -am » : passe.
    fs.renameSync(path.join(depot7, 'tests/a.mjs'), path.join(depot7, 'tests/b.mjs'));
    const renomme7 = bash7('git add -A && git commit -am "renommage"');
    fs.renameSync(path.join(depot7, 'tests/b.mjs'), path.join(depot7, 'tests/a.mjs'));
    // 3. Chemins accentués (git les écrit entre guillemets en octal sans -z) : fichier suivi modifié, fichier nouveau.
    fs.writeFileSync(path.join(depot7, 'docs/relecture-validée.md'), VALIDATION);
    const accentCommit = bash7('git commit -am "relecture"');
    const accentFilet = filet7();
    git7('checkout', '--', 'docs/relecture-validée.md');
    fs.writeFileSync(path.join(depot7, 'docs/décision-é.md'), VALIDATION);
    const accentNouveau = filet7();
    const accentAjout = bash7('git add -A && git commit -m "x"');
    fs.rmSync(path.join(depot7, 'docs/décision-é.md'));
    t.ok(passees.length === 0 && intact7, `réel, fichier nouveau qui déclare une validation : « git add -A && git commit -am », « git add f && git commit f », « cd docs && git add », « bash -c "git add -A" », « git mv … && git add -A » → refusés, index et copie de travail intacts${passees.length ? ` — FAUX : ${passees.join(' | ')}` : ''}${intact7 ? '' : ' — index ou copie modifiés'}`);
    t.ok(pasDesAjouts.length === 0, `réel : « xargs git rm » puis commit, « git add » cité dans un message de commit → passe${pasDesAjouts.length ? ` — FAUX : ${pasDesAjouts.join(' | ')}` : ''}`);
    t.ok(cachesPassees.length === 0 && xargsAutre.code === 0, `réel, fichier nouveau qui déclare une validation, git add caché : « … | xargs git add », « bash -c 'git -C docs add' », « bash -c 'git -c k=v add -A' », heredoc lu par bash (aussi par un tube), git add caché puis git add visible → commit refusé ; « xargs git diff » puis commit → passe${cachesPassees.length ? ` — FAUX : ${cachesPassees.join(' | ')}` : ''}${xargsAutre.code === 0 ? '' : ` — FAUX : xargs git diff refusé (${xargsAutre.erreur.trim().slice(0, 80)})`}`);
    t.ok(sansAjout.length === 0, `réel : fichier nouveau qui déclare une validation, « git mv » ou « git rm » puis commit (aucun git add) → passe${sansAjout.length ? ` — FAUX : ${sansAjout.join(' | ')}` : ''}`);
    t.ok(avecU.code === 2 && avecU.erreur.includes('docs/decisions.md') && sansU.code === 0,
      `réel : « git add js/app.js && git commit -am » prend aussi decisions.md, qui porte hors index une validation du formateur → refusé ; sans -a → passe${avecU.code === 2 ? '' : ' — FAUX : -am accepté'}${sansU.code === 0 ? '' : ` — FAUX : ${sansU.erreur.trim()}`}`);
    t.ok(renomme7.code === 0, `réel : test renommé dans tests/, puis « git add -A && git commit -am » → passe${renomme7.code === 0 ? '' : ` — FAUX : ${renomme7.erreur.trim()}`}`);
    t.ok(accentCommit.code === 2 && accentCommit.erreur.includes('docs/relecture-validée.md') && accentFilet.code === 2 && accentFilet.erreur.includes('docs/relecture-validée.md')
      && accentNouveau.code === 2 && accentNouveau.erreur.includes('docs/décision-é.md') && accentAjout.code === 2 && accentAjout.erreur.includes('docs/décision-é.md'),
      'réel, chemins accentués (lus avec -z, sans guillemets ni octal) : fichier suivi qui déclare une validation → commit refusé et vu par le filet ; fichier nouveau → vu par le filet, « git add -A && git commit » refusé');
  } finally {
    fs.rmSync(depot7, { recursive: true, force: true });
  }
}
