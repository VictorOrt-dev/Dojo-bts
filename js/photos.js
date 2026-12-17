// Photos du matériel (Wikimedia Commons, licences libres) : chacune remplace, à l'affichage, le dessin `img/reco/mat-*.svg`
// dont elle porte la clé. Les données (`image` des questions, catalogue du mode Schéma) gardent le chemin du dessin :
// retirer une entrée d'ici remet le dessin, sans rien migrer.
// Charte « Étincelle » § 6 : 16:10, 800 × 500 px, WebP ≤ 50 Ko, texte alternatif qui décrit ce qu'il faut voir sans
// nommer l'appareil (il donnerait la réponse de « Quel est ce matériel ? »), crédit dans la page Crédits.
// Les marquages qui donneraient une réponse (calibre, sensibilité, repères A1-A2, catégorie de mesure) et les logos
// sont masqués par une pastille neutre : c'est la « retouche » citée au crédit.
import { esc } from './util.js';

const RETOUCHE = 'Recadrée en 16:10 ; marquages et logos masqués par des pastilles neutres. Version retouchée diffusée sous la même licence.';
const CC = { 'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/deed.fr', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.fr',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' };
const commons = fichier => `https://commons.wikimedia.org/wiki/File:${fichier}`;

/** @type {Record<string, { src: string, nom: string, alt: string, couleurs: Array<[string, string]>, auteur: string, licence: string, source: string, retouche: string }>} */
export const PHOTOS = {
  'img/reco/mat-disjoncteur-modulaire.svg': {
    src: 'img/photos/disjoncteur-modulaire.webp', nom: 'Disjoncteur modulaire',
    alt: 'Deux appareils modulaires étroits posés sur du bois : manette noire en haut de la façade, mention « I-ON », une borne à vis en haut et en bas.',
    couleurs: [], auteur: 'Zimin.V.G.', licence: 'CC BY-SA 4.0',
    source: commons('Schneider_Electric_circuit_breakers_Acti9_series_02.jpg'), retouche: RETOUCHE
  },
  'img/reco/mat-differentiel.svg': {
    src: 'img/photos/differentiel.webp', nom: 'Interrupteur différentiel',
    alt: 'Appareil modulaire de deux pôles clipsé sur un rail métallique : manette noire, bouton rond jaune marqué « T », bornes à vis en haut et en bas.',
    couleurs: [], auteur: 'Dmitry G', licence: 'CC BY-SA 3.0', source: commons('EATON_PF6-25-2-003.JPG'), retouche: RETOUCHE
  },
  'img/reco/mat-contacteur.svg': {
    src: 'img/photos/contacteur.webp', nom: 'Contacteur tripolaire',
    alt: 'Bloc noir et gris vu de trois quarts : trois bornes en haut (1, 3, 5) et trois en bas (2, 4, 6), poussoirs bleus au centre.',
    couleurs: [], auteur: 'Dmitry G', licence: 'CC BY-SA 3.0', source: commons('MAXGE_SGC1-D1801.JPG'), retouche: RETOUCHE
  },
  'img/reco/mat-arret-urgence.svg': {
    src: 'img/photos/arret-urgence.webp', nom: "Arrêt d'urgence",
    alt: 'Gros bouton rouge en forme de champignon sur un disque jaune, monté sur un pupitre noir à côté d’un clavier.',
    couleurs: [['rouge', 'Coup de poing'], ['jaune', 'Fond']], auteur: 'Stahlkocher', licence: 'CC BY-SA 3.0',
    source: commons('Not-Aus_Betätiger.jpg'), retouche: 'Recadrée en 16:10. Version retouchée diffusée sous la même licence.'
  },
  'img/reco/mat-multimetre.svg': {
    src: 'img/photos/multimetre.webp', nom: 'Multimètre',
    alt: 'Appareil portatif jaune et noir : écran en haut, commutateur rotatif au centre, deux cordons rouge et noir branchés en bas.',
    couleurs: [], auteur: 'oomlout', licence: 'CC BY-SA 2.0', source: commons('Digital_Multimeter.jpg'), retouche: RETOUCHE
  },
  'img/reco/mat-prise.svg': {
    src: 'img/photos/prise.webp', nom: 'Prise de courant 2P+T',
    alt: 'Socle de prise encastré à plaque blanche, vu de face : deux trous ronds et une broche métallique qui dépasse en haut.',
    couleurs: [], auteur: 'Etienne Rastoul (FF7Sephiroth)', licence: 'Domaine public',
    source: commons('French-power-socket.jpg'), retouche: 'Recadrée en 16:10 ; logo masqué par une pastille neutre.'
  },
  'img/reco/mat-megohmmetre.svg': {
    src: 'img/photos/megohmmetre.webp', nom: "Contrôleur d'isolement",
    alt: 'Façade d’un appareil de mesure : bouton orange « TEST » en haut, commutateur rotatif gradué 50, 100, 250, 500 et 1000 V.',
    couleurs: [], auteur: 'wdwd', licence: 'CC BY-SA 4.0', source: commons('Isolationsmessgerät_1507.jpg'),
    retouche: 'Recadrée en 16:10 sur le commutateur et le bouton de test. Version retouchée diffusée sous la même licence.'
  },
  'img/reco/mat-borne-irve.svg': {
    src: 'img/photos/borne-irve.webp', nom: 'Borne de recharge murale',
    alt: 'Boîtier mural à façade noire brillante, câble gris enroulé sous lui avec sa fiche de recharge.',
    couleurs: [], auteur: 'Matti Blume', licence: 'CC BY-SA 4.0', source: commons('BMW_Group,_IAA_Summit_2025,_Munich_(20250908-P1049830).jpg'),
    retouche: RETOUCHE
  },
  'img/reco/mat-lampe.svg': {
    src: 'img/photos/lampe.webp', nom: 'Lampe à incandescence',
    alt: 'Ampoule en verre clair allumée, filament visible, vissée dans une douille métallique, sur fond sombre.',
    couleurs: [], auteur: 'Sasha Taylor', licence: 'CC BY-SA 4.0', source: commons('2015-03-07_-_Thinktank_-_Sasha_Taylor_-_240.JPG'),
    retouche: 'Recadrée en 16:10, complétée sur les côtés par la teinte du fond ; marquage masqué par une pastille neutre. Version retouchée diffusée sous la même licence.'
  }
};

/** Lien vers le texte de la licence (aucun pour le domaine public). */
export const lienLicence = licence => CC[licence] ?? null;

/** Ce que l'écran affiche pour une image : la photo si elle existe, sinon le dessin. */
export const sourceVisuel = image => PHOTOS[image]?.src ?? image;

/** Planche d'une question : la photo dans son emplacement 16:10, ou le dessin comme avant. */
export function planche(image, altDessin = 'Image à identifier') {
  const p = PHOTOS[image];
  return p
    ? `<div class="planche photo"><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="800" height="500"></div>`
    : `<div class="planche"><img src="${esc(image)}" alt="${esc(altDessin)}"></div>`;
}
