// Écran « Crédits » (#/credits, depuis le Carnet) : l'auteur, la licence, la source et la retouche de chaque photo du
// matériel (js/photos.js). Les licences CC BY-SA exigent ces mentions, et le partage de la version retouchée sous la
// même licence.
import { PHOTOS, lienLicence } from './photos.js';
import { frontispice } from './mise-en-page.js';
import { esc } from './util.js';

export function renderCredits({ vue, definirTitre }) {
  definirTitre('Crédits');
  const photos = Object.values(PHOTOS).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Carnet', titre: 'Crédits', italique: 'des photos' })}
    <p class="chapo">Les photos du matériel viennent de Wikimedia Commons, sous licence libre. Les dessins et les symboles
      sont faits pour l'app.</p>
    <ul class="liste-credits">
      ${photos.map(p => {
        const lien = lienLicence(p.licence);
        return `<li class="credit">
          <img src="${esc(p.src)}" alt="" width="800" height="500" loading="lazy">
          <div>
            <p class="credit-nom">${esc(p.nom)}</p>
            <p class="petit">Photo : ${esc(p.auteur)} · ${lien ? `<a href="${esc(lien)}" target="_blank" rel="noopener">${esc(p.licence)}</a>` : esc(p.licence)}
              · <a href="${esc(p.source)}" target="_blank" rel="noopener">page Wikimedia Commons</a></p>
            <p class="petit discret">${esc(p.retouche)}</p>
          </div>
        </li>`;
      }).join('')}
    </ul>`;
}
