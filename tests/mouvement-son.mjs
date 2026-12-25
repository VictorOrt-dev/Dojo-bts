// Navigateur iPhone 13. Charte « Étincelle », étape 4 : mouvement et son (docs/charte-style.md, sections 7 et 8).
// Le son est écouté par un faux AudioContext qui note chaque note jouée (fréquence, volume) ; la vibration par un faux
// navigator.vibrate. Rien n'est joué pour de vrai.
// M0 : caractérisation, comportement d'avant l'étape 4 qui doit rester : bonne réponse en deux notes montantes, son
//      coupé d'un geste par le bouton de l'en-tête (silence ensuite), son remis : un clic.
// M1 : mouvement de la charte, mesuré sur le rendu : changement d'écran (fondu et 8 px, 200 ms), bonne réponse (fond
//      qui se remplit et coche qui se trace, 200 ms), mauvaise réponse (±4 px deux fois, 250 ms), feuille de correction
//      (280 ms, léger rebond), « courant » du nœud précédent au nœud en cours (400 ms), étincelle de l'XP vers le score,
//      qui change et pulse (500 ms en tout), sans bloquer un toucher.
// M2 : mouvement réduit du téléphone : seulement des fondus de 100 ms, ni tremblement, ni courant, ni étincelle.
// M3 : sons : mauvaise réponse en une note grave, erreur de sécurité en deux notes graves plus marquées et une vibration,
//      clic au toucher d'un bouton (pas d'une réponse), fin de séance réussie en trois notes montantes (rien pour une
//      séance ratée) ; son coupé : ni son ni vibration.
// M4 : réglage « Sons et vibrations » du Carnet, relié au bouton de l'en-tête.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, attendreAnimations, RACINE, imageQuestion } from './outils.mjs';

const qs = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));

// Faux AudioContext et faux vibreur, posés avant le chargement de l'app.
function ecouter() {
  window.__notes = []; window.__vibrations = [];
  class FauxAudio {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() {
      const o = { type: 'sine', frequency: { value: 0 }, connect: g => g, stop() {}, start: () => window.__notes.push({ f: o.frequency.value, type: o.type, volume: o.volume }) };
      return o;
    }
    createGain() {
      const g = { gain: { setValueAtTime() {}, exponentialRampToValueAtTime: v => { if (v > 0.001) g.volume = v; } } };
      g.connect = () => ({ connect() {} });
      return g;
    }
  }
  // Le volume d'une note est celui de son gain : on le relie à l'oscillateur au moment du branchement.
  const creer = FauxAudio.prototype.createOscillator;
  FauxAudio.prototype.createOscillator = function () {
    const o = creer.call(this);
    o.connect = g => { Object.defineProperty(o, 'volume', { get: () => g.volume }); return g; };
    return o;
  };
  window.AudioContext = FauxAudio; window.webkitAudioContext = FauxAudio;
  navigator.vibrate = motif => { window.__vibrations.push(motif); return true; };
}

