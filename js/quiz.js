// Mode Reconnaissance visuelle : QCM à 4 propositions sur une image (symbole ou matériel),
// par niveau de difficulté et par domaine technique. Le contenu vient de data/reconnaissance.json.

import { gagnerXP, noterReponse, noterSession, BAREME, gainPondere } from './xp.js';
import { estCritique } from './securite.js';
import { estPrudente } from './prudentes.js';
import { TAILLE_SESSION, SEANCE_MIN_BONUS, enteteSession, afficherBilan, bilanModule } from './entrainement.js';
import { DIFFICULTES, difficulte, etiquetteNiveau, renderChoixNiveau, lienSeance } from './difficulte.js';
import { domaine, filtrerParDomaine, pucesDomaines } from './domaines.js';
import { blocRisque, ligneNorme, enSavoirPlus, resume, MOTS_POURQUOI } from './tuteur.js';
import { conseilNiveau, niveauValide, progressionNiveau } from './parcours.js';
import { chargerQuestions } from './donnees.js';
import { tirerPriorites } from './validation.js';
import { moduleParId } from './progression.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import * as stockage from './storage.js';
import { deuxChiffres, typo } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { legendeCouleurs } from './couleurs.js';
import { planche } from './photos.js';
import * as reprise from './reprise.js';
import { rappelsPourSeance, intercaler } from './leitner.js';
import { idsARevoir, suiteRevision } from './revision-jour.js';
import { zoneMemo, remplirMemo } from './memos.js';
import { estARefaire, signalerCorrection, libelleGain } from './refaire.js';
import { esc } from './util.js';

const LEGENDES = {
  symbole: 'Symbole · IEC 60617',
  materiel: "Matériel · armoire électrique"
};
const TOUCHES = ['A', 'B', 'C', 'D'];

