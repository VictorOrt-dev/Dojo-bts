// Écran « Mon bilan de test » (#/entrainement/bilan-test, depuis le Carnet) : trois questions à un toucher, un texte libre,
// puis « Copier » ou « Envoyer par message… ». L'aperçu montre mot pour mot ce qui part, et rien ne part tout seul.
// Les réponses restent en mémoire tant que l'app est ouverte ; elles ne sont pas enregistrées.

import * as stockage from './storage.js';
import { QUESTIONS, TEXTE_MAX, decrireAppareil, texteBilan } from './bilan-test.js';
import { esc } from './util.js';

const ressenti = {};
// « Tout effacer » (plus de profil) : ces réponses aussi.
addEventListener('hashchange', () => { if (!stockage.lire().profil) for (const k of Object.keys(ressenti)) delete ressenti[k]; });

// Le cache hors connexion porte le numéro de la version (sw.js). S'il y en a deux, le premier créé est en service, l'autre attend.
async function versionApp() {
  const [enService, prete] = (await globalThis.caches?.keys().catch(() => []) ?? []).filter(c => c.startsWith('elec-learning-')).map(c => c.slice('elec-learning-'.length, 'elec-learning-'.length + 7));
  return !enService ? 'inconnue (pas encore disponible hors connexion)' : prete ? `${enService} (mise à jour ${prete} prête)` : enService;
}

export async function renderBilanTest({ vue, definirTitre }) {
  definirTitre('Bilan de test');
  const fixe = {
    version: await versionApp(), appareil: decrireAppareil(navigator.userAgent, { doigts: navigator.maxTouchPoints }),
    installee: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    etat: stockage.lire(), doutes: stockage.lireDoutes().liste, erreurs: globalThis.secours?.lire() ?? []
  };
  const texte = () => texteBilan({ ...fixe, ressenti });

  vue.innerHTML = `
    <div class="bilan-test">
      <h2 class="titre-ecran">Mon bilan de test</h2>
      <p>Dis ce que tu as pensé de l'app. Tu copies ce bilan, puis tu le colles dans un message à la personne qui t'a invité à tester.</p>
      ${QUESTIONS.map(q => `<p class="reglage-titre" id="bt-${q.id}">${esc(q.titre)}</p>
      <div class="selecteur trois" role="group" aria-labelledby="bt-${q.id}" data-question="${q.id}">
        ${q.reponses.map(r => `<button type="button" aria-pressed="${ressenti[q.id] === r}">${esc(r)}</button>`).join('')}
      </div>`).join('')}
      <label class="reglage-titre" for="bt-texte">Ce qui t'a bloqué, ou plu <span class="discret">(facultatif)</span></label>
      <textarea id="bt-texte" rows="3" maxlength="${TEXTE_MAX}" aria-describedby="bt-prive">${esc(ressenti.texte ?? '')}</textarea>
      <p class="discret petit" id="bt-prive">N'écris ni nom, ni numéro, ni adresse.</p>
      <p class="donnees-locales"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Rien ne part tout seul. Aucun nom, aucun compte. Marche sans réseau.</span></p>
      <div class="actions">
        <button type="button" class="btn principal" id="bt-copier">Copier mon bilan de test</button>
        ${navigator.share ? '<button type="button" class="btn" id="bt-envoyer">Envoyer par message…</button>' : ''}
      </div>
      <p class="bilan-test-etat" id="bt-etat" role="status"></p>
      <h3 class="reglage-titre" id="bt-apercu">Ce qui sera copié, mot pour mot</h3>
      <pre class="bilan-test-texte" aria-labelledby="bt-apercu"></pre>
    </div>`;

  const copier = vue.querySelector('#bt-copier'), etat = vue.querySelector('#bt-etat'), apercu = vue.querySelector('pre');
  // Une réponse changée après la copie : le bouton redevient « Copier », l'ancien bilan n'est plus le bon.
  const rafraichir = () => { apercu.textContent = texte(); copier.textContent = 'Copier mon bilan de test'; etat.textContent = ''; };
  rafraichir();

  vue.querySelectorAll('[data-question] button').forEach(b => b.addEventListener('click', () => {
    ressenti[b.parentElement.dataset.question] = b.textContent;
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    rafraichir();
  }));
  vue.querySelector('#bt-texte').addEventListener('input', ev => { ressenti.texte = ev.currentTarget.value; rafraichir(); });
  copier.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(texte());
      copier.textContent = 'Copié';
      etat.textContent = 'Bilan copié. Ouvre ta messagerie et colle-le.';
    } catch {
      // Presse-papiers refusé : l'aperçu est sélectionné, pour une copie à la main.
      getSelection().selectAllChildren(apercu);
      etat.textContent = 'Copie impossible ici. Le texte ci-dessous est sélectionné : copie-le à la main.';
    }
  });
  vue.querySelector('#bt-envoyer')?.addEventListener('click', async () => {
    try { await navigator.share({ text: texte() }); }
    catch (err) { if (err.name !== 'AbortError') etat.textContent = 'Envoi impossible ici : copie ton bilan, puis colle-le dans un message.'; }
  });
}
