// Sans navigateur. Outillage de Claude Code (audit du 6 décembre 2026).
// O1 : sous-agents versionnés dans .claude/agents/ ; relecteur-technique en lecture seule, qui ne valide jamais rien.
// O2 : tableau de bord (outils/tableau-de-bord.mjs) : comptes justes, informations manquantes tolérées, lecture seule,
//      branché à l'ouverture de session.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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
  t.ok(vide.includes('Branche : inconnue') && vide.includes('main sur GitHub : inconnu') && vide.includes('Règles pédagogiques (docs/decisions.md) : inconnu'),
    'informations manquantes (ni git, ni réseau, ni fichiers) : « inconnu », sans erreur');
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
}
