# Charte de style « Étincelle » — Elec learning

Charte de l'interface (écrans, couleurs, typographie, composants, animations, son).
**Les schémas électriques n'en font pas partie** : ils suivent leur propre charte, fidèle aux
normes (symboles IEC 60617, repérage IEC 81346, noir sur blanc).

Référence visuelle validée : piste D « Étincelle », thèmes clair et sombre (écran d'une question
sur le VAT, bonne réponse et correction). Toutes les valeurs utiles sont dans ce document.

## 1. Principes

1. **Propre et professionnel, avec une identité.** On reconnaît l'app à trois signes : l'ambre
   « étincelle », la barre de progression en forme de circuit, les boutons tactiles.
2. **Clair le jour, sombre le soir.** Les deux thèmes ont la même identité. Par défaut, l'app
   suit le réglage du téléphone (`prefers-color-scheme`) ; un réglage manuel permet de forcer
   l'un ou l'autre.
3. **La sécurité se voit en premier.** Une erreur « danger » est toujours plus visible qu'une
   réussite. Le rouge ne sert qu'au risque.
4. **Jamais d'emoji.** Icônes en trait, illustrations dessinées ou vraies photos.
5. **Le mouvement aide à comprendre**, il ne décore pas. Court, doux, coupé si le téléphone le
   demande.
6. **Pas de gadgets IA** : pas de dégradés criards, pas de cartes à bordure colorée à gauche,
   pas d'ombres lourdes.

## 2. Couleurs (jetons)

À définir en variables CSS sur `:root` (clair) et `[data-theme="sombre"]` / `prefers-color-scheme: dark`.

| Jeton | Clair | Sombre | Usage |
|---|---|---|---|
| `--fond` | `#F7F7F4` | `#0E0F13` | Fond de page |
| `--surface` | `#FFFFFF` | `#191B21` | Cartes, boutons de réponse, feuille de correction |
| `--surface-2` | `#F0F0EC` | `#23262E` | Pastilles neutres |
| `--bordure` | `#E4E4DF` | `#2A2D35` | Bordures des cartes et boutons |
| `--texte` | `#14171F` | `#F4F4F2` | Texte principal |
| `--texte-2` | `#4A505C` | `#B4B8C0` | Réponses non choisies |
| `--texte-3` | `#5B6270` | `#A3A7B0` | Libellés (module, niveau) |
| `--etincelle` | `#FFB020` | `#FFB020` | Couleur signature : progression, XP, bouton principal en sombre |
| `--etincelle-texte` | `#7A4A00` | `#FFC24D` | Texte sur fond ambre pâle |
| `--etincelle-fond` | `#FFF1D6` | `rgba(255,176,32,0.14)` | Pastille XP, série |
| `--succes` | `#1F8A50` | `#34C76F` | Bordure et icône de la bonne réponse |
| `--succes-texte` | `#17703F` | `#4BD584` | « Bien vu. » |
| `--succes-fond` | `#E9F6EE` | `rgba(52,199,111,0.12)` | Fond de la bonne réponse |
| `--danger` | `#C42B2B` | `#FF6B61` | Erreur de sécurité (bordure, icône) |
| `--danger-texte` | `#9B1C1C` | `#FF9F97` | Texte de risque |
| `--danger-fond` | `#FDECEC` | `rgba(255,69,58,0.16)` | Pastille « Risque », bilan danger |
| `--erreur` | `#8A5300` | `#FFB866` | Mauvaise réponse sans danger (pas de rouge) |
| `--bouton` | `#14171F` | `#FFB020` | Bouton principal (« Continuer ») |
| `--bouton-texte` | `#FFFFFF` | `#14171F` | Texte du bouton principal |
| `--bouton-ombre` | `#000000` | `#C98500` | Bord inférieur du bouton principal |

Règles :
- Tous les couples texte/fond doivent atteindre **4,5:1** (3:1 au-delà de 24 px). Vérifie-les
  avec un test automatique, pas à l'œil.
- Le rouge est réservé au **danger**. Une simple mauvaise réponse utilise `--erreur` (ambre foncé).
- Une information n'est jamais portée par la couleur seule : toujours une icône ou un mot avec.

## 3. Typographie

- **Titres et questions : Space Grotesk** (600, 700).
- **Texte, boutons, libellés : Inter** (400, 500, 600, 700).
- L'app fonctionne hors ligne : **les polices sont hébergées dans le dépôt** (fichiers `.woff2`,
  sous-ensemble latin), ajoutées à `FICHIERS` de `sw.js`. Pas de lien vers Google Fonts.
  Licence : SIL Open Font License, à citer dans la page de crédits. Repli : `system-ui`.

