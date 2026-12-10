// Ponytail (github.com/DietrichGebert/ponytail) branché sans plugin : une session cloud n'installe pas les plugins
// déclarés par un dépôt. Les scripts d'origine sont copiés tels quels dans .claude/ponytail/ ; cette enveloppe :
// - garde leur état dans .claude/ponytail/.etat/ (ignoré par git) au lieu de ~/.claude et ~/.config ;
// - ajoute le rappel de priorité de CLAUDE.md (section « Outils tiers ») au début de ce qu'ils injectent ;
// - retire l'invitation à configurer une barre d'état (elle reviendrait à chaque session cloud) ;
// - n'injecte pas Ponytail dans les deux sous-agents pédagogiques du dépôt ;
// - ne plante jamais : un script absent, en erreur ou trop lent ne produit rien (code de sortie 0).
// Usage (hooks de .claude/settings.json) : node ponytail.mjs session | prompt | sous-agent
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RACINE = process.env.CLAUDE_PROJECT_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOSSIER = path.join(RACINE, '.claude', 'ponytail');
const ETAT = path.join(DOSSIER, '.etat');

export const PRIORITE = 'Priorité : CLAUDE.md et les règles du projet passent avant Ponytail. Ponytail ne réduit jamais '
  + 'les tests, les vérifications de sécurité ni les mutations, et ne remplace ni /etape-lot ni la délégation.';
const SCRIPTS = { session: 'ponytail-activate.js', prompt: 'ponytail-mode-tracker.js', 'sous-agent': 'ponytail-subagent.js' };
// Sous-agents qui ne codent pas : le débutant joué par avocat-debutant et le relecteur en lecture seule.
const SANS_PONYTAIL = '^(?!(avocat-debutant|relecteur-technique)$)';

// Paragraphes « STATUSLINE SETUP NEEDED / BROKEN » ajoutés en fin de contexte par ponytail-activate.js.
export const sansBarreEtat = texte => texte.replace(/\n*STATUSLINE (SETUP NEEDED|BROKEN):[^\n]*/g, '');

// Contexte transmis à Claude : le rappel de priorité, puis le texte de Ponytail (rien si Ponytail n'a rien dit).
export function contexte(evenement, sortie) {
  if (!sortie.trim()) return '';
  if (evenement === 'sous-agent') {
    try {
      const json = JSON.parse(sortie);
      const sp = json.hookSpecificOutput;
      if (sp && typeof sp.additionalContext === 'string' && sp.additionalContext) sp.additionalContext = `${PRIORITE}\n\n${sp.additionalContext}`;
      return JSON.stringify(json);
    } catch { return ''; }
  }
  if (evenement === 'session') return `${PRIORITE}\n\n${sansBarreEtat(sortie)}`;
  return sortie;
}

function lancer(evenement) {
  const script = SCRIPTS[evenement];
  if (!script || !fs.existsSync(path.join(DOSSIER, script))) return '';
  let entree = '';
  try { entree = fs.readFileSync(0, 'utf8'); } catch {}
  try { fs.mkdirSync(ETAT, { recursive: true }); } catch {}
  const r = spawnSync(process.execPath, [path.join(DOSSIER, script)], {
    input: entree, encoding: 'utf8', timeout: 10_000, maxBuffer: 1024 * 1024, cwd: RACINE,
    env: { ...process.env, CLAUDE_PROJECT_DIR: RACINE, CLAUDE_CONFIG_DIR: ETAT, XDG_CONFIG_HOME: ETAT, PONYTAIL_SUBAGENT_MATCHER: SANS_PONYTAIL },
  });
  return r.status === 0 && typeof r.stdout === 'string' ? contexte(evenement, r.stdout) : '';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.stdout.write(lancer(process.argv[2])); } catch {}
  process.exitCode = 0;
}