export default async function ({ t, url: U, navigateur }) {
  const questionAffichee = async p => {
    await p.waitForSelector('.choix-btn:not([disabled])');
    const src = await imageQuestion(p);
    const enonce = (await p.textContent('.question')).replace(/\s/g, '');
    return qs.find(x => x.image === src && x.question.replace(/\s/g, '') === enonce);
  };
  const indexDe = async (p, nom) => (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1)).indexOf(nom.replace(/\s/g, ''));
  const notes = p => p.evaluate(() => window.__notes.splice(0));
  const frequences = n => n.map(x => x.f).join(' ');

  {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark' });
    await contexte.addInitScript(ecouter);
    t.section('M0 · Caractérisation : ce qui reste du son d\'avant l\'étape 4');
    await p.goto(U + '#/entrainement/reco?m=S01');
    const q = await questionAffichee(p);
    await notes(p);
    await p.locator('.choix-btn').nth(await indexDe(p, q.nom)).click();
    await p.waitForSelector('#suivant');
    const juste = await notes(p);
    t.ok(frequences(juste) === '784 1175', `bonne réponse : deux notes douces montantes (${frequences(juste)} Hz)`);

    await p.click('#bouton-son');
    const coupe = await p.evaluate(() => ({ pressed: document.getElementById('bouton-son').getAttribute('aria-pressed'), son: JSON.parse(localStorage.getItem('elec-learning:v1')).preferences?.son }));
    await notes(p);
    await p.click('#suivant');
    const q2 = await questionAffichee(p);
    await p.locator('.choix-btn').nth(await indexDe(p, q2.nom)).click();
    await p.waitForSelector('#suivant');
    const silence = await notes(p);
    t.ok(coupe.pressed === 'false' && coupe.son === false && silence.length === 0,
      `son coupé d'un geste (aria-pressed=${coupe.pressed}, enregistré) : plus rien à la réponse suivante (${silence.length} note)`);
    await p.click('#bouton-son');
    const remis = await notes(p);
    t.ok(frequences(remis) === '1400', `son remis : un clic court (${frequences(remis)} Hz)`);
    await contexte.close();
  }

  // Animations CSS posées sur un élément (ou son pseudo-élément), lues sur le style calculé : elles restent lisibles
  // après la fin de l'animation, sans course contre la montre.
  const anim = (p, sel, pseudo = null) => p.evaluate(([s, ps]) => {
    const e = document.querySelector(s); if (!e) return null;
    const c = getComputedStyle(e, ps);
    return { nom: c.animationName, duree: c.animationDuration, courbe: c.animationTimingFunction, delai: c.animationDelay };
  }, [sel, pseudo]);
  const cadres = (p, nom) => p.evaluate(n => {
    for (const f of document.styleSheets) for (const r of f.cssRules) if (r instanceof CSSKeyframesRule && r.name === n) return [...r.cssRules].map(k => `${k.keyText} ${k.style.cssText}`);
    return null;
  }, nom);
  // Appels à Element.animate (Web Animations API), notés avec leur cible.
  const noterAnimate = p => p.evaluate(() => {
    window.__animate = [];
    const orig = Element.prototype.animate;
    Element.prototype.animate = function (k, o) {
      // Trajet de l'étincelle : départ (left, top) et arrivée (départ + translation), à comparer à la zone visible.
      const m = /translate\(calc\((-?[\d.]+)px - 50%\), calc\((-?[\d.]+)px - 50%\)\)/.exec(k?.[1]?.transform ?? '');
      const x = parseFloat(this.style.left), y = parseFloat(this.style.top);
      const zone = { haut: document.querySelector('.topbar').getBoundingClientRect().bottom, bas: document.querySelector('.tabbar').getBoundingClientRect().top || innerHeight };
      window.__animate.push({ cible: this.className, duree: o?.duration, delai: o?.delay ?? 0, pointeur: getComputedStyle(this).pointerEvents, cache: this.getAttribute('aria-hidden'),
        depart: y, arrivee: m ? y + Number(m[2]) : null, zone, monte: m ? Number(m[2]) <= 0 : null, x });
      return orig.call(this, k, o);
    };
  });

  {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark' });
    await contexte.addInitScript(ecouter);
    t.section('M1 · Mouvement : chaque moment de la charte, mesuré sur le rendu');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .salut');
    await p.goto(U + '#/entrainement/carte'); await p.waitForSelector('#vue .titre-chapitre');
    const ecran = { vue: await anim(p, '#vue'), bloc: await anim(p, '#vue > :first-child'), dernier: await anim(p, '#vue > :last-child'), k: await cadres(p, 'ecran') };
    t.ok(ecran.vue.nom === 'none' && ecran.bloc.nom === 'ecran' && ecran.bloc.duree === '0.2s' && ecran.bloc.courbe === 'ease-out' && ecran.dernier.delai === '0s'
      && /opacity: 0/.test(ecran.k?.[0]) && /translateY\(8px\)/.test(ecran.k?.[0]),
      `changement d'écran : fondu et glissement de 8 px (${ecran.k?.[0]}), ${ecran.bloc.duree} ${ecran.bloc.courbe}, d'un seul mouvement (délai du dernier bloc ${ecran.dernier.delai})`);

    await p.goto(U + '#/entrainement/reco?m=S01');
    let q = await questionAffichee(p);
    await noterAnimate(p);
    await p.locator('.choix-btn').nth(await indexDe(p, q.nom)).click();
    await p.waitForSelector('#suivant');
    const juste = { btn: await anim(p, '.choix-btn.juste'), coche: await anim(p, '.choix-btn.juste', '::after'), k: await cadres(p, 'remplir-juste'), trace: await cadres(p, 'tracer'),
      feuille: await anim(p, '.explication'), score: await p.textContent('.session-score') };
    t.ok(juste.btn.nom === 'remplir-juste' && juste.btn.duree === '0.2s' && juste.btn.courbe === 'ease-out' && /background-color/.test(juste.k?.[0])
      && juste.coche.nom === 'tracer' && juste.coche.duree === '0.2s' && /clip-path: inset\(0px 100% 0px 0px\)/.test(juste.trace?.[0]),
      `bonne réponse : le fond se remplit (${juste.btn.nom}, ${juste.btn.duree}), la coche se trace de gauche à droite (${juste.coche.nom}, ${juste.coche.duree})`);
    t.ok(juste.feuille.nom === 'feuille' && juste.feuille.duree === '0.28s' && juste.feuille.courbe === 'cubic-bezier(0.2, 0.9, 0.3, 1.1)',
      `feuille de correction : glisse du bas, ${juste.feuille.duree}, courbe ${juste.feuille.courbe}`);
    await p.waitForTimeout(700);
    const xp = await p.evaluate(() => ({ appels: window.__animate, restes: document.querySelectorAll('.etincelle-xp').length }));
    const vol = xp.appels.find(a => a.cible === 'etincelle-xp'), pouls = xp.appels.find(a => /session-score/.test(a.cible));
    t.ok(vol && vol.depart >= vol.zone.haut && vol.depart <= vol.zone.bas && vol.arrivee >= vol.zone.haut && vol.arrivee <= vol.zone.bas && vol.monte,
      `+XP : le trajet de l'étincelle reste visible, même quand la correction fait défiler l'écran (de ${Math.round(vol?.depart)} à ${Math.round(vol?.arrivee)} px, zone ${Math.round(vol?.zone.haut)}–${Math.round(vol?.zone.bas)} px), et monte vers le score`);
    t.ok(juste.score === 'Score 01' && vol && vol.pointeur === 'none' && vol.cache === 'true' && pouls && pouls.delai + pouls.duree === 500 && pouls.delai === vol.duree && xp.restes === 0,
      `+XP : « ${juste.score} » ; l'étincelle file vers le score (${vol?.duree} ms, sans pointeur, cachée au lecteur d'écran), qui pulse ensuite (${pouls?.duree} ms) : ${pouls ? pouls.delai + pouls.duree : '?'} ms en tout, puis l'étincelle s'efface (${xp.restes} restante)`);

    await p.click('#suivant');
    q = await questionAffichee(p);
    const iFaux = (await indexDe(p, q.nom) + 1) % 4;
    await p.locator('.choix-btn').nth(iFaux).click();
    await p.waitForSelector('#suivant');
    const faux = { btn: await anim(p, '.choix-btn.faux'), k: await cadres(p, 'trembler') };
    const decalages = (faux.k ?? []).map(k => (k.match(/translateX\((-?\d+)px\)/) ?? [])[1]).filter(Boolean);
    t.ok(faux.btn.nom === 'trembler' && faux.btn.duree === '0.25s' && faux.btn.courbe === 'ease-in-out' && decalages.join() === '-4,4' && /^20%, 60% /.test(faux.k[0]) && /^40%, 80% /.test(faux.k[1]),
      `mauvaise réponse : tremblement de ±4 px, deux fois (${faux.k?.map(k => k.split(' {')[0].replace(/ transform.*/, '')).join(' ; ')}), ${faux.btn.duree} ${faux.btn.courbe}`);
    await p.click('#suivant');
    await questionAffichee(p);   // question 3 : le courant part du nœud 2
    const fil = { trait: await anim(p, '.session-entete .bornier', '::after'), noeud: await anim(p, '.session-entete .borne.courante'), k: await cadres(p, 'courant'),
      avant: await p.evaluate(() => getComputedStyle(document.querySelector('.session-entete .bornier')).getPropertyValue('--avance-avant').trim()),
      attendu: String(Number((1 / ((await p.locator('.session-entete .borne').count()) - 1)).toFixed(4))) };
    t.ok(fil.trait.nom === 'courant' && fil.trait.duree === '0.4s' && fil.trait.courbe === 'ease-in-out' && /var\(--avance-avant/.test(fil.k?.join() ?? '') && fil.avant === fil.attendu
      && fil.noeud.nom === 'allumer' && fil.noeud.duree === '0.4s',
      `progression : le courant part du nœud précédent (--avance-avant ${fil.avant}, attendu ${fil.attendu}) jusqu'au nœud en cours, qui s'allume (${fil.trait.duree}, ${fil.trait.courbe})`);
    // La question ratée plus haut est tirée au hasard : si elle est du domaine sécurité, l'accueil met la révision en tête, sans jauge. On la corrige.
    await p.evaluate(async id => (await import('/js/xp.js')).noterReponse('reco', id, true), q.id);
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .prochaine'); await p.waitForTimeout(300);
    const jauge = await anim(p, '.prochaine-jauge .bornier', '::after');
    t.ok(jauge.nom === 'none', `accueil : la barre de la carte vedette ne rejoue pas le courant (${jauge.nom}) : c'est un état, pas une progression en direct`);
    const toucher = await p.evaluate(() => { const r = document.querySelector('.prochaine-go').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.prochaine-go') !== null; });
    t.ok(toucher, 'rien ne bloque un toucher : le bouton de la carte reçoit le doigt dès l\'arrivée sur l\'écran');
    // Calculs : le score change aussi au moment de la bonne réponse (le compteur vers lequel file l'étincelle).
    await p.goto(U + '#/entrainement/calcul?m=S01'); await p.waitForSelector('.exercice');
    const e = await p.evaluate(async () => { const c = await import('/js/calcul.js'); const s = c.sessionEnCours(); const x = s.exercices[s.index]; return { reponse: x.reponse, choix: x.choix ?? null }; });
    await noterAnimate(p);
    if (e.choix) await p.locator('.choix-btn', { hasText: e.reponse }).click();
    else { for (const ch of (Math.round(e.reponse * 1000) / 1000).toString().replace('.', ',').slice(0, 9)) await p.click(`[data-touche="${ch}"]`); await p.click('.clavier .valider'); }
    await p.waitForSelector('#suivant'); await p.waitForTimeout(700);
    const calcul = { juste: !!(await p.$('.explication.est-juste')), score: await p.textContent('.session-score'), vol: await p.evaluate(() => window.__animate.some(a => a.cible === 'etincelle-xp')) };
    t.ok(calcul.juste && calcul.score === 'Score 01' && calcul.vol, `calculs : bonne réponse, « ${calcul.score} » tout de suite, et l'étincelle de l'XP`);
    // Erreur de sécurité dans un cas de panne : le verdict porte « Alerte sécurité » à la place du gain, sans étincelle.
    const cas = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/pannes.json'), 'utf8')).find(c => c.id === 'differentiel-perceuse');
    const danger = cas.etapes[0].choix.findIndex(c => c.verdict === 'danger');
    await p.goto(U + '#/entrainement/panne?c=differentiel-perceuse'); await p.waitForSelector('.choix-btn');
    await noterAnimate(p);
    await p.click(`.choix-btn[data-i="${danger}"]`); await p.waitForSelector('.explication.est-danger'); await p.waitForTimeout(500);
    const alerte = await p.evaluate(() => ({ verdict: document.querySelector('.verdict').textContent, vol: window.__animate.some(a => a.cible === 'etincelle-xp'), restes: document.querySelectorAll('.etincelle-xp').length }));
    t.ok(danger >= 0 && alerte.verdict.includes('Alerte sécurité') && !alerte.vol && alerte.restes === 0,
      `cas de panne, erreur de sécurité : « ${alerte.verdict.replace(/\s+/g, ' ').trim()} », aucune étincelle de récompense`);
    // Mode Schéma : le score change aussi au moment de la bonne réponse.
    let schema = null;
    for (let i = 0; i < 50 && !schema; i++) {
      if (i % 10 === 0) {   // nouvelle séance : le premier choix est juste une fois sur 4, une séance peut n'en avoir aucun
        await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .prochaine');
        await p.goto(U + '#/entrainement/schema?seance=1');
      }
      await p.waitForSelector('.choix-btn:not([disabled])'); await noterAnimate(p);
      await p.locator('.choix-btn').first().click(); await p.waitForSelector('#explication .explication'); await p.waitForTimeout(500);
      if (await p.$('.explication.est-juste')) schema = { score: await p.textContent('.session-score'), vol: await p.evaluate(() => window.__animate.some(a => a.cible === 'etincelle-xp')) };
      else await p.click('#suivant');
    }
    t.ok(schema?.score === 'Score 01' && schema.vol, `mode Schéma : première bonne réponse, « ${schema?.score} » tout de suite, et l'étincelle de l'XP`);
    t.ok(!p.erreurs.length, 'mouvement : aucune erreur dans la console');
    await contexte.close();
  }

  {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark', reducedMotion: 'reduce' });
    await contexte.addInitScript(ecouter);
    t.section('M2 · Mouvement réduit : seulement des fondus de 100 ms');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .salut');
    await p.goto(U + '#/entrainement/reco?m=S01');
    const q = await questionAffichee(p);
    const bloc = await anim(p, '#vue > :first-child'), fil = await anim(p, '.session-entete .bornier', '::after');
    await noterAnimate(p);
    await p.locator('.choix-btn').nth(await indexDe(p, q.nom)).click();
    await p.waitForSelector('#suivant'); await p.waitForTimeout(600);
    const r = { feuille: await anim(p, '.explication'), coche: await anim(p, '.choix-btn.juste', '::after'), appels: await p.evaluate(() => window.__animate.length) };
    await p.click('#suivant');
    const q2 = await questionAffichee(p);
    await p.locator('.choix-btn').nth((await indexDe(p, q2.nom) + 1) % 4).click();
    await p.waitForSelector('#suivant');
    const faux = await anim(p, '.choix-btn.faux');
    t.ok(bloc.nom === 'fondu' && bloc.duree === '0.1s' && r.feuille.nom === 'fondu' && r.feuille.duree === '0.1s',
      `écran et feuille de correction : fondu de 100 ms seulement (${bloc.nom} ${bloc.duree}, ${r.feuille.nom} ${r.feuille.duree})`);
    t.ok(faux.nom === 'none' && fil.nom === 'none' && r.coche.nom === 'none' && r.appels === 0,
      `ni tremblement (${faux.nom}), ni courant (${fil.nom}), ni coche tracée (${r.coche.nom}), ni étincelle (${r.appels} animation lancée)`);
    await contexte.close();
  }

  {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark' });
    await contexte.addInitScript(ecouter);
    t.section('M3 · Sons et vibration');
    await p.goto(U + '#/entrainement/reco?m=S03');
    const q = await questionAffichee(p);
    t.ok(q?.domaines.includes('securite'), `S03 : la première question (${q?.id}) est du domaine sécurité`);
    await notes(p);
    await p.locator('.choix-btn').nth((await indexDe(p, q.nom) + 1) % 4).click();
    await p.waitForSelector('#suivant');
    const danger = await notes(p), vib = await p.evaluate(() => window.__vibrations.splice(0));
    t.ok(frequences(danger) === '196 147' && danger.every(n => n.type === 'triangle' && n.volume === 0.1) && JSON.stringify(vib) === '[[30,50,30]]',
      `erreur de sécurité : deux notes graves plus marquées (${frequences(danger)} Hz, volume ${danger.map(n => n.volume).join('/')}) et une vibration ${JSON.stringify(vib)}`);
    await p.click('#suivant');
    const toucher = await notes(p);
    t.ok(frequences(toucher) === '1400', `toucher d'un bouton (« Question suivante ») : un clic court et sec (${frequences(toucher)} Hz)`);
    // Une question hors sécurité (S06, schémas ; S03 n'a que des questions de sécurité), celles de sécurité passées d'une
    // bonne réponse.
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .salut');
    await p.goto(U + '#/entrainement/reco?m=S06');
    let q2 = await questionAffichee(p);
    for (let i = 0; i < 8 && q2.domaines.includes('securite'); i++) {
      await p.locator('.choix-btn').nth(await indexDe(p, q2.nom)).click();
      await p.waitForSelector('#suivant'); await p.click('#suivant');
      q2 = await questionAffichee(p);
    }
    await notes(p);
    await p.locator('.choix-btn').nth((await indexDe(p, q2.nom) + 1) % 4).click();
    await p.waitForSelector('#suivant');
    const faux = await notes(p);
    t.ok(!q2.domaines.includes('securite') && frequences(faux) === '220' && faux[0].volume < 0.1,
      `mauvaise réponse hors sécurité (${q2.id}) : une seule note grave, courte et plus douce (${frequences(faux)} Hz, volume ${faux[0]?.volume})`);

    // Fin de séance : réussie (trois notes montantes) puis ratée (rien).
    for (const [nom, bien] of [['réussie', true], ['ratée', false]]) {
      await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .salut');
      await p.evaluate(() => localStorage.removeItem('elec-learning:en-cours'));
      await p.goto(U + '#/entrainement/reco?m=S01');
      for (let i = 0; i < 20 && !(await p.$('.bilan')); i++) {
        const x = await questionAffichee(p);
        const j = await indexDe(p, x.nom);
        await p.locator('.choix-btn').nth(bien ? j : (j + 1) % 4).click();
        await p.waitForSelector('#suivant');
        await notes(p);
        await p.click('#suivant');
        await p.waitForSelector('.choix-btn:not([disabled]), .bilan');
      }
      const fin = await notes(p);
      const score = await p.textContent('.bilan-score');
      t.ok(bien ? frequences(fin) === '1400 659 880 1319' : !/659|880|1319/.test(frequences(fin)),
        `fin de séance ${nom} (${score.replace(/\s/g, '')}) : ${bien ? 'trois notes montantes' : 'pas de phrase de réussite'} (${frequences(fin) || 'rien'})`);
    }

    await p.click('#bouton-son');
    await p.goto(U + '#/entrainement/reco?m=S03');
    const q3 = await questionAffichee(p);
    await notes(p); await p.evaluate(() => window.__vibrations.splice(0));
    const s = q3.domaines.includes('securite');
    await p.locator('.choix-btn').nth((await indexDe(p, q3.nom) + 1) % 4).click();
    await p.waitForSelector('#suivant');
    const muet = { notes: (await notes(p)).length, vib: await p.evaluate(() => window.__vibrations.length) };
    t.ok(s && muet.notes === 0 && muet.vib === 0, `son coupé : erreur de sécurité (${q3.id}) sans son ni vibration (${muet.notes} note, ${muet.vib} vibration)`);
    t.ok(!p.erreurs.length, 'sons : aucune erreur dans la console');
    await contexte.close();
  }

  {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'light' });
    await contexte.addInitScript(ecouter);
    t.section('M4 · Réglage « Sons et vibrations » du Carnet');
    await p.goto(U + '#/profil'); await p.waitForSelector('.selecteur-son');
    const lire = () => p.evaluate(() => ({
      titre: document.getElementById(document.querySelector('.selecteur-son').getAttribute('aria-labelledby'))?.textContent,
      boutons: [...document.querySelectorAll('.selecteur-son button')].map(b => `${b.textContent}:${b.getAttribute('aria-pressed')}`).join(' '),
      entete: document.getElementById('bouton-son').getAttribute('aria-pressed'), son: JSON.parse(localStorage.getItem('elec-learning:v1')).preferences?.son
    }));
    const avant = await lire();
    await notes(p);
    await p.click('.selecteur-son [data-son="non"]');
    const coupe = { ...(await lire()), notes: (await notes(p)).length };
    await p.click('.selecteur-son [data-son="oui"]');
    const remis = { ...(await lire()), notes: frequences(await notes(p)) };
    t.ok(avant.titre === 'Sons et vibrations' && avant.boutons === 'Activés:true Coupés:false' && avant.entete === 'true',
      `Carnet : « ${avant.titre} » (${avant.boutons}), comme le bouton de l'en-tête`);
    t.ok(coupe.boutons === 'Activés:false Coupés:true' && coupe.entete === 'false' && coupe.son === false && coupe.notes === 0
      && remis.boutons === 'Activés:true Coupés:false' && remis.entete === 'true' && remis.son === true && remis.notes === '1400',
      `« Coupés » : enregistré, le bouton de l'en-tête suit (${coupe.entete}), sans clic ; « Activés » : un seul clic (${remis.notes} Hz)`);
    await attendreAnimations(p);
    t.ok(!p.erreurs.length, 'réglage : aucune erreur dans la console');
    await contexte.close();
  }
}

