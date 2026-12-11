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
  await gagner(a, 2);   // B n'écrit rien : il est prévenu par l'événement « storage » du navigateur
  let vuParB = false;
  for (let i = 0; i < 30 && !vuParB; i++) { vuParB = (await memoire(b)).xp === xp0 + 18; if (!vuParB) await b.waitForTimeout(100); }
  t.ok(vuParB, `B, sans rien écrire, se met à jour quand A enregistre (${(await memoire(b)).xp - xp0} XP de plus en mémoire, 18 attendus)`);

  // ---------- Par l'interface : thème choisi dans A, profil changé dans B ----------
  await a.goto(U + '#/profil'); await a.waitForSelector('.selecteur-theme'); await attendreAnimations(a);
  await b.goto(U + '#/profil'); await b.waitForSelector('.selecteur-profil'); await attendreAnimations(b);
  await a.click('.selecteur-theme [data-theme="porcelaine"]'); await a.waitForTimeout(200);
  await b.click('.selecteur-profil [data-profil="debutant"]'); await b.waitForTimeout(200);
  const ui = await stocke(a);
  t.ok(ui.preferences?.matiere === 'porcelaine' && ui.profil === 'debutant' && ui.xp === xp0 + 18 && (await memoire(a)).xp === xp0 + 18,
    `Carnet : thème « porcelaine » choisi dans A, puis profil « débutant » dans B, ouvert avant : les deux sont enregistrés (thème ${ui.preferences?.matiere}, profil ${ui.profil}), XP intacts`);

  // ---------- Relecture avant d'écrire, même sans l'événement « storage » (il arrive après coup) ----------
  const c = await contexte.newPage();
  c.erreurs = [];
  c.on('pageerror', e => c.erreurs.push(e.message));
  await c.addInitScript(() => {   // C ne reçoit jamais l'événement : seule la relecture dans modifier() le protège
    const o = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...r) { return type === 'storage' ? undefined : o.call(this, type, ...r); };
  });
  await c.goto(U + '#/profil'); await c.waitForSelector('.tabbar');
  await gagner(a, 3); await c.waitForTimeout(300);
  const avantC = (await memoire(c)).xp;
  const okC = await gagner(c, 4);
  t.ok(avantC === xp0 + 18 && okC && (await stocke(a)).xp === xp0 + 25 && (await memoire(c)).xp === xp0 + 25,
    `C, sans l'événement « storage » (encore à ${avantC - xp0} XP de plus en mémoire), relit avant d'écrire : 3 XP de A + 4 de C = ${(await stocke(a)).xp - xp0 - 18} (7 attendus)`);

  // Gains (xp.js) comparés sur la sauvegarde relue : C ne s'attribue ni le niveau franchi par A, ni sa séance.
  const manque = await a.evaluate(async () => { const X = await import('./js/xp.js'); return X.niveauPour(X.lireXP()).reste; });
  await gagner(a, manque); await c.waitForTimeout(300);   // A franchit un niveau ; C, sans l'événement, ne le sait pas
  const monteeC = await c.evaluate(async () => (await import('./js/xp.js')).gagnerXP(1).montee?.nom ?? null);
  await a.evaluate(async () => (await import('./js/storage.js')).modifier(e => {   // A termine une séance du module S01
    e.modules ??= {};
    const s = (e.modules.S01 ??= { seances: [] });
    s.seances = [...(s.seances ?? []), { t: Date.now() - 3 * 864e5, score: 9, total: 10, mode: 'reco' }];
  }));
  await c.waitForTimeout(300);
  const attendu = await a.evaluate(async () => { const P = await import('./js/progression.js'); return P.etatModule((await import('./js/storage.js')).lire(), P.moduleParId('S01')).statut; });
  const seanceC = await c.evaluate(async () => (await import('./js/xp.js')).noterSeanceModule('S01', 'reco', 9, 10)?.avant.statut);
  await a.evaluate(async () => (await import('./js/storage.js')).modifier(e => {   // A réussit 3 fois de suite sym-fusible
    ((e.stats ??= {}).reco ??= { sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} }).elements['sym-fusible'] = { essais: 3, reussites: 3, recents: '111' };
  }));
  await c.waitForTimeout(300);
  const raisonC = await c.evaluate(async () => (await import('./js/xp.js')).gainPondere('reco', 'sym-fusible', 10).raison);
  t.ok(manque > 0 && monteeC === null && attendu === 'en-cours' && seanceC === attendu && raisonC === 'déjà acquis',
    `gains de C calculés sur la sauvegarde relue : niveau franchi par A non annoncé dans C (montée : ${monteeC ?? 'aucune'}) ; séance de C, module S01 « ${seanceC} » avant elle (« ${attendu} » attendu, avec la séance de A) ; XP d'une question acquise dans A : « ${raisonC} » (« déjà acquis » attendu)`);
  await c.close();

  // ---------- Sauvegarde abîmée ou illisible écrite à côté : jamais adoptée sans contrôle ----------
  const abimes = [];
  for (const [nom, fabriquer] of [['xp en texte', d => JSON.stringify({ ...d, xp: 'beaucoup' })], ['illisible', () => '{pas du json'],
    ['ancien format (v2, onglet resté sur une version antérieure)', d => JSON.stringify({ ...d, version: 2, xp: d.xp + 50 })]]) {
    const xpB = (await memoire(b)).xp;
    const brut = fabriquer(await stocke(a));
    await a.evaluate(([c, v]) => localStorage.setItem(c, v), [CLE, brut]);   // écrite directement, comme par un onglet fautif
    const ok = await gagner(b, 1), m = await memoire(b), s2 = await stocke(b).catch(() => null);
    abimes.push(`${nom} : ${ok && m.xp === xpB + 1 && s2?.xp === m.xp && s2?.version === 3 && m.profil === 'debutant' ? 'remplacée par celle de B' : `adoptée ou perdue (xp ${m.xp})`}`);
  }
  t.ok(abimes.every(x => x.endsWith('remplacée par celle de B')), `sauvegarde abîmée par l'autre onglet : B n'adopte ni une sauvegarde abîmée ni un ancien format (une conversion en cours de session est évitée) et réécrit la sienne, valide (${abimes.join(' ; ')})`);

  // ---------- « Tout effacer » dans A : B ne fait pas revenir la progression effacée ----------
  const efface = await a.evaluate(async () => (await import('./js/storage.js')).toutEffacer());
  await b.waitForTimeout(300);
  await gagner(b, 2);
  const apresEffacer = await stocke(a);
  t.ok(efface === true && apresEffacer.xp === 2 && !apresEffacer.profil && (await memoire(b)).xp === 2,
    `« Tout effacer » dans A, puis 2 XP gagnés dans B : la sauvegarde repart de zéro (${apresEffacer.xp} XP, profil ${apresEffacer.profil ?? 'aucun'}), rien de l'ancienne progression ne revient`);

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

  // Import et « Tout effacer » dans un onglet qui n'a pas encore reçu l'événement : refusés eux aussi (un onglet chacun).
  const sansEvenement = async geste => {
    const d = await contexte.newPage();
    await d.addInitScript(() => {
      const o = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...r) { return type === 'storage' ? undefined : o.call(this, type, ...r); };
    });
    await a.evaluate(c => localStorage.setItem(c, JSON.stringify({ version: 3, profil: 'formation', xp: 1 })), CLE);   // sauvegarde ordinaire
    await d.goto(U + '#/profil'); await d.waitForSelector('.tabbar');
    await a.evaluate(([c, v]) => localStorage.setItem(c, v), [CLE, recente]);   // puis la version plus récente écrit, D ne le sait pas
    const r = await d.evaluate(geste);
    const intacte = await d.evaluate(c => localStorage.getItem(c), CLE) === recente;
    await d.close();
    return { r, intacte };
  };
  const imp = await sansEvenement(async () => (await import('./js/storage.js')).importer(new File([JSON.stringify({ app: 'elec-learning', version: 3, xp: 3 })], 's.json')).then(() => 'importé', e => e.message));
  const eff = await sansEvenement(async () => (await import('./js/storage.js')).toutEffacer());
  t.ok(imp.r.startsWith('Import impossible') && imp.intacte && eff.r === false && eff.intacte,
    `onglet sans l'événement : import refusé (« ${imp.r.slice(0, 40)}… ») et « Tout effacer » refusé (${eff.r}), sauvegarde plus récente intacte`);

  // Ancienne version de l'app lancée sur une sauvegarde plus récente : jamais convertie vers l'ancien format.
  await b.reload(); await b.waitForSelector('.tabbar');
  await b.waitForSelector('.alerte-protection', { timeout: 3000 }).catch(() => null);
  const protegee = ((await b.textContent('.alerte-protection').catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
  const instantane = await b.evaluate(() => localStorage.getItem('elec-learning:instantane'));
  t.ok(await b.evaluate(c => localStorage.getItem(c), CLE) === recente && /version plus récente/.test(protegee) && /Recharge/.test(protegee) && (await memoire(b)).verrou && instantane === null,
    `B rechargé avec l'ancienne version : démarrage protégé, rien converti ni écrit (pas même de copie), bandeau « ${protegee.slice(0, 90)}… »`);
  t.ok(inattendues(a).length === 0 && inattendues(b).length === 0, `aucune erreur JavaScript inattendue${[...inattendues(a), ...inattendues(b)].length ? ` (${[...inattendues(a), ...inattendues(b)].join(' | ')})` : ''}`);
  await contexte.close();
}
