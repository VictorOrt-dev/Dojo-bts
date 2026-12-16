// Mouvement de la charte « Étincelle » (docs/charte-style.md, section 7) qui demande du JavaScript ; le reste est en CSS
// (css/etincelle.css, « Étape 4 »). Web Animations API, sans bibliothèque. Rien ne bloque un toucher : l'étincelle ne
// reçoit aucun pointeur et s'efface seule.

const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// +XP : une petite étincelle file du gain vers le score, qui pulse une fois (500 ms en tout). Pas en mouvement réduit.
export function etincelleXP(section) {
  const gain = section?.querySelector('.verdict .gain');
  const score = document.querySelector('#vue .session-score');
  if (!gain || !score || reduit()) return;
  const a = gain.getBoundingClientRect(), b = score.getBoundingClientRect();
  const x = a.left + 12, y = a.top + a.height / 2;
  const e = document.createElement('span');
  e.className = 'etincelle-xp';
  e.setAttribute('aria-hidden', 'true');
  e.style.left = `${x}px`; e.style.top = `${y}px`;
  document.body.append(e);
  const vol = e.animate([
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: `translate(calc(${b.left + b.width / 2 - x}px - 50%), calc(${b.top + b.height / 2 - y}px - 50%)) scale(.5)`, opacity: .8 }
  ], { duration: 320, easing: 'ease-out' });
  vol.onfinish = vol.oncancel = () => e.remove();
  score.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)', color: 'var(--etincelle-texte)' }, { transform: 'scale(1)' }],
    { duration: 180, delay: 320, easing: 'ease-out' });
}
