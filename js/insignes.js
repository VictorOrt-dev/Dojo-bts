// Insignes à l'écran : l'annonce sobre d'un insigne obtenu, et la vitrine du Carnet.
// Les conditions sont dans badges.js ; décerner et enregistrer, dans recompenses.js (service sans DOM), qui émet
// 'insignes' : brancherAnnoncesInsignes() (appelé au démarrage, app.js) s'y abonne pour annoncer.

import * as stockage from './storage.js';
import { BADGES, badge, serieEnCours, meilleureSerie, badgeConfirme } from './badges.js';
import { joursDeSerie } from './gamification.js';
import { INSIGNES_SENSIBLES, NOTE_INSIGNE } from './simulation.js';
import { ecouter } from './evenements.js';
import { esc } from './util.js';

// Retour haptique bref, seulement après un geste de l'utilisateur (les navigateurs refusent sinon), et coupé avec le
// son (charte, section 8 : « désactivable avec le son »).
export const vibrer = ms => { try { if (navigator.userActivation?.hasBeenActive && stockage.lire().preferences?.son !== false) navigator.vibrate?.(ms); } catch { /* pas de vibreur : sans effet */ } };

// Annonce d'un insigne : l'icône se pose comme un tampon, puis le bandeau s'efface. Jamais bloquant.
function annoncer(b) {
  const el = document.createElement('div');
  el.className = 'insigne-obtenu';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-atomic', 'true');
  // Ordre de lecture : titre, nom, note, séparés par une ponctuation lue mais invisible (sinon les lecteurs d'écran
  // enchaînent « provisoirePremière panne… » sans pause). L'icône est décorative.
  const sep = '<span class="visuellement-cache">. </span>';
  const note = INSIGNES_SENSIBLES.includes(b.id);
  el.innerHTML = `<span class="insigne-obtenu-icone" aria-hidden="true">${b.icone}</span>
    <span class="insigne-obtenu-texte"><span class="insigne-obtenu-surtitre">Insigne obtenu${badgeConfirme(stockage.lire(), b.id) ? '' : ' · provisoire'}</span>${sep}<span class="insigne-obtenu-nom">${esc(b.nom)}</span>${note ? `${sep}<span class="insigne-obtenu-note">${esc(NOTE_INSIGNE)}</span>` : '<span class="visuellement-cache">.</span>'}</span>`;
  document.body.append(el);
  vibrer([20, 40, 30]);
  setTimeout(() => el.classList.add('sortie'), 3000);
  setTimeout(() => el.remove(), 3400);
}

// Insignes décernés (recompenses.js) : annoncés l'un après l'autre, espacés de 3,5 s.
export function brancherAnnoncesInsignes() {
  return ecouter('insignes', ({ ids }) => ids.forEach((id, i) => setTimeout(() => annoncer(badge(id)), i * 3500)));
}

// Petit indicateur de série pour l'accueil (rien tant qu'aucun jour n'est enregistré).
export function indicateurSerie(etat) {
  const n = serieEnCours(joursDeSerie(etat));
  if (!n) return '';
  return `<p class="serie-jours" aria-label="Série en cours : ${n} jour${n > 1 ? 's' : ''} d'entraînement consécutifs"><span class="serie-marques" aria-hidden="true">${'<span></span>'.repeat(Math.min(n, 7))}</span>Série : ${n} jour${n > 1 ? 's' : ''}</p>`;
}

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

// Vitrine « Qualifications & insignes » du Carnet.
export function vitrine(etat) {
  const obtenus = BADGES.filter(b => etat.badges?.[b.id]).length;
  const jours = joursDeSerie(etat);   // jokers compris, comme à l'accueil
  const serie = serieEnCours(jours), meilleure = meilleureSerie(jours);
  return `
    <p class="vitrine-resume"><strong>${obtenus}/${BADGES.length}</strong> insignes · série en cours : <strong>${serie} jour${serie > 1 ? 's' : ''}</strong> · meilleure : ${meilleure} jour${meilleure > 1 ? 's' : ''}</p>
    <ul class="vitrine">
      ${BADGES.map(b => {
        const date = etat.badges?.[b.id];
        const p = b.progression(etat);
        const fiable = badgeConfirme(etat, b.id);
        return `<li class="insigne ${date ? 'obtenu' : 'verrouille'}${date ? (fiable ? ' confirme' : ' provisoire') : ''}" data-badge="${b.id}" data-fiabilite="${date ? (fiable ? 'confirme' : 'provisoire') : ''}">
          <span class="insigne-icone">${b.icone}</span>
          <span class="insigne-nom">${esc(b.nom)}</span>
          <span class="insigne-critere">${esc(b.critere)}</span>
          ${INSIGNES_SENSIBLES.includes(b.id) ? `<span class="insigne-note-simulation">${esc(NOTE_INSIGNE)}</span>` : ''}
          <span class="insigne-etat">${date ? `Obtenu le ${esc(DATE.format(date))}${fiable ? ' · confirmé' : ' · provisoire'}` : `Verrouillé · ${Math.min(p.valeur, p.cible)}/${p.cible}`}</span>
        </li>`;
      }).join('')}
    </ul>`;
}
