// Service worker d'Elec learning : l'app s'ouvre instantanément, même en sous-sol ou en zone blanche.
//
// EN PRODUCTION (VERSION injectée par le déploiement, .github/workflows/test.yml) : « cache d'abord ».
//   - Chaque fichier de l'app est servi depuis le cache local, sans attendre le réseau : ouverture immédiate,
//     même quand le réseau répond mal (barres affichées, réseau inutilisable).
//   - Chaque mise en ligne change VERSION, donc le contenu de sw.js : le navigateur installe la nouvelle version
//     EN ARRIÈRE-PLAN, télécharge TOUS les fichiers d'un bloc dans un cache neuf (cache.addAll : tout ou rien),
//     puis attend. Jamais de mélange d'anciens et de nouveaux fichiers.
//   - La nouvelle version prend la main quand l'utilisateur touche « Recharger » sur le bandeau de mise à jour
//     (js/mise-a-jour.js), ou d'elle-même au prochain lancement à froid de l'app.
// EN DÉVELOPPEMENT (VERSION = 'dev', serveur local) : « réseau d'abord », pour voir ses modifications aussitôt ;
//   la copie en cache ne sert que si le réseau ne répond pas en 3 s.
//
// Ajouter un fichier à l'app = l'ajouter aussi dans FICHIERS (les tests automatiques le vérifient).

const VERSION = 'dev';
const CACHE = `elec-learning-${VERSION}`;
const PRODUCTION = VERSION !== 'dev';
const DELAI_RESEAU = 3000; // ms, développement seulement

const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'css/etincelle.css',
  'js/app.js',
  'js/atelier.js',
  'js/charte.js',
  'js/banc.js',
  'js/tutoriel-banc.js',
  'js/bienvenue.js',
  'js/bilan-ecran.js',
  'js/bilan-test.js',
  'js/calcul.js',
  'js/circuit.js',
  'js/difficulte.js',
  'js/domaines.js',
  'js/entrainement.js',
  'js/fete-module.js',
  'js/hasard.js',
  'js/mise-a-jour.js',
  'js/mise-en-page.js',
  'js/panne.js',
  'js/parcours.js',
  'js/positionnement.js',
  'js/profil.js',
  'js/prudentes.js',
  'js/quiz.js',
  'js/sauvegarde.js',
  'js/storage.js',
  'js/theme.js',
  'js/tuteur.js',
  'js/normes.js',
  'js/leitner.js',
  'js/revision-jour.js',
  'js/journal.js',
  'js/journal-ecran.js',
  'js/refaire.js',
  'js/revision.js',
  'js/isolement.js',
  'js/examen.js',
  'js/lexique.js',
  'js/rappel-sauvegarde.js',
  'js/conseil-install.js',
  'js/couleurs.js',
  'js/socle.js',
  'js/reprise.js',
  'js/banc-profils.js',
  'js/memos.js',
  'js/guidage.js',
  'js/badges.js',
  'js/insignes.js',
  'js/util.js',
  'js/xp.js',
  'js/statuts.js',
  'js/doutes.js',
  'js/depannage.js',
  'js/variateur.js',
  'js/variateur-ecran.js',
  'js/automate.js',
  'js/automate-ecran.js',
  'js/symboles.js',
  'js/schemas.js',
  'js/logique.js',
  'data/logique-batiment.json',
  'data/logique-industrie.json',
  'data/logique-automate.json',
  'js/depannage-ecran.js',
  'js/doutes-ecran.js',
  'js/blocs.js',
  'js/simulation.js',
  'js/instantane.js',
  'js/donnees.js',
  'js/evenements.js',
  'js/recompenses.js',
  'js/partage.js',
  'js/alertes-stockage.js',
  'js/dimensions.js',
  'js/secours.js',
  'js/securite.js',
  'js/reussites.js',
  'js/schema.js',
  'js/logique-ecran.js',
  'js/logique-donnees.js',
  'js/schema-donnees.js',
  'js/banc-logement.js',
  'js/modules-donnees.js',
  'js/mouvement.js',
  'js/photos.js',
  'js/credits.js',
  'js/ajouts-modules.js',
  'js/progression.js',
  'js/contenu.js',
  'js/carte.js',
  'js/gamification.js',
  'js/sons.js',
  'js/celebration.js',
  'js/seuils.js',
  'js/catalogue.js',
  'js/validation.js',
  'data/banc-depart-moteur.json',
  'data/pannes.json',
  'data/schemas-batiment.json',
  'data/schemas-industrie.json',
  'data/isolement.json',
  'data/depannage.json',
  'data/banc-eclairage.json',
  'data/banc-etoile-triangle.json',
  'data/banc-tableau-logement.json',
  'data/statuts.json',
  'data/memos.json',
  'data/reconnaissance.json',
  'img/icones/check.svg',
  'img/icones/triangle-alert.svg',
  'img/icones/x.svg',
  'img/icones/zap.svg',
  'fonts/archivo-latin-400-normal.woff2',
  'fonts/archivo-latin-500-normal.woff2',
  'fonts/archivo-latin-700-normal.woff2',
  'fonts/archivo-latin-800-normal.woff2',
  'fonts/inter-latin-400-normal.woff2',
  'fonts/inter-latin-500-normal.woff2',
  'fonts/inter-latin-600-normal.woff2',
  'fonts/inter-latin-700-normal.woff2',
  'fonts/space-grotesk-latin-600-normal.woff2',
  'fonts/space-grotesk-latin-700-normal.woff2',
  'fonts/jetbrains-mono-greek-500-normal.woff2',
  'fonts/jetbrains-mono-greek-700-normal.woff2',
  'fonts/jetbrains-mono-latin-500-normal.woff2',
  'fonts/jetbrains-mono-latin-700-normal.woff2',
  'img/banc/depart-moteur.svg',
  'img/banc/eclairage.svg',
  'img/banc/etoile-triangle.svg',
  'img/icon-180.png',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon.svg',
  'img/reco/mat-arret-urgence.svg',
  'img/reco/mat-borne-irve.svg',
  'img/reco/mat-driver-led.svg',
  'img/reco/mat-panneau-pv.svg',
  'img/reco/mat-variateur.svg',
  'img/reco/mat-contacteur.svg',
  'img/reco/mat-disjoncteur-modulaire.svg',
  'img/reco/mat-disjoncteur-moteur.svg',
  'img/reco/mat-relais-thermique.svg',
  'img/reco/sym-bobine.svg',
  'img/reco/sym-alim-dc.svg',
  'img/reco/sym-bp-nf.svg',
  'img/reco/sym-bp-no.svg',
  'img/reco/sym-contact-nf.svg',
  'img/reco/sym-contact-no.svg',
  'img/reco/sym-differentiel.svg',
  'img/reco/sym-diode.svg',
  'img/reco/sym-disjoncteur.svg',
  'img/reco/sym-fusible.svg',
  'img/reco/sym-moteur.svg',
  'img/reco/sym-sectionneur-terre.svg',
  'img/reco/sym-sectionneur.svg',
  'img/reco/sym-terre-protection.svg',
  'img/reco/sym-thermique.svg',
  'img/reco/sym-transfo.svg',
  'img/reco/sym-voyant.svg',
  'img/reco/mat-multimetre.svg',
  'img/reco/mat-vat.svg',
  'img/reco/mat-alim-24v.svg',
  'img/reco/mat-borne-terre.svg',
  'img/reco/mat-bp-arret.svg',
  'img/reco/mat-bp-marche.svg',
  'img/reco/mat-diode.svg',
  'img/reco/mat-fusible.svg',
  'img/reco/mat-lampe.svg',
  'img/reco/mat-moteur.svg',
  'img/reco/mat-relais.svg',
  'img/reco/mat-sectionneur.svg',
  'img/reco/mat-temporisateur.svg',
  'img/reco/mat-transfo-commande.svg',
  'img/reco/mat-voyant.svg',
  'img/photos/arret-urgence.webp',
  'img/photos/borne-irve.webp',
  'img/photos/contacteur.webp',
  'img/photos/differentiel.webp',
  'img/photos/disjoncteur-modulaire.webp',
  'img/photos/lampe.webp',
  'img/photos/prise.webp',
  'img/reco/sym-arret-urgence.svg',
  'img/reco/sym-contacteur-poles.svg',
  'img/reco/sym-detecteur-inductif.svg',
  'img/reco/sym-disjoncteur-moteur.svg',
  'img/reco/sym-interrupteur.svg',
  'img/reco/sym-prise.svg',
  'img/reco/sym-temporisateur.svg',
  'img/reco/sym-variateur.svg',
  'img/banc/tableau-logement.svg',
  'img/reco/mat-differentiel.svg',
  'img/reco/mat-prise.svg',
  'img/reco/mat-interrupteur.svg',
  'img/reco/mat-telerupteur.svg',
  'img/reco/mat-cadenas.svg',
  'img/reco/mat-conducteurs.svg',
  'img/reco/mat-capteur.svg',
  'img/reco/sym-renvoi.svg',
  'img/reco/mat-megohmmetre.svg'
];

