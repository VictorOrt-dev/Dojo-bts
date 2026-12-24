// Mouvement de la charte « Étincelle » (docs/charte-style.md, section 7) qui demande du JavaScript ; le reste est en CSS
// (css/etincelle.css, « Étape 4 »). Web Animations API, sans bibliothèque. Rien ne bloque un toucher : l'étincelle ne
// reçoit aucun pointeur et s'efface seule.

const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// +XP : une petite étincelle file du gain vers le score, qui pulse une fois (500 ms en tout). Pas en mouvement réduit.
export function etincelleXP(section) {
  const gain = section?.querySelector('.verdict .gain');
  const score = document.querySelector('#vue .session-score');
  if (!/^\s*\+/.test(gain?.textContent ?? '') || !score || reduit()) return;   // un gain d'XP (« +10 XP »), jamais « Alerte sécurité »
  const a = gain.getBoundingClientRect(), b = score.getBoundingClientRect();
  // Sur téléphone, la correction défile en vue : le gain peut être encore sous le bord, le score déjà sous la barre du
  // haut. Le trajet reste dans la zone visible, entre la barre du haut et les onglets ; il monte vers le score.
  const haut = (document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0) + 8;
  const bas = (document.querySelector('.tabbar')?.getBoundingClientRect().top || innerHeight) - 12;
  const borne = v => Math.min(Math.max(v, haut), bas);
  const x = a.left + 12, y = borne(a.top + a.height / 2);
  const cx = b.left + b.width / 2, cy = borne(b.top + b.height / 2);
  const e = document.createElement('span');
  e.className = 'etincelle-xp';
  e.setAttribute('aria-hidden', 'true');
  e.style.left = `${x}px`; e.style.top = `${y}px`;
  document.body.append(e);
  const vol = e.animate([
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: `translate(calc(${cx - x}px - 50%), calc(${cy - y}px - 50%)) scale(.5)`, opacity: .8 }
  ], { duration: 320, easing: 'ease-out' });
  vol.onfinish = vol.oncancel = () => e.remove();
  score.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)', color: 'var(--etincelle-texte)' }, { transform: 'scale(1)' }],
    { duration: 180, delay: 320, easing: 'ease-out' });
}
