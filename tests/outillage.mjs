// Sans navigateur. Outillage de Claude Code (audit du 6 décembre 2026).
// O1 : sous-agents versionnés dans .claude/agents/ ; relecteur-technique en lecture seule, qui ne valide jamais rien.
// O2 : tableau de bord (outils/tableau-de-bord.mjs) : comptes justes, informations manquantes tolérées, lecture seule,
//      branché à l'ouverture de session.
// O3 : lanceur parallèle (tests/lancer-parallele.mjs, point B1) : toutes les suites et rien qu'elles, journal dans
//      l'ordre habituel, échec et plantage d'une suite comptés, marche sous Node 18, même journal que la série selon
//      comparer.mjs.
// O5 : outils tiers (Ponytail, Graphify, Agent skills) : garde-fous toujours branchés, hooks sans téléchargement qui ne
//      plantent jamais (graphify absent compris), rappel de priorité de CLAUDE.md, graphify-out/ ignoré et jamais publié.
// O6 : bonnes pratiques BP1 à BP8 : détail dans les skills etape-lot et bilan-etape, une ligne de renvoi dans CLAUDE.md.
// O7 : délégation : fusion seulement après la fin de la revue de Sourcery.
// O8 : V1 « bâtiment complet » (outils/v1.mjs) : critères par module, audit et tableau de bord ; V1 close, 10 modules complets.
// O9 : dossier de relecture (outils/dossier-relecture.mjs) : rien d'oublié, aucun module couvert à moitié.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

// En-tête YAML simple d'un fichier d'agent : « clé: valeur » entre deux lignes « --- ».
function entete(texte) {
  const m = texte.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').map(l => l.match(/^([a-z-]+):\s*(.*)$/)).filter(Boolean).map(x => [x[1], x[2].trim()]));
}

