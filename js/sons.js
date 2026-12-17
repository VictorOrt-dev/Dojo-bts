// Sons d'interface synthétisés (Web Audio : aucun fichier à télécharger, rien à mettre en cache). Activés par
// défaut, coupés en un geste (bouton de l'en-tête). Ils respectent le mode silencieux : session audio « ambient »
// (iOS / Safari 16.4+), qui se tait avec le commutateur de sonnerie et n'interrompt pas la musique.
import * as stockage from './storage.js';

let ctx = null;
export const sonActif = () => stockage.lire().preferences?.son !== false;

function contexte() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* non pris en charge */ }
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function note(c, frequence, debut, duree, type = 'sine', volume = 0.07) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = frequence;
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.exponentialRampToValueAtTime(volume, debut + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(c.destination);
  o.start(debut);
  o.stop(debut + duree + 0.03);
}

// [fréquence (Hz), décalage (s), durée (s), forme, volume]
const MOTIFS = {
  juste: [[784, 0, 0.11], [1175, 0.07, 0.2]],
  faux: [[220, 0, 0.2, 'triangle', 0.06]],                                   // une note grave courte, jamais agressive
  danger: [[196, 0, 0.18, 'triangle', 0.1], [147, 0.16, 0.3, 'triangle', 0.1]],  // erreur de sécurité : deux notes graves, plus marquées
  clic: [[1400, 0, 0.035, 'square', 0.015]],
  validation: [[659, 0, 0.12], [880, 0.1, 0.12], [1319, 0.2, 0.32]],
  celebration: [[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.14], [1047, 0.33, 0.5], [1319, 0.33, 0.5, 'sine', 0.035]],
  objectif: [[880, 0, 0.1], [1109, 0.08, 0.1], [1319, 0.16, 0.26]]
};

export function jouer(nom) {
  if (!sonActif() || !navigator.userActivation?.hasBeenActive) return;
  const c = contexte();
  if (!c) return;
  const t = c.currentTime + 0.01;
  for (const [f, dt, d, type, v] of MOTIFS[nom] ?? []) note(c, f, t + dt, d, type, v);
}

// Bouton de l'en-tête : un geste pour couper ou remettre le son (et la vibration).
function majBouton(bouton = document.getElementById('bouton-son')) {
  if (!bouton) return;
  const actif = sonActif();
  bouton.setAttribute('aria-pressed', String(actif));
  bouton.setAttribute('aria-label', actif ? 'Sons activés : toucher pour couper' : 'Sons coupés : toucher pour activer');
  bouton.classList.toggle('coupe', !actif);
}

// Réglage du son, depuis l'en-tête ou le Carnet : enregistré, le bouton de l'en-tête suit ; un clic quand on le remet.
export function changerSon(actif) {
  stockage.modifier(e => { e.preferences = { ...e.preferences, son: actif }; });
  majBouton();
  jouer('clic');
}

export function brancherBoutonSon(bouton) {
  if (!bouton) return;
  bouton.addEventListener('click', () => changerSon(!sonActif()));
  majBouton(bouton);
}

// Toucher (charte, section 8) : un clic court et sec sur les boutons. Pas sur une réponse (son verdict suit) ni sur un
// réglage du son (il joue son propre clic quand il remet le son).
export function brancherClics() {
  document.addEventListener('click', e => {
    if (e.target.closest?.('button:not(.choix-btn, #bouton-son, [data-son]), a.btn, .prochaine-go, .carte-socle-go')) jouer('clic');
  }, true);
}
