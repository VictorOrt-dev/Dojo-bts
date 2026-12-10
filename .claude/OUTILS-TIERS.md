# Outils tiers de Claude Code : Ponytail, Graphify, Agent skills

Installés le 2026-12-10 au niveau du dépôt, à la demande du porteur. Les priorités sont dans `CLAUDE.md`
(section « Outils tiers »). Les fichiers d'origine sont copiés **sans modification** : on peut les comparer
octet par octet au commit indiqué.

## Pourquoi des copies et pas des plugins

Une session cloud (claude.ai/code) n'ajoute pas les marketplaces qu'un dépôt déclare dans `extraKnownMarketplaces`,
et `enabledPlugins` dans `.claude/settings.json` ne télécharge rien (doc Claude Code : pages « plugins », « discover
plugins », « plugin marketplaces »). `~/.claude` est perdu à chaque session cloud. Claude Code lit en revanche, dans le
dépôt, `.claude/skills/`, `.claude/agents/`, `.claude/commands/` et les hooks de `.claude/settings.json` : c'est là
que tout est installé. Les hooks des plugins sont remplacés par deux enveloppes du dépôt (`.claude/hooks/`).

## Sources figées

| Outil | Dépôt | Commit lu | Version | Licence |
| --- | --- | --- | --- | --- |
| Ponytail | github.com/DietrichGebert/ponytail | 2f9ecb8 | 5.3.3 | MIT |
| Graphify | github.com/Graphify-Labs/graphify (PyPI « graphifyy ») | 10e7522 | 0.9.129 | Apache-2.0 |
| Agent skills | github.com/addyosmani/agent-skills | 57d90c8 | 0.6.19 | MIT |

Licences et avis : `.claude/licences/`.

## Ce qui est installé

- **Ponytail** : `.claude/skills/ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`,
  `ponytail-review` ; les 7 scripts de hooks utiles à Claude Code dans `.claude/ponytail/` (+ `package.json`
  « commonjs », le dépôt étant en modules ES). Enveloppe : `.claude/hooks/ponytail.mjs`, appelée à l'ouverture de
  session, à chaque message envoyé et au lancement d'un sous-agent. Niveau par défaut : `full` (celui de l'auteur).
- **Graphify** : `.claude/skills/graphify` (et `references/`). Hook : `.claude/hooks/graphify-garde.sh`, après une
  compaction (rappel du graphe s'il existe ; rien si graphify n'est pas installé).
- **Agent skills** : 26 skills dans `.claude/skills/`, 5 agents dans `.claude/agents/` (accessibility-auditor,
  code-reviewer, security-auditor, test-engineer, web-performance-auditor), 10 commandes dans `.claude/commands/`,
  renommées `agent-skills-<nom>` : `/plan` et `/review` existent déjà dans Claude Code, et le préfixe tient lieu de
  l'espace de noms `agent-skills:` du plugin. Dans leurs textes, « agent-skills:X » désigne la skill X.

## Ce qui n'est pas installé, et pourquoi

- Ponytail « band » (`hooks/band/`, `ponytail-band-import.js`) : tableau de bord affiché dans l'interface, propre aux
  plugins ; il écrit après chaque tour `~/.config/ponytail/band/<projet>.csv` et peut envoyer chaque ligne à un
  webhook (vide par défaut). `/ponytail band` n'a donc pas d'effet ici. Barre d'état (`ponytail-statusline.*`) : non
  plus ; l'enveloppe retire l'invitation à la configurer, qui reviendrait à chaque session cloud.
- Graphify : son rappel avant chaque Bash, Grep, Read et Glob (`uvx --from graphifyy… graphify hook-guard`, qui
  télécharge depuis PyPI) : le test G3 des garde-fous exige que tout hook « avant outil » soit le garde-fou, et en
  session cloud le graphe n'existe jamais au démarrage (ignoré par git) ; avec un graphe, il coûterait environ 100 ms
  par appel. Le serveur MCP (`uvx --from graphifyy… graphify-mcp`, téléchargé à chaque session) ; les commandes
  `graphify` couvrent le même besoin. Le hook git post-commit et `graphify claude install` (qui écrit dans `CLAUDE.md`) :
  seulement sur demande, la section de `CLAUDE.md` est écrite à la main.
- Agent skills : ses hooks (`hooks/`) ne sont pas branchés par son propre plugin. `simplify-ignore.sh` réécrirait des
  fichiers source à chaque lecture ; `sdd-cache-*.sh` ferait des requêtes HTTP à chaque WebFetch.
- Rien d'autre (ni grill-me ni apple-design). Les fichiers propres aux autres agents (Cursor, Codex, Gemini…) et les
  tests, bancs d'essai et images des trois dépôts sont laissés de côté.

## Ce que l'audit a relevé (lecture des hooks, scripts et instructions)

- **Données envoyées à l'extérieur** : aucune par défaut. Ponytail « band » : webhook facultatif (non installé).
  Graphify : télécharge `graphifyy` sur PyPI quand la skill s'installe ; appelle Gemini seulement si
  `GEMINI_API_KEY` ou `GOOGLE_API_KEY` est défini ; `/graphify add <url>` récupère l'URL ; `graph.html` charge
  vis-network depuis unpkg à l'ouverture ; le résumé final peut afficher un lien vers « Graphify Cloud » (publicité,
  rien n'est envoyé). Journal des requêtes désactivé par défaut. Agent skills : `npx` télécharge axe-core, pa11y ou
  Lighthouse quand on lance ces audits.
- **À chaque session ou message** : Ponytail à l'ouverture (environ 140 ms : règles et carte du code injectées) et à
  chaque message envoyé (environ 65 ms, n'agit que sur `/ponytail …` ou « stop ponytail ») ; Graphify après une
  compaction seulement (sans graphe : un test de fichier, environ 3 ms). Rien avant les commandes, sauf le garde-fou.
- **Écritures hors de `.claude/`** : Graphify écrit `graphify-out/` (ignoré par git, jamais publié : le déploiement ne
  copie que index.html, manifest.webmanifest, sw.js, .nojekyll, css, js, data, fonts, img) et installe `graphifyy`
  dans `~/.local` ; `/graphify <url github>` clone dans `~/.graphify/repos`. Ponytail d'origine écrit dans `~/.claude`
  et `~/.config/ponytail` : l'enveloppe redirige tout vers `.claude/ponytail/.etat/` (ignoré par git). Agent skills :
  `/agent-skills-constraints` crée `CONSTRAINTS.md`, installe des outils (Semgrep, gitleaks…) et modifie
  `package.json` et `CLAUDE.md` ; `/agent-skills-plan` écrit `tasks/` ; idea-refine crée `docs/ideas/`. Ces
  commandes ne partent que si on les tape (`disable-model-invocation`).
- **Points de friction avec les règles du projet** (tranchés par `CLAUDE.md`) : Ponytail « full » cherche le plus
  petit changement et « un petit test » ; Agent skills demande de s'arrêter au moindre doute, de commencer par une
  spec, propose un flux git et `/agent-skills-build auto` qui enchaîne commits et tâches ; la skill graphify impose
  des sous-agents pour l'extraction des documents. Les 5 agents d'Agent skills n'ont pas de liste d'outils : ils
  héritent de tous, écriture comprise.

## Mettre à jour

Recloner le dépôt de l'outil dans le scratchpad, relire les différences des hooks, scripts et instructions,
recopier, mettre à jour le commit ci-dessus, puis `node tests/lancer.mjs outillage garde-fous`.
