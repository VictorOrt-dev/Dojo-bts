// Écran de l'exercice de l'automate, « Du capteur à la sortie » (P20 A) : ouvert par la logique câblée (logique-ecran.js)
// pour un exercice de type « automate ». Les règles sont dans js/automate.js, les textes dans data/logique-automate.json.
// Prédire les voyants, Observer (pièce, fil cassé), Comprendre (le trajet du signal), Compléter (le détecteur, puis le fil
// noir). Aucun choix n'y est une erreur de sécurité, court-circuit 24 V compris (docs/decisions.md › D15).

import { JUSTE, CHAINE, etat, respecte, voyantSuivant } from './automate.js';
import { gagnerXP, noterReponse, noterSession } from './xp.js';
import { afficherBilan } from './entrainement.js';
import { typo } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, libelleGain } from './refaire.js';
import { esc } from './util.js';
import { badgeStatut } from './statuts.js';
import { blocRisque, ligneNorme } from './tuteur.js';
import { COULEUR_TENSION } from './symboles.js';

const XP_BONNE = 10;
const t = texte => esc(typo(texte));
const NOMS = { b1: ['Détecteur B1', 'Allumé', 'Éteint'], entree: ['Entrée I0.3', 'Allumée', 'Éteinte'], q: ['Sortie Q0.1', 'Allumée', 'Éteinte'], marche: ['Convoyeur', 'Tourne', 'Arrêté'] };

// ---------- Dessins : le convoyeur (sur l'écran), le schéma développé (noir sur blanc) ----------
const ENCRE = '#14171F', BLEU = '#0057B8', ROUGE = '#C42B2B', VERT = '#2FB463';

function convoyeur(e, piece) {
  const pieces = !piece ? [24] : e.marche ? [166, 204, 236] : [166];
  const decrit = !piece ? 'Aucune pièce devant le détecteur B1.' : e.marche ? 'Une pièce est devant le détecteur B1, les autres s\'accumulent au bout.' : 'Une pièce est devant le détecteur B1.';
  return `<div class="auto-scene"><svg viewBox="0 0 360 118" class="${e.marche ? 'roule' : ''}${piece ? '' : ' libre'}" role="img" aria-label="Convoyeur ${e.marche ? 'en marche' : 'arrêté'}. ${decrit}">
    ${pieces.map(x => { const l = x > 200 ? 30 : 38; return `<g class="piece"><rect x="${x}" y="50" width="${l}" height="28" rx="3" fill="#AEB6C2" stroke="#4A505C" stroke-width="2"/><circle cx="${x + l / 2}" cy="64" r="7" fill="var(--surface)" stroke="#4A505C" stroke-width="2"/></g>`; }).join('')}
    <path d="M16 82H270" class="tapis" stroke="var(--texte)" stroke-width="5"/>
    <rect x="12" y="79" width="262" height="22" rx="11" fill="none" stroke="var(--filet-fort)" stroke-width="2"/><circle cx="24" cy="90" r="5" fill="var(--texte-3)"/><circle cx="262" cy="90" r="5" fill="var(--texte-3)"/>
    <rect x="175" y="6" width="20" height="28" rx="3" fill="#8A93A3"/><rect x="175" y="32" width="20" height="6" rx="2" fill="#1F6FB2"/>
    <circle cx="185" cy="14" r="5" fill="${e.b1 ? VERT : '#2A2D35'}" stroke="#fff" stroke-width="1.5"/><text x="214" y="25">B1</text>
    <text x="318" y="86">Convoyeur</text><text x="318" y="104">${e.marche ? 'en marche' : 'arrêté'}</text></svg></div>`;
}

// État d'un fil : 'i' courant, 'u' sous tension, 'c' court-circuit, '' au 0 V ou sans tension.
const TRAITS = { i: `stroke="${BLEU}" stroke-width="3.4"`, u: `stroke="${COULEUR_TENSION}" stroke-width="1.8" stroke-dasharray="4 3"`, c: `stroke="${ROUGE}" stroke-width="3.4"`, '': `stroke="${ENCRE}" stroke-width="1.8"` };
const fil = (d, x = '') => `<path d="${d}" fill="none" ${TRAITS[x]}/>`;
const trait = d => `<path d="${d}" fill="none" stroke="${ENCRE}" stroke-width="2"/>`;
const borne = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" stroke="${ENCRE}" stroke-width="1.5"/>`;
const noeud = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="${ENCRE}"/>`;
const led = (x, y, on) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${on ? VERT : '#fff'}" stroke="${ENCRE}" stroke-width="1.5"/>${on ? `<path d="M${x} ${y - 11}v3M${x + 8} ${y - 8}l-2 2M${x - 8} ${y - 8}l2 2" stroke="${ENCRE}" stroke-width="1.3"/>` : ''}`;
const cle = (x, nom) => `<span><svg width="30" height="8" aria-hidden="true">${fil('M1 4h28', x)}</svg>${nom}</span>`;

