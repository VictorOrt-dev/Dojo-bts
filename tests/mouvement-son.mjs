// Navigateur iPhone 13. Charte « Étincelle », étape 4 : mouvement et son (docs/charte-style.md, sections 7 et 8).
// Le son est écouté par un faux AudioContext qui note chaque note jouée (fréquence, volume) ; la vibration par un faux
// navigator.vibrate. Rien n'est joué pour de vrai.
// M0 : caractérisation, comportement d'avant l'étape 4 qui doit rester : bonne réponse en deux notes montantes, son
//      coupé d'un geste par le bouton de l'en-tête (silence ensuite), son remis : un clic.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, attendreAnimations, RACINE } from './outils.mjs';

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
    const src = await p.getAttribute('.reco-visuel img', 'src');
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
}
