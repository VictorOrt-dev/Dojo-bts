// Mode Calculs flash : 10 calculs d'un niveau de difficulté (et, au choix, d'un domaine technique),
// sans chrono, réponse acceptée à ±2 %. Chaque générateur fabrique un exercice avec des valeurs tirées
// au hasard, son calcul posé, un rappel de méthode, un piège de terrain, le risque humain et machine
// d'une erreur, la référence normative et les erreurs types qu'il sait reconnaître.

import { gagnerXP, noterReponse, noterSession, BAREME, gainPondere } from './xp.js';
import { TAILLE_SESSION, SEANCE_MIN_BONUS, enteteSession, afficherBilan, bilanModule } from './entrainement.js';
import { estARefaire, signalerCorrection, libelleGain } from './refaire.js';
import { DIFFICULTES, difficulte, etiquetteNiveau, renderChoixNiveau, lienSeance } from './difficulte.js';
import { domaine, filtrerParDomaine, pucesDomaines } from './domaines.js';
import { blocRisque, ligneNorme, enSavoirPlus, resume, MOTS_POURQUOI } from './tuteur.js';
import { conseilNiveau, niveauValide, progressionNiveau } from './parcours.js';
import { definirCatalogue } from './catalogue.js';
import { tirerPriorites } from './validation.js';
import { moduleParId } from './progression.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import { rappelsPourSeance, intercaler } from './leitner.js';
import { idsARevoir, suiteRevision } from './revision-jour.js';
import { zoneMemo, remplirMemo } from './memos.js';
import * as stockage from './storage.js';
import { entier, parmi, melanger } from './hasard.js';
import { esc } from './util.js';
import { typo, deuxChiffres } from './mise-en-page.js';
import * as reprise from './reprise.js';

export const TOLERANCE = 0.02;  // ±2 %
const RACINE3 = Math.sqrt(3);
const RHO_CUIVRE = 0.0225;      // Ω·mm²/m : valeur conventionnelle du cuivre en service (NF C 15-100)

// Nombre affiché à la française : 1234.5 → "1 234,5".
const nb = (x, decimales = 2) => x.toLocaleString('fr-FR', { maximumFractionDigits: decimales });
const tanDe = cos => Math.tan(Math.acos(cos));