/** Le contact de sortie du détecteur : du brun au noir (PNP) ou du noir au bleu (NPN) ; un NF s'ouvre de l'autre côté. */
function contact(m, conduit, signal) {
  const pnp = m.sortie === 'pnp', nf = m.contact === 'nf', y = pnp ? 98 : 146, s = pnp ? 1 : -1, pied = pnp ? 114 : 130;
  const x = nf ? (conduit ? 97 : 110) : (conduit ? 104 : 96);
  return `${pnp ? fil('M64 84V92H104V98', signal || 'u') : fil('M64 160V152H104V146')}${nf ? trait(`M104 ${y}H95`) : ''}${trait(`M104 ${pied}L${x} ${conduit && !nf ? y : y - 2 * s}`)}${fil(`M104 ${pied}V122H132`, pnp ? signal : '')}`;
}

/** Schéma développé, 24 V en haut, 0 V en bas. e : état montré, null pour un schéma au repos ; manque : ce qui reste à choisir. */
function schema(m, e, manque = null) {
  const signal = !e ? '' : e.entree ? 'i' : e.cc ? 'c' : e.conduit && m.sortie === 'pnp' ? 'u' : '';
  const v = x => (e ? x : ''), alim = e && !e.cc ? 'u' : '';
  const detecteur = manque === 'detecteur' ? '<text x="78" y="130" class="absent">?</text>' : contact(m, !!e?.conduit, v(signal)).replace(TRAITS.u, e ? TRAITS.u : TRAITS['']);
  const noir = manque === 'noir' ? `${fil('M132 122H146')}${borne(148, 122)}<text x="143" y="143" class="absent">?</text>`
    : m.noir === 'entree' ? (m.coupe ? `${fil('M132 122H146', signal)}${trait('M147 116l8 12M155 116l-8 12')}${fil('M157 122H184')}` : fil('M132 122H184', signal))
    : m.noir === '24v' ? fil('M132 122H150V26', alim) + noeud(150, 26) : fil('M132 122H150V262', e?.cc ? 'c' : '') + noeud(150, 262);
  return `<figure class="logique-cadre auto-plan"><svg viewBox="0 0 370 288" role="img" aria-label="Schéma : détecteur B1, automate avec l'entrée I0.3 et la sortie Q0.1, relais KA1, entre le 24 V et le 0 V.${e ? ` Entrée ${e.entree ? 'allumée' : 'éteinte'}, sortie ${e.q ? 'allumée' : 'éteinte'}.${e.cc ? ' Court-circuit entre le 24 V et le 0 V.' : ''}` : ''}">
    ${fil('M34 26H350', alim)}${fil('M34 262H350')}<text x="4" y="30">24 V</text><text x="8" y="266">0 V</text>
    ${fil('M64 26V84', v(e?.entree ? 'i' : e?.cc ? 'c' : 'u'))}${noeud(64, 26)}<text x="69" y="58" class="p">brun</text>
    ${fil('M64 160V262')}${noeud(64, 262)}<text x="69" y="212" class="p">bleu</text><text x="136" y="${m.noir === '24v' ? 138 : 111}" class="p">noir</text>
    <rect x="36" y="84" width="96" height="76" fill="none" stroke="${ENCRE}" stroke-width="1.8"/><text x="8" y="126">B1</text>
    <path d="M52 114l9 9-9 9-9-9z" fill="none" stroke="${ENCRE}" stroke-width="1.5"/>${manque === 'detecteur' ? '' : `<text x="72" y="176" class="p">${esc(`${m.sortie}, ${m.contact}`.toUpperCase())}</text>`}${detecteur}${led(120, 96, e?.b1)}${borne(64, 84)}${borne(64, 160)}${borne(132, 122)}
    ${noir}
    <rect x="172" y="66" width="140" height="112" fill="none" stroke="${ENCRE}" stroke-width="1.5" stroke-dasharray="6 4"/><text x="214" y="82">Automate</text>
    <rect x="184" y="104" width="50" height="36" fill="#fff" stroke="${ENCRE}" stroke-width="1.8"/><text x="190" y="127">I0.3</text>${led(225, 122, e?.entree)}${borne(184, 122)}
    ${fil('M209 140V262', e?.entree ? 'i' : '')}${noeud(209, 262)}
    <rect x="252" y="104" width="50" height="36" fill="#fff" stroke="${ENCRE}" stroke-width="1.8"/><text x="256" y="127">Q0.1</text>${led(292, 122, e?.q)}
    ${fil('M277 26V104', e?.q ? 'i' : alim)}${noeud(277, 26)}${borne(302, 122)}
    ${fil('M302 122H335V194', e?.q ? 'i' : '')}<rect x="318" y="194" width="34" height="20" fill="#fff" stroke="${ENCRE}" stroke-width="1.8"/><text x="288" y="209">KA1</text>
    <text x="341" y="189" class="p">A1</text><text x="341" y="228" class="p">A2</text>${fil('M335 214V262', e?.q ? 'i' : '')}${noeud(335, 262)}</svg>
    ${e ? `<p class="auto-legende">${cle('i', 'courant du signal')}${cle('u', 'sous tension')}${e.cc ? cle('c', 'court-circuit') : ''}${cle('', '0 V, ou fil sans tension')}</p>` : ''}</figure>`;
}

