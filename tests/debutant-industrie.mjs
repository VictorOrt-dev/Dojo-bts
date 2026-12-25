// Parcours industrie joué par avocat-debutant (2026-12-24) : ce qui l'a bloqué, trompé ou gêné, un contrôle par constat.

import fs from 'node:fs';
import path from 'node:path';
import { MODULES } from '../js/modules-donnees.js';
import { GENERATEURS } from '../js/calcul.js';
import * as P from '../js/progression.js';
import { nouvellePage, confiance, RACINE } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
const net = t => String(t).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const M = id => MODULES.find(m => m.id === id);
const ids = p => MODULES.filter(m => m.parcours === p).map(m => m.id);
const H = 3_600_000;

// Débutant du parcours industrie. maitrises : modules maîtrisés ; pannes : cas réussis ; dus : { mode: [ids] } à revoir maintenant.
function sauvegarde({ maitrises = [], pannes = [], dus = {}, ...reste } = {}) {
  const elements = (mode, liste) => Object.fromEntries([
    ...liste.map(id => [id, { essais: 1, reussites: 1, joursReussis: ['2026-12-01'] }]),
    ...(dus[mode] ?? []).map(id => [id, { essais: 1, reussites: 0, boite: 1, revoir: Date.now() - H }])]);
  const mode = (m, liste) => ({ sessions: 1, meilleurScore: 8, derniereSession: Date.now() - H, elements: elements(m, liste) });
  return {
    version: 3, profil: 'debutant', parcoursChoisi: 'industrie', socle: { fait: true, score: 3, date: Date.now() - 90 * H },
    stats: { reco: mode('reco', []), calcul: mode('calcul', []), panne: mode('panne', pannes), isolement: mode('isolement', []) },
    modules: Object.fromEntries(maitrises.map(id => [id, { seances: [], acquis: 'anterieur', depuis: Date.now() - 50 * H }])),
    ...reste
  };
}