// Un exercice = { enonce, aide?, unite, reponse (nombre), tolerance?, solution, explication, piege, erreurs, donnees }
//            ou { enonce, choix: [...], reponse (un des choix), solution, explication, piege, donnees } pour un QCM.
// erreurs : [{ valeur, message }] — si la réponse donnée tombe à ±2 % d'une de ces valeurs, le message s'affiche.
export const GENERATEURS = [
  // ---------------------------------------------------------------- Niveau I · Fondations
  {
    id: 'ohm',
    niveau: 1,
    titre: "Loi d'Ohm",
    norme: 'IEC 80000-6 (grandeurs et unités électriques)',
    domaines: ["tbt-cc", "mono-bt"],
    risque: "Sous-estimer un courant, c'est choisir un fil, un fusible ou un contact trop faibles : échauffement, isolant qui fond, départ de feu dans la goulotte. Se tromper d'un facteur 1 000 (Ω au lieu de kΩ) sur une résistance de limitation, c'est la faire brûler au premier essai.",
    creer() {
      const R = parmi([4.7, 10, 22, 47, 100, 220]);
      const I = parmi([0.1, 0.2, 0.5, 1.5, 2, 2.5]);
      const U = R * I;
      const commun = {
        donnees: { R, I, U },
        explication: "Loi d'Ohm : U = R × I. On en tire I = U / R et R = U / I. Astuce du triangle : U en haut, R et I en bas ; cache la grandeur cherchée, il reste l'opération à faire.",
        piege: 'Convertis les sous-multiples avant de calculer : 4,7 kΩ = 4 700 Ω, 200 mA = 0,2 A.'
      };
      return parmi([
        () => ({
          ...commun,
          enonce: `Une résistance de ${nb(R)} Ω est parcourue par ${nb(I)} A. Tension U à ses bornes ?`,
          unite: 'V', reponse: U,
          solution: `U = R × I = ${nb(R)} × ${nb(I)} = ${nb(U)} V`,
          erreurs: [{ valeur: R / I, message: 'Tu as divisé R par I : pour la tension, on multiplie, U = R × I.' }]
        }),
        () => ({
          ...commun,
          enonce: `On applique ${nb(U)} V aux bornes d'une résistance de ${nb(R)} Ω. Courant I ?`,
          unite: 'A', reponse: I,
          solution: `I = U / R = ${nb(U)} / ${nb(R)} = ${nb(I)} A`,
          erreurs: [
            { valeur: R / U, message: "Tu as calculé R / U : c'est l'inverse, I = U / R." },
            { valeur: U * R, message: 'Tu as multiplié U par R : pour le courant, on divise, I = U / R.' }
          ]
        }),
        () => ({
          ...commun,
          enonce: `Un récepteur résistif absorbe ${nb(I)} A sous ${nb(U)} V. Résistance R ?`,
          unite: 'Ω', reponse: R,
          solution: `R = U / I = ${nb(U)} / ${nb(I)} = ${nb(R)} Ω`,
          erreurs: [
            { valeur: I / U, message: "Tu as calculé I / U : c'est l'inverse, R = U / I." },
            { valeur: U * I, message: "Tu as calculé U × I : c'est la puissance P (en W), pas la résistance." }
          ]
        })
      ])();
    }
  },

  {
    id: 'puissance',
    niveau: 1,
    titre: 'Puissance et énergie',
    domaines: ["mono-bt"],
    norme: "IEC 80000-6 (puissance et énergie)",
    risque: "Une puissance mal évaluée fait sous-dimensionner câble et protection : le circuit chauffe en permanence sans déclencher, comme une rallonge enroulée sur son touret. L'isolant vieillit, puis c'est l'incendie.",
    creer() {
      const piegeCos = "P = U × I ne vaut qu'en continu ou pour un récepteur résistif ; pour un moteur en alternatif, il faut multiplier par cos φ.";
      return parmi([
        () => {
          const U = parmi([12, 24, 230]);
          const I = parmi([0.5, 2, 4, 8.7]);
          const P = U * I;
          return {
            enonce: `Un récepteur résistif alimenté en ${nb(U)} V absorbe ${nb(I)} A. Puissance P ?`,
            unite: 'W', reponse: P, donnees: { type: 'UI', U, I },
            solution: `P = U × I = ${nb(U)} × ${nb(I)} = ${nb(P)} W`,
            explication: 'Pour un récepteur résistif (ou en courant continu), la puissance vaut P = U × I, en watts.',
            piege: piegeCos,
            erreurs: [{ valeur: U / I, message: 'Tu as divisé U par I : ça donne une résistance (en Ω), pas une puissance.' }]
          };
        },
        () => {
          const R = parmi([10, 22, 47]);
          const I = parmi([3, 4, 5]);
          const P = R * I * I;
          return {
            enonce: `Une résistance de ${nb(R)} Ω est parcourue par ${nb(I)} A. Puissance dissipée P ?`,
            unite: 'W', reponse: P, donnees: { type: 'RI2', R, I },
            solution: `P = R × I² = ${nb(R)} × ${nb(I)}² = ${nb(R)} × ${nb(I * I)} = ${nb(P)} W`,
            explication: 'En remplaçant U par R × I dans P = U × I, on obtient P = R × I² : la puissance dissipée croît avec le carré du courant. C\'est l\'effet Joule.',
            piege: 'I² veut dire I × I. Doubler le courant multiplie par 4 l\'échauffement : c\'est pourquoi un câble sous-dimensionné chauffe si vite.',
            erreurs: [
              { valeur: R * I, message: 'R × I donne la tension U, pas la puissance : P = R × I² (le courant au carré).' },
              { valeur: R * I * 2, message: 'I² veut dire I × I, pas I × 2.' }
            ]
          };
        },
        () => {
          const U = 230;
          const R = parmi([52.9, 105.8, 529]);
          const P = U * U / R;
          return {
            enonce: `Une résistance de ${nb(R)} Ω est branchée sous 230 V. Puissance P ?`,
            unite: 'W', reponse: P, donnees: { type: 'U2R', U, R },
            solution: `P = U² / R = 230² / ${nb(R)} = ${nb(U * U, 0)} / ${nb(R)} = ${nb(P)} W`,
            explication: 'En remplaçant I par U / R dans P = U × I, on obtient P = U² / R. Pratique quand on connaît la tension et la résistance, mais pas le courant.',
            piege: piegeCos,
            erreurs: [{ valeur: U / R, message: 'U / R donne le courant I (en A). Pour la puissance : P = U² / R.' }]
          };
        },
        () => {
          const P = parmi([1500, 2000, 3000]);
          const t = parmi([2, 3, 4.5]);
          const W = P * t / 1000;
          return {
            enonce: `Un radiateur de ${nb(P)} W fonctionne ${nb(t)} h. Énergie consommée ?`,
            unite: 'kWh', reponse: W, donnees: { type: 'energie', P, t },
            solution: `W = P × t = ${nb(P)} × ${nb(t)} = ${nb(P * t)} Wh = ${nb(W)} kWh`,
            explication: "Énergie = puissance × durée. Avec P en W et t en heures, on obtient des Wh ; on divise par 1 000 pour des kWh, l'unité de la facture.",
            piege: 'Oublier de convertir les Wh en kWh (facteur 1 000), ou les minutes en heures (30 min = 0,5 h).',
            erreurs: [{ valeur: P * t, message: 'Tu as donné le résultat en Wh : divise par 1 000 pour obtenir des kWh.' }]
          };
        }
      ])();
    }
  },

  {
    id: 'tension-attendue',
    niveau: 1,
    titre: 'Tension attendue au récepteur',
    domaines: ["mono-bt"],
    norme: "NF C 15-100 (§ 525)",
    risque: "Une chute de tension excessive fait chauffer les moteurs (couple réduit, courant en hausse) et décrocher les contacteurs. Et quand elle vient d'une connexion desserrée, ce point chauffe jusqu'à fondre l'isolant et amorcer.",
    creer() {
      return parmi([
        () => {
          const depart = parmi([229, 231, 233, 235]);
          const chute = parmi([4.6, 6.9, 9.2, 11.5, 13.8]);
          const arrivee = depart - chute;
          return {
            enonce: `Charge en marche, un électricien habilité mesure ${nb(depart)} V au tableau et ${nb(arrivee)} V aux bornes du récepteur. Chute de tension en % (par rapport à 230 V) ?`,
            unite: '%', reponse: chute / 230 * 100, donnees: { type: 'mesure', depart, arrivee },
            solution: `ΔU = ${nb(depart)} − ${nb(arrivee)} = ${nb(chute)} V ; ΔU % = ${nb(chute)} / 230 × 100 = ${nb(chute / 230 * 100)} %`,
            explication: 'Deux mesures en charge, au départ et à l\'arrivée, donnent directement la chute de tension réelle de la ligne : ΔU = U départ − U arrivée, rapportée à la tension nominale (230 V). Repère NF C 15-100 (réseau public BT) : 3 % pour l\'éclairage, 5 % pour les autres usages.',
            piege: 'Mesurer à vide : sans courant, il n\'y a pas de chute, et les deux valeurs sont identiques. La mesure ne vaut qu\'avec le récepteur en marche.',
            erreurs: [
              { valeur: chute, message: 'Tu as donné la chute en volts : divise par 230 et multiplie par 100 pour l\'avoir en %.' },
              { valeur: arrivee / 230 * 100, message: 'Ça, c\'est la tension restante en % de 230 V, pas la chute.' }
            ]
          };
        },
        () => {
          const { S, I } = parmi([{ S: 1.5, I: 10 }, { S: 2.5, I: 16 }, { S: 2.5, I: 20 }, { S: 4, I: 25 }]);
          const L = parmi([20, 25, 30, 40]);
          const depart = parmi([230, 232, 234]);
          const du = 2 * RHO_CUIVRE * L * I / S;
          return {
            enonce: `Un électricien habilité mesure ${depart} V au départ d'un circuit monophasé : câble cuivre ${nb(S)} mm², ${L} m, récepteur de ${I} A en marche. Quelle tension doit-il lire aux bornes du récepteur ?`,
            aide: 'ρ cuivre = 0,0225 Ω·mm²/m · cos φ = 1 · réponse au volt près',
            unite: 'V', reponse: depart - du, tolerance: 0.004, donnees: { type: 'estimation', S, I, L, depart },
            solution: `ΔU = 2 × ρ × L × I / S = 2 × 0,0225 × ${L} × ${I} / ${nb(S)} = ${nb(du)} V ; U attendue = ${depart} − ${nb(du)} = ${nb(depart - du)} V`,
            explication: 'Avant de mesurer, calcule ce que tu devrais lire : U attendue = U départ − ΔU, avec ΔU = 2 × ρ × L × I / S en monophasé. Si la mesure est nettement plus basse que la valeur attendue, cherche une résistance en trop : connexion desserrée, borne oxydée, section plus faible que prévu.',
            piege: 'Une chute anormale localisée vient souvent d\'un seul point de connexion qui chauffe : la caméra thermique ou une mesure de tension borne par borne le trouve vite.',
            erreurs: [
              { valeur: depart - du / 2, message: 'Tu n\'as compté qu\'un seul conducteur : en monophasé, le courant fait l\'aller et le retour (facteur 2).' },
              { valeur: du, message: 'Tu as donné la chute ΔU, pas la tension que tu dois lire au récepteur.' },
              { valeur: depart + du, message: 'La chute se retranche de la tension de départ, elle ne s\'ajoute pas.' }
            ]
          };
        }
      ])();
    }
  },

  {
    id: 'alim-24v',
    niveau: 1,
    titre: 'Alimentation 24 V DC',
    domaines: ['tbt-cc'],
    norme: 'IEC 61131-2 (24 V DC : plage 20,4 à 28,8 V)',
    risque: "Une alimentation calculée au plus juste s'écroule quand les bobines collent ensemble : la tension passe sous 20 V, l'automate redémarre, des sorties retombent en plein cycle et la machine fait des mouvements incohérents.",
    creer() {
      const api = parmi([0.4, 0.5, 0.6, 0.8]);
      const nCapteurs = parmi([6, 8, 10, 12, 16]);
      const iCapteur = 0.025;
      const nEv = parmi([2, 3, 4, 5]);
      const pEv = parmi([4.8, 7.2, 9.6]);
      const charge = api + nCapteurs * iCapteur + nEv * pEv / 24;
      const I = charge * 1.25;
      return {
        enonce: `Une alimentation 24 V DC doit fournir : un automate (${nb(api)} A), ${nCapteurs} capteurs à 25 mA et ${nEv} électrovannes de ${nb(pEv)} W. Avec 25 % de réserve, quel courant minimal doit-elle délivrer ?`,
        aide: 'Électrovanne : I = P / 24 V',
        unite: 'A', reponse: I, donnees: { api, nCapteurs, nEv, pEv },
        solution: `I = ${nb(api)} + ${nCapteurs} × 0,025 + ${nEv} × ${nb(pEv)} / 24 = ${nb(charge, 3)} A ; avec la réserve : ${nb(charge, 3)} × 1,25 = ${nb(I, 3)} A`,
        explication: 'On additionne toutes les consommations en ampères (P / U pour les charges données en watts), puis on ajoute une réserve de 20 à 30 % pour les appels de courant des bobines et les extensions futures. On choisit ensuite le calibre standard juste au-dessus (2,5 / 5 / 10 / 20 A).',
        piege: 'Les électrovannes et les relais ont un courant d\'appel : une alimentation calculée sans réserve décroche au moment précis où tout colle en même temps. Et un capteur à 25 mA « ne compte pas » jusqu\'à ce qu\'il y en ait seize.',
        erreurs: [
          { valeur: charge, message: 'Tu as oublié la réserve de 25 % : multiplie la somme des courants par 1,25.' },
          { valeur: (api + nCapteurs * iCapteur + nEv * pEv) * 1.25, message: 'Tu as additionné les watts des électrovannes comme des ampères : convertis d\'abord, I = P / 24.' },
          { valeur: (api + nEv * pEv / 24) * 1.25, message: 'Tu as oublié les capteurs : ' + nCapteurs + ' × 25 mA, ça compte.' }
        ]
      };
    }
  },

  {
    id: 'tensions-reseau',
    niveau: 1,
    titre: 'Tension simple et tension composée',
    domaines: ['tri'],
    norme: 'IEC 60038 (tensions normales)',
    risque: "Brancher un récepteur 230 V entre deux phases d'un réseau 400 V le détruit instantanément (alimentation électronique, bobine de contacteur), parfois avec un départ de feu. Et lire une plaque « 230/400 V » de travers mène au mauvais couplage du moteur.",
    creer() {
      const U = 400;   // le réseau de tous les jours ; 690 V et 230 V triphasé au niveau II
      const V = U / RACINE3;
      const explication = 'En triphasé équilibré, la tension composée (entre deux phases) vaut √3 fois la tension simple (entre une phase et le neutre) : U = V × √3. Réseau 400 V entre phases → 230 V entre une phase et le neutre : c\'est la tension des prises.';
      const piege = 'Sur un réseau trois fils, sans neutre distribué, il n\'y a pas de tension simple à lire : une mesure phase-terre y dépend du schéma de liaison à la terre (en IT, une phase peut se retrouver presque au potentiel de la terre).';
      return parmi([
        () => ({
          enonce: `Réseau triphasé ${U} V entre phases, neutre distribué. Quelle tension dois-tu lire entre une phase et le neutre ?`,
          unite: 'V', reponse: V, donnees: { U, demande: 'V' },
          solution: `V = U / √3 = ${U} / 1,732 = ${nb(V, 1)} V`,
          explication, piege,
          erreurs: [
            { valeur: U * RACINE3, message: 'Tu as multiplié par √3 : la tension simple est la plus petite des deux, V = U / √3.' },
            { valeur: U / 2, message: 'Ce n\'est pas une moitié : en triphasé, le rapport entre U et V vaut √3 (1,732), pas 2.' }
          ]
        }),
        () => ({
          enonce: `Entre une phase et le neutre d'un réseau triphasé, tu lis ${nb(V, 0)} V. Quelle tension dois-tu lire entre deux phases ?`,
          unite: 'V', reponse: U, donnees: { U, demande: 'U' },
          solution: `U = V × √3 = ${nb(V, 0)} × 1,732 = ${nb(U, 0)} V`,
          explication, piege,
          erreurs: [
            { valeur: V / RACINE3, message: 'Tu as divisé par √3 : entre deux phases, la tension est plus grande, U = V × √3.' },
            { valeur: V * 2, message: 'Les deux tensions simples ne s\'additionnent pas : elles sont décalées de 120°. U = V × √3, pas 2 × V.' }
          ]
        })
      ])();
    }
  },  {
    id: 'kilovolts',
    niveau: 1,
    titre: 'Volts et kilovolts',
    domaines: ['hta'],
    norme: 'IEC 60038 (tensions normales)',
    risque: "Confondre 20 kV et 20 V, c'est sous-estimer une tension mille fois plus forte. En HTA, l'arc s'amorce dans l'air avant même le contact : on ne s'approche d'une cellule qu'habilité et à distance.",
    creer() {
      if (parmi([true, false])) {
        const kV = parmi([15, 20, 30]);
        return {
          enonce: `Un poste de transformation est alimenté en ${kV} kV. Combien de volts cela fait-il ?`,
          aide: '1 kV = 1 000 V',
          unite: 'V', reponse: kV * 1000, donnees: { sens: 'kV→V', valeur: kV },
          solution: `${kV} kV × 1 000 = ${nb(kV * 1000, 0)} V`,
          explication: 'Le préfixe « kilo » (k) veut dire mille : 1 kV = 1 000 V. La HTA des postes (15 à 30 kV) est donc près de cent fois plus forte que la tension d\'une prise.',
          piege: 'Sur une plaque, « 20 kV / 410 V » mélange deux unités : convertis avant de comparer les tensions.',
          erreurs: [
            { valeur: kV * 100, message: 'Un kilo vaut mille, pas cent : 1 kV = 1 000 V.' },
            { valeur: kV * 10000, message: 'Un zéro de trop : 1 kV = 1 000 V, pas 10 000.' }
          ]
        };
      }
      const V = parmi([400, 230, 690]);
      return {
        enonce: `Une tension de ${V} V, combien de kilovolts cela fait-il ?`,
        aide: '1 kV = 1 000 V : on divise par 1 000',
        unite: 'kV', reponse: V / 1000, donnees: { sens: 'V→kV', valeur: V },
        solution: `${V} V ÷ 1 000 = ${nb(V / 1000, 3)} kV`,
        explication: 'Pour passer des volts aux kilovolts, on divise par 1 000 : la virgule recule de trois rangs. 400 V = 0,4 kV.',
        piege: 'La virgule recule de trois rangs, pas de deux : 400 V = 0,4 kV, pas 4 kV.',
        erreurs: [
          { valeur: V / 100, message: 'Tu as divisé par 100 : 1 kV = 1 000 V, on divise par 1 000.' },
          { valeur: V / 10000, message: 'Un zéro de trop : on divise par 1 000, pas par 10 000.' }
        ]
      };
    }
  },


  {
    id: 'courant-corps',
    niveau: 1,
    titre: 'Courant à travers le corps',
    domaines: ['securite'],
    norme: 'IEC 60479-1 · IEC 60364-4-41 (§ 411, différentiel 30 mA) · NF C 15-100 (25 V en local mouillé, 12 V en immersion)',
    risque: "À 230 V, quelques centaines de milliampères peuvent traverser le corps : fibrillation cardiaque, brûlures internes, chute de hauteur. La TBT n'est pas « sans risque » : en local mouillé, la tension limite tombe à 25 V, et à 12 V là où le corps est immergé.",
    creer() {
      const U = parmi([50, 230, 400]);
      // 50 V en local mouillé, pieds dans l'eau : peau mouillée, sans chaussures, seule la résistance du corps compte,
      // de l'ordre de 1 000 à 2 000 Ω (IEC 60479-1, impédance du corps en milieu mouillé).
      // 400 V main-main entre deux phases : corps seul, sans chaussures dans le circuit ; à cette tension l'impédance du
      // corps tombe vers 700 à 1 300 Ω (IEC 60479-1, impédance totale main-main), soit 300 à 570 mA.
      const R = U === 50 ? parmi([1000, 1500, 2000]) : U === 400 ? parmi([700, 1000, 1300]) : parmi([1000, 2000, 5000]);
      const I = U / R * 1000;
      return {
        enonce: U === 400
          ? `Contact main-main entre deux phases : ${U} V entre les mains. Résistance totale du corps, d'une main à l'autre : ${nb(R, 0)} Ω. Courant qui traverse le corps, en mA ?`
          : U === 50
            ? `Local mouillé, pieds dans l'eau : contact main-pieds avec une pièce sous ${U} V. Peau mouillée, pas de chaussures : résistance du corps seul, ${nb(R, 0)} Ω. Courant qui traverse le corps, en mA ?`
            : `Contact main-pieds avec une pièce sous ${U} V. Résistance totale (corps et chaussures) : ${nb(R, 0)} Ω. Courant qui traverse le corps, en mA ?`,
        unite: 'mA', reponse: I, donnees: { U, R },
        solution: `I = U / R = ${U} / ${nb(R, 0)} = ${nb(U / R, 3)} A = ${nb(I, 1)} mA`,
        explication: 'Loi d\'Ohm appliquée au corps : I = U / R. Ordres de grandeur en 50 Hz (IEC 60479-1) : 0,5 mA, seuil de perception ; une dizaine de mA, contraction musculaire, on ne peut plus lâcher ; fibrillation cardiaque dès quelques dizaines de mA si le passage dure plus d\'une seconde, et même en une fraction de seconde à quelques centaines de mA, ce que peut donner un contact franc en 230 V ou en 400 V. D\'où les différentiels 30 mA de protection des personnes : ils ne limitent pas le courant, ils coupent en une fraction de seconde dès qu\'une fuite vers la terre dépasse leur seuil. D\'une main à l\'autre entre deux phases, le courant ne fuit pas vers la terre : le différentiel ne le voit pas et ne coupe pas.',
        piege: 'La résistance du corps n\'est pas fixe : elle chute avec la tension, la sueur, l\'eau et la surface de contact. Des mains sèches ne protègent pas : sous 230 V, en contact franc, le corps laisse passer de l\'ordre de 100 à 300 mA. Des chaussures et un sol isolants peuvent ramener un courant main-pieds à quelques dizaines de mA, ce qui reste dangereux ; d\'une main à l\'autre, ils ne servent à rien.',
        erreurs: [
          { valeur: U / R, message: 'Résultat en ampères : multiplie par 1 000 pour l\'avoir en milliampères.' },
          { valeur: R / U, message: 'Tu as divisé R par U : le courant, c\'est I = U / R.' }
        ]
      };
    }
  },

  {
    id: 'rapport-transfo',
    niveau: 2,
    titre: 'Rapport d\'un transformateur de poste',
    domaines: ['hta', 'tri'],
    norme: 'IEC 60076-1',
    risque: "Une BT durablement trop haute fait vieillir les isolants et griller lampes et électronique ; trop basse, les moteurs chauffent et les contacteurs vibrent. La correction se fait par les prises du transformateur, hors tension, par du personnel habilité HTA.",
    creer() {
      const U1 = parmi([19.6, 20.4, 20.8, 21]);
      const U2 = U1 * 410 / 20;
      return {
        enonce: `Transformateur 20 kV / 410 V, à vide, prise centrale. La HTA est à ${nb(U1, 1)} kV. Tension entre phases au secondaire ?`,
        aide: 'Réponse au volt près',
        unite: 'V', reponse: U2, tolerance: 0.004, donnees: { U1 },
        solution: `U2 = U1 × U2n / U1n = ${nb(U1, 1)} × 410 / 20 = ${nb(U2, 1)} V`,
        explication: 'À vide, le transformateur divise toutes les tensions dans son rapport : U2 = U1 × U2n / U1n. La HTA varie de quelques % autour de 20 kV, la BT suit dans la même proportion. La plaque indique 410 V à vide : en charge, la chute interne ramène vers 400 V.',
        piege: 'Une BT « trop haute » le dimanche et « trop basse » en semaine n\'est pas une panne : c\'est la HTA qui varie avec la charge du réseau. On compare à la tension HTA du moment avant d\'accuser le transformateur.',
        erreurs: [
          { valeur: U1 * 400 / 20, message: 'Tu as pris 400 V : la plaque d\'un transformateur de poste donne la tension à vide, ici 410 V.' },
          { valeur: 410, message: 'La BT ne reste pas fixe à 410 V : elle suit les variations de la HTA, dans le rapport du transformateur.' }
        ]
      };
    }
  },

  // ---------------------------------------------------------------- Niveau II · Pratique courante
  {
    id: 'tensions-industrie',
    niveau: 2,
    titre: 'Réseaux industriels : 690 V et 230 V triphasé',
    domaines: ['tri'],
    norme: 'IEC 60038 (tensions normales)',
    risque: "Brancher un récepteur 230 V entre deux phases d'un réseau 400 V le détruit instantanément (alimentation électronique, bobine de contacteur), parfois avec un départ de feu. Et lire une plaque « 230/400 V » de travers mène au mauvais couplage du moteur.",
    creer() {
      const U = parmi([690, 230]);
      const V = U / RACINE3;
      const explication = 'En triphasé équilibré, la tension composée (entre deux phases) vaut √3 fois la tension simple (entre une phase et le neutre) : U = V × √3. Réseau 400 V → 230 V phase-neutre ; réseau 690 V (gros moteurs, éolien) → 400 V ; ancien réseau 230 V triphasé → 133 V.';
      const piege = 'Sur un réseau trois fils, sans neutre distribué, il n\'y a pas de tension simple à lire : une mesure phase-terre y dépend du schéma de liaison à la terre (en IT, une phase peut se retrouver presque au potentiel de la terre).';
      return parmi([
        () => ({
          enonce: `Réseau triphasé ${U} V entre phases, neutre distribué. Quelle tension dois-tu lire entre une phase et le neutre ?`,
          unite: 'V', reponse: V, donnees: { U, demande: 'V' },
          solution: `V = U / √3 = ${U} / 1,732 = ${nb(V, 1)} V`,
          explication, piege,
          erreurs: [
            { valeur: U * RACINE3, message: 'Tu as multiplié par √3 : la tension simple est la plus petite des deux, V = U / √3.' },
            { valeur: U / 2, message: 'Ce n\'est pas une moitié : en triphasé, le rapport entre U et V vaut √3 (1,732), pas 2.' }
          ]
        }),
        () => ({
          enonce: `Entre une phase et le neutre d'un réseau triphasé, tu lis ${nb(V, 0)} V. Quelle tension dois-tu lire entre deux phases ?`,
          unite: 'V', reponse: U, donnees: { U, demande: 'U' },
          solution: `U = V × √3 = ${nb(V, 0)} × 1,732 = ${nb(U, 0)} V`,
          explication, piege,
          erreurs: [
            { valeur: V / RACINE3, message: 'Tu as divisé par √3 : entre deux phases, la tension est plus grande, U = V × √3.' },
            { valeur: V * 2, message: 'Les deux tensions simples ne s\'additionnent pas : elles sont décalées de 120°. U = V × √3, pas 2 × V.' }
          ]
        })
      ])();
    }
  },  {
    id: 'triphase',
    niveau: 2,
    titre: 'Puissances en triphasé',
    norme: 'IEC 80000-6 (puissances active, réactive, apparente)',
    domaines: ["tri"],
    risque: "Confondre kW, kVA et kvar, c'est mal choisir un transformateur ou un groupe électrogène, qui se dimensionnent en kVA : choisi sur des kW avec un mauvais cos φ, le groupe s'écroule à la première grosse charge inductive.",
    creer() {
      const U = 400;
      const I = entier(4, 60);
      const cos = parmi([0.75, 0.8, 0.85, 0.9]);
      const sin = Math.sqrt(1 - cos ** 2);
      const S = RACINE3 * U * I / 1000;
      const P = S * cos;
      const Q = S * sin;
      const commun = {
        donnees: { U, I, cos },
        explication: 'En triphasé équilibré : P = √3 × U × I × cos φ (W), Q = √3 × U × I × sin φ (var), S = √3 × U × I (VA), avec U la tension composée (entre phases) et I le courant de ligne. Divise par 1 000 pour passer en kW, kvar, kVA.',
        piege: 'Utiliser la tension simple V = 230 V avec le √3 (résultat √3 fois trop petit), ou oublier de diviser par 1 000.'
      };
      const contexte = `Récepteur triphasé sur réseau 400 V : I = ${I} A, cos φ = ${nb(cos)}.`;
      return parmi([
        () => ({
          ...commun,
          enonce: `${contexte} Puissance active P ?`,
          unite: 'kW', reponse: P,
          solution: `P = √3 × U × I × cos φ = 1,732 × 400 × ${I} × ${nb(cos)} = ${nb(P * 1000, 0)} W ≈ ${nb(P)} kW`,
          erreurs: [
            { valeur: P / RACINE3, message: 'Résultat √3 fois trop petit : as-tu oublié le √3, ou pris V = 230 V au lieu de U = 400 V ?' },
            { valeur: S, message: "Tu as oublié cos φ : ça, c'est la puissance apparente S en kVA." }
          ]
        }),
        () => ({
          ...commun,
          enonce: `${contexte} Puissance apparente S ?`,
          unite: 'kVA', reponse: S,
          solution: `S = √3 × U × I = 1,732 × 400 × ${I} = ${nb(S * 1000, 0)} VA ≈ ${nb(S)} kVA`,
          erreurs: [
            { valeur: S / RACINE3, message: 'Résultat √3 fois trop petit : as-tu oublié le √3, ou pris V = 230 V au lieu de U = 400 V ?' },
            { valeur: P, message: "Tu as multiplié par cos φ : ça donne P (kW). S n'utilise pas cos φ." }
          ]
        }),
        () => ({
          ...commun,
          enonce: `${contexte} Puissance réactive Q ?`,
          unite: 'kvar', reponse: Q,
          solution: `sin φ = √(1 − cos²φ) = ${nb(sin, 3)} ; Q = √3 × U × I × sin φ = 1,732 × 400 × ${I} × ${nb(sin, 3)} ≈ ${nb(Q)} kvar`,
          erreurs: [
            { valeur: Q / RACINE3, message: 'Résultat √3 fois trop petit : as-tu oublié le √3, ou pris V = 230 V au lieu de U = 400 V ?' },
            { valeur: P, message: 'Tu as utilisé cos φ au lieu de sin φ : ça donne P.' },
            { valeur: S * (1 - cos), message: 'sin φ ≠ 1 − cos φ : on calcule sin φ = √(1 − cos²φ).' }
          ]
        })
      ])();
    }
  },

  {
    id: 'intensite',
    niveau: 2,
    titre: 'Intensité nominale moteur',
    domaines: ["tri"],
    norme: "IEC 60947-4-1",
    risque: "Un In mal calculé fausse le réglage de la protection : trop haut, le moteur grille sur une surcharge sans que rien ne déclenche ; trop bas, la machine s'arrête en production, et quelqu'un finit par « monter le réglage ».",
    creer() {
      const Pu = parmi([1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15]);
      const eta = parmi([0.82, 0.85, 0.87, 0.89, 0.91]);
      const cos = parmi([0.78, 0.8, 0.82, 0.85]);
      const In = Pu * 1000 / (RACINE3 * 400 * eta * cos);
      return {
        enonce: `Moteur triphasé 400 V : Pu = ${nb(Pu)} kW, η = ${nb(eta)}, cos φ = ${nb(cos)}. Intensité nominale In ?`,
        unite: 'A', reponse: In, donnees: { Pu, eta, cos },
        solution: `In = Pu / (√3 × U × η × cos φ) = ${nb(Pu * 1000, 0)} / (1,732 × 400 × ${nb(eta)} × ${nb(cos)}) = ${nb(In)} A`,
        explication: 'In = Pu / (√3 × U × η × cos φ), avec Pu en watts. Pourquoi : la plaque donne la puissance UTILE (mécanique) ; on remonte à la puissance absorbée Pa = Pu / η, puis au courant : I = Pa / (√3 × U × cos φ).',
        piege: 'Oublier η : on calcule alors le courant d\'un moteur parfait, trop faible. Et convertir les kW en W avant de diviser.',
        erreurs: [
          { valeur: In * eta * cos, message: 'Tu as oublié à la fois η et cos φ : I = Pu / (√3 × U) ne vaudrait que pour un moteur parfait.' },
          { valeur: In * eta, message: 'Tu as oublié le rendement η : la plaque donne la puissance utile, l\'absorbée vaut Pu / η.' },
          { valeur: In * cos, message: 'Tu as oublié cos φ au dénominateur.' },
          { valeur: In * RACINE3, message: 'Résultat √3 fois trop grand : as-tu oublié le √3 au dénominateur ?' }
        ]
      };
    }
  },

  {
    id: 'couplage',
    niveau: 2,
    titre: 'Couplage étoile / triangle',
    domaines: ["tri"],
    norme: "IEC 60034-1 (plaque moteur)",
    risque: "Un moteur 230/400 V couplé en triangle sur un réseau 400 V voit 400 V sur chaque enroulement au lieu de 230 V : courant multiplié, isolant détruit en quelques minutes, fumée dans l'armoire.",
    creer() {
      return parmi([
        () => {
          const cas = parmi([
            { plaque: '230/400 V', reponse: 'Étoile', solution: "Chaque enroulement supporte la plus petite tension de la plaque : 230 V. Sur 400 V, l'étoile donne 400 / √3 = 230 V par enroulement → étoile." },
            { plaque: '400/690 V', reponse: 'Triangle', solution: 'Chaque enroulement supporte la plus petite tension de la plaque : 400 V. Sur 400 V, le triangle met 400 V sur chaque enroulement → triangle.' }
          ]);
          return {
            enonce: `Plaque moteur : ${cas.plaque}. Réseau triphasé 400 V. Quel couplage ?`,
            choix: ['Étoile', 'Triangle'], reponse: cas.reponse, donnees: { plaque: cas.plaque },
            solution: cas.solution,
            explication: 'Règle : la PLUS PETITE tension de la plaque est celle que supporte un enroulement. On choisit le couplage qui met exactement cette tension sur chaque enroulement : en étoile, un enroulement reçoit U / √3 ; en triangle, il reçoit U.',
            piege: 'Coupler en triangle un moteur 230/400 V sur un réseau 400 V : chaque enroulement reçoit 400 V au lieu de 230 V, il chauffe et grille en quelques minutes.'
          };
        },
        () => {
          const U = parmi([400, 690]);
          const V = U / RACINE3;
          return {
            enonce: `Moteur couplé en étoile sur un réseau ${U} V. Tension aux bornes d'un enroulement ?`,
            unite: 'V', reponse: V, donnees: { U },
            solution: `En étoile : V = U / √3 = ${U} / 1,732 = ${nb(V)} V`,
            explication: 'En étoile, chaque enroulement est entre une phase et le point commun (le « neutre » du moteur) : il reçoit la tension simple V = U / √3. Le courant dans l\'enroulement est égal au courant de ligne.',
            piege: 'Diviser par 3 au lieu de √3 (1,732), ou multiplier par √3.',
            erreurs: [
              { valeur: U * RACINE3, message: 'Tu as multiplié par √3 : en étoile, la tension par enroulement est plus petite que U, on divise.' },
              { valeur: U / 3, message: 'On divise par √3 (1,732), pas par 3.' }
            ]
          };
        },
        () => {
          const I = entier(8, 60);
          const J = I / RACINE3;
          return {
            enonce: `Moteur couplé en triangle, courant de ligne I = ${I} A. Courant J dans un enroulement ?`,
            unite: 'A', reponse: J, donnees: { I },
            solution: `En triangle : J = I / √3 = ${I} / 1,732 = ${nb(J)} A`,
            explication: 'En triangle, chaque enroulement est branché entre deux phases (il reçoit U), et le courant de ligne se partage entre deux enroulements : J = I / √3.',
            piege: 'La pince ampèremétrique sur un câble d\'alimentation mesure I (courant de ligne), jamais J.',
            erreurs: [
              { valeur: I * RACINE3, message: 'Tu as multiplié par √3 : en triangle, le courant dans l\'enroulement est plus petit que le courant de ligne.' },
              { valeur: I / 3, message: 'On divise par √3, pas par 3.' }
            ]
          };
        },
        () => {
          const Id = parmi([60, 90, 120, 150, 180, 240]);
          return {
            enonce: `Démarrage étoile-triangle : en direct (triangle), le courant de démarrage serait de ${Id} A. Courant de démarrage en étoile ?`,
            unite: 'A', reponse: Id / 3, donnees: { Id },
            solution: `En étoile, le courant de ligne au démarrage est divisé par 3 : ${Id} / 3 = ${nb(Id / 3)} A`,
            explication: 'Au démarrage en étoile, le courant de ligne (celui du câble) est divisé par 3. Pourquoi 3 : chaque enroulement reçoit U / √3 au lieu de U, son propre courant est divisé par √3. Et en triangle, la ligne portait √3 fois le courant d\'un enroulement ; en étoile, elle en porte une seule fois. Au total : √3 × √3 = 3. Le couple de démarrage est lui aussi divisé par 3.',
            piege: 'Le démarrage étoile-triangle ne convient qu\'aux machines qui démarrent à vide ou peu chargées : avec un couple divisé par 3, une charge lourde ne démarre pas.',
            erreurs: [{ valeur: Id / RACINE3, message: 'Le rapport est 3, pas √3 : la tension par enroulement et le passage triangle → étoile apportent chacun un facteur √3.' }]
          };
        }
      ])();
    }
  },

  {
    id: 'chute-mono',
    niveau: 2,
    titre: 'Chute de tension en monophasé',
    domaines: ["mono-bt"],
    norme: "NF C 15-100 (§ 525)",
    risque: "Câble trop long ou trop fin : la chute de tension fait mal démarrer les moteurs monophasés, et la section trop faible chauffe. Une longue rallonge restée enroulée peut fondre.",
    creer() {
      const { S, I } = parmi([
        { S: 1.5, I: 10 }, { S: 2.5, I: 16 }, { S: 2.5, I: 20 },
        { S: 4, I: 25 }, { S: 6, I: 32 }, { S: 10, I: 40 }
      ]);
      const L = parmi([15, 20, 25, 30, 40, 50]);
      const du = 2 * RHO_CUIVRE * L * I / S;
      const cable = `câble cuivre ${nb(S)} mm², L = ${L} m, I = ${I} A`;
      const commun = {
        aide: 'ρ cuivre = 0,0225 Ω·mm²/m · cos φ = 1 (réactance négligée)',
        explication: 'En monophasé, le courant fait l\'aller ET le retour : ΔU = 2 × ρ × L × I / S (charge résistive, cos φ ≈ 1, réactance du câble négligée). En % : ΔU% = ΔU / 230 × 100. Pour une installation alimentée par le réseau public BT, la NF C 15-100 limite la chute de tension à 3 % pour l\'éclairage et 5 % pour les autres usages.',
        piege: 'Oublier le facteur 2 de l\'aller-retour, ou prendre ρ = 0,017 (cuivre à 20 °C) au lieu de 0,0225 (cuivre en service, plus chaud).'
      };
      return parmi([
        () => ({
          ...commun,
          enonce: `Circuit monophasé 230 V, ${cable}. Chute de tension ΔU ?`,
          unite: 'V', reponse: du, donnees: { S, I, L, en: 'V' },
          solution: `ΔU = 2 × ρ × L × I / S = 2 × 0,0225 × ${L} × ${I} / ${nb(S)} = ${nb(du)} V`,
          erreurs: [{ valeur: du / 2, message: 'Résultat deux fois trop petit : as-tu oublié le 2 de l\'aller-retour ?' }]
        }),
        () => ({
          ...commun,
          enonce: `Circuit monophasé 230 V, ${cable}. Chute de tension en % ?`,
          unite: '%', reponse: du / 230 * 100, donnees: { S, I, L, en: '%' },
          solution: `ΔU = 2 × ρ × L × I / S = ${nb(du)} V ; ΔU % = ${nb(du)} / 230 × 100 = ${nb(du / 230 * 100)} %`,
          erreurs: [
            { valeur: du / 2 / 230 * 100, message: 'Résultat deux fois trop petit : as-tu oublié le 2 de l\'aller-retour ?' },
            { valeur: du, message: 'Tu as donné ΔU en volts : pour un pourcentage, divise par 230 et multiplie par 100.' }
          ]
        })
      ])();
    }
  },

  {
    id: 'charge-moteur',
    niveau: 2,
    titre: 'Courant mesuré et plaque moteur',
    domaines: ["tri"],
    norme: "IEC 60034-1",
    risque: "Un moteur qui tire durablement plus que son In vieillit vite : chaque dizaine de degrés de trop divise environ par deux la durée de vie de son isolant. Un courant très inférieur à l'In peut aussi signaler un accouplement cassé ou une pompe désamorcée.",
    creer() {
      const moteur = parmi([{ P: 4, I: 8.2 }, { P: 5.5, I: 11 }, { P: 7.5, I: 14.8 }, { P: 11, I: 21.5 }]);
      const plaque = parmi([
        { tensions: '230/400 V', courants: [moteur.I * RACINE3, moteur.I], In: moteur.I, autre: moteur.I * RACINE3, couplage: 'étoile' },
        { tensions: '400/690 V', courants: [moteur.I, moteur.I / RACINE3], In: moteur.I, autre: moteur.I / RACINE3, couplage: 'triangle' }
      ]);
      const taux = parmi([0.55, 0.7, 0.85, 0.95, 1.08]);
      const mesures = [1.01, 0.98, 1.0].map(k => Math.round(moteur.I * taux * k * 10) / 10);
      const moyenne = mesures.reduce((a, b) => a + b, 0) / 3;
      const reponse = moyenne / plaque.In * 100;
      const lecture = `${nb(plaque.courants[0], 1)}/${nb(plaque.courants[1], 1)} A`;
      return {
        enonce: `Plaque moteur : ${nb(moteur.P)} kW, ${plaque.tensions}, ${lecture}. Réseau 400 V. À la pince, tu mesures ${mesures.map(m => nb(m, 1)).join(' A, ')} A. Charge du moteur en % de son In ?`,
        unite: '%', reponse, donnees: { In: plaque.In, mesures },
        solution: `Sur 400 V, le moteur est couplé en ${plaque.couplage} : In = ${nb(plaque.In, 1)} A. I moyen = (${mesures.map(m => nb(m, 1)).join(' + ')}) / 3 = ${nb(moyenne)} A ; charge = ${nb(moyenne)} / ${nb(plaque.In, 1)} × 100 = ${nb(reponse, 1)} %`,
        explication: 'Sur la plaque, chaque courant correspond à une tension : on prend celui de la tension du réseau (ici 400 V). Comparer le courant mesuré à cet In dit tout de suite si le moteur est sain : durablement au-dessus de 100 %, il chauffe (surcharge mécanique, tension basse, déséquilibre) ; très en dessous de 50 %, il est surdimensionné et son cos φ se dégrade.',
        piege: 'Lire le mauvais courant sur la plaque, ou mesurer en sortie de variateur avec une pince non TRMS : elle sous-estime nettement le courant sur une forme d\'onde déformée.',
        erreurs: [
          { valeur: moyenne / plaque.autre * 100, message: 'Tu as pris l\'autre courant de la plaque : sur un réseau 400 V, c\'est celui qui correspond à 400 V qui compte.' },
          { valeur: plaque.In / moyenne * 100, message: 'Rapport inversé : charge = I mesuré / In × 100.' }
        ]
      };
    }
  },

  {
    id: 'chute-24v',
    niveau: 2,
    titre: 'Chute de tension en 24 V DC',
    domaines: ['tbt-cc'],
    norme: 'IEC 61131-2 · NF C 15-100 (§ 525)',
    risque: "Sous-alimentée, une électrovanne colle mal ou vibre, sa bobine chauffe, et le vérin peut ne pas finir sa course : capteur de fin de course jamais atteint, machine bloquée en cycle, ou mouvement incomplet là où quelqu'un croit la pièce bloquée.",
    creer() {
      const P = parmi([12, 18, 24]);
      const I = P / 24;
      const S = parmi([0.5, 0.75, 1]);
      const L = parmi([40, 50, 60, 80]);
      const du = 2 * RHO_CUIVRE * L * I / S;
      const U = 24 - du;
      return {
        enonce: `Électrovanne 24 V DC de ${P} W, à ${L} m de l'alimentation, câble cuivre ${nb(S)} mm². L'alimentation délivre 24,0 V. Quelle tension dois-tu lire aux bornes de l'électrovanne, bobine alimentée ?`,
        aide: 'ρ cuivre = 0,0225 Ω·mm²/m · I = P / 24 V · réponse au dixième de volt',
        unite: 'V', reponse: U, tolerance: 0.004, donnees: { P, S, L },
        solution: `I = ${P} / 24 = ${nb(I, 3)} A ; ΔU = 2 × 0,0225 × ${L} × ${nb(I, 3)} / ${nb(S)} = ${nb(du)} V ; U = 24 − ${nb(du)} = ${nb(U)} V`,
        explication: 'Même formule qu\'en monophasé : ΔU = 2 × ρ × L × I / S, aller et retour (le + et le 0 V). En 24 V, chaque volt perdu pèse lourd : 1 V, c\'est déjà plus de 4 %. Beaucoup d\'électrovannes ne garantissent leur fonctionnement que jusqu\'à −10 % (21,6 V) : vérifie la notice.',
        piege: 'Une longueur sans importance en 230 V devient critique en 24 V. Mesure toujours bobine alimentée : à vide, tu lis 24 V partout et la chute reste invisible.',
        erreurs: [
          { valeur: 24 - du / 2, message: 'Tu n\'as compté qu\'un conducteur : le courant va par le + et revient par le 0 V (facteur 2).' },
          { valeur: du, message: 'Tu as donné la chute ΔU, pas la tension à lire aux bornes de l\'électrovanne.' },
          { valeur: 24 + du, message: 'La chute se retranche de la tension de départ, elle ne s\'ajoute pas.' }
        ]
      };
    }
  },

  {
    id: 'contact-tt',
    niveau: 2,
    titre: 'Défaut d\'isolement en schéma TT',
    domaines: ['securite', 'mono-bt'],
    norme: 'IEC 60364-4-41 (§ 411.5, schéma TT) · UL = 50 V en local sec',
    risque: "Une prise de terre trop résistante laisse une masse en défaut sous une tension dangereuse : si le courant de défaut reste sous le seuil du différentiel, rien ne coupe, et la personne qui touche la carcasse est traversée par le courant.",
    creer() {
      return parmi([
        () => {
          const Ra = parmi([30, 50, 80, 100]);   // toujours au moins 2 × Rb : l'erreur « Rb × Id » reste distincte
          const Rb = parmi([5, 10, 15]);
          const Id = 230 / (Ra + Rb);
          const Uc = Ra * Id;
          return {
            enonce: `Schéma TT. Une phase touche la carcasse métallique d'une machine. Prise de terre des masses Ra = ${Ra} Ω, prise de terre du neutre Rb = ${Rb} Ω. Tension de contact sur la carcasse ?`,
            aide: 'U0 = 230 V · on néglige les câbles',
            unite: 'V', reponse: Uc, donnees: { type: 'uc', Ra, Rb },
            solution: `Id = 230 / (${Ra} + ${Rb}) = ${nb(Id)} A ; Uc = Ra × Id = ${Ra} × ${nb(Id)} = ${nb(Uc, 1)} V`,
            explication: 'En TT, le courant de défaut traverse les deux prises de terre en série : Id = U0 / (Ra + Rb). La carcasse monte à Uc = Ra × Id. Au-delà de 50 V (local sec), c\'est dangereux : le différentiel doit couper.',
            piege: 'Le courant de défaut ne fait que quelques ampères : un disjoncteur de 16 A ne le voit même pas. En TT, seul le différentiel protège contre ce défaut.',
            erreurs: [
              { valeur: Rb * Id, message: 'Tu as calculé la tension aux bornes de Rb (la terre du neutre). La personne touche la carcasse : c\'est Ra × Id.' },
              { valeur: 230, message: 'Les deux prises de terre forment un diviseur de tension : la carcasse ne monte pas à 230 V, mais à Ra / (Ra + Rb) × 230.' }
            ]
          };
        },
        () => {
          const IdnMA = parmi([30, 100, 300, 500]);
          const RaMax = 50 / (IdnMA / 1000);
          return {
            enonce: `Schéma TT, local sec (UL = 50 V). Les masses sont protégées par un différentiel de ${IdnMA} mA. Valeur maximale de la prise de terre Ra ?`,
            unite: 'Ω', reponse: RaMax, donnees: { type: 'ramax', IdnMA },
            solution: `Ra ≤ UL / IΔn = 50 / ${nb(IdnMA / 1000, 3)} = ${nb(RaMax, 1)} Ω`,
            explication: 'Condition de protection en TT : Ra × IΔn ≤ UL. Au seuil de déclenchement du différentiel, la carcasse ne doit pas dépasser 50 V (25 V en local mouillé). D\'où Ra ≤ UL / IΔn, avec IΔn en ampères.',
            piege: 'Avec un 30 mA, une terre médiocre suffit encore au calcul, mais on la veut toujours la plus basse possible ; un différentiel de tête à 300 ou 500 mA exige une terre bien plus basse. Ra se mesure (telluromètre ou boucle de défaut), elle ne se suppose pas.',
            erreurs: [
              { valeur: 25 / (IdnMA / 1000), message: '25 V, c\'est la limite des locaux mouillés. Ici, local sec : UL = 50 V.' },
              { valeur: 50 * IdnMA / 1000, message: 'Tu as multiplié : la condition Ra × IΔn ≤ UL donne Ra ≤ UL / IΔn.' }
            ]
          };
        }
      ])();
    }
  },

  {
    id: 'prise-transfo',
    niveau: 2,
    titre: 'Prises de réglage d\'un transformateur',
    domaines: ['hta'],
    norme: 'IEC 60076-1 · NF C 18-510',
    risque: "Manœuvrer le changeur de prises sous tension, c'est ouvrir un enroulement en charge dans la cuve : arc dans l'huile, gaz, déclenchement du DGPT2 au mieux, éclatement de la cuve au pire. Et une prise réglée dans le mauvais sens aggrave l'écart de tension sur tout le site.",
    creer() {
      const { U1, p } = parmi([{ U1: 20.6, p: 2.5 }, { U1: 20.8, p: 2.5 }, { U1: 21.2, p: 5 }, { U1: 19.4, p: -2.5 }, { U1: 19.2, p: -2.5 }]);
      const U2 = U1 * 410 / (20 * (1 + p / 100));
      const prise = `${p > 0 ? '+' : '−'}${nb(Math.abs(p), 1)} %`;
      return {
        enonce: `Transformateur 20 kV / 410 V, à vide. La HTA est à ${nb(U1, 1)} kV ; pour corriger la BT, la prise a été passée sur ${prise}. Tension BT à vide ?`,
        aide: 'Réponse au volt près',
        unite: 'V', reponse: U2, tolerance: 0.004, donnees: { U1, p },
        solution: `Primaire réglé pour 20 × (1 ${p > 0 ? '+' : '−'} ${nb(Math.abs(p) / 100, 3)}) = ${nb(20 * (1 + p / 100), 2)} kV ; U2 = ${nb(U1, 1)} × 410 / ${nb(20 * (1 + p / 100), 2)} = ${nb(U2, 1)} V`,
        explication: 'Une prise « +2,5 % » ajoute des spires au primaire : le transformateur attend 20,5 kV pour donner 410 V. À HTA égale, la BT baisse donc de 2,5 %. Pour baisser une BT trop haute, on monte la prise ; pour la remonter, on la baisse. U2 = U1 × 410 / (20 × (1 + prise)).',
        piege: 'Le sens des prises se trompe facilement : on raisonne sur le primaire, pas sur la BT. Et le changeur de prises se manœuvre transformateur hors tension, consigné côté HTA et côté BT.',
        erreurs: [
          { valeur: U1 * 410 / 20 * (1 + p / 100), message: 'Tu as appliqué la prise dans le mauvais sens : une prise positive ajoute des spires au primaire, elle fait BAISSER la BT.' },
          { valeur: U1 * 410 / 20, message: 'Tu as oublié la prise : le transformateur n\'est plus réglé pour 20 kV mais pour 20 × (1 + prise).' }
        ]
      };
    }
  },

  // Vérifications d'installation (mise en service, contrôle périodique)
  {
    id: 'continuite-pe',
    niveau: 2,
    titre: 'Continuité du conducteur de protection',
    domaines: ['securite', 'mono-bt'],
    norme: 'IEC 60364-6 · IEC 61557-4',
    risque: "Un PE coupé ne se voit jamais en fonctionnement normal. Au premier défaut, la carcasse reste sous 230 V, le différentiel ne voit pas de fuite, et c'est la main de l'utilisateur qui ferme le circuit.",
    creer() {
      const L = parmi([15, 25, 40]);
      const S = parmi([1.5, 2.5, 6]);
      const R = 0.018 * L / S;
      return {
        enonce: `Contrôle de continuité avant mise en service : conducteur vert-jaune (PE) de ${nb(S, 1)} mm², ${L} m entre la barrette de terre et la dernière prise. Résistance attendue ?`,
        aide: 'R = ρ × L / S, cuivre froid ρ = 0,018 Ω·mm²/m',
        unite: 'Ω', reponse: R, donnees: { L, S },
        solution: `R = 0,018 × ${L} / ${nb(S, 1)} = ${nb(R, 3)} Ω`,
        explication: 'On mesure le seul conducteur PE, de la barrette de terre à la borne de terre de la prise : R = ρ × L / S. Une lecture proche de cette valeur prouve la continuité ; OL ou plusieurs ohms signalent une connexion ouverte ou desserrée. On compare à une mesure faite à froid : ρ ≈ 0,018 Ω·mm²/m. Les calculs de défaut (longueur maximale, chute de tension) gardent 0,0225, la valeur de la NF C 15-100 pour le cuivre chaud.',
        piege: 'Mesure circuit consigné, au contrôleur d\'installation (200 mA) : un multimètre en Ω peut afficher une bonne valeur à travers une connexion qui ne tiendrait pas un courant de défaut.',
        erreurs: [
          { valeur: 2 * R, message: 'Pas d\'aller-retour ici : on mesure le seul conducteur PE, sur une longueur.' },
          { valeur: 0.0225 * L / S, message: 'Tu as pris 0,0225, la résistivité du cuivre chaud, celle des calculs de défaut : une continuité se mesure à froid, ρ ≈ 0,018.' },
          { valeur: 0.018 * L * S, message: 'La section divise : plus le conducteur est gros, plus sa résistance est faible. R = ρ × L / S.' }
        ]
      };
    }
  },

  {
    id: 'test-ddr',
    niveau: 2,
    titre: 'Seuil de déclenchement d\'un différentiel',
    domaines: ['securite', 'mono-bt'],
    norme: 'IEC 61008-1 · IEC 61557-6',
    risque: "Un différentiel 30 mA qui ne déclenche qu'à 45 mA, ou plus du tout, laisse passer à travers le corps un courant capable de bloquer la respiration. Le bouton test ne dit rien de son seuil réel.",
    creer() {
      const IdnMA = parmi([30, 30, 300]);
      const I = Math.round(IdnMA * parmi([0.6, 0.7, 0.75, 0.8, 0.9]));
      const pct = I / IdnMA * 100;
      return {
        enonce: `Test de rampe au contrôleur : un différentiel ${IdnMA} mA déclenche à ${I} mA. Seuil de déclenchement, en % de IΔn ?`,
        aide: 'Seuil = I mesuré / IΔn × 100',
        unite: '%', reponse: pct, donnees: { I, IdnMA },
        solution: `${I} / ${IdnMA} × 100 = ${nb(pct, 1)} %`,
        explication: 'En courant alternatif sinusoïdal, un différentiel conforme ne déclenche pas sous 50 % de IΔn, et déclenche au plus tard à 100 % de IΔn (en courant redressé, la plage d\'un type A est plus large). Un seuil entre 50 et 100 % est donc normal ; au-delà de 100 %, il faut le remplacer.',
        piege: 'Le bouton « T » prouve seulement que le mécanisme bouge. Seul le contrôleur, branché sur une prise, mesure le seuil et le temps de déclenchement.',
        erreurs: [
          { valeur: IdnMA / I * 100, message: 'Rapport inversé : on divise le courant mesuré par IΔn, pas l\'inverse.' },
          { valeur: I / IdnMA, message: 'Il manque le × 100 : on veut un pourcentage de IΔn.' }
        ]
      };
    }
  },

  {
    id: 'terre-mesuree',
    niveau: 2,
    titre: 'Résistance de terre mesurée',
    domaines: ['securite', 'mono-bt'],
    norme: 'IEC 60364-4-41 (§ 411.5, schéma TT) · IEC 61557-5',
    risque: "Une terre trop résistante derrière un différentiel peu sensible laisse la carcasse en défaut monter au-delà de 50 V sans que rien ne coupe : la personne qui la touche est électrisée.",
    creer() {
      const Ra = parmi([40, 80, 120, 160]);
      const IdnMA = parmi([300, 500]);
      const Uc = Ra * IdnMA / 1000;
      return {
        enonce: `Au telluromètre, la prise de terre des masses mesure Ra = ${Ra} Ω. Différentiel de tête ${IdnMA} mA. Tension de contact au seuil de déclenchement (Ra × IΔn) ?`,
        aide: 'Uc = Ra × IΔn, avec IΔn en ampères · limite 50 V en local sec',
        unite: 'V', reponse: Uc, donnees: { Ra, IdnMA },
        solution: `Uc = ${Ra} × ${nb(IdnMA / 1000, 1)} = ${nb(Uc, 0)} V ${Uc <= 50 ? '≤ 50 V : conforme' : '> 50 V : non conforme'}`,
        explication: 'En schéma TT, au seuil de déclenchement du différentiel, la carcasse monte à Ra × IΔn. Il faut rester sous 50 V en local sec (25 V en local mouillé), sinon on améliore la terre ou on prend un différentiel plus sensible.',
        piege: 'Une terre se mesure par temps sec comme par temps humide : elle varie avec les saisons. On note la date et les conditions pour comparer d\'une année sur l\'autre.',
        erreurs: [
          { valeur: Ra / (IdnMA / 1000), message: 'Tu as divisé : la tension de contact vaut Ra × IΔn.' },
          { valeur: 50 / (IdnMA / 1000), message: 'Ça, c\'est la terre maximale admise (50 V / IΔn). On demande la tension de contact avec la terre mesurée.' }
        ]
      };
    }
  },

  // ---------------------------------------------------------------- Niveau III · Cas complexes
  {
    id: 'chute-tri',
    niveau: 3,
    titre: 'Chute de tension en triphasé',
    domaines: ["tri"],
    norme: "NF C 15-100 (§ 525)",
    risque: "Au démarrage, le courant vaut 6 à 8 fois l'In : une ligne déjà limite en régime établi fait chuter la tension au point que le moteur ne décolle pas, chauffe, et que les contacteurs voisins retombent.",
    creer() {
      const { S, I } = parmi([{ S: 2.5, I: 20 }, { S: 4, I: 25 }, { S: 6, I: 32 }, { S: 10, I: 50 }, { S: 16, I: 63 }]);
      const L = parmi([30, 40, 50, 60, 80]);
      const du = RACINE3 * RHO_CUIVRE * L * I / S;
      return {
        enonce: `Ligne triphasée 400 V, câble cuivre ${nb(S)} mm², L = ${L} m, I = ${I} A. Chute de tension en % ?`,
        aide: 'ρ cuivre = 0,0225 Ω·mm²/m · cos φ = 1 (réactance négligée)',
        unite: '%', reponse: du / 400 * 100, donnees: { S, I, L },
        solution: `ΔU = √3 × ρ × L × I / S = 1,732 × 0,0225 × ${L} × ${I} / ${nb(S)} = ${nb(du)} V ; ΔU % = ${nb(du)} / 400 × 100 = ${nb(du / 400 * 100)} %`,
        explication: 'En triphasé équilibré, aucun courant ne revient par le neutre : la chute de tension entre phases vaut ΔU = √3 × ρ × L × I / S (cos φ ≈ 1, réactance négligée), à rapporter à U = 400 V. (Formule générale du guide UTE C 15-105 : u = b × (ρ × L / S × cos φ + λ × L × sin φ) × I, avec b = 1 en triphasé et b = 2 en monophasé, u étant rapportée à la tension simple.)',
        piege: 'Mettre le facteur 2 du monophasé, ou rapporter une chute mesurée entre phases à 230 V.',
        erreurs: [
          { valeur: 2 * RHO_CUIVRE * L * I / S / 400 * 100, message: '2 au lieu de √3 : en triphasé équilibré, il n\'y a pas de retour par le neutre, le facteur est √3.' },
          { valeur: du / 230 * 100, message: 'Tu as rapporté une chute entre phases à 230 V : rapporte-la à U = 400 V.' }
        ]
      };
    }
  },

  {
    id: 'compensation',
    niveau: 3,
    titre: 'Compensation du réactif',
    domaines: ["tri"],
    norme: "IEC 60831-1",
    risque: "Une batterie de condensateurs surdimensionnée surcompense : surtensions, résonance avec les harmoniques des variateurs, condensateurs qui gonflent ou éclatent. Et une batterie reste chargée après coupure : on attend la décharge et on vérifie avant d'intervenir.",
    creer() {
      const P = parmi([50, 80, 120, 200]);
      const cos1 = parmi([0.7, 0.75, 0.8]);
      const cos2 = parmi([0.93, 0.95]);
      const t1 = tanDe(cos1);
      const t2 = tanDe(cos2);
      const Qc = P * (t1 - t2);
      return {
        enonce: `Atelier : P = ${P} kW, cos φ = ${nb(cos1)}. On veut relever le cos φ à ${nb(cos2)}. On donne tan φ1 = ${nb(t1, 3)} et tan φ2 = ${nb(t2, 3)}. Puissance réactive des condensateurs Qc ?`,
        unite: 'kvar', reponse: Qc, donnees: { P, cos1, cos2 },
        solution: `tan φ1 = ${nb(t1, 3)} et tan φ2 = ${nb(t2, 3)} (donnés ; sinon, calculatrice scientifique : tan(arccos ${nb(cos1)})) ; Qc = P × (tan φ1 − tan φ2) = ${P} × (${nb(t1, 3)} − ${nb(t2, 3)}) = ${nb(Qc)} kvar`,
        explication: 'Avant compensation, l\'atelier consomme Q1 = P × tan φ1 ; on veut ne plus prendre au réseau que Q2 = P × tan φ2. Les condensateurs fournissent la différence : Qc = P × (tan φ1 − tan φ2). P ne change pas : un condensateur ne consomme quasiment pas de puissance active.',
        piege: 'Soustraire les cos φ au lieu des tan φ, ou arrondir les tan φ trop tôt (garde au moins 3 décimales).',
        erreurs: [
          { valeur: P * (cos2 - cos1), message: 'On soustrait les tan φ, pas les cos φ : Qc = P × (tan φ1 − tan φ2).' },
          { valeur: P * t1, message: 'P × tan φ1, c\'est toute la réactive consommée : on ne compense que jusqu\'à tan φ2, pas jusqu\'à zéro.' },
          { valeur: P * t2, message: 'P × tan φ2, c\'est la réactive qui restera après compensation, pas celle à installer.' }
        ]
      };
    }
  },

  {
    id: 'boucherot',
    niveau: 3,
    titre: 'Méthode de Boucherot',
    norme: 'IEC 80000-6 · NF C 15-100 (bilan de puissance)',
    domaines: ["tri"],
    risque: "Additionner directement des kVA de cos φ différents fausse le bilan : transformateur ou groupe mal choisi, protection de tête mal réglée, déclenchements à la mise en route de l'atelier.",
    creer() {
      const P1 = parmi([11, 15, 22]);
      const cos1 = parmi([0.8, 0.85]);
      const P2 = parmi([6, 9, 12]);
      const Q1 = P1 * tanDe(cos1);
      const P = P1 + P2;
      const S = Math.sqrt(P * P + Q1 * Q1);
      const sommeS = P1 / cos1 + P2;
      const versI = s => s * 1000 / (RACINE3 * 400);
      const contexte = `Sur un même départ 400 V : un moteur de ${P1} kW absorbés (cos φ = ${nb(cos1)}, soit tan φ = ${nb(tanDe(cos1), 3)}) et un four résistif de ${P2} kW.`;
      const commun = {
        donnees: { P1, cos1, P2 },
        explication: 'Méthode de Boucherot : P totale = ΣP, Q totale = ΣQ (le four résistif a Q = 0, le moteur Q = P × tan φ), puis S = √(P² + Q²) et I = S / (√3 × U). On n\'additionne jamais directement les S ni les courants.',
        piege: 'Additionner les puissances apparentes ou les courants de chaque récepteur : ils ne sont pas en phase, la somme arithmétique est fausse (et surestime le courant).'
      };
      const etapes = `Q1 = P1 × tan φ = ${P1} × ${nb(tanDe(cos1), 3)} = ${nb(Q1)} kvar ; P = ${P1} + ${P2} = ${P} kW ; S = √(${P}² + ${nb(Q1)}²) = ${nb(S)} kVA`;
      return parmi([
        () => ({
          ...commun,
          enonce: `${contexte} Puissance apparente totale S ?`,
          unite: 'kVA', reponse: S,
          solution: etapes,
          erreurs: [
            { valeur: sommeS, message: 'Tu as additionné les puissances apparentes : interdit (Boucherot). Additionne les P, puis les Q, puis calcule S = √(P² + Q²).' },
            { valeur: P, message: 'Tu as oublié la réactive du moteur : S = √(P² + Q²), pas P.' }
          ]
        }),
        () => ({
          ...commun,
          enonce: `${contexte} Courant de ligne total I ?`,
          unite: 'A', reponse: versI(S),
          solution: `${etapes} ; I = S / (√3 × U) = ${nb(S * 1000, 0)} / (1,732 × 400) = ${nb(versI(S))} A`,
          erreurs: [
            { valeur: versI(sommeS), message: 'Tu as additionné les puissances apparentes (ou les courants) : passe par ΣP et ΣQ, puis S = √(P² + Q²).' },
            { valeur: versI(P), message: 'Tu as oublié la réactive du moteur : le courant se calcule avec S, pas avec P.' }
          ]
        })
      ])();
    }
  },

  {
    id: 'transfo',
    niveau: 3,
    titre: 'Transformateur : In et Icc',
    domaines: ["tri", "hta"],
    norme: "NF C 15-100 (§ 434) · IEC 60076-5",
    risque: "Un Icc sous-estimé fait installer des disjoncteurs dont le pouvoir de coupure est trop faible : au premier court-circuit franc près du transformateur, l'appareil explose au lieu de couper, devant la personne qui se trouve face à l'armoire.",
    creer() {
      const S = parmi([100, 160, 250, 400, 630]);
      const ucc = parmi([4, 6]);
      const In = S * 1000 / (RACINE3 * 400);
      const Icc = In * 100 / ucc / 1000;
      return parmi([
        () => ({
          enonce: `Transformateur ${S} kVA, secondaire 400 V. Intensité nominale In au secondaire ?`,
          unite: 'A', reponse: In, donnees: { S, ucc, demande: 'In' },
          solution: `In = S / (√3 × U) = ${nb(S * 1000, 0)} / (1,732 × 400) = ${nb(In)} A`,
          explication: 'Au secondaire d\'un transformateur triphasé : In = S / (√3 × U), avec S en VA et U la tension composée. Repère utile : sous 400 V, In ≈ 1,44 × S (S en kVA).',
          piege: 'Oublier le √3 (courant 1,73 fois trop grand) ou garder S en kVA sans le convertir.',
          erreurs: [{ valeur: S * 1000 / 400, message: 'Tu as oublié le √3 : en triphasé, In = S / (√3 × U).' }]
        }),
        () => ({
          enonce: `Transformateur ${S} kVA, secondaire 400 V, ucc = ${ucc} %. Courant de court-circuit Icc au secondaire ?`,
          unite: 'kA', reponse: Icc, donnees: { S, ucc, demande: 'Icc' },
          solution: `In = ${nb(S * 1000, 0)} / (1,732 × 400) = ${nb(In)} A ; Icc = In × 100 / ucc = ${nb(In)} × 100 / ${ucc} = ${nb(In * 100 / ucc, 0)} A ≈ ${nb(Icc)} kA`,
          explication: 'ucc est la tension (en % de la tension nominale) qu\'il faut appliquer au primaire pour faire circuler In dans le secondaire court-circuité. Sous la pleine tension, le courant est donc 100 / ucc fois plus grand : Icc ≈ In × 100 / ucc (impédance du réseau amont négligée).',
          piege: 'Multiplier par ucc au lieu de diviser, ou rendre le résultat en A au lieu de kA. Cette valeur sert à choisir le pouvoir de coupure des disjoncteurs.',
          erreurs: [
            { valeur: In * ucc / 100 / 1000, message: 'Tu as multiplié par ucc : c\'est l\'inverse, Icc = In × 100 / ucc.' },
            { valeur: In / 1000, message: 'Tu as donné In, pas Icc : il reste à multiplier par 100 / ucc.' }
          ]
        })
      ])();
    }
  },

  {
    id: 'desequilibre',
    niveau: 3,
    titre: 'Déséquilibre entre phases',
    domaines: ["tri"],
    norme: "IEC 60034-26",
    risque: "Quelques % de déséquilibre de tension donnent un déséquilibre de courant bien plus fort et un échauffement supplémentaire du moteur, qui doit alors être déclassé. C'est souvent le signe d'une connexion qui chauffe ou d'un contact usé sur une phase.",
    creer() {
      const ecarts = parmi([[1.02, 0.95, 1.01], [1.05, 0.97, 0.99], [0.96, 1.03, 1.04], [1.0, 1.06, 0.93]]);
      const pct = valeurs => {
        const moy = valeurs.reduce((a, b) => a + b, 0) / 3;
        return { moy, ecart: Math.max(...valeurs.map(v => Math.abs(v - moy))), etendue: Math.max(...valeurs) - Math.min(...valeurs) };
      };
      const methode = 'Déséquilibre (%) = écart maximal à la moyenne / moyenne × 100 : c\'est la définition la plus utilisée sur le terrain (NEMA MG1).';
      return parmi([
        () => {
          const base = parmi([12, 18, 25, 32]);
          const I = ecarts.map(k => Math.round(base * k * 10) / 10);
          const { moy, ecart, etendue } = pct(I);
          return {
            enonce: `À la pince, sur les trois phases d'un moteur : ${I.map(v => nb(v, 1)).join(' A, ')} A. Déséquilibre de courant en % ?`,
            unite: '%', reponse: ecart / moy * 100, donnees: { valeurs: I },
            solution: `I moyen = ${nb(moy)} A ; écart maximal = ${nb(ecart)} A ; déséquilibre = ${nb(ecart)} / ${nb(moy)} × 100 = ${nb(ecart / moy * 100)} %`,
            explication: `${methode} Quelques % de déséquilibre de courant sont courants ; au-delà d'une dizaine de %, on cherche la cause.`,
            piege: 'Pour savoir d\'où vient un déséquilibre de courant, permute les trois phases au départ moteur (consigné) : s\'il suit la phase, c\'est le réseau ; s\'il reste sur la même borne du moteur, c\'est le moteur ou sa liaison.',
            erreurs: [{ valeur: etendue / moy * 100, message: 'Tu as pris l\'écart entre la plus grande et la plus petite valeur : on compare l\'écart maximal à la MOYENNE.' }]
          };
        },
        () => {
          const U = ecarts.map(k => Math.round(400 * (1 + (k - 1) / 4)));
          const { moy, ecart, etendue } = pct(U);
          return {
            enonce: `Tensions entre phases au départ d'un moteur : ${U.join(' V, ')} V. Déséquilibre de tension en % ?`,
            unite: '%', reponse: ecart / moy * 100, donnees: { valeurs: U },
            solution: `U moyenne = ${nb(moy)} V ; écart maximal = ${nb(ecart)} V ; déséquilibre = ${nb(ecart)} / ${nb(moy)} × 100 = ${nb(ecart / moy * 100)} %`,
            explication: `${methode} Un faible déséquilibre de tension crée un déséquilibre de courant bien plus fort (de l'ordre de 6 à 10 fois) : au-delà d'environ 1 %, le moteur chauffe et doit être déclassé.`,
            piege: 'Un déséquilibre de tension vient souvent d\'un récepteur monophasé important branché sur une seule phase, ou d\'une connexion qui chauffe en amont.',
            erreurs: [{ valeur: etendue / moy * 100, message: 'Tu as pris l\'écart entre la plus grande et la plus petite tension : on compare l\'écart maximal à la MOYENNE.' }]
          };
        }
      ])();
    }
  },

  {
    id: 'hta-courant',
    niveau: 3,
    titre: 'Courant côté HTA d\'un poste',
    domaines: ['hta', 'tri'],
    norme: 'NF C 13-100 · IEC 60076-1',
    risque: "Un fusible HTA trop petit fond à l'enclenchement du transformateur (courant d'appel magnétisant) ; trop gros, il ne protège plus contre un défaut interne. Le calibre se choisit sur les tableaux du constructeur, jamais au jugé, et toute manœuvre HTA demande l'habilitation correspondante.",
    creer() {
      return parmi([
        () => {
          const S = parmi([250, 400, 630, 1000, 1250]);
          const I = S / (RACINE3 * 20);
          return {
            enonce: `Transformateur de poste ${S} kVA, 20 kV / 400 V. Courant nominal côté HTA ?`,
            unite: 'A', reponse: I, donnees: { type: 'in', S },
            solution: `I = S / (√3 × U) = ${S} / (1,732 × 20) = ${nb(I)} A`,
            explication: 'Même formule qu\'en BT, I = S / (√3 × U), mais avec U = 20 kV : la tension est 50 fois plus élevée qu\'en 400 V, le courant 50 fois plus faible. Un 630 kVA tire environ 18 A en HTA pour 909 A en BT.',
            piege: 'Un courant HTA faible ne veut pas dire un danger faible : en 20 kV, l\'arc s\'amorce à distance, sans contact. Les distances et l\'habilitation HTA s\'appliquent avant même de toucher quoi que ce soit.',
            erreurs: [
              { valeur: S / (RACINE3 * 0.4), message: 'Tu as pris 400 V : c\'est le courant côté BT. Côté HTA, la tension vaut 20 kV.' },
              { valeur: S / 20, message: 'Tu as oublié √3 : en triphasé, I = S / (√3 × U).' }
            ]
          };
        },
        () => {
          const Ibt = parmi([350, 500, 640, 800]);
          const I = Ibt * 0.4 / 20;
          return {
            enonce: `Tu mesures ${Ibt} A sur une phase BT d'un transformateur 20 kV / 400 V. Quel courant circule dans une phase HTA (charge équilibrée, pertes négligées) ?`,
            unite: 'A', reponse: I, donnees: { type: 'rapport', Ibt },
            solution: `Même puissance des deux côtés : I HTA = I BT × U BT / U HTA = ${Ibt} × 0,4 / 20 = ${nb(I)} A`,
            explication: 'La puissance traverse le transformateur : √3 × U HTA × I HTA = √3 × U BT × I BT (pertes négligées). Les courants sont dans le rapport inverse des tensions : 20 kV / 400 V = 50, donc I HTA = I BT / 50.',
            piege: 'Le rapport s\'applique entre courants de ligne et tensions composées : le couplage Dyn ne change pas ce résultat, le √3 s\'élimine des deux côtés.',
            erreurs: [
              { valeur: Ibt * 50, message: 'Tu as multiplié par 50 : côté HTA, la tension est plus élevée, donc le courant plus faible. Divise.' }
            ]
          };
        }
      ])();
    }
  },

  {
    id: 'lmax-tn',
    niveau: 3,
    titre: 'Longueur maximale protégée en TN',
    domaines: ['securite', 'mono-bt'],
    norme: 'IEC 60364-4-41 (§ 411.4, schéma TN) · guide UTE C 15-105',
    risque: "Au-delà de Lmax, un défaut franc phase-masse ne fait pas déclencher le magnétique à temps : la masse reste à près de 100 V pendant que le thermique « réfléchit », des secondes ou des minutes. Celui qui la touche est électrisé.",
    creer() {
      const { S, In } = parmi([{ S: 1.5, In: 16 }, { S: 2.5, In: 20 }, { S: 4, In: 25 }, { S: 6, In: 32 }]);
      const courbe = parmi(['B', 'C']);
      const k = courbe === 'B' ? 5 : 10;
      const L = 0.8 * 230 * S / (RHO_CUIVRE * 2 * k * In);
      const erreurs = [
        { valeur: L / 0.8, message: 'Tu as oublié le coefficient 0,8 : la méthode conventionnelle suppose qu\'il ne reste que 80 % de U0 au départ du circuit pendant le défaut.' },
        { valeur: 2 * L, message: courbe === 'C'
          ? 'Facteur 2 en trop : tu as oublié le retour par le PE (1 + m = 2), ou pris Ia = 5 In alors qu\'en courbe C le magnétique n\'est garanti qu\'à 10 In.'
          : 'Facteur 2 en trop : tu as oublié le retour du courant par le PE (1 + m = 2).' }
      ];
      if (courbe === 'B') erreurs.push({ valeur: L / 2, message: 'Tu as pris Ia = 10 In : c\'est la courbe C. En courbe B, le magnétique est garanti à 5 In.' });
      return {
        enonce: `Schéma TN-S, 230 V. Circuit en cuivre ${nb(S)} mm², PE de même section, protégé par un disjoncteur ${courbe}${In}. Longueur maximale protégée contre les contacts indirects ?`,
        aide: 'ρ = 0,0225 Ω·mm²/m · m = S phase / S PE = 1 · courbe B : Ia = 5 In ; courbe C : Ia = 10 In',
        unite: 'm', reponse: L, donnees: { S, In, k },
        solution: `Lmax = 0,8 × U0 × S / (ρ × (1 + m) × Ia) = 0,8 × 230 × ${nb(S)} / (0,0225 × 2 × ${k} × ${In}) = ${nb(L, 1)} m`,
        explication: 'En TN, un défaut phase-masse est un court-circuit qui revient par le PE : son courant doit faire déclencher le magnétique (Ia) en moins de 0,4 s sous 230 V. La méthode conventionnelle suppose 80 % de U0 au départ du circuit : Id = 0,8 × U0 × S / (ρ × (1 + m) × L). D\'où Lmax = 0,8 × U0 × S / (ρ × (1 + m) × Ia).',
        piege: 'Un câble rallongé lors d\'un déplacement de machine peut dépasser Lmax sans que rien ne le montre : tout fonctionne, jusqu\'au défaut. On recalcule à chaque modification de longueur, ou on ajoute un différentiel.',
        erreurs
      };
    }
  },

  {
    id: 'boucle-4-20',
    niveau: 3,
    titre: 'Boucle de courant 4-20 mA',
    domaines: ['tbt-cc'],
    norme: 'IEC 60381-1 · NAMUR NE 43',
    risque: "Une boucle coupée (0 mA) lue comme « mesure nulle » par un automate mal paramétré : la régulation pousse la pompe à fond sur un circuit déjà en pression. Le zéro décalé à 4 mA sert justement à distinguer zéro et fil coupé, encore faut-il traiter le défaut (moins de 3,6 mA) dans le programme.",
    creer() {
      return parmi([
        () => {
          const P = parmi([6, 10, 16, 25]);
          const I = parmi([6.4, 8, 12, 15.2, 18.4]);
          const v = P * (I - 4) / 16;
          return {
            enonce: `Capteur de pression 0-${P} bar, sortie 4-20 mA. À la pince milliampèremétrique, tu lis ${nb(I, 1)} mA dans la boucle. Pression mesurée ?`,
            unite: 'bar', reponse: v, donnees: { type: 'mesure', P, I },
            solution: `p = (I − 4) / 16 × pleine échelle = (${nb(I, 1)} − 4) / 16 × ${P} = ${nb(v, 2)} bar`,
            explication: 'Échelle linéaire à zéro décalé : 4 mA = début d\'échelle, 20 mA = pleine échelle, soit 16 mA d\'étendue. Valeur = (I − 4) / 16 × pleine échelle.',
            piege: 'Un capteur qui affiche toujours 0 alors que le process tourne : mesure le courant. 4 mA, c\'est un vrai zéro ; 0 mA, c\'est la boucle ouverte (fil coupé, fusible, alimentation).',
            erreurs: [
              { valeur: P * I / 20, message: 'Tu as oublié le zéro décalé : 0 bar correspond à 4 mA, pas à 0 mA. Valeur = (I − 4) / 16 × pleine échelle.' },
              { valeur: P * (I - 4) / 20, message: 'L\'étendue fait 16 mA (de 4 à 20), pas 20 mA.' }
            ]
          };
        },
        () => {
          const Re = parmi([250, 500]);
          const Rc = parmi([10, 20, 40]);
          const U = 24 - 0.02 * (Re + Rc);
          return {
            enonce: `Boucle 4-20 mA alimentée en 24 V DC : entrée analogique de l'automate ${Re} Ω, câble ${Rc} Ω (aller-retour). Tension disponible aux bornes du capteur au courant maximal ?`,
            aide: 'Calcule à 20 mA',
            unite: 'V', reponse: U, donnees: { type: 'budget', Re, Rc },
            solution: `U capteur = 24 − 0,020 × (${Re} + ${Rc}) = 24 − ${nb(0.02 * (Re + Rc), 2)} = ${nb(U, 2)} V`,
            explication: 'La boucle est en série : l\'alimentation doit couvrir la chute dans l\'entrée de l\'automate et dans le câble, et laisser au capteur sa tension minimale de fonctionnement (souvent 10 à 12 V, voir la notice). On calcule au courant maximal, 20 mA, là où les chutes sont les plus fortes.',
            piege: 'Un capteur qui marche au banc et « décroche » en haut d\'échelle sur site : la boucle manque de tension à 20 mA. Le défaut n\'apparaît qu\'en haut de la mesure, c\'est ce qui le rend pernicieux.',
            erreurs: [
              { valeur: 24 - 0.004 * (Re + Rc), message: 'Tu as calculé à 4 mA : le cas critique est le courant maximal, 20 mA.' },
              { valeur: 0.02 * (Re + Rc), message: 'Ça, c\'est la chute dans la boucle : la tension disponible au capteur est 24 V moins cette chute.' }
            ]
          };
        }
      ])();
    }
  },

  {
    id: 'neutre-coupe',
    niveau: 3,
    titre: 'Neutre coupé',
    domaines: ['mono-bt', 'tri'],
    norme: 'NF C 15-100 (le neutre ne doit jamais être coupé seul, sans les phases)',
    risque: "Neutre coupé : les appareils peu chargés reçoivent jusqu'à 400 V. Alimentations électroniques détruites, condensateurs qui éclatent, multiprises qui fondent ; et aucune protection ne déclenche, puisque rien ne fuit à la terre. D'où le serrage au couple et la surveillance des connexions de neutre.",
    creer() {
      const { P1, P2 } = parmi([{ P1: 500, P2: 2000 }, { P1: 300, P2: 1500 }, { P1: 1000, P2: 3000 }, { P1: 200, P2: 2200 }]);
      const U1 = 400 * P2 / (P1 + P2);
      return {
        enonce: `Bâtiment en 400 V + N. Sur L1-N, un appareil résistif de ${P1} W ; sur L2-N, un radiateur de ${P2} W. Le neutre se coupe en amont. Tension aux bornes de l'appareil de ${P1} W ?`,
        aide: 'Récepteurs résistifs : R = 230² / P · tension entre phases 400 V',
        unite: 'V', reponse: U1, donnees: { P1, P2 },
        solution: `R1 = 230² / ${P1} = ${nb(230 ** 2 / P1, 1)} Ω ; R2 = 230² / ${P2} = ${nb(230 ** 2 / P2, 1)} Ω ; en série sous 400 V : U1 = 400 × R1 / (R1 + R2) = ${nb(U1, 0)} V`,
        explication: 'Neutre coupé, les deux récepteurs ne sont plus reliés au point neutre : ils se retrouvent en série entre L1 et L2, sous 400 V. La tension se partage au prorata des résistances : U1 = 400 × R1 / (R1 + R2), avec R = U² / P. Le plus petit consommateur, qui a la plus forte résistance, prend la plus grosse part.',
        piege: 'Le symptôme trompe : des lampes qui brillent trop dans un bureau et trop peu dans l\'autre, un onduleur qui grille, mais le différentiel ne bouge pas. Mesurer phase-neutre et neutre-terre révèle le défaut.',
        erreurs: [
          { valeur: 230, message: 'Sans neutre, l\'appareil ne voit plus 230 V : les deux récepteurs sont en série sous la tension entre phases, 400 V.' },
          { valeur: 400 * P1 / (P1 + P2), message: 'Tu as calculé la tension du radiateur. Le petit appareil, de plus forte résistance, prend la plus grosse part.' },
          { valeur: 200, message: 'La tension ne se partage pas en deux moitiés : elle se répartit au prorata des résistances.' }
        ]
      };
    }
  },

  // ---------------------------------------------------------------- Calculs de terrain (audit pédagogique, P1)
  {
    id: 'magnetique-courbe',
    niveau: 1,
    titre: 'Seuil magnétique d\'un disjoncteur',
    domaines: ['mono-bt'],
    norme: 'IEC 60898-1',
    risque: "Si le courant de court-circuit en bout de ligne n'atteint pas le seuil magnétique, le disjoncteur ne coupe qu'au bout de plusieurs secondes, sur son thermique : le câble chauffe, l'isolant fond, et une masse en défaut reste sous tension trop longtemps.",
    creer() {
      const { courbe, bas, haut } = parmi([{ courbe: 'B', bas: 3, haut: 5 }, { courbe: 'C', bas: 5, haut: 10 }, { courbe: 'D', bas: 10, haut: 20 }]);
      const In = parmi([6, 10, 16, 20, 25, 32]);
      const I = haut * In;
      return {
        enonce: `Disjoncteur modulaire ${courbe}${In}. À partir de quel courant son déclenchement magnétique (instantané) est-il garanti ?`,
        aide: 'Courbes : B de 3 à 5 In · C de 5 à 10 In · D de 10 à 20 In',
        unite: 'A', reponse: I, donnees: { courbe, In, bas, haut },
        solution: `Courbe ${courbe} : déclenchement magnétique entre ${bas} et ${haut} In. Garanti à ${haut} × ${In} = ${I} A`,
        explication: `La lettre donne la plage du déclenchement magnétique : en dessous de ${bas} In, jamais d'instantané ; au-delà de ${haut} In, toujours. Entre les deux, cela dépend de l'appareil. Pour vérifier une protection, on prend la borne haute.`,
        piege: 'Calculer avec la borne basse donne une fausse assurance : un courant de défaut à 6 In fait déclencher certains C16 instantanément, pas tous.',
        erreurs: [
          { valeur: bas * In, message: `C'est la borne basse : en dessous, jamais d'instantané. Le déclenchement n'est garanti qu'à ${haut} In.` },
          { valeur: In, message: 'In est le calibre, la limite du thermique. Le magnétique agit à plusieurs fois In.' }
        ]
      };
    }
  },

  {
    id: 'energie-condensateur',
    niveau: 2,
    titre: 'Énergie restée dans un variateur',
    domaines: ['securite', 'tri'],
    norme: 'NF C 18-510 (énergies résiduelles) · IEC 61800-5-1',
    risque: "Un bus continu de variateur chargé à plusieurs centaines de volts peut tuer au contact, même consigné, et un court-circuit au tournevis crée un arc qui projette du métal fondu. D'où le temps d'attente affiché et la mesure entre DC+ et DC− avant de toucher.",
    creer() {
      const C = parmi([1000, 2200, 4700]);
      if (parmi([true, false])) {
        const U = parmi([325, 540, 565]);
        const W = 0.5 * C * 1e-6 * U ** 2;
        return {
          enonce: `Bus continu d'un variateur : condensateurs de ${nb(C, 0)} µF chargés à ${U} V. Énergie stockée, en joules ?`,
          aide: 'W = ½ × C × U², avec C en farads',
          unite: 'J', reponse: W, donnees: { type: 'energie', C, U },
          solution: `W = ½ × ${nb(C * 1e-6, 4)} F × ${U}² = ${nb(W, 0)} J`,
          explication: 'Un condensateur stocke W = ½ × C × U². L\'énergie croît comme le carré de la tension : à 540 V, quelques milliers de µF stockent des centaines de joules, de quoi provoquer une électrisation grave et un arc.',
          piege: 'Convertis les µF en farads (÷ 1 000 000) et n\'oublie ni le ½ ni le carré.',
          erreurs: [
            { valeur: C * 1e-6 * U ** 2, message: 'Il manque le ½ : W = ½ × C × U².' },
            { valeur: 0.5 * C * 1e-6 * U, message: 'La tension est au carré : W = ½ × C × U².' }
          ]
        };
      }
      const R = parmi([47, 100, 220]);
      const t = 5 * R * 1e3 * C * 1e-6 / 60;
      return {
        enonce: `Condensateurs de ${nb(C, 0)} µF déchargés par une résistance de ${R} kΩ. Temps pour une décharge quasi complète (5 R·C), en minutes ?`,
        aide: 'τ = R × C (Ω × F = secondes) · décharge quasi complète en 5 τ',
        unite: 'min', reponse: t, donnees: { type: 'decharge', C, R },
        solution: `τ = ${R} 000 Ω × ${nb(C * 1e-6, 4)} F = ${nb(R * C / 1000, 1)} s ; 5 τ = ${nb(5 * R * C / 1000, 0)} s = ${nb(t, 1)} min`,
        explication: 'La tension d\'un condensateur décroît en exponentielle : après une constante de temps τ = R × C, il reste 37 % ; après 5 τ, moins de 1 %. C\'est ce calcul qui fixe le temps d\'attente affiché sur le variateur.',
        piege: 'Le temps affiché suppose des résistances de décharge en bon état. S\'il reste de la tension au-delà, elles sont en panne : on mesure toujours entre DC+ et DC−.',
        erreurs: [
          { valeur: t / 5, message: 'Tu as calculé une seule constante de temps : il reste encore 37 % de la tension. La décharge quasi complète demande 5 τ.' },
          { valeur: t * 60, message: 'Résultat en secondes : divise par 60 pour l\'avoir en minutes.' }
        ]
      };
    }
  },

  {
    id: 'sortie-api',
    niveau: 1,
    titre: 'Courant d\'une sortie d\'automate',
    domaines: ['tbt-cc'],
    norme: 'IEC 61131-2',
    risque: "Une sortie d'automate surchargée chauffe puis claque : la machine perd une commande, parfois en position « marche » si le transistor se met en court-circuit. Une bobine de contacteur trop gourmande se pilote par un relais d'interface.",
    creer() {
      const P = parmi([1.2, 2, 2.4, 3, 4.8, 6]);
      const I = P / 24 * 1000;
      return {
        enonce: `Une sortie 24 V DC d'automate pilote une bobine de relais de ${nb(P, 1)} W. Courant demandé à la sortie, en mA ?`,
        unite: 'mA', reponse: I, donnees: { P },
        solution: `I = P / U = ${nb(P, 1)} / 24 = ${nb(P / 24, 3)} A = ${nb(I, 0)} mA`,
        explication: 'I = P / U. Une sortie à transistor supporte typiquement 0,5 A : on compare le courant de la charge au courant admissible de la sortie, et au total admissible du groupe de sorties.',
        piege: 'Le courant d\'appel d\'une bobine et les lampes à incandescence dépassent largement le courant nominal : la notice de la sortie donne aussi une limite pour ces charges.',
        erreurs: [
          { valeur: P * 24, message: 'Tu as multiplié P par U : le courant, c\'est I = P / U.' },
          { valeur: P / 24, message: 'Résultat en ampères : multiplie par 1 000 pour l\'avoir en mA.' }
        ]
      };
    }
  },

  {
    id: 'iz-correction',
    niveau: 2,
    titre: 'Courant admissible corrigé d\'un câble',
    domaines: ['mono-bt', 'tri'],
    norme: 'NF C 15-100 (§ 523) · IEC 60364-5-52',
    risque: "Un câble qui chauffe au-delà de sa température admissible vieillit en quelques mois : isolant durci, fissuré, puis court-circuit ou défaut à la terre dans la goulotte, souvent loin du tableau et sans témoin.",
    creer() {
      const Iz0 = parmi([24, 32, 41, 57, 76]);
      const { T, Kt } = parmi([{ T: 35, Kt: 0.94 }, { T: 40, Kt: 0.87 }, { T: 45, Kt: 0.79 }]);
      const { n, Kg } = parmi([{ n: 2, Kg: 0.80 }, { n: 3, Kg: 0.70 }, { n: 4, Kg: 0.65 }]);
      const Iz = Iz0 * Kt * Kg;
      return {
        enonce: `Câble isolé PVC : le tableau donne Iz = ${Iz0} A, posé seul à 30 °C. Il est jointif avec ${n - 1} autre${n > 2 ? 's' : ''} circuit${n > 2 ? 's' : ''} (facteur ${nb(Kg, 2)}) dans un local à ${T} °C (facteur ${nb(Kt, 2)}). Courant admissible corrigé ?`,
        unite: 'A', reponse: Iz, donnees: { Iz0, Kt, Kg },
        solution: `Iz = ${Iz0} × ${nb(Kt, 2)} × ${nb(Kg, 2)} = ${nb(Iz, 1)} A`,
        explication: 'Les tableaux donnent le courant d\'un câble seul à 30 °C. Chaque condition plus défavorable (température, câbles voisins, mode de pose) se traduit par un facteur inférieur à 1 : on les multiplie tous. La protection doit ensuite respecter In ≤ Iz corrigé.',
        piege: 'Le groupement est souvent oublié : quatre circuits dans le même conduit perdent un tiers de leur courant admissible, même à température normale.',
        erreurs: [
          { valeur: Iz0 * Kt, message: 'Tu as appliqué la température, pas le groupement : les facteurs se multiplient tous.' },
          { valeur: Iz0 * Kg, message: 'Tu as appliqué le groupement, pas la température : les facteurs se multiplient tous.' },
          { valeur: Iz0 / (Kt * Kg), message: 'Tu as divisé par les facteurs : ils réduisent le courant admissible, on multiplie.' }
        ]
      };
    }
  },

  {
    id: 'isolement-attendu',
    niveau: 2,
    titre: 'Résistance d\'isolement attendue',
    domaines: ['securite', 'tri'],
    norme: 'IEC 60364-6 · IEC 61557-2 · IEEE 43 (correction en température)',
    risque: "Une mesure d'isolement mal interprétée laisse en service un câble ou un moteur dont l'isolant se dégrade : défaut à la terre, carcasse sous tension, puis court-circuit. À l'inverse, on remplace pour rien un matériel sain.",
    creer() {
      if (parmi([true, false])) {
        const Rkm = parmi([100, 200, 500]);
        const L = parmi([150, 250, 400, 800]);
        const R = Rkm / (L / 1000);
        return {
          enonce: `La fiche d'un câble neuf donne une résistance d'isolement de ${Rkm} MΩ·km. Valeur attendue pour une longueur de ${L} m, en MΩ ?`,
          aide: 'Les isolants de chaque mètre sont en parallèle',
          unite: 'MΩ', reponse: R, donnees: { type: 'longueur', Rkm, L },
          solution: `R = ${Rkm} MΩ·km / ${nb(L / 1000, 2)} km = ${nb(R, 0)} MΩ`,
          explication: 'La fuite à travers l\'isolant se fait sur toute la longueur : chaque mètre est une résistance en parallèle avec les autres. Plus le câble est long, plus la résistance d\'isolement est faible : R = R(km) / L(km).',
          piege: 'Un câble long qui donne une valeur plus basse qu\'un câble court n\'est pas forcément abîmé : on compare à la valeur attendue pour sa longueur.',
          erreurs: [
            { valeur: Rkm * L / 1000, message: 'Tu as multiplié par la longueur : l\'isolement diminue quand le câble s\'allonge, on divise.' },
            { valeur: Rkm, message: 'C\'est la valeur pour 1 km : ramène-la à la longueur réelle.' }
          ]
        };
      }
      const Rm = parmi([20, 50, 80, 150]);
      const T = parmi([30, 40, 50]);
      const R20 = Rm * 2 ** ((T - 20) / 10);
      return {
        enonce: `Moteur chaud : isolement mesuré ${Rm} MΩ à ${T} °C. Avec la règle pratique « l'isolement est divisé par 2 tous les 10 °C », valeur ramenée à 20 °C ?`,
        unite: 'MΩ', reponse: R20, donnees: { type: 'temperature', Rm, T },
        solution: `${(T - 20) / 10} × 10 °C au-dessus de 20 °C : R20 = ${Rm} × 2^${(T - 20) / 10} = ${nb(R20, 0)} MΩ`,
        explication: 'L\'isolement chute quand la température monte. Pour comparer des mesures dans le temps, on les ramène à une même température. La règle « divisé par 2 tous les 10 °C » est une approximation courante pour les bobinages.',
        piege: 'Comparer une mesure à chaud et une mesure à froid sans correction fait croire à une dégradation, ou masque une vraie.',
        erreurs: [
          { valeur: Rm / 2 ** ((T - 20) / 10), message: 'À 20 °C, plus froid, l\'isolement est plus élevé : on multiplie par 2 tous les 10 °C.' },
          { valeur: Rm, message: 'Il faut corriger la mesure : elle a été faite à chaud.' }
        ]
      };
    }
  },

  {
    id: 'glissement',
    niveau: 2,
    titre: 'Glissement d\'un moteur asynchrone',
    domaines: ['tri'],
    norme: 'IEC 60034-1',
    risque: "Un glissement anormalement fort signale un moteur surchargé ou sous-alimenté : il chauffe, son isolant vieillit vite, et la machine entraînée tourne trop lentement (pompe qui ne débite plus, convoyeur qui cale).",
    creer() {
      const { poles, ns, n } = parmi([
        ...[2850, 2880, 2910, 2940].map(n => ({ poles: 2, ns: 3000, n })),
        ...[1420, 1440, 1450, 1465].map(n => ({ poles: 4, ns: 1500, n })),
        ...[940, 955, 960, 970].map(n => ({ poles: 6, ns: 1000, n }))
      ]);
      const g = (ns - n) / ns * 100;
      const erreurs = [{ valeur: ns - n, message: `${ns - n} tr/min, c'est l'écart de vitesse : le glissement s'exprime en % de la vitesse de synchronisme.` }];
      if (poles > 2) erreurs.push({ valeur: (3000 - n) / 3000 * 100, message: `Un ${poles} pôles n'a pas 3 000 tr/min de synchronisme : ns = 60 × f / p, avec p le nombre de paires de pôles.` });
      return {
        enonce: `Moteur asynchrone ${poles} pôles, 50 Hz. La plaque indique ${nb(n, 0)} tr/min. Glissement nominal, en % ?`,
        aide: 'ns = 60 × f / p (p : paires de pôles)',
        unite: '%', reponse: g, donnees: { ns, n },
        solution: `ns = 60 × 50 / ${poles / 2} = ${ns} tr/min ; g = (${ns} − ${n}) / ${ns} = ${nb(g, 2)} %`,
        explication: 'Le rotor tourne toujours un peu moins vite que le champ : c\'est ce retard, le glissement, qui crée le couple. Il vaut quelques % en charge nominale ; il augmente avec la charge.',
        piege: '« Pôles » et « paires de pôles » : un 4 pôles a 2 paires, son synchronisme est 1 500 tr/min, pas 750.',
        erreurs
      };
    }
  },

  {
    id: 'icc-aval',
    niveau: 3,
    titre: 'Courant de court-circuit en aval d\'un câble',
    domaines: ['tri'],
    norme: 'IEC 60909-0 · NF C 15-100 (§ 434)',
    risque: "Un appareil de protection dont le pouvoir de coupure est inférieur au courant de court-circuit explose au premier défaut. À l'inverse, un Icc surestimé en bout de ligne fait croire qu'un disjoncteur coupera instantanément alors qu'il restera sur son thermique.",
    creer() {
      const Icc1 = parmi([10, 15, 20, 25]);
      const L = parmi([20, 40, 60, 80]);
      const S = parmi([16, 25, 35, 50]);
      const Za = 400 / (RACINE3 * Icc1 * 1000);
      const Rc = 0.0225 * L / S;
      const Icc2 = 400 / (RACINE3 * (Za + Rc)) / 1000;
      return {
        enonce: `Au TGBT (400 V), Icc = ${Icc1} kA. Un câble cuivre de ${L} m, ${S} mm² par phase, alimente un coffret. Icc triphasé au coffret, en kA ? (réactances négligées, ρ = 0,0225 Ω·mm²/m)`,
        aide: 'Z amont = U / (√3 × Icc) · R câble = ρ × L / S · Icc = U / (√3 × Z totale)',
        unite: 'kA', reponse: Icc2, donnees: { Icc1, L, S },
        solution: `Z amont = 400 / (√3 × ${Icc1} 000) = ${nb(Za * 1000, 1)} mΩ ; R câble = 0,0225 × ${L} / ${S} = ${nb(Rc * 1000, 1)} mΩ ; Icc = 400 / (√3 × ${nb((Za + Rc) * 1000, 1)} mΩ) = ${nb(Icc2, 2)} kA`,
        explication: 'Le courant de court-circuit est limité par toutes les impédances en série : celle du réseau amont (déduite de l\'Icc au TGBT) et celle du câble. Plus on s\'éloigne du TGBT, plus l\'Icc baisse.',
        piege: 'En triphasé, le court-circuit franc entre phases se calcule avec l\'impédance d\'un seul conducteur (pas l\'aller-retour) et la tension simple U / √3.',
        erreurs: [
          { valeur: 400 / (RACINE3 * Rc) / 1000, message: 'Tu as oublié l\'impédance du réseau amont : elle s\'ajoute à celle du câble.' },
          { valeur: Icc1, message: 'L\'Icc baisse le long du câble : sa résistance s\'ajoute à l\'impédance amont.' },
          { valeur: 400 / (RACINE3 * (Za + 2 * Rc)) / 1000, message: 'En triphasé franc, on compte un seul conducteur par phase, pas l\'aller-retour.' }
        ]
      };
    }
  },

  {
    id: 'reglage-ir',
    niveau: 3,
    titre: 'Réglage du thermique d\'un disjoncteur',
    domaines: ['tri', 'mono-bt'],
    norme: 'NF C 15-100 (§ 433) · IEC 60947-2',
    risque: "Ir réglé au-dessus du courant admissible du câble : une surcharge prolongée le cuit sans que rien ne coupe. Réglé sous le courant d'emploi : déclenchements à répétition, et la tentation de « monter le réglage » sans réfléchir.",
    creer() {
      const In = parmi([100, 160, 250]);
      const k = entier(9, 19);                       // Ir = k × 0,05 × In, de 0,45 à 0,95 In
      const Ir = k * 0.05 * In;
      const Ib = Math.round((Ir - parmi([0.025, 0.03, 0.035]) * In) * 10) / 10;
      const Iz = Math.round(Ir * parmi([1.15, 1.2, 1.3]));
      return {
        enonce: `Disjoncteur ${In} A, Ir réglable de 0,4 à 1 × In par pas de 0,05. Départ : Ib = ${nb(Ib, 1)} A, câble Iz = ${Iz} A. Réglage Ir le plus bas possible, en ampères ?`,
        aide: 'Ib ≤ Ir ≤ Iz · Ir = coefficient × In',
        unite: 'A', reponse: Ir, donnees: { In, Ib, Iz },
        solution: `Ib / In = ${nb(Ib / In, 3)} → pas supérieur : ${nb(k * 0.05, 2)} × ${In} = ${nb(Ir, 1)} A ; contrôle : ${nb(Ib, 1)} ≤ ${nb(Ir, 1)} ≤ ${Iz} A`,
        explication: 'Le thermique doit laisser passer le courant d\'emploi (Ir ≥ Ib) et protéger le câble (Ir ≤ Iz). On prend le premier cran au-dessus de Ib : la protection la plus serrée qui ne déclenche pas en service normal.',
        piege: 'Régler sur Iz « pour être tranquille » laisse le câble sans marge, et régler sur In (100 %) ne protège plus du tout un câble plus petit que le calibre.',
        erreurs: [
          { valeur: Ib, message: 'Ir se règle par pas de 0,05 × In : prends le premier cran au-dessus de Ib.' },
          { valeur: Iz, message: 'Régler sur Iz protège le câble de justesse : on prend le cran le plus proche de Ib.' },
          { valeur: Ir - 0.05 * In, message: 'Ce cran est sous Ib : le disjoncteur déclencherait en fonctionnement normal.' }
        ]
      };
    }
  }
];