const voyants = e => `<ul class="auto-voyants">${CHAINE.map(k => `<li class="${e[k] ? 'on' : ''}">${t(NOMS[k][0])}<b>${NOMS[k][e[k] ? 1 : 2]}</b></li>`).join('')}</ul>`;
/** Ce que donne un câblage, avec et sans pièce : lisible sous le verdict, sans remonter au schéma. */
const essai = m => `<table class="auto-essai"><thead><tr><th scope="col">À l'essai</th><th scope="col">Sans pièce</th><th scope="col">Avec pièce</th></tr></thead><tbody>${Object.entries(NOMS).map(([k, [nom, oui, non]]) =>
  `<tr><th scope="row">${t(nom)}</th>${[false, true].map(piece => `<td>${etat(m, piece)[k] ? oui : k === 'marche' && etat(m, piece).cc ? 'Arrêté (24 V coupé)' : non}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Phrase d'état de l'étape « Observer ». Le court-circuit n'y arrive jamais : le câblage y est juste. */
const phrase = (m, piece, e) => (m.coupe && piece ? '<strong>Le convoyeur ne s\'arrête plus.</strong> B1 voit la pièce, mais l\'entrée ne reçoit rien.'
  : m.coupe ? 'Le convoyeur tourne. Rien n\'annonce que le fil est cassé, tant qu\'aucune pièce ne passe.'
  : e.entree ? 'L\'entrée reçoit le +24 V. Le programme éteint la sortie : <strong>le convoyeur s\'arrête.</strong>' : 'L\'entrée ne reçoit rien. Le programme garde la sortie allumée : <strong>le convoyeur tourne.</strong>');

/** @param {{ vue: HTMLElement, ex: any, bandeau: (n: number) => string, rejouer: () => void }} options */
export function jouerAutomate({ vue, ex, bandeau, rejouer }) {
  const refait = estARefaire('schema', ex.id);
  const s = { score: 0, xp: 0, note: false, rate: false };
  const gain = libelleGain(refait ? 0 : XP_BONNE, { raison: '' });
  const gagner = () => { s.score++; if (!refait) { s.xp += XP_BONNE; gagnerXP(XP_BONNE); } };
  const titre = `<p class="niveau-seance"><span class="pastille-module">${esc(ex.module)} · ${t(ex.titre)}</span></p>`;
  const programme = `<p class="auto-programme"><b>Ce que dit le programme</b>${t(ex.programme)}</p>`;
  const mots = `<details class="approfondir"><summary>Les mots de cet écran</summary><ul>${ex.mots.map(([mot, sens]) => `<li><b>${t(mot)}</b> : ${t(sens)}</li>`).join('')}</ul></details>`;
  const alerte = (x, texte = x.texte) => `<div class="alerte-securite"><p class="lecon-titre">${t(x.titre)}</p><p>${t(texte)}</p></div>`;
  const poser = (n, html) => {
    vue.innerHTML = `${titre}${bandeau(n)}${html}`;
    window.scrollTo(0, 0);
    const nom = /** @type {HTMLElement} */ (vue.querySelector('.logique-etape-nom'));
    if (vue.querySelector('[data-commence]')) { nom.tabIndex = -1; nom.focus({ preventScroll: true }); }
  };

  /**
   * Une question à choix dans #question. montrer : la bonne réponse se découvre après une erreur (sinon « Refaire » la chercherait pour rien).
   * @param {{ question: string, options: any[], juste: (o: any) => boolean, montrer: boolean, premier: boolean, suite: (o: any, bon: boolean) => { texte: string, bouton: string, aller: () => void } }} q
   */
  const demander = ({ question, options, juste, montrer, premier, suite }) => {
    const choix = melanger([...options]);
    const zone = vue.querySelector('#question');
    zone.innerHTML = `<h2 class="question">${t(question)}</h2>
      <div class="choix">${choix.map((o, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${'ABCD'[i]}</span><span>${t(o.libelle)}</span></button>`).join('')}</div><div id="explication"></div>`;
    const boutons = [...zone.querySelectorAll('.choix-btn')];
    boutons.forEach((b, i) => b.addEventListener('click', () => {
      const bon = juste(choix[i]);
      boutons.forEach((x, j) => { x.disabled = true; if (juste(choix[j]) && (bon || montrer)) x.classList.add('juste'); });
      if (!bon) b.classList.add('faux');
      vue.querySelector('.logique-etapes').dataset.commence = '';
      if (bon && premier) gagner();
      const { texte, bouton, aller } = suite(choix[i], bon);
      zone.querySelector('#explication').innerHTML = `<section class="explication ${bon ? 'est-juste' : 'est-faux'}">
        <p class="verdict"><span class="tampon">${bon ? 'Juste.' : 'Pas encore.'}</span>${bon && premier ? gain : ''}</p>${texte}
        <div class="action-collee"><button id="suivant" class="btn principal" type="button">${t(bouton)}</button></div></section>`;
      zone.querySelector('#suivant').addEventListener('click', aller);
      // Le focus et l'annonce du verdict viennent de l'app (util.js › suivreVerdicts), qui suit le premier « .verdict » de l'écran.
      zone.querySelector('#explication').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      // Un volet ouvert sous le bouton collé resterait caché : on le remonte.
      zone.querySelector('details')?.addEventListener('toggle', ev => ev.currentTarget.open && ev.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }));
  };

  const predire = () => {
    const allumes = JSON.stringify(CHAINE.filter(k => etat(JUSTE, true)[k]));
    poser(1, `${programme}${convoyeur(etat(JUSTE, false), false)}<p class="discret">${t(ex.automate)}</p>${schema(JUSTE, null)}<p class="discret petit schema-au-repos">Dessin d'avant l'arrivée de la pièce : à toi d'imaginer la suite.</p>${badgeStatut(`logique:${ex.id}`)}<div id="question"></div>${mots}`);
    demander({ ...ex.predire, juste: o => JSON.stringify(o.voyants) === allumes, montrer: true, premier: true,
      suite: (o, bon) => ({ texte: `<p>${t(bon ? ex.predire.juste : o.pourquoi)}</p><p>Fais passer la pièce toi-même et regarde.</p>`, bouton: 'Observer', aller: observer }) });
  };

  const observer = () => {
    const m = { ...JUSTE };
    let piece = false;
    poser(2, `<div id="vivant"></div><p class="etat-circuit" role="status" id="etat-circuit"></p>
      <p class="discret petit">Essaie chaque bouton, puis les deux ensemble.</p>
      <div class="commandes auto-commandes" role="group" aria-label="Essaie">
        <button class="commande" type="button" id="piece" aria-pressed="false"><span class="rep">Pièce</span><span class="commande-texte">Simuler une pièce devant B1</span></button>
        <button class="commande" type="button" id="fil" aria-pressed="false"><span class="rep">Fil noir</span><span class="commande-texte">Simuler un fil cassé</span></button>
      </div><div id="plan"></div>${alerte(ex.observer)}
      <div class="actions"><button id="pourquoi" class="btn principal" type="button">Pourquoi ?</button></div>${mots}`);
    const maj = () => {
      const e = etat(m, piece);
      vue.querySelector('#vivant').innerHTML = convoyeur(e, piece) + voyants(e);
      vue.querySelector('#etat-circuit').innerHTML = typo(phrase(m, piece, e));
      vue.querySelector('#plan').innerHTML = schema(m, e);
    };
    const bascule = (id, changer) => vue.querySelector(id).addEventListener('click', ev => {
      const on = changer();
      ev.currentTarget.setAttribute('aria-pressed', String(on));
      ev.currentTarget.classList.toggle('enfoncee', on);
      maj();
    });
    bascule('#piece', () => (piece = !piece));
    bascule('#fil', () => (m.coupe = !m.coupe));
    maj();
    vue.querySelector('#pourquoi').addEventListener('click', comprendre);
  };

  const comprendre = () => {
    const c = ex.comprendre;
    poser(3, `${schema(JUSTE, etat(JUSTE, true))}<section class="auto-chemin"><h2>Le chemin du signal</h2>
      <ol>${c.etapes.map(x => `<li>${t(x)}</li>`).join('')}</ol><p>${t(c.detecteur)}</p></section><div id="question"></div>${mots}`);
    demander({ ...c, juste: o => o.voyant === voyantSuivant(c.apres), montrer: true, premier: true,
      suite: (o, bon) => ({ bouton: 'Je complète le câblage', aller: () => completer(0, true), texte: `${bon ? '' : `<p>${t(o.pourquoi)}</p>`}${alerte(c.securite)}
        <p>${t(c.partage)}</p><ul><li><b>Éteint</b> : ${t(c.eteint)}</li><li><b>Allumé</b> : ${t(c.allume)}</li></ul>
        <details class="approfondir"><summary>Confirmer au multimètre</summary><p>${t(c.multimetre)}</p></details>` }) });
  };

  const completer = (n, premier) => {
    const c = ex.completer[n], derniere = n === ex.completer.length - 1;
    const monte = o => ({ ...JUSTE, ...o.montage });
    poser(4, `${programme}<div id="vivant">${schema(JUSTE, null, c.manque)}</div><div id="question"></div>${mots}`);
    demander({ question: c.question, options: c.choix, juste: o => respecte(monte(o)), montrer: false, premier,
      suite: (o, bon) => {
        const m = monte(o), e = etat(m, true);
        // Réussi : tout juste du premier coup. Une erreur est notée au moment du choix : quitter ne l'efface pas.
        if (!bon) s.rate = true;
        if (!s.note && (!bon || derniere)) { s.note = true; noterReponse('schema', ex.id, bon, { geste: o.libelle }); }
        vue.querySelector('#vivant').innerHTML = `<p class="discret petit">À l'essai, remis en service, pièce devant B1</p>${convoyeur(e, true)}${voyants(e)}${schema(m, e)}`;
        return { texte: `<p>${t(o.pourquoi)}</p>${bon && c.plus ? `<p>${t(c.plus)}</p>` : ''}${essai(m)}${bon ? '' : blocRisque(o.risque ?? ex.risque)}`,
          bouton: bon ? c.suite : 'Refaire', aller: () => (!bon ? completer(n, false) : derniere ? fin() : completer(n + 1, true)) };
      } });
  };

  const fin = () => {
    noterSession('schema', 0);   // comme les autres exercices de logique câblée : la séance compte, pas le record du quiz
    const total = 2 + ex.completer.length;
    afficherBilan(vue, { score: s.score, total, xpGagne: s.xp, onRejouer: rejouer, rejouerLibelle: 'Refaire cet exercice', refait, suite: { href: '#/entrainement/logique', libelle: 'Tous les exercices' } });
    if (s.score < total) vue.querySelector('.bilan-message').textContent = 'Exercice terminé. Le score compte les réponses justes du premier coup : refais-le pour le gagner.';
    vue.querySelector('.bilan').insertAdjacentHTML('afterend', `<div class="auto-bilan">${s.rate ? `<p class="discret">${t('Tu as fini par trouver le bon câblage. L\'exercice t\'attend dans « Mes erreurs ».')}</p>` : ''}${ex.bilan.map(b => `<div class="lecon"><p class="lecon-titre">${t(b.titre)}</p><p>${t(b.texte)}</p></div>`).join('')}
      ${alerte({ titre: 'À retenir', texte: ex.retenir })}${ligneNorme(ex.norme)}</div>`);
    signalerCorrection(vue, 'schema', ex.id, refait, s.score === total);
  };

  predire();
}
