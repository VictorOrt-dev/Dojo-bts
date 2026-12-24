// Moments forts : module maîtrisé, nouveau rang (écran plein, à fermer), objectif du jour (bandeau, sans bloquer).
// Un moment déjà célébré ne l'est jamais deux fois (etat.celebres). Mouvement réduit : pas d'éclats.
import * as stockage from './storage.js';
import { jouer } from './sons.js';
import { vibrer } from './insignes.js';
import { ecouter } from './evenements.js';
import { esc } from './util.js';

const dejaFait = cle => !!stockage.lire().celebres?.[cle];
const marquer = cle => stockage.modifier(e => { e.celebres = { ...(e.celebres ?? {}), [cle]: Date.now() }; });

function eclats(n = 22) {
  return Array.from({ length: n }, (_, i) => {
    const angle = Math.round((360 / n) * i + (i % 3) * 7);
    const distance = 90 + (i * 37) % 70;
    return `<span class="eclat eclat-${i % 4}" style="--angle: ${angle}deg; --distance: ${distance}px; --delai: ${(i % 5) * 30}ms"></span>`;
  }).join('');
}

/**
 * Écran de célébration (module maîtrisé, rang). Se ferme au bouton, à Échap ou en touchant le fond.
 * @param {{ cle?: string, surtitre: string, titre: string, texte?: string, visuel?: string, action?: { href: string, libelle: string } }} c
 */
export function celebrer({ cle, surtitre, titre, texte = '', visuel = '', action = null }) {
  if (cle && dejaFait(cle)) return false;
  if (cle) marquer(cle);
  document.querySelector('.celebration')?.remove();
  const el = document.createElement('div');
  el.className = 'celebration';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'celebration-titre');
  el.innerHTML = `
    <div class="celebration-carte">
      <div class="celebration-visuel" aria-hidden="true"><span class="celebration-eclats">${eclats()}</span>${visuel}</div>
      <p class="surtitre">${esc(surtitre)}</p>
      <h2 id="celebration-titre" class="celebration-titre">${esc(titre)}</h2>
      ${texte ? `<p class="celebration-texte">${esc(texte)}</p>` : ''}
      <div class="celebration-actions">
        ${action ? `<a class="btn" href="${action.href}" data-fermer>${esc(action.libelle)}</a>` : ''}
        <button type="button" class="btn principal" data-fermer>Continuer</button>
      </div>
    </div>`;
  const fermer = () => { el.classList.add('sortie'); setTimeout(() => el.remove(), 220); document.removeEventListener('keydown', echap); };
  const echap = ev => { if (ev.key === 'Escape') fermer(); };
  el.addEventListener('click', ev => { if (ev.target === el || ev.target.closest('[data-fermer]')) fermer(); });
  document.addEventListener('keydown', echap);
  document.body.append(el);
  el.querySelector('button[data-fermer]').focus({ preventScroll: true });
  jouer('celebration');
  vibrer([30, 60, 40]);
  return true;
}

// Bandeau discret (objectif du jour, joker utilisé) : il n'arrête rien et disparaît seul.
export function feliciter(texte, { cle, son = 'objectif' } = {}) {
  if (cle && dejaFait(cle)) return false;
  if (cle) marquer(cle);
  const el = document.createElement('div');
  el.className = 'felicitation';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="felicitation-icone" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span>${esc(texte)}</span>`;
  document.body.append(el);
  jouer(son);
  vibrer(25);
  setTimeout(() => el.classList.add('sortie'), 3200);
  setTimeout(() => el.remove(), 3600);
  return true;
}

// Gains annoncés par xp.js (service sans DOM) : bandeaux discrets, un peu après la réponse ou le bilan.
export function brancherFelicitations() {
  const arrets = [
    ecouter('joker', ({ jour }) => setTimeout(() => feliciter('Série protégée : ton joker de la semaine couvre hier.', { cle: `joker-${jour}`, son: 'clic' }), 400)),
    // Sur une erreur de sécurité (P23) : l'objectif est dit, sans « Bien joué » ni son de réussite.
    ecouter('objectif-atteint', ({ jour, seances, danger }) => setTimeout(() => feliciter(`Objectif du jour atteint : ${seances} séance${seances > 1 ? 's' : ''}.${danger ? '' : ' Bien joué.'}`, { cle: `objectif-${jour}`, son: danger ? 'clic' : 'objectif' }), 600))
  ];
  return () => arrets.forEach(arreter => arreter());
}