// "12,5" ou "12.5" ou "1 500" → nombre ; texte invalide → NaN.
export function lireNombre(texte) {
  const t = String(texte).replace(/\s/g, '').replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

// tolerance : relative (0,02 = ±2 %) ; un exercice peut fixer la sienne (ex. tension au volt près).
// Valeurs qu'un énoncé écrit dans une unité donnée : « 2 200 µF », « 0,2 A », « 230/400 V » → en V : 230, 400.
const BLANC = '[ \\u00a0\\u202f]';   // espace, insécable, fine insécable (milliers de toLocaleString('fr-FR'))
const NOMBRE = `\\d+(?:${BLANC}\\d{3})*(?:[.,]\\d+)?`;
export function valeursEn(texte, unite) {
  if (!unite) return [];
  const u = unite.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...String(texte).matchAll(new RegExp(`(${NOMBRE}(?:/${NOMBRE})*)${BLANC}?${u}(?![\\p{L}])`, 'gu'))]
    .flatMap(m => m[1].split('/')).map(n => Number(n.replace(/[ \u00a0\u202f]/g, '').replace(',', '.')));
}

const LETTRES_CHUTE = 'ρ (« rhô ») : résistivité, la résistance d\'un fil de 1 m et 1 mm² · L : longueur du câble en m, aller simple · S : section en mm² · I : courant en A';