export default async function ({ t, url: U, navigateur }) {
  const ouvrir = async etat => {
    const r = await nouvellePage(navigateur, { profil: 'debutant' });
    await r.page.goto(U); await r.page.waitForSelector('#vue .salut');
    await r.page.evaluate(e => localStorage.setItem('elec-learning:v1', JSON.stringify(e)), etat); await r.page.reload(); await r.page.waitForSelector('#vue .salut');
    r.page.on('dialog', d => d.accept());
    return r;
  };
  const aller = async (p, hash, sel) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForFunction(([h, s]) => location.hash === h && document.querySelector(s), [hash, sel]); };
  const texte = async (p, sel) => net(await p.textContent(sel));
  // Joue un cas jusqu'au bout, en prenant toujours la bonne réponse.
  const reussirCas = async (p, id) => {
    const c = lire('pannes.json').find(x => x.id === id);
    await aller(p, `#/entrainement/panne?c=${id}`, '.etape');
    while (!(await p.$('.bilan'))) {
      const q = await texte(p, '.etape .question');
      const e = c.etapes.find(x => net(x.question) === q);
      await p.click(`.choix-btn[data-i="${e.choix.findIndex(x => x.verdict === 'bon')}"]`);
      await confiance(p); await p.click('#suite');
      await p.waitForFunction(() => document.querySelector('.bilan') || !document.querySelector('#suite'));
    }
  };

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Mesure d\'isolement : débrancher avant de consigner est refusé');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde());
    const essai = () => p.evaluate(async () => { const e = (await import('/js/isolement.js')).essaiEnCours(); return { debranche: e.debranche, dangers: e.dangers, methode: e.methode }; });
    await aller(p, '#/entrainement/isolement?s=iso-moteur-variateur', '#tester');
    await p.click('[data-prep="debranche"]');
    let e = await essai();
    t.ok(!e.debranche && e.dangers.length === 1 && /sans consigner/.test(e.dangers[0]) && await p.getAttribute('[data-prep="debranche"]', 'aria-pressed') === 'false'
      && /sous tension.*Consigne d'abord/.test(await texte(p, '.note-preparation')), `débrancher le variateur sans consigner : refusé, alerte de sécurité (« ${e.dangers[0]} »)`);
    await p.click('[data-prep="consigne"]');
    const note = await texte(p, '.note-preparation');
    t.ok(/condensateurs/.test(note) && /notice/.test(note) && /bus continu/.test(note), 'sitôt consigné, avant de débrancher : la décharge des condensateurs du variateur est rappelée');
    await p.click('[data-prep="debranche"]'); e = await essai();
    t.ok(e.debranche && e.dangers.length === 1, 'consigné : le variateur se débranche, sans nouvelle alerte');
    for (const a of ['L1', 'L2', 'L3']) { await p.selectOption('#iso-a', a); await p.selectOption('#iso-b', 'PE'); await p.click('#tester'); }
    await p.click('.choix-btn:has-text("sécher")'); await p.waitForSelector('.bilan');
    const rapport = await texte(p, 'main');
    t.ok(!rapport.includes('Mesure de pro') && rapport.includes('Bonne conclusion, mais pas en sécurité') && /Alertes sécurité ?1/.test(rapport) && rapport.includes(e.dangers[0]),
      'rapport : bonne conclusion, « mais pas en sécurité », le geste dangereux cité ; plus de « Mesure de pro. »');
    for (const [id, raison] of [['iso-commande-24v', /démarrer et te happer/], ['iso-alternateur-humide', /démarrer seul/]]) {
      await aller(p, `#/entrainement/isolement?s=${id}`, '#tester');
      await p.click('[data-prep="debranche"]'); e = await essai();
      const dit = await texte(p, '.note-preparation');
      t.ok(!e.debranche && e.dangers.length === 1 && raison.test(dit), `${id} : refusé aussi, avec son vrai danger (« ${dit.slice(0, 110)}… »)`);
    }
    await p.click('[data-prep="consigne"]'); await p.click('[data-prep="debranche"]'); await p.click('[data-prep="consigne"]'); await p.click('[data-prep="debranche"]'); e = await essai();
    t.ok(e.debranche && e.dangers.length === 2, 'déconsigné, puis rebrancher l\'électronique : refusé de la même façon');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Fiches mémo : aucune formule coupée par le bord de l\'écran');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde());
    await aller(p, '#/entrainement/memos', '.memo');
    const blocs = await p.evaluate(() => {
      document.querySelectorAll('.memo').forEach(d => { d.open = true; });
      return [...document.querySelectorAll('.memo-schema')].map(b => ({ id: b.closest('.memo').dataset.memo, trop: b.scrollWidth - b.clientWidth, dessin: /[─│┬└]/.test(b.textContent), aide: b.nextElementSibling?.textContent ?? '', lignes: b.textContent.split('\n') }));
    });
    const formules = blocs.filter(b => !b.dessin), dessins = blocs.filter(b => b.dessin);
    t.ok(formules.length >= 7 && formules.every(b => b.trop <= 0), `${formules.length} blocs de formules tiennent dans l'écran${formules.filter(b => b.trop > 0).map(b => ` ; ${b.id} dépasse de ${b.trop} px`).join('')}`);
    const chute = blocs.find(b => b.id === 'chute-tension').lignes, transfo = blocs.find(b => b.id === 'transformateur').lignes;
    t.ok(chute.includes('ΔU = √3 × ρ × L × I / S') && transfo.includes('Icc ≈ In × 100 / ucc'), 'une formule par ligne, entière : « / S » et « / ucc » compris');
    t.ok(dessins.length >= 1 && dessins.every(b => b.trop <= 0 || /glisser/.test(b.aide)), 'schéma en texte trop large : l\'app dit de le faire glisser');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Haute tension : aucune distance rassurante, aucune marche à suivre');
  {
    const textes = [...lire('pannes.json'), ...lire('reconnaissance.json')].filter(x => x.domaines.includes('hta')).map(x => ({ id: x.id, texte: JSON.stringify(x) }));
    const fautifs = textes.filter(x => /centim[eè]tre|\d\s*cm\b/i.test(x.texte)).map(x => x.id);
    t.ok(textes.length > 8 && !fautifs.length, `${textes.length} contenus HTA : aucun ne donne de distance en centimètres${fautifs.length ? ` ; à revoir : ${fautifs.join(', ')}` : ''}`);
    const s = lire('pannes.json').find(c => c.id === 'hta-manoeuvre-serrures');
    t.ok(/tu joues le rôle/i.test(s.contexte) && !/ordre inverse/.test(s.conclusion.remede) && /remise en service/.test(s.conclusion.remede), 'cas des serrures : le rôle joué est dit, et la remise en service n\'est plus « ordre inverse »');
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Puissances : tan φ et sin φ sont donnés, cos φ est au lexique');
  {
    const enonces = id => { const g = GENERATEURS.find(x => x.id === id); return Array.from({ length: 60 }, () => g.creer()); };
    const nombre = v => Number(v.replace(',', '.'));
    t.ok(enonces('compensation').every(e => {
      const m = /tan φ1 = ([\d,]+) et tan φ2 = ([\d,]+)/.exec(net(e.enonce));
      return m && Math.abs(e.donnees.P * (nombre(m[1]) - nombre(m[2])) / e.reponse - 1) < 0.01;
    }), 'compensation : les tan φ de l\'énoncé suffisent à trouver la réponse (60 tirages, à 1 % près)');
    t.ok(enonces('boucherot').every(e => {
      const m = /tan φ = ([\d,]+)/.exec(net(e.enonce)); if (!m) return false;
      const S = Math.hypot(e.donnees.P1 + e.donnees.P2, e.donnees.P1 * nombre(m[1]));
      return Math.abs((e.unite === 'A' ? S * 1000 / (Math.sqrt(3) * 400) : S) / e.reponse - 1) < 0.01;
    }), 'Boucherot : le tan φ de l\'énoncé suffit à trouver la réponse (60 tirages, à 1 % près)');
    const lexique = (await import('../js/lexique.js')).LEXIQUE;
    t.ok(['cos-phi', 'kva', 'kvar'].every(id => lexique.some(x => x.id === id)), 'lexique : cos φ, kVA et kvar expliqués');
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Cas de panne : la suite reste dans le module');
  {
    const reste = M('I04').panne.filter(id => id !== 'poste-general-bt');
    const { contexte, page: p } = await ouvrir(sauvegarde({ maitrises: ids('socle'), pannes: [reste[0]] }));
    await reussirCas(p, 'poste-general-bt');
    const lien = await p.getAttribute('.actions .btn.principal', 'href');
    t.ok(lien === `#/entrainement/panne?c=${reste[1]}`, `fin d'un cas d'I04 : « Cas suivant » ouvre un cas d'I04 pas encore réussi (${lien})`);
    await contexte.close();
    const { contexte: c2, page: q } = await ouvrir(sauvegarde({ maitrises: ids('socle'), pannes: reste }));
    await reussirCas(q, 'poste-general-bt');
    const [mot, href] = await q.$eval('.actions .btn.principal', a => [a.textContent.trim(), a.getAttribute('href')]);
    t.ok(mot === 'Retour au module' && href === '#/entrainement/module?m=I04', `tous les cas du module réussis : « ${mot} »`);
    await c2.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Révision : ce qui est à faire d\'abord, avec un bouton');
  {
    const demain = { essais: 2, reussites: 1, boite: 2, revoir: Date.now() + 20 * H };
    const e = sauvegarde({ dus: { panne: ['neutre-tgbt'], isolement: ['iso-moteur-variateur'] } });
    e.stats.reco.elements[M('I03').reco[0]] = demain;
    const { contexte, page: p } = await ouvrir(e);
    await aller(p, '#/entrainement/revision', '.bloc-revision');
    const blocs = await p.$$eval('.bloc-revision', l => l.map(b => ({ mode: b.dataset.mode, titre: b.querySelector('h3').textContent.replace(/\s+/g, ' '), bouton: b.querySelector('.btn.principal')?.textContent.trim() ?? '', href: b.querySelector('.btn.principal')?.getAttribute('href') })));
    t.ok(blocs.map(b => b.mode).join() === 'panne,isolement,reco', `les sections où il y a quelque chose à faire passent devant (${blocs.map(b => b.mode).join(', ')})`);
    t.ok(blocs[0].bouton === 'Refaire ce cas' && blocs[0].href === '#/entrainement/panne?c=neutre-tgbt' && blocs[1].bouton === 'Refaire cette mesure' && !blocs[2].bouton,
      `un cas et une mesure à revoir ont leur bouton (« ${blocs[0].bouton} », « ${blocs[1].bouton} »)`);
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Fin du parcours : l\'app le dit');
  {
    const tout = [...ids('socle'), ...ids('industrie')];
    const fini = P.prochaineSeance(sauvegarde({ maitrises: tout }));
    t.ok(fini.type === 'libre' && fini.titre === 'Parcours Industrie terminé' && /4 modules sur 4/.test(fini.desc) && /Habitat/.test(fini.desc) && fini.href === '#/entrainement/carte',
      `industrie finie : « ${fini.titre} », ${fini.desc}`);
    const complet = P.prochaineSeance(sauvegarde({ maitrises: MODULES.map(m => m.id) }));
    t.ok(complet.titre === 'Parcours Industrie terminé' && !/Habitat/.test(complet.desc) && complet.href === '#/entrainement/banc', 'tout est fini : l\'habitat n\'est plus proposé, l\'entraînement libre reste');
    t.ok(P.prochaineSeance(sauvegarde({ maitrises: tout.filter(id => id !== 'I04') })).titre !== 'Parcours Industrie terminé', 'il manque I04 : le parcours n\'est pas dit terminé');

    const { contexte, page: p } = await ouvrir(sauvegarde({ maitrises: tout }));
    t.ok((await texte(p, '.prochaine')).includes('Parcours Industrie terminé') && (await texte(p, '.prochaine-go')).includes('Voir les modules'), 'accueil : « Parcours Industrie terminé », bouton « Voir les modules »');
    await p.evaluate(async () => {
      const { feterModule } = await import('/js/fete-module.js'); const { MODULES } = await import('/js/modules-donnees.js'); const { emettre } = await import('/js/evenements.js');
      feterModule(MODULES.find(m => m.id === 'I04'), { confirme: false, pratiqueRequise: true }); emettre('insignes', { ids: ['industrie-complet'] });
    });
    await p.waitForSelector('.celebration'); await p.waitForSelector('.insigne-obtenu');
    const devant = await p.evaluate(() => Number(getComputedStyle(document.querySelector('.insigne-obtenu')).zIndex) > Number(getComputedStyle(document.querySelector('.celebration')).zIndex));
    t.ok(devant && (await texte(p, '.celebration-texte')).startsWith('Parcours Industrie terminé : 4 modules sur 4.'), 'dernier module : la fenêtre dit « Parcours Industrie terminé », et l\'insigne passe devant elle');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Examen blanc : rien de décourageant pour qui a maîtrisé des modules');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde({ maitrises: ids('socle') }));
    await aller(p, '#/entrainement/examen', '#commencer-examen');
    const intro = await texte(p, '.composition-examen');
    t.ok(!/Rien de validé/.test(intro) && /surtout des bases/.test(intro), `« ${intro.slice(0, 160)}… »`);
    await contexte.close();
  }
}
