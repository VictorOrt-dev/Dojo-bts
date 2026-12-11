// O. Deux onglets ouverts (V1, étape 8) : chacun garde la progression en mémoire et l'écrit en entier. Sans relecture,
// le dernier qui écrit efface ce que l'autre a enregistré entre-temps. Vérifié dans un même navigateur (même
// localStorage) : écritures croisées par storage.modifier, puis par l'interface (Carnet), et sauvegarde d'une version
// plus récente de l'app ouverte dans l'autre onglet (jamais réécrite en ancien format).

import { nouvellePage, attendreAnimations } from './outils.mjs';

const CLE = 'elec-learning:v1';
const stocke = p => p.evaluate(c => JSON.parse(localStorage.getItem(c) || '{}'), CLE);
const gagner = (p, n) => p.evaluate(async n => (await import('./js/storage.js')).modifier(e => { e.xp += n; }), n);   // pas de new Function : CSP sans unsafe-eval
const memoire = p => p.evaluate(async () => { const S = await import('./js/storage.js'); const e = S.lire(); return { xp: e.xp, profil: e.profil, matiere: e.preferences?.matiere, verrou: S.ecrituresVerrouillees() }; });
const inattendues = p => p.erreurs.filter(m => !/Failed to load resource/.test(m));

export default async function ({ t, url: U, navigateur }) {
  t.section('O. Deux onglets ouverts : aucun n\'efface ce que l\'autre a enregistré');

  const { contexte, page: a } = await nouvellePage(navigateur, { serviceWorkers: 'block' });
  await a.goto(U); await a.waitForSelector('.tabbar');
  const b = await contexte.newPage();
  b.erreurs = [];
  b.on('console', m => m.type() === 'error' && b.erreurs.push(m.text()));
  b.on('pageerror', e => b.erreurs.push(e.message));
  await b.goto(U); await b.waitForSelector('.tabbar');

  // ---------- Écritures croisées par le service de stockage ----------
  const xp0 = (await stocke(a)).xp ?? 0;
  const okA = await gagner(a, 10);
  const okB = await gagner(b, 5);   // B avait lu la sauvegarde avant que A n'écrive
  const apres = await stocke(a);
  t.ok(okA === true && okB === true && apres.xp === xp0 + 15 && (await memoire(b)).xp === xp0 + 15,
    `A gagne 10 XP, puis B, ouvert avant, en gagne 5 : sauvegarde à ${apres.xp - xp0} XP de plus (15 attendus), B en mémoire à ${(await memoire(b)).xp - xp0}`);
  await gagner(a, 1);
  t.ok((await stocke(b)).xp === xp0 + 16 && (await memoire(a)).xp === xp0 + 16, 'A écrit de nouveau après B : il repart de ce que B a enregistré (16 XP de plus)');

  // ---------- Par l'interface : thème choisi dans A, profil changé dans B ----------
  await a.goto(U + '#/profil'); await a.waitForSelector('.selecteur-theme'); await attendreAnimations(a);
  await b.goto(U + '#/profil'); await b.waitForSelector('.selecteur-profil'); await attendreAnimations(b);
  await a.click('.selecteur-theme [data-theme="porcelaine"]'); await a.waitForTimeout(200);
  await b.click('.selecteur-profil [data-profil="debutant"]'); await b.waitForTimeout(200);
  const ui = await stocke(a);
  t.ok(ui.preferences?.matiere === 'porcelaine' && ui.profil === 'debutant' && ui.xp === xp0 + 16,
    `Carnet : thème « porcelaine » choisi dans A, puis profil « débutant » dans B, ouvert avant : les deux sont enregistrés (thème ${ui.preferences?.matiere}, profil ${ui.profil}), XP intacts`);

  // ---------- Une version plus récente de l'app a écrit dans l'autre onglet ----------
  const recente = await a.evaluate(c => {
    const d = JSON.parse(localStorage.getItem(c));
    const texte = JSON.stringify({ ...d, version: d.version + 1, xp: d.xp + 100, champFutur: { a: 1 } });
    localStorage.setItem(c, texte);   // ce qu'écrirait une version future de l'app, ouverte dans A
    return texte;
  }, CLE);
  const okB2 = await gagner(b, 7);
  const brut = await b.evaluate(c => localStorage.getItem(c), CLE);
  const mB = await memoire(b);
  t.ok(okB2 === false && brut === recente && mB.verrou,
    `B (ancienne version) n'écrit plus par-dessus une sauvegarde plus récente : modifier → ${okB2}, sauvegarde identique octet pour octet, écritures verrouillées`);
  await b.waitForSelector('.alerte-stockage', { timeout: 3000 }).catch(() => null);
  const alerte = (await b.textContent('.alerte-stockage').catch(() => '')) ?? '';
  t.ok(/plus récente/.test(alerte) && /[Rr]echarge/.test(alerte), `bandeau expliqué dans B : « ${alerte.replace(/\s+/g, ' ').trim().slice(0, 110)}… »`);
  await b.click('.alerte-stockage button').catch(() => {});
  await gagner(b, 7);
  t.ok(await b.evaluate(c => localStorage.getItem(c), CLE) === recente && (await b.$$('.alerte-stockage')).length === 0,
    'une nouvelle tentative dans B n\'écrit toujours rien, sans rouvrir le bandeau fermé');
  t.ok(inattendues(a).length === 0 && inattendues(b).length === 0, `aucune erreur JavaScript inattendue${[...inattendues(a), ...inattendues(b)].length ? ` (${[...inattendues(a), ...inattendues(b)].join(' | ')})` : ''}`);
  await contexte.close();
}