// P19 : exemple guidé d'un type de calcul pour une série. Jamais un énoncé de la série, ni la réponse d'un de ses calculs
// de ce type, ni un énoncé qui écrit cette réponse (question inverse : « 400 V… entre phase et neutre ? » pour un calcul
// qui attend 400) : l'exemple ne donne aucune réponse. null quand le type a trop peu de valeurs pour cela (pas d'exemple).
// Un type pose parfois plusieurs questions (« U ? », « I ? ») : l'exemple pose celle de `ex`, sinon une autre du même type.
// Réponse à choix : seule l'unité compte, car la forme du calcul donnerait la réponse.
export const formeCalcul = e => `${e.unite ?? ''} ${e.choix ? '' : e.solution.replace(new RegExp(NOMBRE, 'g'), '#')}`;
export function tirerExemple(g, exercices, ex) {
  const memes = exercices.filter(x => x.generateur.id === g.id);
  const donne = e => memes.some(x => x.enonce === e.enonce
    || (!x.choix && [e.reponse, ...valeursEn(e.enonce, x.unite)].some(v => estJuste(v, x.reponse, x.tolerance))));
  let autre = null;
  for (let i = 0; i < 200; i++) {
    const e = g.creer();
    if (donne(e)) continue;
    if (!ex || formeCalcul(e) === formeCalcul(ex)) return e;
    autre ??= e;
  }
  return autre;
}

