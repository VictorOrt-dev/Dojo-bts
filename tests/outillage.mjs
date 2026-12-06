// Sans navigateur. Outillage de Claude Code (audit du 6 décembre 2026).
// O1 : sous-agents versionnés dans .claude/agents/ ; relecteur-technique en lecture seule, qui ne valide jamais rien.

import fs from 'node:fs';
import path from 'node:path';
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
}
