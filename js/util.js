// Petits utilitaires partagés.

// Échappe un texte avant de l'injecter dans du HTML (innerHTML).
// Annonce brève au lecteur d'écran, dans une zone à part (#annonce) : l'écran qui se redessine n'est plus relu en entier.
export function annoncer(texte) {
  const zone = typeof document !== 'undefined' && document.getElementById('annonce');
  if (!zone) return;
  zone.textContent = '';
  setTimeout(() => { zone.textContent = texte; }, 60);
}

// Raccourcis clavier des choix : A, B, C, D touchent le choix affiché sous cette lettre (quiz, cas, examen, test).
export function brancherRaccourcisChoix() {
  document.addEventListener('keydown', ev => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.key.length !== 1 || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
    if (document.getElementById('sas') || document.querySelector('.bulle-lexique:not([hidden])')) return;
    const i = 'abcd'.indexOf(ev.key.toLowerCase());
    const bouton = i >= 0 ? document.querySelectorAll('#vue .choix-btn')[i] : null;
    if (bouton && !bouton.disabled && bouton.getClientRects().length) { ev.preventDefault(); bouton.click(); }   // caché (exemple guidé) : rien
  });
}

// Après une réponse, le verdict reçoit le focus (clavier, lecteur d'écran) et il est annoncé : on ne repart plus du haut.
// Observe tout le document : l'écran (#vue) est remplacé à chaque navigation.
export function suivreVerdicts(surVerdict = null) {
  const vus = new WeakSet();
  new MutationObserver(() => {
    const verdict = document.querySelector('#vue .explication .verdict');
    if (!verdict || vus.has(verdict)) return;
    vus.add(verdict);
    verdict.tabIndex = -1;
    verdict.focus({ preventScroll: true });
    const section = verdict.closest('.explication');
    surVerdict?.(section);
    annoncer([verdict, section.querySelector('.attendu')].filter(Boolean).map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' '));
  }).observe(document.body, { childList: true, subtree: true });
}

export function esc(texte) {
  return String(texte ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function plurielS(n, mot) {
  return `${n} ${mot}${n > 1 ? 's' : ''}`;
}