export function estJuste(valeur, attendu, tolerance = TOLERANCE) {
  return Math.abs(valeur - attendu) <= tolerance * Math.abs(attendu);
}

// Devine l'erreur la plus probable derrière une mauvaise réponse numérique (ou null).
export function diagnostiquer(ex, valeur) {
  for (const e of ex.erreurs ?? []) if (estJuste(valeur, e.valeur, ex.tolerance)) return e.message;
  const facteur = f => estJuste(valeur, ex.reponse * f) || estJuste(valeur, ex.reponse / f);
  if (facteur(1000)) return 'Ton résultat est 1 000 fois trop grand ou trop petit : vérifie les unités (W / kW, A / kA, Wh / kWh, mA / A).';
  if (facteur(10)) return 'Ton résultat est décalé d\'un facteur 10 : vérifie la position de la virgule.';
  if (facteur(RACINE3)) return 'Un facteur √3 (1,732) de trop ou en moins : vérifie si tu dois utiliser la tension simple V ou composée U.';
  return null;
}

definirCatalogue('calcul', GENERATEURS);   // pour les règles de validation (« tous les types de calcul vus »)

// Générateurs d'un niveau, éventuellement limités à un domaine ('' = tous).
export function generateursDe(niveau, dom = '') {
  return filtrerParDomaine(GENERATEURS, dom).filter(g => g.niveau === niveau);
}