export async function renderReco({ vue, definirTitre, params }) {
  definirTitre('Reconnaissance');
  const toutes = await chargerQuestions();
  const niveau = Number(params?.get('n'));
  const dom = domaine(params?.get('d'))?.id ?? '';
  // Révision : les questions ratées dont la date de révision est arrivée (tous niveaux confondus).
  const revision = params?.get('revision') === '1';
  // Séance d'un module (?m=S01) : ses questions seulement, la première découverte dans un ordre logique (I → III).
  const mod = revision ? null : moduleParId(params?.get('m'));
  // « Refaire » depuis « Mes erreurs » (?refaire=id) : cette question seule. Ni XP (sauf tarif gardé, D12), ni séance comptée, ni série à reprendre.
  const seule = toutes.find(q => q.id === params?.get('refaire'));
  const refait = !!seule && estARefaire('reco', seule.id);
  if (mod) definirTitre(`Module ${mod.id}`);
  const diff = difficulte(niveau);
  const disponibles = seule ? [seule] : revision ? idsARevoir(stockage.lire(), 'reco', params).map(id => toutes.find(q => q.id === id)).filter(Boolean) : mod ? toutes.filter(q => mod.reco.includes(q.id)) : diff ? filtrerParDomaine(toutes, dom).filter(q => q.niveau === niveau) : [];
  // Tout répondu juste, puis quittée avant le rapport : plus rien n'est dû, mais la série se reprend quand même.
  const aFinir = revision && params?.get('reprendre') === '1' && reprise.lire('reco', reprise.cle('reco', params.toString()));
  if (revision && !disponibles.length && !aFinir) { location.replace('#/entrainement/revision'); return; }   // replace : « Retour » ne repasse pas par ici
  if (!disponibles.length && !aFinir) {
    renderChoixNiveau(vue, {
      mode: 'reco',
      base: '#/entrainement/reco',
      titre: 'Reconnaissance',
      sousTitre: 'Symboles IEC, matériel d\'armoire, repérages et réglages : ce que tu dois lire d\'un coup d\'œil devant l\'armoire.',
      nombre: (n, d) => filtrerParDomaine(toutes, d).filter(q => q.niveau === n).length,
      unite: 'planches',
      domaine: dom,
      conseil: (n, d) => conseilNiveau(stockage.lire(), 'reco', n, { domaine: d }),
      progression: n => progressionNiveau(stockage.lire(), 'reco', n)
    });
    return;
  }

  // Séance ordinaire : d'abord les questions jamais vues, puis les erreurs du niveau à réviser (validation.js) ; les
  // erreurs d'il y a quelques jours (même niveau ou plus bas, même domaine) y sont glissées en rappel.
  let rappels = revision || seule ? [] : rappelsPourSeance(stockage.lire(), 'reco', {
    admis: id => mod ? mod.reco.includes(id) : toutes.some(q => q.id === id && q.niveau <= niveau && filtrerParDomaine([q], dom).length)
  });
  const session = {
    questions: intercaler(
      revision ? (params.get('jour') === '1' ? disponibles : melanger(disponibles)) : tirerPriorites(disponibles.filter(q => !rappels.includes(q.id)), stockage.lire().stats?.reco?.elements, TAILLE_SESSION - Math.min(rappels.length, TAILLE_SESSION), melanger, { logique: !!mod }),
      rappels.map(id => ({ ...toutes.find(q => q.id === id), rappel: true })),
      TAILLE_SESSION),
    index: 0,
    score: 0,
    xp: 0,
    resultats: [] // vrai / faux pour chaque question jouée (bornier)
  };

  // Reprise : la série est enregistrée après chaque réponse ; quittée en route, elle se reprend là où on l'a laissée.
  const cleSerie = reprise.cle('reco', params?.toString());
  const enCours = reprise.lire('reco', cleSerie);
  const lien = (() => { const p = new URLSearchParams(params ?? ''); p.delete('r'); p.set('reprendre', '1'); return `#/entrainement/reco?${p}`; })();
  const libelle = seule ? '' : revision ? 'Révision · reconnaissance' : mod ? `Module ${mod.id} · questions` : `Reconnaissance · niveau ${difficulte(niveau).romain}${dom ? ` · ${domaine(dom).nom.toLowerCase()}` : ''}`;
  const dose = revision && params?.get('jour') === '1';   // la dose du jour se recalcule seule : elle laisse en place la série à reprendre
  const sauverSerie = () => seule || dose || reprise.enregistrer('reco', {
    cle: cleSerie, href: lien, libelle, total: session.questions.length,
    ids: session.questions.map(q => ({ id: q.id, ...(q.rappel ? { rappel: true } : {}) })),
    resultats: session.resultats, score: session.score, xp: session.xp, rappelsReussis: session.rappelsReussis ?? 0, rappels
  });
  const reprendre = s => {
    const qs = (s.ids ?? []).map(({ id, rappel }) => { const q = toutes.find(x => x.id === id); return q && (rappel ? { ...q, rappel: true } : q); });
    if (!qs.length || qs.some(q => !q)) { reprise.effacer('reco'); return false; }   // contenu modifié depuis : on repart à zéro
    Object.assign(session, { questions: qs, index: s.resultats.length, score: s.score ?? 0, xp: s.xp ?? 0, resultats: [...s.resultats], rappelsReussis: s.rappelsReussis ?? 0 });
    rappels = s.rappels ?? [];
    return true;
  };
  const poursuivre = () => {
    if (session.index >= session.questions.length) { session.index = session.questions.length - 1; return suivant(); }   // tout était répondu
    afficherQuestion();
  };

  const afficherQuestion = () => {
    const q = session.questions[session.index];
    const choix = melanger([q.nom, ...q.faux]);

    vue.innerHTML = `
      ${enCours && !session.resultats.length ? reprise.bandeauReprise(enCours) : ''}
      <p class="niveau-seance">${seule ? `<span class="pastille-revision">Mes erreurs</span> ${etiquetteNiveau(q.niveau)}` : revision ? `<span class="pastille-revision">Révision</span> ${etiquetteNiveau(q.niveau)}` : q.rappel ? `<span class="pastille-revision" title="Une erreur d'il y a quelques jours, glissée dans ta séance">Rappel d'erreur</span> ${etiquetteNiveau(q.niveau)}` : mod ? `<span class="pastille-module">Module ${mod.id}</span> ${etiquetteNiveau(q.niveau)}` : etiquetteNiveau(niveau, { long: true })}${dom ? ` ${pucesDomaines([dom])}` : ''}</p>
      ${enteteSession(session.index + 1, session.score, session.resultats, session.questions.length, seule ? null : 'reprise')}
      <figure class="reco-visuel ${q.type === 'symbole' ? 'symbole' : 'materiel'}">
        ${planche(q.image)}
        ${legendeCouleurs(q.image)}
        <figcaption class="reco-legende">Planche ${deuxChiffres(session.index + 1)} · ${LEGENDES[q.type] ?? ''}</figcaption>
        <p class="reco-domaines">${pucesDomaines(q.domaines)}</p>
      </figure>
      ${badgeStatut(`reco:${q.id}`)}
      ${mod?.memos.length && !session.resultats.length && !mod.reco.some(id => stockage.lire().stats?.reco?.elements?.[id]) ? `<a class="lien-fort" href="#/entrainement/memos?module=${mod.id}">Tu découvres ? Lis d'abord les fiches →</a>` : ''}
      <h2 class="question">${esc(typo(q.question))}</h2>
      <div class="choix">
        ${choix.map((c, i) => `<button class="choix-btn" type="button"><span class="choix-touche">${TOUCHES[i]}</span><span>${esc(typo(c))}</span></button>`).join('')}
      </div>
      ${session.refaire
        ? '<p class="note-refaire">Nouvel essai pour t\'entraîner : il ne change pas ton score. L\'erreur de sécurité reste à corriger : la question reviendra dans ta révision.</p>'
        : '<button type="button" id="je-ne-sais-pas" class="je-ne-sais-pas">Je ne sais pas encore</button>'}
      <div id="explication"></div>`;

    vue.querySelectorAll('.choix-btn').forEach((bouton, i) =>
      bouton.addEventListener('click', () => repondre(q, choix, i)));
    vue.querySelector('#je-ne-sais-pas')?.addEventListener('click', () => repondre(q, choix, null));
    vue.querySelector('#reprendre-serie')?.addEventListener('click', () => { if (reprendre(enCours)) poursuivre(); else afficherQuestion(); });
    window.scrollTo(0, 0);
  };

  // iChoisi = null : « Je ne sais pas encore ». Pas de verdict ni de pénalité : la réponse et la fiche dépliée,
  // et l'élément part en révision comme une erreur.
  const repondre = (q, choix, iChoisi) => {
    const decouverte = iChoisi === null;
    const choisi = decouverte ? null : choix[iChoisi];
    const juste = choisi === q.nom;
    // Erreur de sécurité (D10) : verdict rouge en tête, puis « Refaire ».
    const danger = estCritique('reco', { reussi: juste, domaines: q.domaines, decouverte }) && !estPrudente(q.id, choisi);   // D18
    // Nouvel essai après une erreur de sécurité : l'erreur est déjà comptée, cet essai ne compte pas (ni score, ni XP).
    const essai = session.refaire;
    vue.querySelector('#je-ne-sais-pas')?.remove();
    vue.querySelectorAll('.choix-btn').forEach((b, i) => {
      b.disabled = true;
      if (choix[i] === q.nom) b.classList.add('juste');
      else if (i === iChoisi) {
        b.classList.add('faux');
        if (danger) { b.classList.add('danger'); b.lastElementChild.insertAdjacentHTML('beforeend', '<span class="etiquette-danger">Danger</span>'); }
      }
    });

    const pondere = gainPondere('reco', q.id, difficulte(q.niveau).xp);   // avant d'enregistrer la réponse
    let gain = 0;
    if (!essai) {
      session.resultats.push(juste);
      if (!seule) vue.querySelector('.session-entete').dataset.commence = 'reprise';
      if (q.rappel) session.rappelsReussis = (session.rappelsReussis ?? 0) + (juste ? 1 : 0);
      vue.querySelectorAll('.borne')[session.index].className = `borne ${juste ? 'juste' : decouverte ? 'faux decouverte' : 'faux'}`;
      noterReponse('reco', q.id, juste, { critique: danger, geste: choisi ?? '', decouverte });
      if (juste) {
        session.score++;
        gain = seule && !pondere.promis ? 0 : pondere.gain;
        session.xp += gain;
        if (gain) gagnerXP(gain);
        const score = vue.querySelector('.session-score');
        if (score) score.textContent = `Score ${deuxChiffres(session.score)}`;   // le compteur vers lequel file l'étincelle de l'XP
      }
      sauverSerie();
    }

    const lecon = `<div class="lecon"><p class="lecon-titre">Explication</p><p>${esc(typo(q.explication))}</p></div>`;
    const ficheTechnique = `
      <dl class="fiche-technique">
        <dt>Repérage</dt><dd>${esc(typo(q.reperage))}</dd>
        <dt>Sur le terrain</dt><dd>${esc(typo(q.role))}</dd>
      </dl>
      ${ligneNorme(q.norme)}`;
    const garde = decouverte && gainPondere('reco', q.id, 1).promis;   // après noterReponse : tarif normal gardé (D12)
    const pourquoiPas = decouverte ? null : q.pourquoiPas?.[choisi];

    // Correction en deux temps : l'essentiel d'abord, le reste sous « En savoir plus ».
    const pourquoi = resume(pourquoiPas ?? q.explication, MOTS_POURQUOI);
    const blocPourquoi = texte => `<div class="diagnostic"><p class="lecon-titre">${pourquoiPas ? 'Pourquoi pas ce choix' : 'Pourquoi'}</p><p>${esc(typo(texte))}</p></div>`;

    const derniere = session.index === session.questions.length - 1;
    const zone = vue.querySelector('#explication');
    zone.innerHTML = `
      <section class="explication ${decouverte ? 'est-decouverte' : juste ? 'est-juste' : danger ? 'est-danger' : 'est-faux'}">
        ${decouverte
          ? `<p class="verdict"><span class="tampon tampon-decouverte">On le découvre ensemble.</span></p>
             <div class="essentiel">
               <p class="attendu">La réponse : <strong>${esc(typo(q.nom))}</strong>.</p>
               ${lecon}
             </div>
             ${zoneMemo('reco', q.id, { ouvert: true })}
             <p class="note-decouverte">Tu as bien fait de le dire : ${garde ? 'aucun point perdu. Cette' : 'cette'} question reviendra dans ta révision, puis dans une séance, pour l'ancrer.</p>
             ${enSavoirPlus(`${blocRisque(q.risque)}${ficheTechnique}`, 'Le risque, en vrai, et la fiche technique')}`
          : juste
          ? `<p class="verdict"><span class="tampon">Bien vu.</span>${essai ? '' : libelleGain(gain, pondere)}</p>
             ${enSavoirPlus(`${lecon}${blocRisque(q.risque)}${ficheTechnique}`, 'Pourquoi c\'est ça, et le risque')}`
          : `<p class="verdict"><span class="tampon">${danger ? 'Erreur de sécurité' : 'Pas encore.'}</span></p>
             <div class="essentiel">
               <p class="attendu">La bonne réponse : <strong>${esc(typo(q.nom))}</strong>.</p>
               ${blocPourquoi(pourquoi.court)}
               ${blocRisque(q.risque)}
             </div>
             ${zoneMemo('reco', q.id)}
             ${enSavoirPlus(`${pourquoi.complet || !pourquoiPas ? '' : blocPourquoi(pourquoiPas)}${lecon}${ficheTechnique}`)}`}
        ${noteCorrection(`reco:${q.id}`, { titre: `Reconnaissance : ${q.nom}` })}
        <div class="action-collee">${danger ? '<button id="refaire" class="btn principal" type="button">Refaire</button>' : ''}<button id="suivant" class="btn${danger ? '' : ' principal'}" type="button">${derniere ? 'Voir le rapport' : 'Question suivante'}</button></div>
      </section>`;
    remplirMemo(zone.querySelector('.zone-memo'));
    zone.querySelector('#suivant').addEventListener('click', suivant);
    zone.querySelector('#refaire')?.addEventListener('click', () => { session.refaire = true; afficherQuestion(); });
    zone.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const suivant = () => {
    session.refaire = false;
    session.index++;
    if (session.index < session.questions.length) return afficherQuestion();

    const total = session.questions.length;
    if (seule) {
      afficherBilan(vue, { score: session.score, total, xpGagne: session.xp, refait: !session.xp && !gainPondere('reco', seule.id, 1).promis, onRejouer: () => renderReco({ vue, definirTitre, params }),
        rejouerLibelle: 'Refaire cette question', suite: { href: '#/entrainement/erreurs', libelle: 'Retour à « Mes erreurs »' } });
      return signalerCorrection(vue, 'reco', seule.id, refait);
    }
    if (!dose) reprise.effacer('reco');   // série terminée : plus rien à reprendre
    if (session.score === total && total >= SEANCE_MIN_BONUS) {
      session.xp += BAREME.sessionParfaite;
      gagnerXP(BAREME.sessionParfaite);
    }
    // Records par niveau : séances « tous domaines » seulement. Une séance complète entre dans le journal de validation.
    const parNiveau = !dom && !revision && !mod;
    const complete = parNiveau && total >= TAILLE_SESSION;
    const dejaValide = parNiveau && niveauValide(stockage.lire(), 'reco', niveau);
    noterSession('reco', session.score, parNiveau ? niveau : undefined, complete ? total : undefined);
    const progression = parNiveau ? progressionNiveau(stockage.lire(), 'reco', niveau) : null;
    if (mod) return bilanModule({ vue, mod, mode: 'reco', score: session.score, total, xp: session.xp, rappels: rappels.length ? { total: rappels.length, reussis: session.rappelsReussis ?? 0 } : null, rejouer: () => renderReco({ vue, definirTitre, params }) });
    const suivantNiveau = revision ? null : DIFFICULTES.find(d => d.n === niveau + 1 && filtrerParDomaine(toutes, dom).some(q => q.niveau === d.n));
    afficherBilan(vue, {
      score: session.score,
      total,
      xpGagne: session.xp,
      onRejouer: () => renderReco({ vue, definirTitre, params }),
      rappels: rappels.length ? { total: rappels.length, reussis: session.rappelsReussis ?? 0 } : null,
      valide: !!progression?.valide && !dejaValide,
      progression: progression && !progression.valide ? progression.texte : null,
      suite: session.score >= Math.ceil(total * 0.8) && suivantNiveau ? { href: lienSeance('#/entrainement/reco', suivantNiveau.n, dom), libelle: `Passer au niveau ${suivantNiveau.romain}` } : null,
      ...(revision ? suiteRevision(stockage.lire(), params) : {}),
      ...(revision && params.get('jour') === '1' ? { onRejouer: () => { location.hash = '#/entrainement/revision'; } } : {})
    });
  };

  // Depuis la carte « À reprendre » de l'accueil (?reprendre=1) : on reprend tout de suite.
  if (enCours && params?.get('reprendre') === '1' && reprendre(enCours)) poursuivre();
  else afficherQuestion();
}
