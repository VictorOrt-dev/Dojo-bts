// Parcours industrie joué par avocat-debutant (2026-12-24) : ce qui l'a bloqué, trompé ou gêné, un contrôle par constat.

import fs from 'node:fs';
import path from 'node:path';
import { MODULES } from '../js/modules-donnees.js';
import { GENERATEURS } from '../js/calcul.js';
import { trouver, terme } from '../js/lexique.js';
import { dessinerLogique, derouler, simuler } from '../js/logique.js';
import { dessiner } from '../js/symboles.js';
import * as P from '../js/progression.js';
import { nouvellePage, confiance, RACINE } from './outils.mjs';

const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
const net = t => String(t).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const M = id => MODULES.find(m => m.id === id);
const ids = p => MODULES.filter(m => m.parcours === p).map(m => m.id);
const H = 3_600_000;
const jour = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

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
    t.ok(fini.type === 'libre' && fini.titre === 'Parcours Industrie terminé' && /4 modules sur 4/.test(fini.desc) && /Bâtiment/.test(fini.desc) && fini.href === '#/entrainement/carte',
      `industrie finie : « ${fini.titre} », ${fini.desc}`);
    const complet = P.prochaineSeance(sauvegarde({ maitrises: MODULES.map(m => m.id) }));
    t.ok(complet.titre === 'Parcours Industrie terminé' && !/Bâtiment/.test(complet.desc) && complet.href === '#/entrainement/banc', 'tout est fini : l\'habitat n\'est plus proposé, l\'entraînement libre reste');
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

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Schémas de l\'industrie : le dessin dit la même chose que le courant');
  {
    const defs = lire('schemas-industrie.json');
    const sch = id => (Array.isArray(defs) ? defs : defs.schemas).find(x => x.id === id);
    const zone = (svg, i) => svg.match(/<g class="sym.*?<\/g>/gs)[i];
    const rang = (def, repere, symbole) => def.appareils.findIndex(a => a.repere === repere && a.symbole === symbole);
    const lamesOuvertes = g => [0, 20, 40].filter(x => g.includes(`x1="${x}" y1="26" x2="${x - 9}" y2="12"`)).length;
    const lamesFermees = g => [0, 20, 40].filter(x => g.includes(`x1="${x}" y1="26" x2="${x - 5}" y2="14"`)).length;
    for (const id of ['demarrage-direct', 'inversion-sens', 'etoile-triangle']) {
      const def = sch(id), marche = derouler(def, [['S2'], []]).at(-1);
      const svg = dessinerLogique(def, marche), repos = dessinerLogique(def, simuler(def));
      const colle = Object.keys(marche.bobines).filter(k => marche.bobines[k] && rang(def, k, 'contacteur') >= 0);
      t.ok(colle.length > 0 && colle.every(k => lamesFermees(zone(svg, rang(def, k, 'contacteur'))) === 3 && !lamesOuvertes(zone(svg, rang(def, k, 'contacteur')))),
        `${id} : contacteur collé (${colle.join(', ')}), ses trois pôles sont dessinés fermés`);
      t.ok(lamesOuvertes(zone(repos, rang(def, 'KM1', 'contacteur'))) === 3, `${id} : au repos, les trois pôles de KM1 sont ouverts`);
      const q = rang(def, 'Q1', 'sectionneur-fusible'), pre = rang(def, 'Q1', 'contact-no');
      const oblique = g => /x2="(-10|10|30)" y2="10"/.test(g);
      t.ok([svg, repos].every(v => !oblique(zone(v, q)) && [0, 20, 40].every(x => zone(v, q).includes(`x1="${x}" y1="32" x2="${x}" y2="8"`)) && lamesFermees(zone(v, pre)) === 1),
        `${id} : Q1 en service est dessiné fermé, ses pôles comme son contact 13-14`);
      const bleuSansCourant = [['S2'], [], 'temps'].map((_, n, l) => derouler(def, l.slice(0, n + 1)).at(-1)).flatMap(res => {
        const dessin = dessinerLogique(def, res);
        return def.appareils.map((a, i) => [a.repere, zone(dessin, i).startsWith('<g class="sym actif"'), res.organes.some(o => o.rang === i && o.etat === 'courant')]).filter(([, bleu, i]) => bleu && !i).map(x => x[0]);
      });
      t.ok(!bleuSansCourant.length, `${id} : aucun appareil dessiné en bleu sans courant (${bleuSansCourant.join(', ') || 'aucun'})`);
      const moteur = zone(svg, def.appareils.findIndex(a => a.repere === 'M1'));
      t.ok(/class="sym actif"/.test(moteur) && /<path d="M60 0V\d+H40" class="pe"/.test(moteur) && /<text class="pe"[^>]*>PE</.test(moteur), `${id} : moteur en marche, son conducteur PE est mis à part`);
    }
    const arc = id => Number(dessiner(id).match(/<path d="M(-?[\d.]+) [\d.]+A5 5/)[1]) < 0 ? 'gauche' : 'droite';
    t.ok(arc('no-temporise-travail') === 'gauche' && arc('nf-temporise-travail') === 'gauche' && arc('no-temporise-repos') === 'droite' && arc('nf-temporise-repos') === 'droite',
      'contacts temporisés : au travail, 55-56 et 67-68 ont l\'arc du même côté, derrière le mouvement ; au repos, de l\'autre');
    t.ok(/x2="-10" y2="10"/.test(dessiner('sectionneur-fusible')), 'planche des symboles : le sectionneur reste dessiné ouvert (convention)');
    const { contexte, page: p } = await ouvrir(sauvegarde());
    await aller(p, '#/entrainement/logique?e=logique-etoile-triangle', '#schema-predire svg'); await p.waitForSelector('.terme');
    t.ok(!(await p.$('.pastille-module .terme')), 'titre de l\'exercice : aucun mot souligné, donc aucune espace perdue (« Démarrageétoile-triangle »)');
    await aller(p, '#/entrainement/logique?e=logique-demarrage-direct', '#schema-predire svg'); await p.waitForFunction(() => /Démarrage direct/.test(document.querySelector('.pastille-module').textContent));
    const couleurs = await p.evaluate(async svg => {
      const d = document.createElement('div'); d.innerHTML = svg; document.body.append(d);
      const c = s => getComputedStyle(d.querySelector(s));
      const r = { pe: c('.sym.actif path.pe').stroke, marque: c('.sym.actif text.pe').fill, cercle: c('.sym.actif circle').stroke, trait: parseFloat(c('.sym.actif path.pe').strokeWidth) < parseFloat(c('.sym.actif circle').strokeWidth) };
      d.remove(); return r;
    }, dessinerLogique(sch('demarrage-direct'), derouler(sch('demarrage-direct'), [['S2'], []]).at(-1)));
    t.ok(couleurs.pe === 'rgb(0, 0, 0)' && couleurs.marque === 'rgb(0, 0, 0)' && couleurs.trait && couleurs.cercle === 'rgb(0, 87, 184)', `à l'écran, le PE du moteur n'a jamais la couleur du courant (PE ${couleurs.pe}, moteur ${couleurs.cercle})`);

    // Prédire : rien ne souffle la réponse, et l'état du dessin est dit.
    t.ok(!(await p.$('.logique-notes')) && /avant toute manœuvre, déjà sous tension/.test(await texte(p, '.schema-avant')), 'Prédire : le schéma est dit « avant toute manœuvre, déjà sous tension », les notes (qui donnent la réponse) attendent');
    await p.click('.choix-btn');
    t.ok(await p.locator('.logique-notes li').count() === sch('demarrage-direct').textes.length, 'après la réponse : toutes les notes du schéma sont là');
    await p.click('#suivant'); await p.waitForSelector('.commandes');
    const boutons = Object.fromEntries(await p.$$eval('.commande[data-rep]', l => l.map(b => [b.dataset.rep, b.querySelector('.commande-texte').textContent])));
    t.ok(/^Arrêt/.test(boutons.S1) && /^Marche/.test(boutons.S2), `Observer : chaque poussoir dit ce qu'il fait (S1 « ${boutons.S1} », S2 « ${boutons.S2} »)`);
    await aller(p, '#/entrainement/logique?e=logique-automate-capteur', '#question .choix-btn');
    t.ok(/avant l'arrivée de la pièce/.test(await texte(p, '.schema-avant')), 'automate : le dessin est dit « avant l\'arrivée de la pièce »');
    await contexte.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Banc étoile-triangle : l\'indice regarde l\'état réel');
  {
    const { contexte, page: p } = await ouvrir(sauvegarde({ preferences: { tutoBanc: true } }));
    const resultat = () => texte(p, '#resultat-banc');
    const action = async a => { if (!(await p.isVisible('.onglets-banc'))) await p.click('.poignee-console'); await p.click('[data-onglet-banc="actions"]'); await p.click(`[data-action="${a}"]`); };
    await aller(p, '#/entrainement/banc?panne=tempo-hs', '.bouton-indice');
    await action('essai');   // le moteur reste en étoile : le relais thermique déclenche
    await p.click('.bouton-indice');
    t.ok(/relais thermique est déclenché/.test(await resultat()) && !/230 V sur KT/.test(await resultat()) && !!(await p.$('[data-action="rearmer"][data-suggere]')),
      `relais déclenché : l'indice le dit d'abord (« ${(await resultat()).slice(0, 140)}… »)`);
    await action('collegue'); await p.click('.bouton-indice');
    t.ok(/relâcher Marche/.test(await resultat()) && !!(await p.$('[data-action="collegue"][data-suggere]')), 'Marche maintenue, relais déclenché : l\'indice fait d\'abord relâcher Marche');
    await action('rearmer');
    t.ok(/remise sous tension aussitôt, sans nouvel appui/.test(await resultat()), 'réarmer pendant que Marche est maintenue : tout repart sans nouvel appui, et l\'app le dit');
    await p.click('.bouton-indice');
    t.ok(/KT reçoit-il la tension/.test(await resultat()), 'relais réarmé, Marche toujours maintenue : l\'indice passe à la mesure de KT, sans faire relâcher');
    await action('collegue'); await p.click('.bouton-indice');
    t.ok(/garder le doigt dessus/.test(await resultat()) && !!(await p.$('[data-action="collegue"][data-suggere]')), 'Marche relâchée : l\'indice la fait maintenir avant de mesurer');
    await p.click('[data-onglet-banc="multimetre"]'); await p.selectOption('#rouge', 'kt1'); await p.selectOption('#noir', 'n0'); await p.click('#mesurer');
    await action('collegue'); await p.click('.bouton-indice');
    t.ok(/KT reçoit-il la tension/.test(await resultat()), 'KT mesuré Marche relâchée (0 V attendu) : la mesure ne compte pas, l\'indice la redemande');
    // Une pince lancée relais déclenché lit 0 A : elle ne compte pas comme la mesure demandée.
    await aller(p, '#/entrainement/banc?panne=enroulement-desequilibre', '.bouton-indice'); await p.waitForFunction(() => !document.querySelector('#resultat-banc')?.textContent.trim());
    await action('essai'); await p.click('[data-onglet-banc="pince"]'); await p.click('[data-pince="0"]'); await p.click('#pince'); await action('rearmer'); await p.click('.bouton-indice');
    t.ok(/La pince est en place sur L1/.test(await resultat()), 'pince relais déclenché : l\'indice redemande la mesure sur L1');
    // Éclairage : pas de bouton Marche, et une mesure avant le poussoir se lit sans lui.
    await aller(p, '#/entrainement/banc?panne=cable-s3', '.bouton-indice'); await p.waitForFunction(() => /S3/.test(document.querySelector('.bon-intervention, #vue').textContent));
    await action('collegue'); await action('collegue'); await p.click('.bouton-indice');
    const eclairage = await resultat(); await p.click('#mesurer'); await p.click('.bouton-indice');
    t.ok(!/Marche/.test(eclairage) && /Pointes placées/.test(eclairage) && await resultat() !== eclairage && !/Marche/.test(await resultat()), `banc d'éclairage : jamais « Marche », et la mesure faite compte (« ${(await resultat()).slice(0, 90)}… »)`);
    // Relâcher Marche n'arrête pas une machine auto-maintenue (jeu du 2026-12-25) : seul le fil de maintien coupé l'arrête.
    const banc = async h => { await aller(p, '#/credits', '#vue'); await aller(p, h, '.bouton-indice'); };
    const moteur = async () => (await texte(p, '.etat-armoire')).match(/Moteur ?(arrêté|tourne|étoile|triangle)/)?.[1];
    await banc('#/entrainement/banc?circuit=etoile-triangle&libre=1'); await action('collegue');
    const tenu = await moteur(); await action('collegue');
    t.ok(tenu === 'triangle' && await moteur() === 'triangle' && /continue de tourner/.test(await resultat()) && /Arrêt/.test(await resultat()),
      `étoile-triangle sain : Marche relâchée, le moteur continue (auto-maintien), et l'app dit que l'arrêt est le rôle d'Arrêt (${tenu} puis ${await moteur()} : « ${await resultat()} »)`);
    await action('consigner');
    t.ok(/Tu appuies d'abord sur Arrêt/.test(await resultat()) && await moteur() === 'arrêté', 'puis consigner : Arrêt d\'abord, le moteur s\'arrête');
    await banc('#/entrainement/banc?panne=basculement-colle'); await action('collegue');
    t.ok(!/mesure vite/.test(await resultat()) && /prends ton temps/.test(await resultat()), 'relais proche du déclenchement : l\'app ne dit jamais de mesurer vite sous tension');
    await banc('#/entrainement/banc?panne=maintien-coupe'); await action('collegue');
    const avantRelache = await moteur(); await action('collegue');
    t.ok(avantRelache !== 'arrêté' && await moteur() === 'arrêté' && !/continue de tourner/.test(await resultat()), 'fil de maintien coupé : lui seul fait tomber le moteur quand on relâche Marche');
    // Réparé, puis réarmé avec Marche maintenue : la machine repart seule. Le rapport garde l'avertissement.
    await banc('#/entrainement/banc?panne=fusible-l2'); await action('essai');
    for (let i = 0; i < 20 && !/déconsigne le départ/.test(await resultat()); i++) {
      await p.click('.bouton-indice'); if (/déconsigne le départ/.test(await resultat())) break;
      const b = await p.$('[data-suggere="true"]'); if (b) await b.click(); else await p.click('#mesurer');
    }
    await action('consigner'); await action('collegue'); await p.click('.bouton-indice');
    t.ok(/relâcher Marche/.test(await resultat()) && !!(await p.$('[data-action="collegue"][data-suggere]')), `réparé, relais à réarmer, Marche maintenue : l'indice fait d'abord relâcher Marche (« ${(await resultat()).slice(0, 110)}… »)`);
    await action('rearmer'); await p.waitForSelector('.bilan');
    t.ok(/Marche était encore maintenue/.test(await texte(p, '#vue')) && /relâcher Marche avant de réarmer/.test(await texte(p, '#vue')), 'réarmé avec Marche maintenue : le rapport dit que la machine est repartie sans nouvel appui');
    // Ailleurs, `relais` est un différentiel : ni relais thermique, ni KM1 dans un logement (relecture technique).
    await aller(p, '#/entrainement/banc?panne=radiateur-isolement', '.bouton-indice'); await p.waitForFunction(() => /AGCP/.test(document.querySelector('#vue').textContent));
    await p.click('.bouton-indice');
    t.ok(/différentiel/.test(await resultat()) && !/thermique|KM1/.test(await resultat()), `tableau de logement : l'indice parle du différentiel, pas d'un relais thermique (« ${(await resultat()).slice(0, 90)}… »)`);
    // Jeu du 2026-12-25 : 2,3 kΩ entre phase et terre, c'est le défaut lui-même, pas « un récepteur » ; et ce tableau n'a pas de Q1.
    await action('consigner'); await p.click('[data-onglet-banc="multimetre"]'); await p.click('[data-fonction="ohm"]');
    const aide = await texte(p, '#aide-fonction');
    await p.selectOption('#rouge', 'pp'); await p.selectOption('#noir', 'pt'); await p.click('#mesurer');
    const lu = await texte(p, '.console-banc');
    t.ok(/kΩ/.test(lu) && /on attend OL/.test(lu) && /défaut d'isolement/.test(lu) && !/Résistance d'un récepteur/.test(lu), 'tableau de logement : quelques kΩ entre phase et terre se lisent comme un défaut d\'isolement');
    await p.selectOption('#rouge', 'L'); await p.click('#mesurer');
    const amont = await resultat();
    t.ok(/en amont de Q0/.test(aide) && /amont de Q0/.test(amont) && !/Q1/.test(aide + amont), `tableau de logement : les consignes de sécurité nomment Q0, pas Q1 (« ${amont.slice(0, 80)}… »)`);
    await contexte.close();
    const svg = fs.readFileSync(path.join(RACINE, 'img/banc/etoile-triangle.svg'), 'utf8');
    const barres = [...svg.matchAll(/M(\d+) (\d+)l(-?9) 17M\1 (\d+)h(-?10)/g)].filter(m => Number(m[4]) === Number(m[2]) + 16 && Math.sign(m[3]) === Math.sign(m[5])).map(m => `${m[1]},${m[2]}`);
    t.ok(barres.join(' ') === '210,92 300,190 300,256 344,256', `schéma du banc : S1, 55-56 et les deux verrouillages portent la barre du contact NF (${barres.join(' ')})`);
    const et = lire('banc-etoile-triangle.json'), dm = lire('banc-depart-moteur.json');
    t.ok(/logique câblée.*KM2 est l'étoile et KM3 le triangle/.test(et.description), 'KM2 et KM3 échangent leurs rôles entre le banc et la logique câblée : le bon d\'intervention le dit');
    t.ok(/avant de remettre en service, on cherche ce qui l'a fait fondre/.test(dm.pannes.find(x => x.id === 'fu1-fondu').methode), 'fusible fondu : la démarche dit de chercher la cause avant de remettre en service');
  }

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Mots, règles et repères du débutant');
  {
    const def = (phrase, id) => trouver(phrase)?.id === id && terme(id).def;
    const vus = [['Un automate lit ses entrées', 'automate'], ['Détecteur inductif sur un convoyeur', 'detecteur'], ['une sortie PNP', 'pnp-npn'], ['un moteur triphasé', 'triphase'], ['moteur asynchrone', 'asynchrone'],
      ['shunter un bouton', 'shunter'], ['Circuit flottant : danger', 'flottant']];
    t.ok(vus.every(([p, id]) => def(p, id)), `${vus.length} mots de l'industrie expliqués d'un toucher (manquent : ${vus.filter(([p, id]) => !def(p, id)).map(x => x[1]).join(', ') || 'aucun'})`);
    t.ok(!trouver('blanc = neutre (information)') && !trouver('blanc neutre') && trouver('le neutre du réseau')?.id === 'neutre' && trouver('détecteur bipolaire')?.id !== 'detecteur' && trouver('un shunt de mesure')?.id !== 'shunter',
      'voyant « blanc = neutre », détecteur de tension, shunt de mesure : aucune définition hors sujet');
    const memo = lire('memos.json').find(m => /Voyants?|voyants/.test(m.texte) && /blanc/.test(m.texte));
    t.ok(!/blanc\*\* neutre/.test(memo.texte) && /blanc\*\* information/.test(memo.texte), 'fiche des voyants : « blanc » = information, plus de confusion avec le conducteur neutre');
    const regle = (titre, filtre) => { for (let i = 0; i < 400; i++) { const e = GENERATEURS.find(g => g.id === titre).creer(); if (filtre(e)) return e.explication.split(/(?<=\.) /)[0]; } return ''; };
    const id = GENERATEURS.find(g => /Intensité nominale/i.test(g.titre)).id;
    t.ok(/^In = Pu \/ \(√3 × U × η × cos φ\)/.test(regle(id, () => true)), `intensité nominale : la règle de l'exemple donne la formule (« ${regle(id, () => true)} »)`);
    const et = regle('couplage', e => /Démarrage étoile-triangle/.test(e.enonce));
    t.ok(/courant de ligne/.test(et) && /divisé par 3/.test(et) && !/√3/.test(et), `courant de démarrage en étoile : la règle parle du courant de ligne, comme le calcul (« ${et} »)`);

    const { contexte, page: p } = await ouvrir(sauvegarde({ maitrises: ids('socle'), activite: { jours: [0, 2, 3].map(n => jour(-n)) }, jokers: [jour(-1)] }));
    const accueil = await p.evaluate(() => document.body.textContent.match(/(\d+)\s*jours?/)?.[1]);
    await aller(p, '#/profil', '.vitrine-resume');
    const carnet = await p.evaluate(() => document.querySelector('.vitrine-resume').textContent.replace(/\s+/g, ' '));
    t.ok(/série en cours : 4 jours · meilleure : 4 jours/.test(carnet), `Carnet : la même série que l'accueil, jour de joker compris (accueil ${accueil}, « ${carnet} »)`);
    await aller(p, '#/entrainement/module?m=I01', '.liste-pratique');
    const metas = await p.$$eval('.liste-pratique a[href*="/banc?panne="]', l => l.map(a => `${a.getAttribute('href').split('=')[1]} ${a.querySelector('.ligne-meta').textContent.trim()}`));
    t.ok(metas.length === M('I01').banc.length && metas.some(x => /^maintien-coupe Banc de mesure · étoile-triangle/.test(x)) && metas.some(x => /^fu1-fondu Banc de mesure · départ moteur/.test(x)),
      `fiche I01 : chaque panne cachée annonce sa machine (${metas.join(' ; ')})`);
    await aller(p, '#/entrainement/carte', '.choix-parcours');
    t.ok(await texte(p, '#question-parcours') === 'Que veux-tu apprendre ?' && await p.getAttribute('.choix-parcours', 'aria-labelledby') === 'question-parcours', 'Parcours : la question est posée au-dessus de « Les deux / Habitat / Industrie »');
    await contexte.close();
  }
}