// Une séance compte toujours 10 calculs : les générateurs disponibles sont repris à tour de rôle.
// En révision (ids donnés) : chaque type de calcul raté revient une fois, avec de nouvelles valeurs.
// Rappels (ids de calculs ratés il y a quelques jours) : intercalés dans la séance ordinaire, avec de nouvelles valeurs.
// elements (stats des calculs, facultatif) : les types jamais vus passent d'abord, puis les erreurs à réviser.
// liste (facultatif) : les générateurs d'un module ; la première découverte suit un ordre logique (niveau I → III).
export function creerSession(niveau, dom = '', ids = null, rappels = [], elements = null, liste = null) {
  const dispo = ids ? GENERATEURS.filter(g => ids.includes(g.id)) : liste ?? generateursDe(niveau, dom);
  const aRappeler = ids ? [] : GENERATEURS.filter(g => rappels.includes(g.id));
  const places = TAILLE_SESSION - aRappeler.length;
  const choisis = elements ? tirerPriorites(dispo, elements, Math.min(dispo.length, places), melanger, { logique: !!liste }) : dispo;
  const generateurs = ids ? melanger(dispo).slice(0, TAILLE_SESSION)
    : melanger(Array.from({ length: places }, (_, i) => choisis[i % choisis.length]));
  const suite = intercaler(generateurs.map(g => ({ g })), aRappeler.map(g => ({ g, rappel: true })), TAILLE_SESSION);
  return {
    niveau,
    domaine: dom,
    exercices: suite.map(({ g, rappel }) => ({ generateur: g, ...g.creer(), ...(rappel ? { rappel } : {}) })),
    index: 0,
    score: 0,
    xp: 0,
    resultats: []
  };
}

