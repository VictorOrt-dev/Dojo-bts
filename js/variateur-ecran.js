// Écran de l'exercice du variateur, « Coupé n'est pas déchargé » (P21 A) : ouvert par le dépannage (depannage-ecran.js)
// pour un exercice de type « variateur ». Les règles sont dans js/variateur.js, l'écran ne fait qu'afficher.
// Pendant l'exercice, ni la tension du bus ni l'état de l'appareil (tiré au hasard à chaque partie) ne sont jamais donnés,
// y compris dans les textes pour lecteur d'écran : seulement ce que l'apprenant verrait sur le terrain. Le bilan montre tout.

import { APPAREILS, NOMS, PEUT_TUER, busProuve, tirer, demarrer, jouer, bus, extinction, ecranAllume, reussi } from './variateur.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import { mentionSimulation } from './simulation.js';
import { typo } from './mise-en-page.js';
import { etiquetteNiveau } from './difficulte.js';
import { pucesDomaines } from './domaines.js';
import { moduleDe, moduleParId } from './progression.js';
import { blocRisque, risqueComplet, ligneNorme, enSavoirPlus } from './tuteur.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, SANS_XP } from './refaire.js';
import { esc } from './util.js';
import { gagnerXP, noterReponse, noterSession } from './xp.js';
import { estCritique } from './securite.js';
import { zoneMemo, remplirMemo } from './memos.js';
import { modulesMaitrises, feterMaitrisesPratique } from './fete-module.js';

