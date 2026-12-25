// Filet de sécurité : plus jamais d'écran vide. Script classique, chargé AVANT app.js et sans aucun import, parce qu'il
// doit marcher quand l'app ne démarre pas : l'app est faite de près de 90 fichiers JS, et il suffit qu'un seul n'arrive pas pour
// qu'aucun ne s'exécute. Vu hors connexion ET en ligne : le navigateur abandonne parfois un fichier au démarrage
// (net::ERR_ABORTED), alors qu'il est dans le cache.
//   1. L'app ne démarre pas (fichier perdu, versions mélangées) : elle est relancée toute seule, une fois.
//   2. Si ça ne suffit pas, ou si un écran reste vide : un message clair, « Réessayer » et « Retour à l'accueil ».
//   3. Chaque erreur technique est notée sur le téléphone, pour « Mon bilan de test » (bilan-ecran.js). Rien n'est envoyé.
// La progression n'est jamais touchée : seule exception à « storage.js est le seul accès à localStorage », sur une clé à part.
// app.js s'en sert aussi (globalThis.secours) quand un écran échoue ou met trop de temps.
(() => {
  const CLE = 'elec-learning:erreurs', MAX = 10, DELAI = 10000;   // clé effacée aussi par « Tout effacer » (storage.js)
  const RELANCE = 'elec-learning:relance';   // posée par la relance automatique, effacée quand l'app s'ouvre : une seule, jamais en boucle

  const lire = () => {
    try { const l = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(l) ? l.filter(e => typeof e?.quoi === 'string' && Number.isFinite(e.t)) : []; }
    catch { return []; }
  };
  // { t : date, quoi, ecran, n : nombre de fois de suite }. Les adresses perdent leur début : il ne reste que le nom du fichier.
  const noter = quoi => {
    const texte = String(quoi?.message || quoi || 'erreur inconnue').replaceAll(new URL('.', location.href).href, '').slice(0, 160);
    const ecran = (location.hash.slice(2) || 'entrainement').slice(0, 80);
    const liste = lire(), memes = liste[0]?.quoi === texte && liste[0].ecran === ecran;
    const suite = [{ t: Date.now(), quoi: texte, ecran, n: memes ? (liste[0].n ?? 1) + 1 : 1 }, ...liste.slice(memes ? 1 : 0)].slice(0, MAX);
    try { localStorage.setItem(CLE, JSON.stringify(suite)); } catch { /* stockage plein ou bloqué : l'erreur n'est pas gardée */ }
  };

  // Quelque chose à l'écran : le contenu de #vue, ou le choix du profil au premier lancement (#sas).
  const affiche = () => { const v = document.querySelector('#vue'); return !!document.querySelector('#sas') || !!v && (!!v.textContent.trim() || !!v.querySelector('img, svg')); };
  // Recharger sans réseau, quand l'app n'est pas encore installée hors connexion, donnerait la page d'erreur du navigateur.
  const rechargeable = () => navigator.onLine || !!navigator.serviceWorker?.controller;
  const enPanne = () => !affiche() || !!document.querySelector('.ecran-secours');
  async function relancer(accueil) {
    const depart = location.hash;
    // Sans service worker, le cache du navigateur (10 min) peut mélanger deux versions : on redemande chaque fichier.
    if (!navigator.serviceWorker?.controller) {
      const fichiers = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin));
      await Promise.race([Promise.allSettled(fichiers.map(u => fetch(u, { cache: 'reload' }))), new Promise(r => setTimeout(r, 5000))]);
      // L'app a pu s'ouvrir pendant ce temps : recharger ferait perdre la réponse en cours.
      if (!enPanne()) { if (accueil && location.hash === depart) location.hash = '#/entrainement'; return; }
    }
    if (accueil) history.replaceState(history.state, '', '#/entrainement');
    location.reload();
  }

  // attente : aucune erreur vue, l'app se charge peut-être encore (réseau très lent).
  function montrer(zone = document.querySelector('#vue'), attente = false) {
    const local = location.protocol === 'file:';
    zone.innerHTML = `
      <div class="ecran-secours" role="alert"${attente ? ' data-attente' : ''}>
        <header class="frontispice"><p class="surtitre">Oups</p><h2 class="titre-chapitre">${attente ? 'L\'app met du temps à s\'ouvrir.' : 'Cet écran ne s\'est pas chargé.'}</h2></header>
        <p class="secours-texte">${attente ? 'Elle se charge encore, ou le réseau est trop lent. Ta progression est gardée. Tu peux attendre, ou toucher « Réessayer ».' : 'Ta progression est gardée. Touche « Réessayer ».'}</p>
        ${local ? '<p>Le fichier a été ouvert directement. Lance un petit serveur : <code>python3 -m http.server</code>, puis ouvre <code>http://localhost:8000</code>.</p>' : ''}
        <div class="actions">
          <button class="btn principal" type="button" data-secours="reessayer">Réessayer</button>
          <button class="btn" type="button" data-secours="accueil">Retour à l'accueil</button>
        </div>
      </div>`;
    zone.querySelectorAll('[data-secours]').forEach(b => b.addEventListener('click', () => {
      if (!rechargeable()) {
        zone.querySelector('.secours-texte').textContent = 'Pas de réseau, et l\'app n\'est pas encore prête hors connexion. Ta progression est gardée. Retrouve du réseau, puis touche « Réessayer ».';
        return;
      }
      b.disabled = true;
      relancer(b.dataset.secours === 'accueil');
    }));
  }

  // demarrage : l'app n'a pas pu s'ouvrir, rien n'est commencé. On la relance une fois sans rien demander.
  function echec(demarrage) {
    if (affiche() && !document.querySelector('.ecran-secours[data-attente]')) return;   // le message d'attente, lui, laisse la place
    let relancable = false;   // stockage bloqué : pas de relance automatique, elle pourrait tourner en boucle
    try {
      relancable = demarrage && rechargeable() && !sessionStorage.getItem(RELANCE);
      if (relancable) sessionStorage.setItem(RELANCE, '1');
    } catch { relancable = false; }
    if (relancable) relancer(); else montrer();
  }

  let demarree = false;   // vrai dès qu'un premier écran est apparu
  const guet = new MutationObserver(() => { if (!enPanne()) { demarree = true; guet.disconnect(); try { sessionStorage.removeItem(RELANCE); } catch { /* bloqué */ } } });
  guet.observe(document, { childList: true, subtree: true });
  // Après une erreur : le temps que l'écran suivant se dessine, puis le message s'il ne reste rien. Avant le premier écran, une erreur
  // sans gravité ne dit rien : l'app se charge peut-être encore, le délai ci-dessous veille.
  const verifier = () => { if (demarree) setTimeout(() => echec(false), 300); };
  addEventListener('error', ev => {
    const balise = ev.target instanceof Element ? ev.target : null;
    if (balise) {
      noter(`Fichier non chargé : ${balise.src || balise.href || balise.tagName}`);
      if (balise.tagName === 'SCRIPT') echec(true);   // app.js, ou un des fichiers qu'il importe
      return;
    }
    if (/ResizeObserver/.test(ev.message)) return;    // avertissement sans effet du navigateur
    noter(ev.message);
    // Versions mélangées : les fichiers ne s'assemblent pas, ou app.js s'est arrêté avant sa dernière ligne (pret). Rien ne démarrera.
    if (!globalThis.secours.pret && (ev.error instanceof SyntaxError || ev.filename?.startsWith(new URL('js/', location.href).href))) echec(true); else verifier();
  }, true);
  addEventListener('unhandledrejection', ev => { noter(ev.reason); verifier(); });
  // Ni erreur ni écran : un fichier n'arrive jamais. L'app qui finit par démarrer remplace le message. Une fois l'app démarrée, c'est
  // app.js qui surveille chaque écran (DELAI_ECRAN).
  setTimeout(() => { if (!demarree && !affiche()) { noter('L\'app ne s\'est pas ouverte en 10 s'); montrer(undefined, true); } }, DELAI);

  globalThis.secours = { lire, noter, montrer, pret: false };
})();