self.addEventListener('install', ev => {
  // cache: 'reload' : ne pas reprendre une copie périmée du cache HTTP du navigateur.
  // Si un seul fichier manque, l'installation échoue et l'ancienne version reste en service.
  ev.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => { if (!PRODUCTION) return self.skipWaiting(); })
  );
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(cles => Promise.all(cles.filter(c => c.startsWith('elec-learning') && c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Le bandeau « Nouvelle version prête » demande d'activer la version en attente.
self.addEventListener('message', ev => {
  if (ev.data === 'activer') self.skipWaiting();
});

self.addEventListener('fetch', ev => {
  const requete = ev.request;
  if (requete.method !== 'GET' || new URL(requete.url).origin !== location.origin) return;
  ev.respondWith(PRODUCTION ? cacheDabord(requete) : reseauDabord(requete));
});

async function cacheDabord(requete) {
  const cache = await caches.open(CACHE);
  // ignoreSearch : css/style.css?v=7 retrouve css/style.css ; une navigation retrouve la page de l'app.
  const copie = await cache.match(requete, { ignoreSearch: true })
    ?? (requete.mode === 'navigate' ? await cache.match('./') : undefined);
  if (copie) return copie;
  // Hors de l'app (fichier non listé) : réseau, gardé en cache pour la prochaine fois.
  const reponse = await fetch(requete);
  if (reponse.ok) cache.put(requete, reponse.clone());
  return reponse;
}

async function reseauDabord(requete) {
  const cache = await caches.open(CACHE);
  const reseau = fetch(requete).then(reponse => {
    if (reponse.ok) cache.put(requete, reponse.clone());
    return reponse;
  });
  try {
    return await Promise.race([
      reseau,
      new Promise((_, refus) => setTimeout(() => refus(new Error('réseau trop lent')), DELAI_RESEAU))
    ]);
  } catch {
    const copie = await cache.match(requete, { ignoreSearch: true });
    if (copie) {
      reseau.catch(() => {}); // la réponse réseau, si elle finit par arriver, met juste le cache à jour
      return copie;
    }
    return reseau; // rien en cache : on attend le réseau (ou son erreur)
  }
}