| Rôle | Police | Taille / interligne | Graisse |
|---|---|---|---|
| Question | Space Grotesk | 21 / 28 px, interlettrage −0,01 em | 700 |
| Titre d'écran | Space Grotesk | 26 / 32 px | 700 |
| Verdict (« Bien vu. ») | Space Grotesk | 21 px | 700 |
| Corps, correction | Inter | 15 / 22 px | 400 |
| Réponse | Inter | 15 / 20 px | 500 (choisie : 600) |
| Libellé (module, niveau) | Inter | 13 px | 600 |
| Pastille | Inter | 12–13 px | 500–700 |
| Bouton principal | Inter | 16 px | 700 |

Jamais de texte sous 12 px. Ponctuation française : espace insécable avant `? ! : ;` et à
l'intérieur des « guillemets ».

## 4. Espacements, rayons, ombres

- Grille de **4 px**. Marges d'écran : 20 px. Écart entre réponses : 9 px. Entre blocs : 14–16 px.
- Rayons : boutons et réponses **14 px**, cartes **18 px**, feuille de correction **24 px** (haut),
  pastilles 8 px, pastille XP 16 px.
- Pas d'ombres portées lourdes. Le relief vient du **bord inférieur plus épais** (voir boutons).

## 5. Composants

### Bouton tactile (signature)
- Bordure 2 px `--bordure`, **bord inférieur 3 px** : il donne le relief.
- Au toucher : descend de 2 px et le bord inférieur passe à 1 px (100 ms). Il « s'enfonce ».
- Hauteur minimale **48 px** (zone tactile ≥ 44 px), même pour le bouton « Quitter ».

### Réponse (QCM)
- États : neutre, choisie, **bonne** (`--succes-fond`, bordure `--succes`, coche à droite),
  **mauvaise** (bordure `--erreur`, croix), **danger** (bordure `--danger`, icône
  d'avertissement, libellé « Danger »).
- Texte sur deux lignes autorisé : hauteur minimale, pas de hauteur fixe.

### Barre de progression « circuit » (signature)
- Un fil horizontal de 3 px avec un **nœud par question**. Fait : nœud plein ambre, fil ambre.
  En cours : nœud plus gros, cerclé du fond. À venir : petit nœud `--bordure`.
- Annonce vocale : « Question 4 sur 10 ».

### Feuille de correction
- Glisse du bas, fond `--surface`, bord supérieur 2 px, rayon 24 px en haut.
- Ordre fixe : icône et verdict, pastille +XP à droite ; explication ; pastilles « Risque » (rouge)
  et « Norme » (neutre) ; bouton principal.
- **Si erreur de sécurité** : le verdict annonce d'abord le danger (« Erreur de sécurité »),
  icône et couleurs `--danger`, et le bouton principal devient « Refaire ».

### Pastilles
- XP et série : `--etincelle-fond`, texte `--etincelle-texte`, petit éclair.
- Risque : `--danger-fond` / `--danger-texte`. Norme : `--surface-2` / `--texte-2`.
- Statut « à vérifier » : pastille discrète `--surface-2`, 12 px.

### Cartes de l'accueil
- `--surface`, bordure 2 px, rayon 18 px, une seule action principale par carte.
- **Carte vedette « Ta prochaine séance »** (maquette du porteur, 2026-12-16) : sombre dans les deux thèmes
  (`#14171F` en clair, `--surface` sombre avec un bord ambre en sombre), rayon 24 px, bordure 2 px. Dedans : « Ta prochaine
  séance » et une pastille ambre (« Nouveau module », « À revoir »…), le code du module, son titre et son objectif, le
  module en circuit (un nœud par question), **une seule ligne de compteurs**, puis le bouton tactile ambre « Commencer la
  séance ». Pas d'étoiles. Elle reste visible sans défiler, bouton compris, jusqu'à l'iPhone SE.
- **En-tête de l'accueil** : logo (éclair ambre sur une tuile sombre), « Elec learning », bouton son tactile ; le titre
  d'écran n'est gardé que pour le lecteur d'écran. Sous le salut (« Bonjour, apprenti. », le rang en ambre) : pastilles
  du profil (un lien vers le Carnet : 44 px), de la série (ambre, si elle a commencé) et de l'XP (éclair ambre
  décoratif, texte neutre) ; ces deux dernières ne sont que des indicateurs : 32 px. Le grand débutant ne garde que celle du profil
  (un seul compteur, audit D5).
- **« Ton parcours »** : cinq modules en nœuds sur un circuit (le précédent, le courant, les suivants), le code et l'état
  dessous, le titre complet pour le lecteur d'écran, et les parcours nommés en toutes lettres en dessous (« Socle commun »,
  pas « Socle » : le socle des 4 piliers est autre chose) ; « Tout voir »
  mène à la carte des modules. Puis la carte du banc de mesure.
- **Barre d'onglets** : l'onglet actif porte un trait ambre sur le bord haut de la barre, sans fond.