let sessionCourante = null;
export const sessionEnCours = () => sessionCourante; // utilisé par les tests automatisés

// Clavier à l'écran : remplace le clavier iOS, qui masquerait l'énoncé.
// Disposition d'un pavé numérique : Valider est la grande touche verticale sous le pouce droit.
const TOUCHES_CLAVIER = ['7', '8', '9', '⌫', '4', '5', '6', '1', '2', '3', '0', ','];
const LONGUEUR_MAX = 9;

export function renderCalcul({ vue, definirTitre, auNettoyage, params }) {
  definirTitre('Calculs flash');
  const niveau = Number(params?.get('n'));
  const dom = domaine(params?.get('d'))?.id ?? '';
  const diff = difficulte(niveau);
  const revision = params?.get('revision') === '1';
  const mod = revision ? null : moduleParId(params?.get('m'));
  // « Refaire » depuis « Mes erreurs » (?refaire=id) : ce calcul seul, avec d'autres valeurs (voir renderReco).
  const seul = GENERATEURS.find(g => g.id === params?.get('refaire'));
  const refait = !!seul && estARefaire('calcul', seul.id);
  const duModule = mod ? GENERATEURS.filter(g => mod.calcul.includes(g.id)) : null;
  if (mod && !duModule.length) { location.replace(`#/entrainement/module?m=${mod.id}`); return; }
  if (mod) definirTitre(`Module ${mod.id}`);
  const dus = revision ? idsARevoir(stockage.lire(), 'calcul', params).filter(id => GENERATEURS.some(g => g.id === id)) : [];
  const aFinir = revision && params?.get('reprendre') === '1' && reprise.lire('calcul', reprise.cle('calcul', params.toString()));   // voir renderReco
  if (revision && !dus.length && !aFinir) { location.replace('#/entrainement/revision'); return; }
  if (!seul && !revision && !mod && (!diff || !generateursDe(niveau, dom).length)) {
    renderChoixNiveau(vue, {
      mode: 'calcul',
      base: '#/entrainement/calcul',
      titre: 'Calculs flash',
      sousTitre: 'Dix calculs, des valeurs différentes à chaque séance : la valeur que tu dois lire avant de sortir le multimètre. Réponse acceptée à ±2 % (au volt près pour une tension à lire).',
      nombre: (n, d) => generateursDe(n, d).length,
      unite: 'types de calcul',
      domaine: dom,
      conseil: (n, d) => conseilNiveau(stockage.lire(), 'calcul', n, { domaine: d }),
      progression: n => progressionNiveau(stockage.lire(), 'calcul', n)
    });
    return;
  }

  let rappels = revision || seul ? [] : rappelsPourSeance(stockage.lire(), 'calcul', {
    admis: id => mod ? mod.calcul.includes(id) : GENERATEURS.some(g => g.id === id && g.niveau <= niveau && filtrerParDomaine([g], dom).length)
  });
  const session = sessionCourante = creerSession(niveau, dom, seul ? [seul.id] : revision ? dus : null, rappels, revision || seul ? null : stockage.lire().stats?.calcul?.elements ?? {}, duModule);
  let saisie = '';
  const exerciceCourant = () => session.exercices[session.index];

  // Reprise : la série (avec ses valeurs tirées) est enregistrée après chaque réponse ; quittée en route, elle se reprend.
  const cleSerie = reprise.cle('calcul', params?.toString());
  const enCours = reprise.lire('calcul', cleSerie);
  const lien = (() => { const p = new URLSearchParams(params ?? ''); p.delete('r'); p.set('reprendre', '1'); return `#/entrainement/calcul?${p}`; })();
  const libelle = seul ? '' : revision ? 'Révision · calculs' : mod ? `Module ${mod.id} · calculs` : `Calculs · niveau ${difficulte(niveau).romain}${dom ? ` · ${domaine(dom).nom.toLowerCase()}` : ''}`;
  const dose = revision && params?.get('jour') === '1';   // voir renderReco
  const sauverSerie = () => seul || dose || reprise.enregistrer('calcul', {
    cle: cleSerie, href: lien, libelle, total: session.exercices.length,
    exercices: session.exercices.map(({ generateur, termine: _termine, ...reste }) => ({ gid: generateur.id, ...reste })),
    resultats: session.resultats, score: session.score, xp: session.xp, rappelsReussis: session.rappelsReussis ?? 0, rappels
  });
  const reprendre = s => {
    const ex = (s.exercices ?? []).map(({ gid, ...reste }) => { const g = GENERATEURS.find(x => x.id === gid); return g && { generateur: g, ...reste }; });
    if (!ex.length || ex.some(e => !e)) { reprise.effacer('calcul'); return false; }   // calculs modifiés depuis : on repart à zéro
    exemples.clear();   // autre série : les exemples se tirent contre ses propres calculs
    Object.assign(session, { exercices: ex, index: s.resultats.length, score: s.score ?? 0, xp: s.xp ?? 0, resultats: [...s.resultats], rappelsReussis: s.rappelsReussis ?? 0 });
    rappels = s.rappels ?? [];
    return true;
  };
  const poursuivre = () => {
    if (session.index >= session.exercices.length) { session.index = session.exercices.length - 1; return suivant(); }
    afficherExercice();
  };

  const taper = touche => {
    if (touche === '⌫') saisie = saisie.slice(0, -1);
    else if (touche === ',') { if (!saisie.includes(',') && saisie.length < LONGUEUR_MAX) saisie = (saisie || '0') + ','; }
    else if (saisie.length < LONGUEUR_MAX) saisie = saisie === '0' ? touche : saisie + touche;
    vue.querySelector('#reponse').textContent = saisie;
    vue.querySelector('#erreur-saisie').textContent = '';
  };

  const valider = () => {
    const valeur = lireNombre(saisie);
    if (Number.isNaN(valeur)) {
      vue.querySelector('#erreur-saisie').textContent = 'Compose ta réponse sur le clavier.';
      return;
    }
    terminer(exerciceCourant(), valeur);
  };

  // Clavier physique (ordinateur, clavier Bluetooth) en plus du clavier à l'écran.
  const surTouche = ev => {
    const ex = exerciceCourant();
    if (!ex || ex.termine || ex.choix || ev.metaKey || ev.ctrlKey || vue.querySelector('.exemple-guide')) return;
    if (/^[0-9]$/.test(ev.key)) taper(ev.key);
    else if (ev.key === ',' || ev.key === '.') taper(',');
    else if (ev.key === 'Backspace') taper('⌫');
    else if (ev.key === 'Enter') valider();
    else return;
    ev.preventDefault();
  };
  document.addEventListener('keydown', surTouche);
  auNettoyage(() => document.removeEventListener('keydown', surTouche));

  // P19 : un exemple résolu, avec d'autres valeurs, en trois étapes (règle, calcul posé, piège). Montré seul avant le
  // premier calcul de chaque type, puis à la demande (« Revoir l'exemple ») ; il ne compte ni dans le score ni en XP.
  const exemples = new Map();   // type et question → exemple tiré (le même quand on le revoit), ou null s'il n'y en a pas
  const exempleDe = ex => {
    const cle = `${ex.generateur.id} ${formeCalcul(ex)}`;
    if (!exemples.has(cle)) exemples.set(cle, tirerExemple(ex.generateur, session.exercices, ex));
    return exemples.get(cle);
  };
  const montrerExemple = (ex, premier) => {
    const e = exempleDe(ex);
    if (premier) stockage.modifier(s => { s.exemples = { ...(s.exemples ?? {}), [ex.generateur.id]: Date.now() }; });
    const etapes = [
      `<div class="lecon"><p class="lecon-titre">1 · La règle</p><p>${esc(typo(e.explication.split(/(?<=\.) /)[0]))}</p></div>`,
      `<div><p class="surtitre">2 · Le calcul posé</p><p class="solution">${esc(typo(e.solution))}</p>${/ρ × L × I/.test(e.solution) ? `<p class="aide">${typo(LETTRES_CHUTE)}</p>` : ''}</div>`,
      `<div class="piege-terrain"><p class="lecon-titre">3 · Le piège</p><p>${esc(typo(e.piege))}</p></div>`];
    vue.classList.add('avec-exemple');   // l'exercice reste en place, caché : la saisie en cours ne se perd pas
    const bandeau = vue.querySelector(':scope > .bandeau-reprise');   // reste visible : la série en cours se reprend d'ici
    (bandeau ?? vue).insertAdjacentHTML(bandeau ? 'afterend' : 'afterbegin', `
      <section class="exemple-guide explication est-decouverte" tabindex="-1">
        <p class="surtitre">${esc(ex.generateur.titre)} · exemple</p>
        <p class="verdict"><span class="tampon tampon-decouverte">Je te montre.</span></p>
        <p class="enonce">${esc(typo(e.enonce))}</p>
        <div class="exemple-etapes" aria-live="polite"></div>
        <button type="button" id="exemple-passer" class="je-ne-sais-pas">${premier ? 'Je connais déjà, passer' : 'Retour à mon calcul'}</button>
        <div class="action-collee"><button id="exemple-suivant" class="btn principal" type="button"></button></div>
      </section>`);
    const bloc = vue.querySelector('.exemple-guide');
    let n = 0, pret = 0;   // pret : un double toucher ne saute pas l'étape qui vient de s'ouvrir
    const etape = () => {
      bloc.querySelector('.exemple-etapes').insertAdjacentHTML('beforeend', etapes[n++]);
      const fin = n === etapes.length;
      bloc.querySelector('#exemple-suivant').textContent = !fin ? 'Étape suivante' : premier ? 'À toi : d\'autres valeurs' : 'Retour à mon calcul';
      if (fin) bloc.querySelector('#exemple-passer')?.remove();
    };
    const fermer = () => {
      bloc.remove(); vue.classList.remove('avec-exemple');
      window.scrollTo(0, 0);
      const cible = premier ? vue.querySelector('.exercice .enonce') : vue.querySelector('#revoir-exemple');
      if (premier) cible.tabIndex = -1;
      cible.focus();
    };
    bloc.querySelector('#exemple-suivant').addEventListener('click', () => {
      if (Date.now() < pret) return;
      if (n < etapes.length) { etape(); pret = Date.now() + 400; } else fermer();
    });
    bloc.querySelector('#exemple-passer').addEventListener('click', fermer);
    etape();
    window.scrollTo(0, 0);
    bloc.focus();
  };
  auNettoyage(() => vue.classList.remove('avec-exemple'));

  const afficherExercice = () => {
    const ex = exerciceCourant();
    saisie = '';
    vue.classList.remove('avec-exemple');
    const etat = stockage.lire();
    const exemple = !!exempleDe(ex);
    const premier = exemple && !etat.exemples?.[ex.generateur.id] && !etat.stats?.calcul?.elements?.[ex.generateur.id];
    vue.innerHTML = `
      ${enCours && !session.resultats.length ? reprise.bandeauReprise(enCours) : ''}
      <p class="niveau-seance">${seul ? `<span class="pastille-revision">Mes erreurs</span> ${etiquetteNiveau(seul.niveau)}` : revision ? `<span class="pastille-revision">Révision</span> ${etiquetteNiveau(exerciceCourant().generateur.niveau)}` : ex.rappel ? `<span class="pastille-revision" title="Un calcul raté il y a quelques jours, avec de nouvelles valeurs">Rappel d'erreur</span> ${etiquetteNiveau(ex.generateur.niveau)}` : mod ? `<span class="pastille-module">Module ${mod.id}</span> ${etiquetteNiveau(ex.generateur.niveau)}` : etiquetteNiveau(niveau, { long: true })}${dom ? ` ${pucesDomaines([dom])}` : ''}</p>
      ${enteteSession(session.index + 1, session.score, session.resultats, session.exercices.length, 'reprise')}
      <section class="exercice">
        <p class="surtitre">${esc(ex.generateur.titre)}</p>
        <p class="reco-domaines">${pucesDomaines(ex.generateur.domaines)}</p>
        ${badgeStatut(`calcul:${ex.generateur.id}`)}
        <p class="enonce">${esc(typo(ex.enonce))}</p>
        ${ex.aide ? `<p class="aide">${esc(typo(ex.aide))}</p>` : ''}
        ${exemple ? '<button type="button" id="revoir-exemple" class="lien-exemple">Revoir l\'exemple</button>' : ''}
      </section>
      <div class="pousse-bas">
        ${ex.choix
          ? `<div class="choix choix-2">${ex.choix.map((c, i) => `<button class="choix-btn" type="button" data-valeur="${esc(c)}"><span class="choix-touche">${'AB'[i]}</span><span>${esc(c)}</span></button>`).join('')}</div>`
          : `<div class="nixie"><output id="reponse" class="nixie-valeur" aria-live="polite"></output><span class="unite">${esc(ex.unite)}</span></div>
             <div id="saisie" class="clavier">
               ${TOUCHES_CLAVIER.map(t => `<button class="btn${t === '⌫' ? ' effacer' : t === '0' ? ' zero' : ''}" type="button" data-touche="${t}" aria-label="${t === '⌫' ? 'Effacer' : t}">${t}</button>`).join('')}
               <button class="btn valider" type="button">Valider</button>
             </div>`}
        <p id="erreur-saisie" class="erreur-saisie" role="alert"></p>
        <button type="button" id="je-ne-sais-pas" class="je-ne-sais-pas">Je ne sais pas encore</button>
      </div>
      <div id="correction"></div>`;

    if (ex.choix) {
      vue.querySelectorAll('.choix-btn').forEach((b, i) =>
        b.addEventListener('click', () => terminer(ex, ex.choix[i])));
    } else {
      vue.querySelectorAll('[data-touche]').forEach(b => b.addEventListener('click', () => taper(b.dataset.touche)));
      vue.querySelector('.clavier .valider').addEventListener('click', valider);
    }
    vue.querySelector('#je-ne-sais-pas').addEventListener('click', () => terminer(ex, null));
    vue.querySelector('#reprendre-serie')?.addEventListener('click', () => { if (reprendre(enCours)) poursuivre(); else afficherExercice(); });
    vue.querySelector('#revoir-exemple')?.addEventListener('click', () => montrerExemple(ex, false));
    window.scrollTo(0, 0);
    if (premier) montrerExemple(ex, true);
  };

  // valeur : nombre saisi ou choix touché ; null : « Je ne sais pas encore » (réponse et fiche dépliée, sans verdict
  // ni pénalité ; le calcul part en révision comme une erreur).
  const terminer = (ex, valeur) => {
    if (ex.termine) return;
    ex.termine = true;
    const decouverte = valeur === null;
    const juste = !decouverte && (ex.choix ? valeur === ex.reponse : estJuste(valeur, ex.reponse, ex.tolerance));
    vue.querySelector('#je-ne-sais-pas')?.remove();
    vue.querySelector('#revoir-exemple')?.remove();

    session.resultats.push(juste);
    if (!seul) vue.querySelector('.session-entete').dataset.commence = 'reprise';
    vue.querySelectorAll('.borne')[session.index].className = `borne ${juste ? 'juste' : decouverte ? 'faux decouverte' : 'faux'}`;
    vue.querySelector('.clavier')?.remove(); // le clavier laisse la place à la correction
    if (!decouverte) vue.querySelector('.nixie')?.classList.add(juste ? 'juste' : 'faux');
    vue.querySelector('#erreur-saisie').textContent = '';
    if (ex.choix) {
      vue.querySelectorAll('.choix-btn').forEach(b => {
        b.disabled = true;
        if (b.dataset.valeur === ex.reponse) b.classList.add('juste');
        else if (b.dataset.valeur === valeur) b.classList.add('faux');
      });
    }

    const pondere = gainPondere('calcul', ex.generateur.id, difficulte(ex.generateur.niveau).xp);   // avant d'enregistrer
    noterReponse('calcul', ex.generateur.id, juste, { decouverte });
    const garde = decouverte && gainPondere('calcul', ex.generateur.id, 1).promis;   // tarif normal gardé (D12)
    if (ex.rappel) session.rappelsReussis = (session.rappelsReussis ?? 0) + (juste ? 1 : 0);
    let gain = 0;
    if (juste) {
      gain = seul && !pondere.promis ? 0 : pondere.gain;
      session.score++;
      session.xp += gain;
      if (gain) gagnerXP(gain);
      const score = vue.querySelector('.session-score');
      if (score) score.textContent = `Score ${deuxChiffres(session.score)}`;   // le compteur vers lequel file l'étincelle de l'XP
    }
    sauverSerie();

    const attendu = ex.choix ? ex.reponse : `${nb(ex.reponse)} ${ex.unite}`;
    const diagnostic = !juste && !decouverte && !ex.choix ? diagnostiquer(ex, valeur) : null;
    const calculPose = `<p class="surtitre">Le calcul posé</p><p class="solution">${esc(typo(ex.solution))}</p>`;
    const rappel = `<div class="lecon"><p class="lecon-titre">Rappel</p><p>${esc(typo(ex.explication))}</p></div>`;
    const piege = `<div class="piege-terrain"><p class="lecon-titre">Piège en armoire</p><p>${esc(typo(ex.piege))}</p></div>`;
    const norme = ligneNorme(ex.generateur.norme);

    // Correction en deux temps : l'essentiel (valeur attendue, une phrase de pourquoi, le risque), puis « En savoir plus ».
    const pourquoi = resume(diagnostic ?? ex.explication, MOTS_POURQUOI);
    const blocPourquoi = texte => `<div class="diagnostic"><p class="lecon-titre">${diagnostic ? 'Ce qui s\'est sans doute passé' : 'Le principe'}</p><p>${esc(typo(texte))}</p></div>`;

    const derniere = session.index === session.exercices.length - 1;
    const zone = vue.querySelector('#correction');
    zone.innerHTML = `
      <section class="explication ${decouverte ? 'est-decouverte' : juste ? 'est-juste' : 'est-faux'}">
        ${decouverte
          ? `<p class="verdict"><span class="tampon tampon-decouverte">On le découvre ensemble.</span></p>
             <div class="essentiel">
               <p class="attendu">La réponse : <strong class="mono">${esc(typo(attendu))}</strong>.</p>
               ${calculPose}
               ${rappel}
             </div>
             ${zoneMemo('calcul', ex.generateur.id, { ouvert: true })}
             <p class="note-decouverte">Tu as bien fait de le dire : ${garde ? 'aucun point perdu. Ce' : 'ce'} calcul reviendra avec d'autres valeurs, dans ta révision puis dans une séance.</p>
             ${enSavoirPlus(`${piege}${blocRisque(ex.generateur.risque)}${norme}`, 'Le piège, le risque, la norme')}`
          : juste
          ? `<p class="verdict"><span class="tampon">Juste.</span>${libelleGain(gain, pondere)}</p>
             ${enSavoirPlus(`${calculPose}${rappel}${piege}${blocRisque(ex.generateur.risque)}${norme}`, 'Le calcul posé, la méthode et le risque')}`
          : `<p class="verdict"><span class="tampon">Pas encore.</span></p>
             <div class="essentiel">
               <p class="attendu">Ta réponse : <strong class="mono">${esc(typo(ex.choix ? valeur : `${nb(valeur)} ${ex.unite}`))}</strong> — il fallait <strong class="mono">${esc(typo(attendu))}</strong>.</p>
               ${blocPourquoi(pourquoi.court)}
               ${blocRisque(ex.generateur.risque)}
             </div>
             ${zoneMemo('calcul', ex.generateur.id)}
             ${enSavoirPlus(`${pourquoi.complet ? '' : blocPourquoi(diagnostic ?? ex.explication)}${calculPose}${diagnostic ? rappel : ''}${piege}${norme}`, 'En savoir plus : calcul posé, méthode, norme')}`}
        ${noteCorrection(`calcul:${ex.generateur.id}`, { titre: `Calcul : ${ex.generateur.titre}` })}
        <div class="action-collee"><button id="suivant" class="btn principal" type="button">${derniere ? 'Voir le rapport' : 'Calcul suivant'}</button></div>
      </section>`;
    remplirMemo(zone.querySelector('.zone-memo'));
    zone.querySelector('#suivant').addEventListener('click', suivant);
    zone.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const suivant = () => {
    session.index++;
    if (session.index < session.exercices.length) return afficherExercice();

    if (seul) {
      afficherBilan(vue, { score: session.score, total: 1, xpGagne: session.xp, refait: !session.xp && !gainPondere('calcul', seul.id, 1).promis, onRejouer: () => renderCalcul({ vue, definirTitre, auNettoyage, params }),
        rejouerLibelle: 'Refaire ce calcul', suite: { href: '#/entrainement/erreurs', libelle: 'Retour à « Mes erreurs »' } });
      return signalerCorrection(vue, 'calcul', seul.id, refait);
    }
    if (!dose) reprise.effacer('calcul');   // série terminée : plus rien à reprendre
    if (session.score === TAILLE_SESSION && TAILLE_SESSION >= SEANCE_MIN_BONUS) {
      session.xp += BAREME.sessionParfaite;
      gagnerXP(BAREME.sessionParfaite);
    }
    // Records par niveau : séances « tous domaines » seulement. Une séance complète entre dans le journal de validation.
    const total = session.exercices.length;
    const parNiveau = !dom && !revision && !mod;
    const complete = parNiveau && total >= TAILLE_SESSION;
    const dejaValide = parNiveau && niveauValide(stockage.lire(), 'calcul', niveau);
    noterSession('calcul', session.score, parNiveau ? niveau : undefined, complete ? total : undefined);
    const progression = parNiveau ? progressionNiveau(stockage.lire(), 'calcul', niveau) : null;
    if (mod) return bilanModule({ vue, mod, mode: 'calcul', score: session.score, total, xp: session.xp, rappels: rappels.length ? { total: rappels.length, reussis: session.rappelsReussis ?? 0 } : null, rejouer: () => renderCalcul({ vue, definirTitre, auNettoyage, params }) });
    const suivantNiveau = revision ? null : DIFFICULTES.find(d => d.n === niveau + 1 && generateursDe(d.n, dom).length);
    afficherBilan(vue, {
      score: session.score,
      total: session.exercices.length,
      xpGagne: session.xp,
      onRejouer: () => renderCalcul({ vue, definirTitre, auNettoyage, params }),
      rappels: rappels.length ? { total: rappels.length, reussis: session.rappelsReussis ?? 0 } : null,
      valide: !!progression?.valide && !dejaValide,
      progression: progression && !progression.valide ? progression.texte : null,
      suite: session.score >= 8 && suivantNiveau ? { href: lienSeance('#/entrainement/calcul', suivantNiveau.n, dom), libelle: `Passer au niveau ${suivantNiveau.romain}` } : null,
      ...(revision ? suiteRevision(stockage.lire(), params) : {}),
      ...(revision && params.get('jour') === '1' ? { onRejouer: () => { location.hash = '#/entrainement/revision'; } } : {})
    });
  };

  // Depuis la carte « À reprendre » de l'accueil (?reprendre=1) : on reprend tout de suite.
  if (enCours && params?.get('reprendre') === '1' && reprendre(enCours)) poursuivre();
  else afficherExercice();
}