export default async function ({ t }) {
  t.section('O1. Sous-agents versionnés (.claude/agents/)');
  const agents = ['avocat-debutant', 'relecteur-technique'].map(nom => {
    const f = `.claude/agents/${nom}.md`;
    const texte = fs.existsSync(path.join(RACINE, f)) ? lire(f) : '';
    return { nom, texte, e: entete(texte) };
  });
  for (const a of agents) {
    t.ok(a.e?.name === a.nom && (a.e?.description ?? '').length > 80 && a.texte.split('\n---\n')[1]?.trim().length > 500,
      `${a.nom} : en-tête (name, description) et consignes présents`);
  }
  const relecteur = agents.find(a => a.nom === 'relecteur-technique');
  const outils = (relecteur.e?.tools ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const ecriture = ['Bash', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
  t.ok(outils.length > 0 && outils.every(o => ['Read', 'Grep', 'Glob'].includes(o)) && !outils.some(o => ecriture.includes(o)),
    `relecteur-technique en lecture seule : outils ${outils.join(', ') || '(aucun déclaré : il hériterait de tous)'}`);
  t.ok(/ne valides jamais rien/i.test(relecteur.texte) && /aucune erreur probable relevée/.test(relecteur.texte) && /n'inventes pas de référence/i.test(relecteur.texte),
    'relecteur-technique : ne valide jamais, « aucune erreur probable relevée » n\'est pas une validation, aucune référence inventée');
  const avocat = agents.find(a => a.nom === 'avocat-debutant');
  t.ok(/ne modifies AUCUN fichier du dépôt/.test(avocat.texte) && /seul/i.test(avocat.texte) && /habilitation/.test(avocat.texte),
    'avocat-debutant : ne modifie jamais le dépôt, joue un débutant seul, rappelle l\'habilitation');

  t.section('O2. Tableau de bord (outils/tableau-de-bord.mjs)');
  const TB = await import('../outils/tableau-de-bord.mjs');
  // Registre : recompté ici indépendamment (statut global = le moins avancé des deux dimensions).
  const elements = JSON.parse(lire('data/statuts.json')).elements;
  const attendu = { valide: 0, 'en-relecture': 0, 'a-verifier': 0 };
  const connu = x => (['valide', 'en-relecture', 'a-verifier'].includes(x) ? x : 'a-verifier');
  for (const v of Object.values(elements)) {
    const s = [connu(v.pedagogique?.statut), connu(v.technique?.statut)];
    attendu[s.includes('a-verifier') ? 'a-verifier' : s.includes('en-relecture') ? 'en-relecture' : 'valide']++;
  }
  const r = TB.compterRegistre(elements);
  t.ok(r.total === Object.keys(elements).length && r.valide === attendu.valide && r['en-relecture'] === attendu['en-relecture'] && r['a-verifier'] === attendu['a-verifier']
    && r.parMode.reco === Object.keys(elements).filter(k => k.startsWith('reco:')).length,
    `registre recompté : ${r.total} contenus, ${r.valide} validés, ${r['en-relecture']} en relecture, ${r['a-verifier']} à vérifier`);
  const d = TB.compterDecisions([
    '# Titre', '## D1 · Une règle', '- Validé par : — (nom du formateur)', '- Le : —',
    '## D2 · Une autre', 'Statut : décidé par le porteur, non validé par un formateur.', '- Validé par : Jeanne Martin', '- Le : 2027-01-15',
    '## D3 · Sans ligne de validation', 'Texte.',
    '## D4 · Gabarit', '- Validé par : [nom du formateur]', '## D5 · En gras', '- **Validé par :** Paul Durand'
  ].join('\n'));
  t.ok(d.total === 5 && d.validees === 2 && d.ids.join(',') === 'D1,D2,D3,D4,D5',
    'décisions : 5 règles comptées, 2 avec un nom après « Validé par : » (en gras compris), lues comme par le garde-fou (« — », gabarit [nom du formateur] et « non validé par un formateur » ne comptent pas)');
  const vide = TB.lignes({ horsLigne: false }).join('\n');
  t.ok(vide.includes('Branche : inconnue') && vide.includes('main sur GitHub : inconnu') && vide.includes('Règles pédagogiques (docs/decisions.md) : inconnu')
    && vide.includes('V1 bâtiment : inconnu'),
    'informations manquantes (ni git, ni réseau, ni fichiers) : « inconnu », V1 bâtiment compris, sans erreur');
  const retard = TB.lignes({ main: 'aaaaaaaaaaaa1234', production: 'bbbbbbbbbbbb', registre: r, decisions: d }).join('\n');
  const ajour = TB.lignes({ main: 'aaaaaaaaaaaa1234', production: 'aaaaaaaaaaaa', registre: r, decisions: d }).join('\n');
  t.ok(retard.includes('différente de main') && ajour.includes('(à jour)') && !ajour.includes('différente'),
    'version en ligne comparée à main : « à jour » ou « différente de main »');
  const avant = execFileSync('git', ['status', '--porcelain'], { cwd: RACINE, encoding: 'utf8' });
  const debut = Date.now();
  const sortie = execFileSync(process.execPath, [path.join(RACINE, 'outils/tableau-de-bord.mjs'), '--hors-ligne'], { cwd: RACINE, encoding: 'utf8', timeout: 15_000 });
  const apres = execFileSync('git', ['status', '--porcelain'], { cwd: RACINE, encoding: 'utf8' });
  t.ok(sortie.includes('hors ligne') && sortie.includes(`Registre des statuts : ${r.total} contenus`) && sortie.includes('non consulté') && avant === apres && Date.now() - debut < 10_000,
    `lancé hors ligne : sortie complète en ${Date.now() - debut} ms, aucun fichier modifié`);
  const reglages = JSON.parse(lire('.claude/settings.json'));
  const demarrage = (reglages.hooks?.SessionStart ?? []).flatMap(e => e.hooks ?? []);
  t.ok(demarrage.some(h => h.type === 'command' && /outils\/tableau-de-bord\.mjs/.test(h.command) && !/--hors-ligne/.test(h.command)),
    'branché à l\'ouverture de chaque session (hook SessionStart de .claude/settings.json)');
  const etat = lire('docs/etat.md');
  const sha = /\b(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/;
  t.ok(!sha.test(etat.replace(/https?:\/\/\S+/g, '')) && /tableau-de-bord/.test(etat) && sha.test('main = 3c71d7e78ab3f0123456789abcdef0123456789a') && !sha.test('le 20261206'),
    'docs/etat.md : aucun identifiant de commit écrit à la main, renvoi au tableau de bord');

  t.section('O3. Lanceur parallèle (tests/lancer-parallele.mjs, audit du 6 décembre 2026, B1)');
  const P = await import('./lancer-parallele.mjs');
  // Suites déclarées, relues ici dans le texte de tests/lancer.mjs (entrées « fichier: './…' », comme le garde-fou).
  const texteLanceur = lire('tests/lancer.mjs');
  const declarees = [...texteLanceur.matchAll(/^\s*'([\w-]+)': \{ fichier: '\.\/[\w-]+\.mjs'/gm)].map(m => m[1]);
  const liste = P.listeDesSuites();
  t.ok(declarees.length > 0 && declarees.length === (texteLanceur.match(/fichier: '\.\//g) ?? []).length && liste.join() === declarees.join(),
    `liste des suites lue dans tests/lancer.mjs (--liste) : les ${liste.length} suites déclarées, dans l'ordre du journal`);
  const ordre = P.ordreDeLancement(liste);
  t.ok(ordre.length === liste.length && new Set(ordre).size === liste.length && liste.every(n => ordre.includes(n))
    && P.LES_PLUS_LONGUES.length > 0 && P.LES_PLUS_LONGUES.every((n, i) => ordre[i] === n && liste.includes(n)),
    `ordre de lancement : chaque suite une fois et une seule, les plus longues d'abord (${P.LES_PLUS_LONGUES.join(', ')}), toutes déclarées`);

  // Bilan d'une suite (format de tests/lancer.mjs) : retenu seulement s'il est cohérent avec le journal et le code.
  const sortieOk = '\n━━━ A ━━━\n  ✔ un\n  ✔ deux\n\n2 vérifications réussies, 0 échec (1 s).\nTOUS LES TESTS PASSENT\n';
  const sortieKo = '\n━━━ B ━━━\n  ✔ un\n  ✘ deux\n\n1 vérification réussie, 1 échec (1 s).\n\nÉCHECS :\n  ✘ deux\n';
  const a = P.lireSortie(sortieOk, 0);
  const b = P.lireSortie(sortieKo, 1);
  const coupee = P.lireSortie('\n━━━ C ━━━\n  ✔ un\n', 1);
  const codeFaux = P.lireSortie(sortieOk, 1);
  const journalCourt = P.lireSortie(sortieOk.replace('  ✔ deux\n', ''), 0);
  const echecTu = P.lireSortie(sortieKo, 0);
  t.ok(a.complet && a.reussis === 2 && a.echecs.length === 0 && a.journal === '\n━━━ A ━━━\n  ✔ un\n  ✔ deux'
    && b.complet && b.reussis === 1 && b.echecs.join() === 'deux' && !b.journal.includes('ÉCHECS') && !b.journal.includes('réussie')
    && !coupee.bilan && !coupee.complet && coupee.reussis === 1 && codeFaux.bilan && !codeFaux.complet && !journalCourt.complet && !echecTu.complet,
    'bilan d\'une suite : journal sans le bilan, échecs relevés ; arrêt sans bilan, code de sortie contraire au bilan, bilan qui annonce plus que le journal : suite interrompue');

  // Déroulé complet avec un faux lanceur, qui note dans une trace le début (+) et la fin (-) de chaque suite : une suite
  // lente listée en premier, deux suites « rdv » qui attendent chacune que l'autre ait démarré (possible seulement si elles
  // tournent en même temps), une en échec, une qui plante sans bilan.
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'lanceur-parallele-'));
  try {
    const faux = path.join(dossier, 'faux-lanceur.mjs');
    const trace = path.join(dossier, 'trace.txt');
    fs.writeFileSync(faux, [
      "import fs from 'node:fs';",
      `const trace = ${JSON.stringify(trace)};`,
      'const nom = process.argv[2];',
      "const vus = () => (fs.existsSync(trace) ? fs.readFileSync(trace, 'utf8').split('\\n') : []);",
      "const finir = code => { fs.appendFileSync(trace, `-${nom}\\n`); process.exit(code); };",
      "fs.appendFileSync(trace, `+${nom}\\n`);",
      "console.log(`\\n━━━ ${nom} ━━━`);",
      "if (nom === 'lente') await new Promise(r => setTimeout(r, 400));",
      "if (nom.startsWith('rdv-')) {",
      "  const autre = nom === 'rdv-a' ? '+rdv-b' : '+rdv-a';",
      '  for (const fin = Date.now() + 10_000; !vus().includes(autre) && Date.now() < fin;) await new Promise(r => setTimeout(r, 20));',
      "  if (!vus().includes(autre)) { console.error(`${nom} : ${autre.slice(1)} n'a pas démarré`); finir(4); }",
      '}',
      "console.log('  ✔ un ' + nom);",
      "if (nom === 'plante') { console.error('Error: boom'); finir(3); }",
      "if (nom === 'echoue') { console.log('  ✘ deux ' + nom); console.log('\\n1 vérification réussie, 1 échec (0 s).\\n\\nÉCHECS :\\n  ✘ deux echoue'); finir(1); }",
      "console.log('  ✔ deux ' + nom); console.log('\\n2 vérifications réussies, 0 échec (0 s).'); console.log('TOUS LES TESTS PASSENT');",
      'finir(0);'
    ].join('\n'));
    let texte = '';
    const code = await P.executer(['lente', 'rdv-a', 'rdv-b', 'echoue', 'plante'], { jobs: 4, lanceur: faux, longues: [], ecrire: s => { texte += s; } });
    const titres = [...texte.matchAll(/━━━ ([\w-]+) ━━━/g)].map(m => m[1]).join();
    const blocPlante = texte.slice(texte.indexOf('━━━ plante'), texte.indexOf('Durée de chaque suite'));
    t.ok(code === 1 && titres === 'lente,rdv-a,rdv-b,echoue,plante' && texte.includes('\n8 vérifications réussies, 2 échecs (')
      && /ÉCHECS :\n {2}✘ deux echoue\n {2}✘ plante interrompue : processus arrêté sans bilan \(code 3\)\n$/.test(texte)
      && blocPlante.includes('Error: boom') && blocPlante.includes('  ✘ plante interrompue') && !texte.includes('TOUS LES TESTS PASSENT'),
      'faux lanceur, 4 processus : deux suites tournent bien en même temps, journal dans l\'ordre demandé (la suite lente d\'abord), échec et plantage sans bilan comptés, sortie d\'erreur gardée, code 1');
    fs.rmSync(trace);
    let texteSerie = '';
    const codeSerie = await P.executer(['lente', 'rapide'], { jobs: 1, lanceur: faux, longues: ['rapide'], ecrire: s => { texteSerie += s; } });
    t.ok(codeSerie === 0 && [...texteSerie.matchAll(/━━━ (\w+) ━━━/g)].map(m => m[1]).join() === 'lente,rapide'
      && fs.readFileSync(trace, 'utf8') === '+rapide\n-rapide\n+lente\n-lente\n'
      && /\n4 vérifications réussies, 0 échec \(\d+ s\)\.\nTOUS LES TESTS PASSENT\n$/.test(texteSerie),
      'faux lanceur, un seul processus : jamais deux suites à la fois, la plus longue lancée d\'abord mais imprimée à sa place, bilan au format de tests/lancer.mjs, code 0');

    // Node 18, prérequis du README : ni Promise.withResolvers (Node 22) ni os.availableParallelism (Node 18.14). On les
    // retire avant de lancer le vrai lanceur, sans --jobs (nombre de cœurs pris par défaut).
    const sansApiRecentes = path.join(dossier, 'comme-node-18.mjs');
    fs.writeFileSync(sansApiRecentes, "import os from 'node:os';\ndelete Promise.withResolvers;\ndelete os.availableParallelism;\n");
    const node18 = spawnSync(process.execPath, ['--import', pathToFileURL(sansApiRecentes).href, path.join(RACINE, 'tests/lancer-parallele.mjs'), 'identifiants'], { cwd: RACINE, encoding: 'utf8', timeout: 120_000 });
    t.ok(node18.status === 0 && /\nTOUS LES TESTS PASSENT\n$/.test(node18.stdout) && /processus au plus/.test(node18.stdout),
      'sans Promise.withResolvers ni os.availableParallelism (absentes de Node 18, prérequis du README) : le lanceur parallèle marche, nombre de cœurs compris'
      + (node18.status === 0 ? '' : ` — code ${node18.status} : ${(node18.stderr.match(/\w*Error: .*/) ?? [node18.stderr.trim().split('\n').at(-1)])[0]}`));

    // Vraies suites : même journal en parallèle qu'en série, selon le comparateur de la skill etape-lot.
    const suites = ['identifiants', 'progression'];
    const serie = spawnSync(process.execPath, [path.join(RACINE, 'tests/lancer.mjs'), ...suites], { cwd: RACINE, encoding: 'utf8', timeout: 120_000 });
    const parallele = spawnSync(process.execPath, [path.join(RACINE, 'tests/lancer-parallele.mjs'), '--jobs=2', ...suites], { cwd: RACINE, encoding: 'utf8', timeout: 120_000 });
    fs.writeFileSync(path.join(dossier, 'serie.log'), serie.stdout);
    fs.writeFileSync(path.join(dossier, 'parallele.log'), parallele.stdout);
    const comparaison = spawnSync(process.execPath, [path.join(RACINE, '.claude/skills/etape-lot/comparer.mjs'), path.join(dossier, 'serie.log'), path.join(dossier, 'parallele.log')], { encoding: 'utf8' });
    const titresDe = s => [...s.matchAll(/^━━━ .* ━━━$/gm)].map(m => m[0]).join('\n');
    t.ok(serie.status === 0 && parallele.status === 0 && comparaison.status === 0 && /\(0 nouvelles, 0 disparues/.test(comparaison.stdout)
      && titresDe(parallele.stdout) === titresDe(serie.stdout) && titresDe(serie.stdout).split('\n').length === suites.length,
      `${suites.join(' + ')} : même journal en parallèle qu'en série (comparer.mjs : ${(comparaison.stdout.match(/Écart.*/) ?? ['?'])[0]})`);
  } finally {
    fs.rmSync(dossier, { recursive: true, force: true });
  }

  t.section('O4. Intégration continue (.github/workflows/test.yml, audit du 6 décembre 2026, B3)');
  const ci = lire('.github/workflows/test.yml');
  // Chaque réglage est cherché dans le bloc de son job (« ␣␣nom: » sous « jobs: », jusqu'au job suivant), pas dans tout
  // le fichier : une ligne déplacée dans un autre job ne compte pas (remarque de Sourcery sur la PR #15).
  const jobs = Object.fromEntries([...(ci.split(/^jobs:\n/m)[1] ?? '').matchAll(/^ {2}([\w-]+):\n((?:(?: {4}.*)?\n)*)/gm)].map(m => [m[1], m[2]]));
  // Le job des tests garde le nom du contrôle requis par la protection de main et tourne sans condition, à chaque push sur
  // main comme sur chaque pull request ; le déploiement attend qu'il passe et ne part que de main.
  t.ok(Object.keys(jobs).join() === 'tests,deploiement' && /^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n {4}branches: \[main\]\n/m.test(ci)
      && /^ {4}name: Tests automatisés\n/.test(jobs.tests) && !/^ {4}(if|needs):/m.test(jobs.tests)
      && /^ {4}needs: tests$/m.test(jobs.deploiement) && /^ {4}if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'$/m.test(jobs.deploiement),
    `CI : job « Tests automatisés » (contrôle requis par la protection de main) sans condition, à chaque push sur main et pull request ; déploiement seulement après lui et depuis main (jobs : ${Object.keys(jobs).join(', ')})`);
  // Un seul lancement des tests, dans le job des tests, sans liste de suites : toutes les suites déclarées tournent.
  const lancementsDe = texte => texte.split('\n').filter(l => !/^\s*#/.test(l) && /tests\/lancer/.test(l)).map(l => l.trim());
  const lancements = lancementsDe(ci), dansTests = lancementsDe(jobs.tests ?? '');
  t.ok(lancements.length === 1 && dansTests.length === 1 && /^run: node tests\/lancer(-parallele)?\.mjs$/.test(dansTests[0]),
    `CI : un seul lancement des tests, dans le job des tests, sans liste de suites, donc toutes les suites déclarées (${lancements.join(' | ') || 'aucun'})`);
  // B3 : ce lancement passe par le lanceur parallèle (O3 : mêmes vérifications qu'en série, échec ou plantage d'une suite
  // comptés), sans --jobs : autant de processus que de cœurs du runner.
  t.ok(lancements.length === 1 && dansTests[0] === 'run: node tests/lancer-parallele.mjs',
    'CI (B3) : suites lancées en parallèle par tests/lancer-parallele.mjs, sans --jobs (un processus par cœur du runner)');

  t.section('O5. Outils tiers : Ponytail, Graphify, Agent skills (.claude/OUTILS-TIERS.md)');
  const hooks = reglages.hooks ?? {};
  const commandes = evt => (hooks[evt] ?? []).flatMap(e => (e.hooks ?? []).map(h => ({ matcher: e.matcher ?? '', commande: h.command ?? '' })));
  const garde = commandes('PreToolUse').filter(h => /garde-fous\.mjs/.test(h.commande)), gardeApres = commandes('PostToolUse').filter(h => /garde-fous\.mjs/.test(h.commande));
  t.ok(garde.length === 1 && garde[0].matcher === 'Bash|Edit|Write|MultiEdit|NotebookEdit' && gardeApres.length === 1 && gardeApres[0].matcher === 'Bash',
    'garde-fous toujours branchés avant Bash, Edit, Write, MultiEdit, NotebookEdit et après Bash, à côté des outils tiers');
  const toutes = Object.keys(hooks).flatMap(commandes).map(h => h.commande);
  const fichiers = toutes.map(c => (c.match(/\$CLAUDE_PROJECT_DIR\/([^"]+)"/) ?? [])[1]);
  t.ok(fichiers.every(f => f && fs.existsSync(path.join(RACINE, f))) && !toutes.some(c => /\b(uvx|npx|pip|curl|wget)\b/.test(c))
      && toutes.filter(c => /ponytail\.mjs/.test(c)).length === 3 && toutes.filter(c => /graphify-garde\.sh/.test(c)).length === 1
      && commandes('SessionStart').some(h => h.matcher === 'compact' && /graphify-garde\.sh" compact$/.test(h.commande)),
    `hooks du dépôt : ${toutes.length} commandes, toutes vers un fichier du dépôt, aucune ne télécharge (ni uvx, npx, pip, curl, wget) ; Ponytail ×3, Graphify ×1 (après compaction)`);
  const provenance = fs.existsSync(path.join(RACINE, '.claude/OUTILS-TIERS.md')) ? lire('.claude/OUTILS-TIERS.md') : '';
  const commandesAS = fs.readdirSync(path.join(RACINE, '.claude/commands'));
  t.ok(['DietrichGebert/ponytail', 'Graphify-Labs/graphify', 'addyosmani/agent-skills'].every(d => provenance.includes(d))
      && ['ponytail-LICENSE.txt', 'graphify-LICENSE.txt', 'graphify-NOTICE.txt', 'agent-skills-LICENSE.txt'].every(f => fs.existsSync(path.join(RACINE, '.claude/licences', f)))
      && JSON.parse(lire('.claude/ponytail/package.json')).type === 'commonjs'
      && commandesAS.length === 10 && commandesAS.every(f => /^agent-skills-[\w-]+\.md$/.test(f)),
    'copies tracées (dépôt et commit dans OUTILS-TIERS.md, licences), hooks Ponytail en CommonJS, les 10 commandes d\'Agent skills préfixées (pas de /plan ni /review en double)');

  // Ponytail : la vraie enveloppe, sur une copie de ses scripts (son état ne touche pas celui de la session en cours) ;
  // HOME temporaire : rien ne doit y être écrit (l'original écrit dans ~/.claude et ~/.config/ponytail).
  const P5 = await import('../.claude/hooks/ponytail.mjs');
  const bac = fs.mkdtempSync(path.join(os.tmpdir(), 'outils-tiers-'));
  try {
    const copie = path.join(bac, 'projet'), maison = path.join(bac, 'maison'), vide = path.join(bac, 'vide');
    fs.mkdirSync(path.join(copie, '.claude/skills/ponytail'), { recursive: true });
    fs.mkdirSync(maison); fs.mkdirSync(vide);
    fs.cpSync(path.join(RACINE, '.claude/ponytail'), path.join(copie, '.claude/ponytail'), { recursive: true, filter: s => !s.includes('.etat') });
    fs.copyFileSync(path.join(RACINE, '.claude/skills/ponytail/SKILL.md'), path.join(copie, '.claude/skills/ponytail/SKILL.md'));
    const enveloppe = (evt, entree, projet = copie) => spawnSync(process.execPath, [path.join(RACINE, '.claude/hooks/ponytail.mjs'), evt],
      { input: JSON.stringify(entree), encoding: 'utf8', timeout: 20_000, env: { ...process.env, HOME: maison, CLAUDE_PROJECT_DIR: projet, CLAUDE_CONFIG_DIR: '', XDG_CONFIG_HOME: '' } });
    const ouverture = enveloppe('session', { source: 'startup' });
    t.ok(ouverture.status === 0 && ouverture.stdout.startsWith(P5.PRIORITE) && /CLAUDE\.md.*passent avant Ponytail/.test(P5.PRIORITE)
        && /jamais les tests, les vérifications de sécurité ni les mutations/.test(P5.PRIORITE)
        && ouverture.stdout.includes('PONYTAIL MODE ACTIVE — level: full') && !ouverture.stdout.includes('STATUSLINE')
        && fs.readdirSync(maison).length === 0 && fs.existsSync(path.join(copie, '.claude/ponytail/.etat/.ponytail-active')),
      `Ponytail à l'ouverture : rappel de priorité en tête, règles niveau full, sans invitation à la barre d'état, état dans .claude/ponytail/.etat, rien dans HOME (code ${ouverture.status})`);
    const message = enveloppe('prompt', { prompt: '/ponytail lite' }), banal = enveloppe('prompt', { prompt: 'bonjour' });
    const general = enveloppe('sous-agent', { agent_type: 'general-purpose' }), debutant = enveloppe('sous-agent', { agent_type: 'avocat-debutant' }), relecteur = enveloppe('sous-agent', { agent_type: 'relecteur-technique' });
    let contexteGeneral = '';
    try { contexteGeneral = JSON.parse(general.stdout).hookSpecificOutput.additionalContext; } catch {}
    t.ok(message.status === 0 && message.stdout === 'PONYTAIL MODE CHANGED — level: lite' && banal.status === 0 && banal.stdout === ''
        && contexteGeneral.startsWith(P5.PRIORITE) && contexteGeneral.includes('level: lite')
        && debutant.status === 0 && debutant.stdout === '' && relecteur.status === 0 && relecteur.stdout === '' && fs.readdirSync(maison).length === 0,
      'Ponytail : « /ponytail lite » change le niveau, un message ordinaire n\'ajoute rien ; injecté dans un sous-agent ordinaire avec le rappel de priorité, jamais dans avocat-debutant ni relecteur-technique');
    const sansScripts = ['session', 'prompt', 'sous-agent', 'inconnu'].map(e => enveloppe(e, { source: 'startup' }, vide));
    t.ok(sansScripts.every(r => r.status === 0 && r.stdout === '') && P5.sansBarreEtat('règles\n\nSTATUSLINE SETUP NEEDED: ajoute ceci.') === 'règles'
        && P5.contexte('sous-agent', 'pas du json') === '' && P5.contexte('session', '  ') === '',
      'Ponytail ne plante jamais : scripts absents ou événement inconnu → rien, code 0 ; invitation à la barre d\'état retirée ; sortie illisible ignorée');

    // Graphify : le vrai hook, sans graphe, puis avec un graphe et un faux « graphify » (qui échoue, code 3).
    const gardeGraphify = (arg, projet, chemin) => spawnSync('sh', [path.join(RACINE, '.claude/hooks/graphify-garde.sh'), arg],
      { input: '{"hook_event_name":"SessionStart","source":"compact","session_id":"essai"}', encoding: 'utf8', timeout: 20_000, env: { ...process.env, CLAUDE_PROJECT_DIR: projet, PATH: chemin } });
    const outils = path.join(bac, 'bin');
    fs.mkdirSync(outils);
    fs.writeFileSync(path.join(outils, 'graphify'), '#!/bin/sh\ncat >/dev/null\necho "rappel $2 depuis $(pwd)"\nexit 3\n', { mode: 0o755 });
    const systeme = '/usr/bin:/bin', avecFaux = `${outils}:${systeme}`;
    const debutG = Date.now();
    const sansGraphe = gardeGraphify('compact', copie, avecFaux);
    const dureeSansGraphe = Date.now() - debutG;
    fs.mkdirSync(path.join(copie, 'graphify-out'));
    fs.writeFileSync(path.join(copie, 'graphify-out/graph.json'), '{}');
    const sansGraphify = gardeGraphify('compact', copie, systeme), relaye = gardeGraphify('compact', copie, avecFaux), autre = gardeGraphify('read', copie, avecFaux);
    t.ok(sansGraphe.status === 0 && sansGraphe.stdout === '' && sansGraphe.stderr === '' && dureeSansGraphe < 2000
        && sansGraphify.status === 0 && sansGraphify.stdout === '' && sansGraphify.stderr === ''
        && relaye.status === 0 && relaye.stdout.trim() === `rappel compact depuis ${copie}` && autre.status === 0 && autre.stdout === '',
      `hook Graphify : sans graphe ou sans graphify installé (session cloud qui démarre), rien et code 0 (${dureeSansGraphe} ms) ; avec les deux, son rappel est relayé, lancé à la racine, et son échec ne bloque rien ; autre argument : rien`);
  } finally {
    fs.rmSync(bac, { recursive: true, force: true });
  }

  // graphify-out/ : ignoré par git et hors du site publié (le déploiement copie une liste fermée de fichiers).
  const ignore = spawnSync('git', ['check-ignore', '-q', 'graphify-out/graph.json'], { cwd: RACINE });
  const assemblage = (jobs.deploiement ?? '').split('\n').find(l => /^\s*cp -r .* _site\/$/.test(l)) ?? '';
  const publies = assemblage.trim().replace(/^cp -r /, '').replace(/ _site\/$/, '').split(/\s+/);
  t.ok(ignore.status === 0 && lire('.gitignore').split('\n').includes('graphify-out/')
      && publies.join() === 'index.html,manifest.webmanifest,sw.js,.nojekyll,css,js,data,fonts,img' && !/graphify/.test(lire('sw.js')),
    `graphify-out/ ignoré par git et jamais publié : le site n'assemble que ${publies.join(', ')}, et le service worker ne le cite pas`);

  const regles = lire('CLAUDE.md');
  t.ok(/## Outils tiers : Ponytail, Graphify, Agent skills/.test(regles) && /ce fichier et les règles du projet passent avant ces outils/.test(regles)
      && /jamais pour les tests, les vérifications de sécurité ni les mutations/.test(regles) && /ne remplacent ni `\/etape-lot`\s+ni la délégation/.test(regles)
      && /`graphify-out\/` est ignoré par git\s+et jamais publié/.test(regles),
    'CLAUDE.md : priorité du projet sur les outils tiers ; Ponytail ne réduit ni tests, ni sécurité, ni mutations ; Agent skills ne remplace ni /etape-lot ni la délégation ; graphify-out jamais publié');

  t.section('O6. Bonnes pratiques BP1 à BP8 (adoptées le 2026-12-11) : renvoi de CLAUDE.md, détail dans les skills');
  const etape = lire('.claude/skills/etape-lot/SKILL.md');
  const bilanSkill = lire('.claude/skills/bilan-etape/SKILL.md');
  const titres = { 1: "Bug : d'abord un test qui le reproduit", 2: 'Corriger à la source', 3: "Rien hors du sujet de l'étape",
    4: "Une remarque n'est retenue qu'avec un cas concret", 5: 'Relecture du diff avant une fusion déléguée',
    6: 'Échec intermittent jamais relancé en silence', 7: 'Commit testé nommé', 8: 'Retour en arrière sans perte' };
  const absentes = Object.entries(titres).filter(([n, titre]) => !etape.includes(`**${titre}** (BP${n})`)).map(([n]) => `BP${n}`);
  const auBilan = [1, 3, 4, 5, 6, 7, 8].filter(n => !bilanSkill.includes(`(BP${n})`)).map(n => `BP${n}`);
  const renvoi = regles.split('\n').filter(l => /BP1 à BP8/.test(l));
  // Chaque pratique garde sa consigne, pas seulement son titre (remarque de Sourcery sur la PR #20).
  const plat = s => s.replace(/\s+/g, ' ');
  const consignes = { 1: 'Il échoue sur la version fautive avant le correctif', 2: 'chercher tous ses appelants',
    3: 'Un remaniement n\'est jamais dans le commit d\'un changement de comportement',
    4: 'un doute critique en sécurité remonte toujours au porteur', 5: '`/ponytail-review` sur `git diff main...HEAD`',
    6: 'échoue puis passe à la relance est notée au bilan', 7: 'la suite complète tourne sur un arbre propre',
    8: 'Ne jamais retirer ni renommer un champ dans le même déploiement que son remplaçant' };
  const sansConsigne = Object.entries(consignes).filter(([, c]) => !plat(etape).includes(c)).map(([n]) => `BP${n}`);
  const cinqLignes = /5 lignes au plus.*description de la pull request/.test(plat(bilanSkill));
  t.ok(absentes.length === 0 && auBilan.length === 0 && sansConsigne.length === 0 && cinqLignes
    && renvoi.length === 1 && /skills `etape-lot`, `bilan-etape`/.test(renvoi[0]) && renvoi[0].length <= 125,
    `bonnes pratiques : les 8 détaillées dans etape-lot avec leur consigne, celles qui touchent le bilan dans bilan-etape (BP1, BP3 à BP8), bilan au porteur en 5 lignes (le complet dans la pull request), une seule ligne de renvoi dans CLAUDE.md${absentes.length || auBilan.length || sansConsigne.length || !cinqLignes ? ` — manquent : ${[...absentes, ...auBilan.map(b => `${b} (bilan)`), ...sansConsigne.map(b => `${b} (consigne)`), ...(cinqLignes ? [] : ['5 lignes (bilan)'])].join(', ')}` : ''}`);

  // O7 (porteur, 2026-12-11) : la délégation n'autorise une fusion qu'après la fin de la revue de Sourcery.
  const delegation = plat(regles.slice(regles.indexOf('## Délégation'), regles.indexOf('## Méthode de travail')));
  const abregees = plat(regles).match(/vaut cet accord quand[^.]*\.|fusion sur CI verte[^)]*\)/g) ?? [];
  // Délégation du 2026-12-11 (porteur) : même exigence, nouveau libellé.
  t.ok(/les fusions, quand la CI est verte et que la revue Sourcery est finie, les deux sur le dernier commit poussé \(remarques triées : BP4/.test(delegation)
    && abregees.length === 2 && abregees.every(f => f.includes('Sourcery')),
    `CLAUDE.md › Délégation : fusion seulement CI verte ET revue de Sourcery terminée, remarques triées (BP4), sur le dernier commit ; formes abrégées (invariant 6, mode auto) alignées (${abregees.length} trouvées)`);

  // O7 bis (porteur, 2026-12-17) : Sourcery indisponible, la relecture du diff par code-reviewer la remplace.
  const relecteurCode = path.join(RACINE, '.claude/agents/code-reviewer.md');
  t.ok(/Sourcery indisponible[^.]*: la relecture du diff entier par le sous-agent `code-reviewer` la remplace, sur le dernier commit poussé \(une correction poussée ensuite se relit à son tour\), remarques triées de même/.test(delegation)
    && fs.existsSync(relecteurCode) && /^name: code-reviewer$/m.test(fs.readFileSync(relecteurCode, 'utf8')),
    'CLAUDE.md › Délégation : Sourcery indisponible, la relecture du diff entier par le sous-agent code-reviewer (présent dans .claude/agents/) la remplace, sur le dernier commit poussé');

  // ---------------------------------------------------------------------------------------------------------------
  t.section('O8. V1 « bâtiment complet » (outils/v1.mjs) : critères par module, audit et tableau de bord');
  const { V1, etatV1, resumeV1 } = await import('../outils/v1.mjs');
  const fabrique = (id, reco, panne, memos) => ({ id, reco: Array.from({ length: reco }, (_, i) => `r${i}`), panne: panne.map((_, i) => `${id}-p${i}`), banc: [], memos: Array(memos).fill('m') });
  const niveaux = { S01: [1, 3], S02: [1, 3], S03: [1], S04: [3, 3], S05: [2, 3], S06: [undefined, 3], S07: [2, 0, null, '1'] };
  // S07 : doublons (4 questions distinctes sur 8, un cas répété), niveaux invalides (0, null, « 1 ») et fiche mémo inexistante.
  const S07 = { id: 'S07', reco: Array.from({ length: 8 }, (_, i) => `r${i % 4}`), panne: ['S07-p0', 'S07-p0', 'S07-p1', 'S07-p2', 'S07-p3'], banc: [], memos: ['fantome'] };
  const essai = [fabrique('S01', 8, niveaux.S01, 1), fabrique('S02', 7, niveaux.S02, 1), fabrique('S03', 8, niveaux.S03, 1),
    fabrique('S04', 8, niveaux.S04, 1), fabrique('S05', 8, niveaux.S05, 0), fabrique('S06', 8, niveaux.S06, 1), S07];
  const parId = Object.fromEntries(etatV1(essai, (mode, x) => niveaux[x.split('-')[0]][Number(x.split('-p')[1])], id => id === 'm').map(e => [e.id, e]));
  t.ok(isDeepStrictEqual([...V1.modules], ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'H01', 'H02', 'H03']) && parId.S01.complet && isDeepStrictEqual(parId.S02.manque, ['1 question']) && isDeepStrictEqual(parId.S03.manque, ['1 dépannage'])
    && isDeepStrictEqual(parId.S04.manque, ['un dépannage de niveau I ou II']) && isDeepStrictEqual(parId.S05.manque, ['une fiche mémo'])
    && isDeepStrictEqual(parId.S06.manque, ['1 dépannage', 'un dépannage de niveau I ou II']) && isDeepStrictEqual(parId.S07.manque, ['4 questions', '1 dépannage', 'une fiche mémo'])
    && isDeepStrictEqual(parId.H03.manque, ['module absent', '8 questions', '2 dépannages', 'un dépannage de niveau I ou II', 'une fiche mémo']),
    'critères : les 10 modules S01 à S07 et H01 à H03, ≥ 8 questions, ≥ 2 dépannages dont un de niveau I ou II, ≥ 1 mémo ; chaque manque nommé, module absent compris ; ni doublon, ni niveau inconnu ou invalide (0, null, « 1 »), ni fiche mémo inexistante ne comptent');
  const resume = resumeV1(Object.values(parId));
  t.ok(resume.startsWith('1/10 modules complets (manque : S02 1 question ; S03 1 dépannage ;') && resumeV1(Object.values(parId), false).startsWith('1/10 modules complets (à compléter : S02, S03, S04,')
    && resumeV1([parId.S01]) === '1/1 modules complets',
    `résumé : « ${resume.slice(0, 70)}… », version courte pour le tableau de bord`);
  const { MODULES } = await import('../js/modules-donnees.js');
  const cas = JSON.parse(lire('data/pannes.json'));
  const pannesBanc = fs.readdirSync(path.join(RACINE, 'data')).filter(f => f.startsWith('banc-')).flatMap(f => JSON.parse(lire(`data/${f}`)).pannes);
  const fiches = JSON.parse(lire('data/memos.json'));
  const reel = etatV1(MODULES, (mode, x) => (mode === 'panne' ? cas.find(c => c.id === x) : pannesBanc.find(p => p.id === x))?.niveau, id => fiches.some(f => f.id === id));
  const recompte = reel.every(e => { const m = MODULES.find(x => x.id === e.id); return e.reco === m.reco.length && e.depannage === m.panne.length + m.banc.length && e.memos === m.memos.length; });
  const audit = lire('docs/audit-conformite.md');
  const tableau = execFileSync(process.execPath, [path.join(RACINE, 'outils/tableau-de-bord.mjs'), '--hors-ligne'], { cwd: RACINE, encoding: 'utf8', timeout: 15_000 });
  t.ok(recompte && audit.includes('## V1 · bâtiment complet') && audit.includes(`**${resumeV1(reel).replace(/ \(manque.*$/, '')}.**`)
    && reel.every(e => audit.includes(`| ${e.id} | ${e.reco} | ${e.depannage} | ${e.facile} | ${e.memos} | ${e.complet ? '✔' : e.manque.join(', ')} |`)) && tableau.includes(`V1 bâtiment : ${resumeV1(reel, false)}`),
    `contenu réel : ${resumeV1(reel, false)} ; même état dans docs/audit-conformite.md et le tableau de bord`);
  // Clôture de la V1 (2026-12-15) : les 10 modules sont complets ; aucun ne doit repasser sous ses critères.
  t.ok(reel.length === 10 && reel.every(e => e.complet), `V1 close : les 10 modules du socle et de l'habitat restent complets${reel.some(e => !e.complet) ? ` — à compléter : ${reel.filter(e => !e.complet).map(e => `${e.id} (${e.manque.join(', ')})`).join(' ; ')}` : ''}`);

  t.section('O9. Dossier de relecture pour un formateur (outils/dossier-relecture.mjs)');
  {
    const { construire, POINTS } = await import('../outils/dossier-relecture.mjs');
    const { esc } = await import('../js/util.js');
    const relecture = construire(['S02', 'S03']);
    const plat = x => x.replace(/\u00A0/g, ' ');
    const page = plat(relecture.html);
    const relus = MODULES.filter(m => ['S02', 'S03'].includes(m.id));
    const attendus = relus.flatMap(m => [...m.reco.map(id => `reco:${id}`), ...m.calcul.map(id => `calcul:${id}`), ...m.panne.map(id => `panne:${id}`), ...m.memos.map(id => `memo:${id}`)]);
    const questions = JSON.parse(lire('data/reconnaissance.json')).filter(q => relus.some(m => m.reco.includes(q.id)));
    const textes = [
      ...questions.flatMap(q => [q.question, q.nom, q.explication, q.reperage, q.role, q.risque, ...q.faux, ...Object.values(q.pourquoiPas)]),
      ...cas.filter(c => relus.some(m => m.panne.includes(c.id))).flatMap(c => [c.titre, c.contexte, ...c.etapes.flatMap(e => [e.situation, e.question, ...e.choix.flatMap(x => [x.texte, x.explication])]),
        ...['cause', 'remede', 'lecon', 'piege', 'risque'].map(k => c.conclusion[k])])
    ];
    const oublies = textes.filter(x => !page.includes(plat(esc(x))));
    t.ok(isDeepStrictEqual(relecture.contenus, attendus) && textes.length > 200 && oublies.length === 0,
      `S02 et S03 : ${relecture.contenus.length} contenus, ${textes.length} textes de l'app tous repris${oublies.length ? ` — oubliés : ${oublies.slice(0, 3).join(' | ')}` : ''}`);
    t.ok([50, 230, 400].every(u => page.includes(`${u} V`) && page.includes(`I = U / R = ${u} / `)) && page.split('Courant qui traverse le corps, en mA').length === 4, 'calcul tiré au hasard : les trois énoncés, une fois chacun, et leurs résultats sont montrés');
    const registre = JSON.parse(lire('data/statuts.json')).elements;
    t.ok(Object.keys(POINTS).every(c => registre[c]) && attendus.filter(c => POINTS[c]).every(c => POINTS[c].every(x => page.includes(plat(esc(x))))), 'questions posées au relecteur : chacune vise un contenu du registre et figure dans le dossier');
    let refus = '';
    try { construire(['S07']); } catch (e) { refus = e.message; }
    t.ok(refus.includes('isolement'), 'module avec un exercice non pris en charge : refusé, jamais un dossier incomplet');
  }
}