## 6. Icônes, illustrations, photos

- **Icônes** : un seul jeu en trait, sous licence libre (Phosphor ou Lucide, licence MIT), épaisseur
  homogène (2 px à 24 px), copié localement en SVG dans le dépôt. Crédit dans la page de crédits.
  Couleur = `currentColor`.
- **Illustrations** : dessins au trait dans le style des icônes (trait 2 px, coins arrondis,
  l'ambre comme seul accent). Pas de personnages, pas de mascotte pour l'instant.
- **Photos de matériel** (7 intégrées le 2026-12-17, `js/photos.js` ; les autres appareils gardent leur dessin, photos à trouver
  dans `docs/photos-a-prendre.md` ; les marquages qui donneraient la réponse
  et les logos sont masqués par une pastille neutre `#F0F0EC`, jamais par un flou) :
  - emplacement standard au-dessus des réponses : ratio **16:10**, rayon 18 px, bordure 2 px
    `--bordure`, fond `#F0F0EC` (y compris en sombre : une photo garde son fond clair) ;
  - légende facultative en 12 px sous la photo, crédit dans la page de crédits ;
  - texte alternatif obligatoire, qui décrit ce qu'il faut voir (« Disjoncteur bipolaire 16 A,
    manette en haut ») ;
  - WebP, environ 50 Ko au plus, 800 px de large ;
  - **pour les photos prises soi-même** : fond neutre clair et uni, lumière douce sans reflet,
    appareil centré, de face, qui occupe environ 70 % du cadre ; une seconde vue des bornes si
    utile ;
  - jamais d'images générées par IA pour le matériel.

## 7. Mouvement

Les animations ne doivent jamais ralentir l'apprenant : rien ne bloque un toucher.

| Moment | Effet | Durée | Courbe |
|---|---|---|---|
| Toucher d'un bouton | S'enfonce de 2 px | 100 ms | ease-out |
| Bonne réponse | Fond vert qui se remplit, coche qui se trace | 200 ms | ease-out |
| Mauvaise réponse | Léger tremblement horizontal (±4 px, 2 fois) | 250 ms | ease-in-out |
| Feuille de correction | Glisse du bas avec un très léger rebond | 280 ms | `cubic-bezier(0.2, 0.9, 0.3, 1.1)` |
| Progression | Le « courant » avance sur le fil jusqu'au nœud suivant, qui s'allume | 400 ms | ease-in-out |
| +XP | Une petite étincelle file vers le compteur, qui pulse une fois | 500 ms | ease-out |
| Changement d'écran | Fondu et léger glissement (8 px) | 200 ms | ease-out |

- Animations en **CSS et Web Animations API**, sans bibliothèque.
- `prefers-reduced-motion: reduce` : plus de glissement, tremblement ni étincelle, seulement des
  fondus de 100 ms.
- Rien ne clignote plus de 3 fois par seconde.

## 8. Son

- Sons **générés par le navigateur** (Web Audio API) : aucun fichier, fonctionne hors ligne.
- **Désactivable** dans les réglages (« Sons et vibrations » du Carnet, et d'un geste par le haut-parleur de l'en-tête),
  coupé par défaut si le téléphone est en silencieux quand c'est détectable ; volume modéré.

| Moment | Son |
|---|---|
| Toucher | Clic court et sec (contacteur qui colle), très discret |
| Bonne réponse | Deux notes douces montantes |
| Mauvaise réponse | Une note grave courte, jamais agressive |
| Erreur de sécurité | Deux notes graves, plus marquées : on doit le sentir |
| Fin de séance réussie | Petite phrase de trois notes montantes |

- Vibration légère (`navigator.vibrate`) là où elle est disponible, désactivable avec le son.

## 9. Accessibilité (rien ne passe en dessous)

- Zones tactiles ≥ 44 px, contrastes vérifiés par test, annonces vocales conservées.
- Le thème sombre et le mouvement réduit sont respectés.
- Tous les boutons sont de vrais `<button>`, les icônes seules ont un `aria-label`.

## 10. Plan d'application

1. **Jetons et polices** : variables CSS des deux thèmes, polices hébergées, test de contraste
   automatique de tous les couples.
2. **Composants** : bouton tactile, réponse (5 états), barre circuit, feuille de correction,
   pastilles, carte d'accueil.
3. **Deux écrans** : la séance (question et correction), puis l'accueil. Captures avant/après en
   clair et en sombre, sur iPhone simulé et petit écran.
4. **Mouvement et son**, avec leurs réglages.
5. **Le reste des écrans**, au fil des étapes suivantes. Tout nouvel écran utilise la charte.

Conserver une page interne « Charte » (non publiée dans la navigation) qui affiche tous les
composants et leurs états dans les deux thèmes : elle sert de référence et de test visuel.