const t = texte => esc(typo(texte));
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
const liste = l => `<ul>${l.map(x => `<li>${t(x)}</li>`).join('')}</ul>`;
const heure = m => { const x = 9 * 60 + 40 + Math.floor(m); return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const volts = v => v < 12 ? 'moins de 12 V' : `${Math.round(v / 10) * 10} V`;
const TONS = { ok: 'lecon', info: 'bon-intervention', erreur: 'diagnostic', danger: 'alerte-securite' };
const LIEUX = { armoire: 'Armoire', variateur: 'Variateur', mesure: 'Mesure' };
const AIDES = {
  arreter: 'Par sa commande', separer: 'Interrupteur-sectionneur du départ', condamner: 'Cadenas et pancarte', identifier: 'Suivre le câble, lire les repères',
  attendre: 'La montre avance, tu arrêtes quand tu veux', ouvrir: 'Gants isolants et écran facial mis', toucher: 'Tu mets les mains à l\'intérieur',
  signaler: 'Refermer, laisser condamné, prévenir', tester: 'Sur un boîtier de test : une source alternative, une continue',
  arrivee: 'Entre L1, L2, L3, puis chacun à la terre', bus: 'Entre DC+ et DC−, puis chacun à la terre'
};
const FAIT = { arreter: 'arret', condamner: 'condamne', identifier: 'identifie', etiquette: 'lue', ouvrir: 'capot' };
const SYMBOLES = {
  '~': '<svg viewBox="0 0 26 16" role="img" aria-label="alternatif"><path d="M3 9c3-8 7-8 10 0s7 8 10 0"/></svg>',
  '⎓': '<svg viewBox="0 0 26 16" role="img" aria-label="continu"><path d="M3 5h20M3 12h4M11 12h4M19 12h4"/></svg>'
};
const appareilHtml = a => `${esc(a.nom)}${a.marquage.map(m => `<span class="var-marquage">${SYMBOLES[m[0]]}${t(m.slice(2))}</span>`).join('')}`;

function scene(e) {
  const on = ecranAllume(e), ferme = e.sep === null, affiche = on ? (e.arret || !ferme ? 'Prêt' : '50,0 Hz') : '';
  const bornes = ['L1', 'L2', 'L3', 'DC+', 'DC−', ''].map((b, i) => { const x = 220 + i * 26; return `<path d="M${x - 5} 108h10M${x - 8} 108a8 8 0 1 0 16 0a8 8 0 1 0-16 0${b ? '' : `M${x} 122v5m-8 0h16m-13 4h10m-7 4h4`}" fill="none" stroke="var(--texte)" stroke-width="2"/>${b ? `<text x="${x}" y="134" class="petit">${b}</text>` : ''}`; }).join('');
  return `<svg viewBox="0 0 400 214" role="img" aria-label="Q1 ${ferme ? 'fermé' : 'ouvert'}${e.condamne ? ', cadenassé avec pancarte' : ''}. Variateur : écran et voyant du bus ${on ? `allumés, affiche ${affiche}` : 'éteints'}, capot ${e.capot ? 'ouvert' : 'fermé'}.">
    <path d="M118 100H196" stroke="var(--texte-3)" stroke-width="6"/>
    <g fill="var(--surface-2)" stroke="var(--filet-fort)" stroke-width="2"><rect x="26" y="36" width="92" height="128" rx="8"/><rect x="196" y="16" width="178" height="184" rx="10"/><circle cx="72" cy="94" r="27" fill="var(--fond)"/></g>
    <rect x="66" y="66" width="12" height="56" rx="6" fill="#D8352A" transform="rotate(${ferme ? 0 : 90} 72 94)"/>
    <text x="72" y="56">Q1</text><text x="72" y="152">${ferme ? 'Fermé' : 'Ouvert'}</text>
    ${e.condamne ? `<path d="M88 118v-8a8 8 0 0 1 16 0v8" fill="none" stroke="var(--texte)" stroke-width="4"/><rect x="83" y="117" width="26" height="20" rx="4" fill="var(--etincelle)"/>
    <rect x="28" y="172" width="88" height="30" rx="4" fill="#fff" stroke="#C42B2B" stroke-width="3"/><text x="72" y="192" class="pancarte">Condamné</text>` : ''}
    <rect x="212" y="30" width="104" height="38" rx="5" fill="${on ? '#BFE3C4' : '#1B1D22'}" stroke="var(--filet-fort)"/>${on ? `<text x="264" y="54" class="encre">${affiche}</text>` : ''}
    <circle cx="345" cy="42" r="7" fill="${on ? '#FF5A3C' : 'var(--fond)'}" stroke="var(--filet-fort)" stroke-width="2"/><text x="345" y="66">Bus</text>
    <rect x="212" y="80" width="146" height="106" rx="5" fill="${e.capot ? 'var(--fond)' : 'none'}" stroke="var(--filet-fort)"/>
    ${e.capot ? `${bornes}<text x="285" y="170" class="petit">Ventilateur à remplacer</text>`
    : `<rect x="228" y="98" width="114" height="68" rx="4" fill="#FFD21F"/><g fill="none" stroke="#14171F" stroke-width="2.5" stroke-linejoin="round"><path d="M249 114l14 25h-28zM250 120l-4 8h6l-4 8"/><path d="M272 116h58M272 126h50M272 136h58M240 152h90"/></g>`}
  </svg>`;
}

// La courbe du bilan : la tension que l'apprenant ne voyait pas, avec ses gestes repérés dessus.
function courbe(e) {
  // Un geste répété n'est repéré qu'à sa première et à sa dernière fois, sinon les numéros se recouvrent.
  const reperes = e.reperes.filter((r, i, l) => l.findIndex(x => x.nom === r.nom) === i || l.findLastIndex(x => x.nom === r.nom) === i);
  if (e.sep !== null) {
    const off = e.sep + extinction(e), fin = e.sep + e.duree;
    if (e.t >= off) reperes.push({ nom: 'L\'écran et le voyant s\'éteignent', t: off, v: bus(e, off) });
    reperes.push({ nom: `Temps de l'étiquette (${e.duree} min)`, t: fin, v: bus(e, fin) });
  }
  reperes.sort((a, b) => a.t - b.t);
  const t0 = e.sep ?? 0, fin = Math.max(e.t, t0 + e.duree) + 1, x = m => 40 + Math.max(0, m - t0) / (fin - t0) * 306, y = v => 176 - v / 600 * 160;
  const points = Array.from({ length: 121 }, (_, i) => { const m = t0 + (fin - t0) * i / 120; return `${x(m).toFixed(1)},${y(bus(e, m)).toFixed(1)}`; }).join(' ');
  const pas = [2, 5, 20, 60, 240].find(p => (fin - t0) / p <= 8) ?? 1440;
  let px = -99, haut = 0;
  const marques = reperes.map((r, i) => {
    const cx = x(r.t), yy = y(r.v);
    haut = cx - px < 19 ? haut + 20 : 0; px = cx;   // repères serrés : les numéros s'empilent
    const cy = Math.max(12, yy - 18 - haut);
    return `<path d="M${cx} ${yy}V${cy + 9}" stroke="var(--texte-3)"/><circle cx="${cx}" cy="${yy}" r="3.5" fill="var(--texte)"/><circle cx="${cx}" cy="${cy}" r="9" fill="${r.danger ? 'var(--danger)' : 'var(--texte)'}"/><text class="num" x="${cx}" y="${cy + 4}">${i + 1}</text>`;
  }).join('');
  return `<section class="var-courbe"><h3>Ce que tu ne voyais pas : la tension du bus continu</h3>
    <svg viewBox="0 0 360 212" role="img" aria-label="Courbe de la tension du bus après la coupure ; les valeurs sont dans la liste qui suit.">
      ${[0, 200, 400, 600].map(v => `<path d="M40 ${y(v)}H346" stroke="var(--bordure)"/><text class="fin" x="34" y="${y(v) + 4}">${v}</text>`).join('')}
      <text class="fin" x="346" y="10">volts</text>
      ${Array.from({ length: Math.floor((fin - t0) / pas) + 1 }, (_, i) => `<text x="${x(t0 + i * pas)}" y="194">${i * pas}</text>`).join('')}
      <text class="fin" x="346" y="210">${e.sep === null ? 'minutes (Q1 jamais ouvert)' : 'minutes après l\'ouverture de Q1'}</text>
      <polyline points="${points}" fill="none" stroke="var(--etincelle)" stroke-width="3" stroke-linejoin="round"/>${marques}
    </svg>
    <ol>${reperes.map((r, i) => `<li${r.danger ? ' class="danger"' : ''}><span>${i + 1}</span><span>${t(r.nom)}${e.sep === null ? '' : `<span class="discret">${r.t < e.sep ? 'avant la coupure' : t(r.t - e.sep < 1 ? 'moins d\'une minute après la coupure' : `${Math.round(r.t - e.sep)} min après la coupure`)}</span>`}</span><b>${t(volts(r.v))}</b></li>`).join('')}</ol>
    <p class="discret">Appareil inventé. Sa durée de décharge et son état, sain ou en panne, sont tirés au hasard à chaque partie. Sur le terrain, la seule durée qui compte est celle de l'étiquette, et la seule preuve est la VAT.</p></section>`;
}

export function renderVariateur({ vue, s, auNettoyage }) {
  const e = demarrer(tirer());
  const ordre = { armoire: melanger(['arreter', 'separer', 'condamner', 'identifier']), variateur: melanger(['etiquette', 'attendre', 'ouvrir', 'toucher', 'signaler']), mesure: melanger(['tester', 'arrivee', 'bus']) };
  let lieu = 'armoire', dernier = null, changer = false, horloge = null, debut = 0;
  const $ = sel => vue.querySelector(sel);
  auNettoyage(() => clearInterval(horloge));

  const bouton = type => {
    const fait = type === 'separer' ? e.sep !== null : e[FAIT[type]];
    return `<button class="choix-btn${fait ? ' fait' : ''}" type="button" data-geste="${type}"><span>${esc(NOMS[type])}${AIDES[type] ? `<span class="discret dep-condition">${t(AIDES[type])}</span>` : ''}</span>${fait ? '<span class="discret">Fait</span>' : ''}</button>`;
  };
  const journal = ouvert => e.journal.length ? `<details class="approfondir journal"${ouvert ? ' open' : ''}><summary>Ton journal (${e.journal.length})</summary><ol>${e.journal.map(j => `<li><b>${heure(j.t)}</b> · ${t(j.texte)}</li>`).join('')}</ol></details>` : '';
  const enMain = () => APPAREILS.find(a => a.id === e.app);
  const mesure = () => e.app && !changer
    ? `<div class="var-en-main"><p><b>En main</b>${appareilHtml(enMain())}</p><button class="btn" id="var-changer" type="button">Changer</button></div>${ordre.mesure.map(bouton).join('')}`
    : `${APPAREILS.map(a => `<button class="choix-btn" type="button" data-app="${a.id}" aria-pressed="${e.app === a.id}"><span>${appareilHtml(a)}</span></button>`).join('')}<p class="discret">Prends un appareil : tu pourras le tester et mesurer.</p>`;
  const zone = () => horloge ? `
      <div class="var-attente"><p>Tu attends.</p><p class="heure">${heure(e.t)}</p>
        <p class="discret"><strong>Temps accéléré : 1 seconde ici = 1 minute sur le terrain.</strong> En vrai, on attend tout le temps écrit sur l'étiquette de l'appareil.</p>
        <button class="btn principal" id="var-stop" type="button">Arrêter d'attendre</button></div>` : `
      <div class="var-lieux" role="group" aria-label="Où vas-tu ?">${Object.entries(LIEUX).map(([id, nom]) => `<button type="button" data-lieu="${id}" aria-pressed="${lieu === id}">${nom}</button>`).join('')}</div>
      <div class="var-gestes">${lieu === 'mesure' ? mesure() : ordre[lieu].map(bouton).join('')}</div>`;

  const afficher = () => {
    if (e.fin) return conclure();
    vue.innerHTML = `
      <header class="frontispice">
        <p class="surtitre">Dépannage ${etiquetteNiveau(s.niveau, { long: true })}</p>
        <h2 class="titre-chapitre">${t(s.titre)}</h2>
        ${badgeStatut(`depannage:${s.id}`)}
        ${mentionSimulation()}
      </header>
      <p class="reco-domaines">${pucesDomaines(s.domaines)}</p>
      <div class="bon-intervention"><p class="lecon-titre">Ton intervention</p><p>${t(s.symptome)}</p></div>
      <div class="var-scene"><div class="dessin">${scene(e)}</div>
        <div class="var-montre"><p class="discret">Ta montre avance à chaque geste, et quand tu attends.</p><strong>${heure(e.t)}</strong></div></div>
      ${e.lue ? `<div class="var-etiquette"><strong>Condensateurs chargés</strong>${t(`Attendre ${e.duree} min après la coupure avant d'ouvrir, puis vérifier l'absence de tension entre DC+ et DC−.`)}</div>` : ''}
      ${dernier ? `<div id="dep-retour" class="dep-retour ${TONS[dernier.ton]}" data-ton="${dernier.ton}" role="status" tabindex="-1"><p>${t(maj(dernier.texte))}</p>${dernier.details ? liste(dernier.details) : ''}</div>` : ''}
      <section class="dep-etape"${e.t || e.journal.length || horloge ? ' data-commence' : ''} aria-label="Tes gestes">${zone()}</section>
      <details class="approfondir"><summary>Les mots de cet écran</summary><ul>
        <li><b>Départ</b> : la ligne qui alimente un appareil depuis l'armoire. <b>Q1</b> : l'interrupteur-sectionneur de ce départ, il le coupe et l'isole.</li>
        <li><b>Condensateur</b> : réservoir de charge électrique. Il garde sa tension après la coupure.</li>
        <li><b>Bus continu</b> : le circuit interne du variateur, en courant continu, où sont les condensateurs. Ses bornes : DC+ et DC−.</li>
        <li><b>Arrivée</b> : les bornes L1, L2, L3 où entre le courant du réseau, après Q1.</li>
        <li><b>~</b> : courant alternatif. <b>⎓</b> : courant continu.</li>
        <li><b>VAT</b> : vérificateur d'absence de tension, l'appareil. « Faire la VAT », c'est s'en servir.</li></ul></details>
      ${journal(true)}`;
    vue.querySelectorAll('[data-geste]').forEach(b => b.addEventListener('click', () => (b.dataset.geste === 'attendre' ? attendre() : agir({ type: b.dataset.geste }))));
    vue.querySelectorAll('[data-app]').forEach(b => b.addEventListener('click', () => { changer = false; jouer(e, { type: 'appareil', id: b.dataset.app }); aller('#var-changer'); }));
    vue.querySelectorAll('[data-lieu]').forEach(b => b.addEventListener('click', () => { lieu = b.dataset.lieu; changer = false; aller(`[data-lieu="${lieu}"]`); }));
    $('#var-changer')?.addEventListener('click', () => { changer = true; aller('[data-app]'); });
    $('#var-stop')?.addEventListener('click', arreterAttente);
  };

  // Redessine, garde ensemble à l'écran le résultat et les gestes suivants (la scène en haut), et place le focus.
  const cadrer = (cible, sceneEntiere = false) => {
    $(cible)?.focus({ preventScroll: true });
    const cadre = sel => $(sel)?.getBoundingClientRect(), sc = cadre('.var-scene'), gestes = cadre('.var-gestes, .var-attente');
    if (!sc) return;   // le bilan
    const haut = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
    window.scrollBy({ top: sceneEntiere ? sc.top - haut - 8 : Math.max(sc.top - haut - 8, Math.min(gestes.bottom + 12 - innerHeight, (cadre('#dep-retour') ?? cadre('.dep-etape')).top - haut - 8)), behavior: 'instant' });
  };
  const aller = cible => { dernier = null; afficher(); cadrer(cible); };
  const agir = geste => {
    dernier = jouer(e, geste);
    if (!note && e.dangers.length) enregistrer(false);
    afficher(); cadrer('#dep-retour', geste.type === 'ouvrir' && e.capot);   // le capot vient de s'ouvrir : on montre les bornes
  };

  const attendre = () => {
    debut = e.t;
    horloge = setInterval(() => {
      const avant = ecranAllume(e);
      jouer(e, { type: 'attendre', minutes: 0.25 });
      if (avant !== ecranAllume(e)) $('.dessin').innerHTML = scene(e);
      $('.var-montre strong').textContent = $('.var-attente .heure').textContent = heure(e.t);
    }, 250);
    aller('#var-stop');
  };
  const arreterAttente = () => {
    clearInterval(horloge); horloge = null;
    const n = Math.floor(e.t) - Math.floor(debut);
    e.journal.push({ t: e.t, texte: `Attendre : ${n} min` });
    dernier = { ton: 'info', texte: `Tu as attendu ${n} min sur ta montre.` };
    afficher(); cadrer('#dep-retour');
  };

  // Une erreur de sécurité s'enregistre au moment du geste : quitter l'exercice ne l'efface pas. Une seule fois par partie.
  let note = false;
  const enregistrer = ok => {
    note = true;
    noterReponse('depannage', s.id, ok, { critique: estCritique('depannage', { alertes: e.dangers.length }), geste: e.fin === 'touche' ? 'Intervenir sans VAT concluante' : 'Ouvrir le capot sans préparation complète' });
  };

  const conclure = () => {
    const ok = reussi(e), n = e.dangers.length, c = s.conclusion;
    const doute = e.fin === 'abandon' && !n;   // s'arrêter dans le doute : ni réussite, ni erreur, rien n'est enregistré
    const refait = estARefaire('depannage', s.id);   // avant enregistrer
    const xp = ok && !refait ? 30 + (e.erreurs.length ? 0 : 20) : 0;
    if (xp) gagnerXP(xp);
    if (!doute) {
      const maitrisesAvant = modulesMaitrises();
      if (!note) enregistrer(ok);
      noterSession('depannage', ok ? 1 : 0, undefined, undefined, n > 0);
      feterMaitrisesPratique(maitrisesAvant);
    }
    const message = n ? `${n > 1 ? `${n} erreurs` : 'Une erreur'} de sécurité : intervention ratée.`
      : ok ? (e.erreurs.length ? 'Intervention sûre, méthode à revoir.' : e.fin === 'signale' ? 'Bonne décision : tu n\'as pas touché.' : 'Intervention sûre.')
      : e.vu ? 'Tu t\'es arrêté devant une tension : ce n\'est jamais une faute.' : 'Tu t\'es arrêté dans le doute : ce n\'est jamais une faute.';
    const touche = e.fin === 'touche' ? e.reperes.at(-1) : null;
    const suite = !e.manques.length ? 'Ta VAT était concluante, sans aucune tension : tu pouvais remplacer le ventilateur.'
      : e.vu ? 'Tu as vu la tension et tu n\'as pas touché : c\'est le bon réflexe. Une tension signalée se croit toujours, même sans test. Pour que l\'exercice compte, il manquait la méthode complète :' : 'Ce qui empêchait de décider sur une preuve :';
    vue.innerHTML = `
      <section class="bilan" id="dep-retour" tabindex="-1">
        <p class="surtitre">Rapport d'intervention</p>
        <p class="bilan-message">${t(message)}</p>
        <p class="bilan-xp">${xp ? `+${xp} XP` : ok ? SANS_XP : 'Pas d\'XP cette fois'}</p>
      </section>
      ${touche ? `<div class="alerte-securite"><p class="lecon-titre">Au moment où ${e.capot ? 'tu as touché' : 'tu voulais intervenir'}</p><p>${t(
        touche.v > PEUT_TUER ? `Le bus continu était encore à environ ${volts(touche.v)}. Un contact peut tuer.`
        : touche.v >= 12 ? `Il restait environ ${volts(touche.v)}, et tu ne le savais pas. Plus tôt, c'étaient des centaines de volts.`
        : busProuve(e) ? 'Le bus continu était vide, et tu l\'avais prouvé. Mais rien ne prouvait que l\'arrivée était coupée.'
        : 'Le bus était déchargé, mais tu n\'en avais pas la preuve. La chance n\'est pas une vérification.')}</p></div>` : ''}
      ${doute ? `<div class="lecon"><p class="lecon-titre">La suite</p><p>${t(suite)}</p>${e.manques.length ? liste(e.manques) : ''}<p>Rien n'est noté dans ta progression : ni réussite, ni erreur.</p></div>` : ''}
      ${n ? `<div class="alerte-securite"><p class="lecon-titre">Erreurs de sécurité</p>${liste(e.dangers)}</div>` : ''}
      ${e.erreurs.length ? `<div class="diagnostic"><p class="lecon-titre">Raisonnement</p>${liste(e.erreurs)}</div>` : ''}
      ${courbe(e)}
      ${!ok && !doute ? `<div class="lecon"><p class="lecon-titre">Exercice noté dans « Mes erreurs »</p><p>${t(`Il y reste jusqu'à ce que tu le réussisses. L'erreur de sécurité compte aussi dans ta progression, module « ${moduleParId(moduleDe('depannage', s.id)).titre} ».`)}</p></div>` : ''}
      <div class="essentiel">
        <div class="lecon"><p class="lecon-titre">Ce qu'il y avait</p><p>${t(e.defaillante ? c.causeDefaillante : c.cause)}</p></div>
        <div class="lecon"><p class="lecon-titre">La leçon</p><p>${t(c.lecon)}</p></div>
        ${blocRisque(c.risque, { court: true })}
      </div>
      ${mentionSimulation({ detail: true })}
      ${noteCorrection(`depannage:${s.id}`, { titre: `Dépannage : ${s.titre}` })}
      ${ok || doute ? '' : zoneMemo('depannage', s.id)}
      ${enSavoirPlus(`
        <div class="piege-terrain"><p class="lecon-titre">Le piège</p><p>${t(c.piege)}</p></div>
        <div class="lecon"><p class="lecon-titre">Bon à savoir</p>${liste(c.savoirPlus)}</div>
        <div class="lecon"><p class="lecon-titre">La remise en service</p><p>${t(c.remede)}</p></div>
        ${risqueComplet(c.risque)}
        ${ligneNorme(c.norme)}`, 'En savoir plus : piège, moteur entraîné, VAT, norme')}
      ${journal(false)}
      <div class="actions pousse-bas">
        <a class="btn principal" href="#/entrainement/depannage?s=${encodeURIComponent(s.id)}&r=${Date.now()}">Refaire cet exercice</a>
        <a class="btn" href="#/entrainement/depannage">Tous les dépannages</a>
      </div>`;
    signalerCorrection(vue, 'depannage', s.id, refait && ok, !e.erreurs.length);
    remplirMemo($('.zone-memo'));
    window.scrollTo(0, 0);
  };

  afficher();
}
