# Objectif stores : publier l'app et l'ouvrir à d'autres pays

Étude du 2026-12-25, sur main `9cf64da`, en lecture seule : aucun code ni contenu modifié. La V1 reste gelée ; rien de ce qui
suit ne commence sans l'accord du porteur. Règles des stores lues le 2026-12-25 dans leur documentation officielle (citations
en anglais, liens au § 8). Ce qui n'a pas pu être vérifié est au § 7.

## L'essentiel

1. **La technique n'est pas le plus long.** L'app marche hors ligne, n'envoie aucune donnée et pèse 2,5 Mo. L'emballer pour
   Android est faisable avec les mêmes fichiers.
2. **Le vrai préalable est la relecture par un formateur** : 302 contenus au registre, 0 validé. Vendre, ou traduire, un
   contenu de sécurité que personne de qualifié n'a relu est le plus gros risque de ce projet.
3. **L'app n'est pas « universelle » aujourd'hui** : 35 % des contenus le sont tels quels, 57 % sont à adapter, 8 % n'ont de
   sens qu'en France. Le problème se concentre dans l'habilitation (S02, S03) et le tableau du logement (H01).
4. **Google Play demande 12 testeurs pendant 14 jours** à un compte personnel récent. L'essai actuel (3 ou 4) ne suffit pas.
5. **GitHub Pages ne convient pas à une activité commerciale**, et tout ce qui est public dans le dépôt est déjà copiable.
6. **Ordre conseillé** : formateur, puis Android gratuit en France, puis l'achat, puis l'App Store, puis la version IEC en anglais.

## 1. Universel ou France

### Méthode
336 contenus classés : tous les fichiers de `data/`, les 37 calculs de `js/calcul.js` et les 57 mots de `js/lexique.js`.
La question posée : **la bonne réponse reste-t-elle vraie dans un autre pays qui suit l'IEC ?**

- **Universel** : oui, et le texte ne cite rien de français. Il suffit de traduire.
- **À adapter** : oui, mais le texte cite une norme, un titre ou une habitude française (NF C 15-100, « habilité », HTA, KM1).
- **France** : non. La réponse vient d'une règle ou d'un usage français.

Le classement « France » est fait à la main ; le partage entre les deux autres repose sur la recherche des marques françaises
dans les textes. C'est un tri pour décider, pas une relecture technique : il ne vaut pas validation. La liste complète est au § 9.

### Résultat

| Contenu | Total | Universel | À adapter | France |
|---|---|---|---|---|
| Questions de reconnaissance | 121 | 25 (21 %) | 83 (69 %) | 13 (11 %) |
| Cas de panne et dépannages | 45 | 3 (7 %) | 38 (84 %) | 4 (9 %) |
| Bancs (4 circuits, 17 pannes) | 21 | 2 (10 %) | 18 (86 %) | 1 (5 %) |
| Mesures d'isolement | 8 | 4 (50 %) | 4 (50 %) | 0 |
| Calculs | 37 | 19 (51 %) | 18 (49 %) | 0 |
| Schémas et logique câblée | 20 | 3 (15 %) | 16 (80 %) | 1 (5 %) |
| Fiches mémo | 27 | 15 (56 %) | 8 (30 %) | 4 (15 %) |
| Lexique | 57 | 47 (82 %) | 6 (11 %) | 4 (7 %) |
| **Total** | **336** | **118 (35 %)** | **191 (57 %)** | **27 (8 %)** |

Sans le lexique, dont les définitions sont courtes et générales : 25 % universel, 66 % à adapter, 8 % France.

### Ce qui rend 191 contenus « à adapter »
Un contenu peut avoir plusieurs causes.

| Cause | Contenus | Travail |
|---|---|---|
| NF C 18-510, « habilité », BR | 79 | Remplacer par « personne qualifiée et autorisée », et renvoyer à la règle du pays |
| NF C 15-100 | 71 | Trouver l'article IEC 60364 équivalent, un par un. Certains n'existent pas |
| Normes NF EN | 46 | Souvent mécanique : NF EN 60204-1 devient IEC 60204-1 |
| Repères KM1, KA1 | 27 | Choisir entre l'usage français et l'IEC 81346 (-QA1), y compris dans les dessins |
| HTA, HTB, NF C 13-100 | 13 | « Haute tension, plus de 1 kV » ; normes IEC 61936-1 et 62271 |

44 de ces contenus n'ont que des normes NF EN ou des repères : ce sont les plus rapides.

### Les 27 contenus propres à la France

| Sujet | Contenus |
|---|---|
| Habilitation, domaines de tension | `reco-habilitation-b1v`, `reco-habilitation-bs`, `reco-domaine-hta` ; cas `habilitation-prise`, `poste-general-bt` ; fiche `domaines-tension` ; lexique `habilitation`, `hta` |
| Consignation « en 5 temps » | `reco-consignation-identification` ; fiche `consignation` |
| Circuits du logement | `reco-prises-25`, `reco-prises-nombre`, `reco-eclairage-15`, `reco-cuisson-6`, `reco-lave-linge` ; fiche, banc et schéma `tableau-logement` |
| Branchement et terre | `reco-terre-tt-100` ; dépannage `differentiel-heures-creuses` |
| Recharge | `reco-irve-qualification`, `reco-irve-prise-renforcee` ; fiche `irve-pv` ; lexique `irve` |
| Poste | `reco-dgpt2` ; cas `hta-dgpt2` |
| Repères | lexique `reperes` (« usage français ») |

### Ce qui manque à une version « universelle IEC » cohérente
1. **Remplacer ce qui part.** Sans les contenus « France », H01 tombe de 9 à 4 questions rapides, S02 de 9 à 6, H03 de 8 à 6 et
   S03 de 8 à 7, alors que le projet en veut au moins 8 par module.
2. **Une base pour la sécurité au travail.** La NF C 18-510 n'a pas d'équivalent IEC à ma connaissance ; la référence
   européenne est l'EN 50110-1, dont les étapes ne sont pas exactement les nôtres. S02 et S03 sont donc à réécrire autour des
   principes communs, avec un encadré « la règle de ton pays ».
3. **H01 sans tableau français.** Garder le raisonnement universel (`Ib ≤ In ≤ Iz`) et sortir les valeurs toutes faites dans un
   « pack pays ». Le Royaume-Uni ou l'Allemagne ont d'autres circuits, d'autres calibres, d'autres prises.
4. **Un champ de portée** sur chaque contenu (`iec`, `fr`, plus tard `be`…). L'app montre le tronc commun plus le pack du pays.
   Les identifiants ne bougent pas, donc la progression est gardée.
5. **Des images neutres** : la photo de prise est française (broche de terre qui dépasse).
6. **Les réseaux** : tout est en 230/400 V, 50 Hz. L'Amérique du Nord (120 V, 60 Hz, autres symboles, autre code) est
   **hors de portée** d'une version IEC ; ce serait une autre app.
7. **Un relecteur qualifié par pays.** Une traduction juste peut rester dangereuse si la règle locale diffère.

**Piste moins chère** : ouvrir d'abord à des pays francophones, sans traduire. Plusieurs pays d'Afrique s'appuient sur des
règles proches de la NF C 15-100 ; à vérifier pays par pays. La Belgique (RGIE) et la Suisse (NIBT) ont leurs propres règles.

## 2. Traduction

### Où sont les textes

| Endroit | Volume | Difficulté |
|---|---|---|
| `data/*.json` (14 fichiers) | ≈ 67 000 mots | Faible : textes déjà séparés du code. Les 2 plus gros : `pannes` (26 000), `reconnaissance` (25 000) |
| `js/*.js` (76 fichiers) | ≈ 28 000 mots, ≈ 3 300 morceaux | Forte : textes mêlés au HTML et aux calculs. `calcul.js` seul : 10 000 mots |
| `js/schemas*.js`, `img/banc/*.svg` | Quelques dizaines de mots | Mots dessinés (« Pupitre », « boîte de dérivation »…) |
| `index.html`, `manifest.webmanifest` | Quelques lignes | Faible |

Total : **environ 95 000 mots par langue**, l'équivalent d'un livre de 300 pages. Le compte des `js` est une estimation automatique.

### Ce qui casserait à la traduction
- **Des textes servent de clé.** `js/prudentes.js` reconnaît « 10 Ω au plus » mot pour mot, et `pourquoiPas` est rangé sous le
  texte de la mauvaise réponse. Traduire l'un sans l'autre changerait la règle D18 en silence. Il faut des identifiants.
- **Le lexique** cherche les mots avec des expressions françaises (pluriels, accents) : à réécrire pour chaque langue.
- **La mise en forme** (`typo()`, virgule décimale, dates, 17 appels à `fr-FR` ou `fr`) est française partout.
- **Des phrases s'assemblent** (nom de la pièce + « remplacé ») : le genre et l'ordre des mots changent selon la langue.
- **Les règles de longueur** (70 mots, réponses de taille proche) sont à revérifier dans chaque langue.
- **Les tests** comparent beaucoup de textes français : ils restent sur le français, avec des contrôles communs aux autres langues.

### Comment séparer
1. `data/fr/…`, puis `data/en/…` : mêmes identifiants, un dossier par langue.
2. Un fichier de textes par langue pour l'interface, lu par une seule petite fonction. Pas de bibliothèque.
3. Dans les calculs, séparer les nombres (communs) des phrases (par langue).
4. Remplacer les textes-clés par des identifiants, **avant** toute traduction.
5. Un test qui refuse un texte manquant, un identifiant en trop ou un nombre différent d'une langue à l'autre.

La séparation ne doit rien changer à l'écran en français : les captures avant et après doivent être identiques.

### Effort (ordre de grandeur)
- **Séparer les textes** : 6 à 10 h de mon travail, en plusieurs pull requests, une par famille d'écrans.
- **Traduire vers une langue** : 3 à 5 h de mon travail, tests compris.
- **Relire** : c'est le vrai coût. 95 000 mots à environ 1 500 mots par heure, soit **≈ 60 h d'un électricien qui parle la langue**.

## 3. Les stores

### Comment emballer l'app

| | TWA (Android seulement) | Capacitor (Android et iPhone) |
|---|---|---|
| Principe | L'app Android ouvre le site dans Chrome | Les fichiers sont copiés dans l'app |
| Site en ligne | Obligatoire, avec un fichier de preuve à la racine du domaine | Inutile |
| Contenu payant | Visible sur le site | Dans l'app |
| Achat | Google recommande un serveur | Possible sans serveur |
| App Store | Non | Oui |

Pour une TWA, Google le dit : « *The content rendered in a Trusted Web Activity comes from the web* » [G1], et « *Your PWA is
still available on the web, so a paid download doesn't restrict access* » [G2].

**Je recommande Capacitor pour les deux stores** (licence MIT) : un seul emballage, le hors ligne garanti dès l'installation, et
aucun site obligatoire. À adapter dans l'app :
- **La progression** : la documentation de Capacitor prévient que le stockage local « *must be considered transient* », car le
  téléphone peut l'effacer s'il manque de place [C1]. Il faut une copie dans un stockage natif. **Point le plus important pour
  l'apprenant.**
- **L'export de la sauvegarde** (`js/partage.js`) passe par le partage natif.
- **Ce qui ne sert plus** dans cette version : service worker, bandeau de mise à jour, conseil d'installation.
- **Le bouton Retour d'Android** et les bords de l'écran.
- **Le passage de la PWA à l'app** : les deux ne partagent pas leur progression. L'export et l'import existent déjà.

### Google Play : ce qui manque

| Sujet | Règle officielle | État |
|---|---|---|
| Compte | 25 $ une fois, 18 ans minimum [G3] | À créer |
| Test fermé | « *a minimum of 12 testers who have been opted in continuously for at least 14 days* », pour un compte **personnel** créé après le 13 novembre 2023 [G4] | **Manque** : 3 ou 4 testeurs prévus |
| Identité publique | Compte personnel : nom, pays et e-mail affichés ; « *If you monetize on Google Play, Google displays your full address* » [G5] | **Décision** : ton adresse deviendrait publique |
| Version d'Android | Nouvelles apps : Android 16 (API 36) depuis le 31 août 2026 [G6] | À régler dans l'emballage |
| Confidentialité | Politique obligatoire, sur la fiche et **dans l'app**, « *even if your app doesn't access personal or sensitive user data* » [G7] | **Manque** |
| Sécurité des données | Formulaire obligatoire même sans collecte ; une donnée traitée seulement sur l'appareil « *does not need to be disclosed* » [G8] | Simple : rien n'est collecté |
| Âge | Questionnaire de classification, puis public visé. Viser des enfants ajoute les règles « Families » [G9] | **Décision** : âge minimum |
| Fiche | Résumé de 80 caractères au plus, icône 512 × 512, image 1024 × 500, 2 à 8 captures de téléphone [G10] | Icône prête ; le reste manque |
| Prix | « *Once your app has been offered for free, the app can't be changed to paid* » [G11] | Donc app gratuite avec achat **dans** l'app |

### App Store : ce qui manque en plus

| Sujet | Règle officielle | État |
|---|---|---|
| Compte | 99 $ **par an**. En nom propre : « *Your name will be displayed as the seller name* » [A1] | À créer |
| Matériel | Xcode 26 ou plus récent [A2], donc un Mac. La version 9 de Capacitor demande Xcode 27 [C2] | **À vérifier** : as-tu un Mac ? |
| Plus qu'un site | Règle 4.2 : l'app doit s'élever « *beyond a repackaged website* » [A3] | **Risque principal de refus** |
| Tout dans l'app | Règle 2.5.2 : « *self-contained in their bundles* » [A3] | Oui avec Capacitor |
| Pas de version d'essai | Règle 2.2 : « *Demos, betas, and trial versions of your app don't belong on the App Store* » [A3] | **Gênant** : « En relecture », « À vérifier » et « Mon bilan de test » |
| Risque physique | Règle 1.4 : refus possible si l'app « *risks physical harm* » [A3] | Garder « Simulation pédagogique » bien visible |
| Confidentialité | Lien sur la fiche **et** dans l'app, règle 5.1.1 [A3] ; étiquettes : une donnée traitée sur l'appareil n'est pas « *collected* » [A4] | **Manque** |
| Captures | Au moins une pour iPhone, et une pour iPad si l'app le prend en charge [A5] | Manque |
| Commerçant (UE) | Statut à déclarer ; adresse, téléphone et e-mail affichés sur la fiche dans l'UE [A6] | **Décision** |

Face à la règle 4.2, nos arguments sont réels : bancs interactifs, moteur de circuit, hors ligne complet, progression. Un refus
au premier envoi reste possible. Passer Google Play d'abord donne une app déjà éprouvée.

### Politique de confidentialité
Facile, car vérifié dans le code : aucun appel vers l'extérieur (la politique de sécurité de `index.html` les interdit), aucun compte, aucun
traceur, aucune publicité ; la progression reste sur le téléphone ; l'apprenant partage lui-même sa sauvegarde ou son bilan.
À écrire aussi : qui contacter, et comment tout effacer (le bouton existe). Si la page est hébergée sur GitHub Pages, le dire :
GitHub y enregistre l'adresse IP des visiteurs [H1]. Un achat ajoutera une ligne sur le paiement par le store.

### Hébergement
GitHub Pages « *is not intended for or allowed to be used as a free web-hosting service to run your online business* » [H2]. La PWA
gratuite actuelle ne pose pas ce problème. Dès qu'on vend : un nom de domaine (≈ 15 € par an) et un autre hébergeur pour la
page de présentation, la confidentialité et l'assistance.

## 4. Licences

| Élément | Licence | App payante ? |
|---|---|---|
| 6 photos (disjoncteur, différentiel, contacteur, arrêt d'urgence, borne, lampe) | CC BY-SA 3.0 ou 4.0 | Usage commercial permis, **mais gênant** |
| 1 photo (prise) | Domaine public | Oui |
| 4 polices (Archivo, Inter, Space Grotesk, JetBrains Mono) | OFL 1.1 | Oui, dans une app. Interdit de les vendre seules ; joindre le texte de la licence |
| Icônes Lucide | ISC, et MIT pour une partie | Oui, en gardant la mention |
| Dessins, symboles, schémas, icône, sons | Faits pour l'app | Oui. Voir « à surveiller » |
| Capacitor | MIT | Oui, en gardant la mention |

**Les 6 photos CC BY-SA sont le seul vrai obstacle :**
- la version retouchée doit rester sous la même licence : n'importe qui pourra la réutiliser. Le reste de l'app, lui, n'est
  pas concerné ;
- la licence interdit d'ajouter une protection technique qui restreint ces droits [L1]. Or les stores en ajoutent souvent une,
  et Creative Commons donne un exemple voisin : pas de dépôt sur un site qui verrouille tous les fichiers, sauf accord de l'auteur [L2] ;
- les crédits citent des fichiers aux noms de marques, et les appareils restent reconnaissables malgré les logos masqués.

**Solution simple** : retirer ces 6 photos dans la version des stores. Le dessin d'origine revient tout seul : `js/photos.js`
est prévu pour ça, sans toucher aux questions. Plus tard : tes propres photos (liste dans `docs/photos-a-prendre.md`).

**À corriger avant une publication** : la page Crédits ne cite que les photos. Il faut y ajouter les polices et Lucide, et mettre
leurs textes de licence dans l'app.

**À surveiller :**
- **Normes** : citer un numéro et une valeur est courant ; recopier des phrases ou des tableaux ne l'est pas. À contrôler avec le
  formateur. Je n'ai pas pu lire les conditions de l'IEC (§ 7).
- **Contenu écrit avec une IA** : la protection par le droit d'auteur d'un texte produit surtout par une IA est incertaine. La
  relecture et les choix humains la renforcent. Une question à poser à un juriste si le projet rapporte.
- **Le nom « Elec learning »** est très descriptif, donc difficile à protéger. Vérifier qu'il est libre avant de créer la fiche.
- **Le dépôt n'a pas de licence** : par défaut, tous les droits restent réservés. Ne pas en ajouter une libre par réflexe.

## 5. Partie payante

### Gratuit ou payant
Un principe à poser d'abord : **la sécurité ne se vend pas.** Tout ce qui évite un accident reste gratuit.

| Gratuit | Payant (un seul achat, à vie) |
|---|---|
| Tout le socle S01 à S07, sécurité comprise | Parcours Bâtiment H01 à H03 |
| Le lexique et les fiches du socle | Parcours Industrie I01 à I04 |
| Un exercice de chaque sorte (banc, panne, logique câblée) | Examen blanc, dépannages en 7 étapes, tous les bancs |
| Révision, « Mes erreurs », sauvegarde | |

Le socle représente la moitié des 14 modules : assez pour juger l'app, et honnête. **Un achat unique** plutôt qu'un abonnement : l'app
n'a aucun coût mensuel, et un apprenti paie plus facilement une fois. Un prix de 9,99 € à 14,99 € est une hypothèse à tester
auprès des testeurs, pas une étude de marché.

Exemple à 9,99 € : TVA 20 % → 8,33 € hors taxe, moins 15 % de commission → **environ 7 € reçus**, avant tes cotisations et
impôts. Le compte Apple (99 $ par an) est donc couvert par une quinzaine de ventes.

### Paiement
- **Google** : un contenu numérique vendu dans l'app passe par son système de paiement [G12]. Commission : 15 % sur le premier
  million de dollars par an [G13]. Dans l'Espace économique européen, d'autres moyens existent, sous conditions.
- **Apple** : achat intégré obligatoire, pas de clé de licence maison, et un bouton « Restaurer mes achats » [A3]. Commission de 15 %
  avec le programme pour petites entreprises, sur inscription [A7].
- **Google** exige de confirmer chaque achat sous trois jours, sinon il est remboursé [G14]. L'app peut le faire elle-même.

### Comptes : aucun
L'achat est rattaché au compte Google ou Apple de l'acheteur, qui peut le restaurer. Un compte maison obligerait à un serveur, à
la protection de données personnelles et à la suppression du compte **dans l'app** (Apple [A3] et Google [G15]). Contrepartie : un
achat fait sur Android ne suit pas sur iPhone. À revoir seulement si des écoles veulent acheter pour une classe.

### Protéger les contenus
Situation : dépôt public depuis le 30 octobre 2026. GitHub donne à tous ses utilisateurs le droit de voir et de copier un dépôt
public sur sa plateforme [H3]. Aucune copie (« fork ») n'existe à ce jour, mais ce qui a été publié ne peut pas être repris.

| Niveau | Protection | Coût | Avis |
|---|---|---|---|
| 1. Dépôt privé | Arrête la copie facile du code et des futurs contenus | Pages exige alors un abonnement GitHub [H4], et la CI peut devenir payante | **À faire avant d'écrire du contenu payant** |
| 2. Contenus payants seulement dans l'app du store | Un curieux motivé peut encore les extraire | Faible | **Suffisant pour démarrer** |
| 3. Contenus envoyés par un serveur après vérification de l'achat | Meilleure, jamais totale | Serveur, entretien, et fin du « 100 % local » | Non |

**La question qui en découle : que devient la PWA ?** Si elle garde tout gratuitement, personne n'achètera. Proposition : elle
devient la version gratuite (socle et un aperçu), et **ceux qui l'utilisent déjà gardent ce qu'ils ont**.

Attention : passer le dépôt en privé dépublie automatiquement le site avec un compte GitHub gratuit [H4]. Cela couperait l'app aux
testeurs. **Ne rien changer à la visibilité pendant l'essai.**

## 6. Plan par étapes

« Moi » : mon travail, ordre de grandeur. « Humain » : toi, le formateur, les testeurs. Montants à confirmer.

| Étape | Contenu | Moi | Humain | Coût | Risque principal |
|---|---|---|---|---|---|
| **0. Fin de l'essai** | Retours des 3 ou 4 débutants, corrections | Selon les retours | 1 à 3 semaines | 0 € | Décider des stores sans avoir vu l'app utilisée |
| **1. Décisions et cadre** | § 10 ; statut juridique ; nom ; dépôt et hébergement | 1 à 2 h | 1 à 2 semaines de démarches | ≈ 15 € par an, plus GitHub si dépôt privé | Ton adresse personnelle rendue publique |
| **2. Relecture du formateur** | 302 contenus, en commençant par la sécurité | 3 à 6 h de corrections | **25 à 50 h** (5 à 10 min chacun) | 0 à 2 500 € selon l'accord | L'étape la plus longue ; ne pas la sauter |
| **3. Android gratuit, en français** | Capacitor, stockage natif, crédits, confidentialité, photos retirées, fiche et captures | 6 à 10 h | Essais sur de vrais téléphones ; **12 testeurs, 14 jours** | 25 $ | Perte de progression si le stockage est mal fait |
| **4. Achat intégré** | Partage gratuit et payant, achat, restauration | 4 à 6 h | Déclarations, conditions de vente | 15 % des ventes | Fâcher ceux qui avaient tout gratuitement |
| **5. App Store** | Version iPhone, achat, captures | 4 à 8 h | Un Mac, un vrai iPhone, échanges avec Apple | 99 $ par an | Refus au titre de la règle 4.2 |
| **6. Séparer les textes** | § 2, sans changement visible | 6 à 10 h | 1 h de contrôle | 0 € | Casser un texte qui sert de clé |
| **7. Tronc IEC et pack France** | Portée, 27 contenus isolés, 191 adaptés, S02, S03 et H01 complétés | 10 à 15 h | 20 à 30 h d'un relecteur technique | 1 000 à 2 000 € | Une règle « universelle » fausse dans un pays |
| **8. Anglais, un premier pays** | Traduction, relecture locale, fiche du store | 3 à 5 h | **≈ 60 h** d'un électricien bilingue | 2 500 à 4 000 € | Payer une langue sans savoir si elle se vendra |

Les coûts humains supposent 40 à 60 € de l'heure : c'est une hypothèse, pas un devis.

**Où s'arrêter pour décider :**
- Après l'étape 3 : l'app gratuite est-elle installée, et surtout rouverte le lendemain ? Sinon, ne pas faire l'étape 4.
- Après l'étape 4 : des gens achètent-ils ? Sinon, ne pas payer Apple ni une traduction.
- Avant l'étape 8 : choisir **un** pays et un relecteur, pas « le monde ».

L'étape 6 peut avancer à tout moment après l'essai : elle ne coûte rien et ne se voit pas.

## 7. Ce qui n'est pas vérifié

- **Droit français** (statut, TVA, conditions de vente, médiateur, mentions légales, données personnelles) : aucune source officielle
  consultée. À voir avec un expert-comptable ou la chambre de métiers.
- **Contrat de distribution de Google Play** et **conditions de l'IEC** sur les symboles et les normes : pages inaccessibles d'ici.
- **Équivalences entre normes** et règles des autres pays : de mémoire, à confirmer par un relecteur qualifié.
- **Protection ajoutée par les stores** aux fichiers d'une app gratuite ou payante : non vérifiée. C'est aussi pourquoi retirer
  les photos est plus sûr.
- **Prix** du nom de domaine, de l'abonnement GitHub, de la CI d'un dépôt privé, d'un Mac loué, et des relecteurs : ordres de grandeur.
- **Disponibilité du nom** « Elec learning » : non recherchée.
- **Aucun essai d'emballage** n'a été fait : la liste du § 3 vient de la lecture du code et de la documentation.
- Les règles des stores changent souvent : les relire au moment de publier.

## 8. Sources officielles (lues le 2026-12-25)

**Google**
- [G1] [Trusted Web Activities](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities), et le [fichier de preuve du domaine](https://developer.android.com/training/app-links/configure-assetlinks)
- [G2] [Play Billing dans une TWA](https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing)
- [G3] [Créer un compte développeur](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)
- [G4] [Test fermé des nouveaux comptes personnels](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [G5] [Coordonnées demandées et affichées](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en)
- [G6] [Version d'Android visée](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- [G7] [Politique de confidentialité](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en)
- [G8] [Formulaire de sécurité des données](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)
- [G9] [Classification du contenu et public visé](https://support.google.com/googleplay/android-developer/answer/9859655?hl=en)
- [G10] [Images et textes de la fiche](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en)
- [G11] [Prix des apps](https://support.google.com/googleplay/android-developer/answer/6334373?hl=en)
- [G12] [Règles de paiement](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)
- [G13] [Commissions](https://support.google.com/googleplay/android-developer/answer/112622?hl=en) : 15 % dans l'ancien barème ; 10 % plus 5 % de facturation dans le nouveau
- [G14] [Intégrer Play Billing](https://developer.android.com/google/play/billing/integrate)
- [G15] [Suppression de compte](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)
- [G16] [Compte personnel ou d'organisation](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en)

**Apple**
- [A1] [Inscription au programme](https://developer.apple.com/programs/enroll/)
- [A2] [Exigences en vigueur et à venir](https://developer.apple.com/news/upcoming-requirements/)
- [A3] [Règles de validation](https://developer.apple.com/app-store/review/guidelines/) (mises à jour le 16 octobre 2026)
- [A4] [Étiquettes de confidentialité](https://developer.apple.com/app-store/app-privacy-details/)
- [A5] [Tailles des captures](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- [A6] [Statut de commerçant dans l'UE](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)
- [A7] [Programme pour petites entreprises](https://developer.apple.com/app-store/small-business-program/)

**Capacitor, GitHub, licences**
- [C1] [Stockage des données](https://github.com/ionic-team/capacitor-docs/blob/main/docs/main/guides/storage.md)
- [C2] [Outils nécessaires](https://github.com/ionic-team/capacitor-docs/blob/main/docs/main/getting-started/environment-setup.md)
- [H1] [Présentation de GitHub Pages](https://github.com/github/docs/blob/main/content/pages/getting-started-with-github-pages/what-is-github-pages.md)
- [H2] [Limites de GitHub Pages](https://github.com/github/docs/blob/main/content/pages/getting-started-with-github-pages/github-pages-limits.md)
- [H3] [Conditions d'utilisation de GitHub, § D.5](https://github.com/github/docs/blob/main/content/site-policy/github-terms/github-terms-of-service.md)
- [H4] [Changer la visibilité d'un dépôt](https://github.com/github/docs/blob/main/content/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility.md), et les [offres qui incluent Pages](https://github.com/github/docs/blob/main/data/reusables/gated-features/pages.md)
- [L1] [CC BY-SA 4.0, texte juridique](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en), sections 2(a)(5) et 3(b) ; [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/legalcode.en), section 4
- [L2] [Questions fréquentes de Creative Commons](https://creativecommons.org/faq/)
- Polices et icônes : `fonts/LICENSE-*.txt`, `img/icones/LICENSE-Lucide.txt`

## 9. Classement complet, contenu par contenu

336 identifiants. Tri automatique pour « universel » et « à adapter », à la main pour « France ».

**Reconnaissance**
- Universel (25) : `sym-thermique`, `reco-thermique-bornes`, `reco-contacteur-bobine`, `reco-no-bornes`, `reco-nf-bornes`, `sym-diode-roue-libre`, `reco-tn-c-ddr`, `reco-sens-rotation`, `reco-decouverte-courant`, `reco-decouverte-multimetre`, `reco-capteur-3fils`, `reco-renvoi-folio`, `reco-repere-bornier`, `reco-plaque-poles`, `reco-isolement-tension`, `reco-isolement-seuil`, `reco-ddr-essai`, `reco-fusible-am`, `reco-pouvoir-coupure`, `reco-contacteur-court-circuit`, `reco-tn-defaut-masse`, `reco-ddr-bouton-test`, `reco-ddr-temps-300ms`, `reco-puissance-tension`, `reco-plaque-transfo`
- À adapter (83) : `sym-contact-no`, `sym-contact-nf`, `sym-bobine`, `sym-moteur`, `sym-fusible`, `sym-voyant`, `sym-transfo`, `mat-disjoncteur-modulaire`, `mat-contacteur`, `mat-arret-urgence`, `mat-relais-thermique`, `mat-disjoncteur-moteur`, `sym-sectionneur`, `sym-disjoncteur`, `sym-bp-no`, `sym-bp-nf`, `reco-c16`, `reco-reglage-molette`, `reco-au-categorie`, `reco-moteur-81346`, `reco-contacteur-protection`, `reco-sectionneur-charge`, `reco-icc-transfo`, `reco-reglage-thermique`, `reco-voyant-couleur`, `sym-alim-dc`, `sym-sectionneur-terre`, `reco-couplage-dyn11`, `sym-differentiel`, `reco-commande-lampe`, `reco-led-allumee`, `reco-fusible-percuteur`, `sym-terre-protection`, `reco-epi-vat`, `reco-cat-marquage`, `reco-vat-appareil`, `reco-cadenas-pancarte`, `reco-couleur-neutre`, `reco-decouverte-tension`, `reco-decouverte-phase`, `reco-decouverte-terre`, `reco-cat-tgbt`, `reco-megohmmetre-prep`, `reco-cat-fusibles`, `reco-auto-maintien`, `reco-au-deux-canaux`, `reco-ddr-type-f`, `reco-irve-ddr`, `reco-pv-continu`, `reco-driver-led`, `reco-variateur-ddr`, `reco-tableau-differentiel`, `reco-sdb-prise`, `reco-telerupteur-materiel`, `reco-va-et-vient`, `reco-irve-circuit`, `reco-irve-courant`, `reco-pv-sectionneur`, `reco-pv-onduleur`, `reco-vat-essai-source`, `reco-vat-points`, `reco-double-alimentation`, `reco-condamnation-bloqueur`, `reco-fusible-fondu`, `reco-selectivite`, `reco-telerupteur-poussoirs`, `reco-lampe-toujours-allumee`, `reco-va-et-vient-navette`, `reco-slt-tt`, `reco-ddr-sensibilite-prises`, `reco-ddr-recherche-depart`, `reco-ohmmetre-hors-tension`, `reco-terre-mesureur`, `reco-continuite-200ma`, `reco-tension-composee`, `reco-cable-5g`, `reco-ordre-phases`, `reco-iz-groupement`, `reco-chute-en-charge`, `reco-neutre-equilibre`, `reco-neutre-harmoniques`, `reco-voyants-presence-tension`, `reco-cellule-panneau-terre`
- France (13) : `reco-domaine-hta`, `reco-habilitation-b1v`, `reco-dgpt2`, `reco-prises-25`, `reco-irve-qualification`, `reco-eclairage-15`, `reco-cuisson-6`, `reco-prises-nombre`, `reco-lave-linge`, `reco-consignation-identification`, `reco-irve-prise-renforcee`, `reco-habilitation-bs`, `reco-terre-tt-100`

**Cas de panne**
- Universel (3) : `variateur-surtension`, `capteur-pnp-npn`, `verif-differentiel`
- À adapter (36) : `commande-hs`, `differentiel-perceuse`, `consignation-contacteur`, `moteur-grogne`, `capteur-convoyeur`, `retour-lampe-neutre`, `barrette-terre`, `hta-enclenchement`, `differentiel-variateurs`, `sorties-grillees`, `neutre-tgbt`, `vat-procedure`, `isolement-moteur-lavage`, `it-premier-defaut`, `selectivite-tgbt`, `hta-manoeuvre-serrures`, `telerupteur-couloir`, `moteur-sens-inverse`, `neutre-partage-ddr`, `double-source`, `energie-residuelle-variateur`, `demarrage-intempestif-24v`, `pompe-thermique-rearme`, `tgbt-reenclenchement`, `verif-continuite-pe`, `prises-surcharge-bureau`, `cuisson-calibre-surdimensionne`, `irve-prise-rallonge`, `pv-onduleur-remplacement`, `radiateur-resistance-coupee`, `multimetre-fusible-borne-a`, `victime-electrisation`, `sectionneur-courroie`, `schema-auto-maintien`, `va-et-vient-commun-inverse`, `desequilibre-phases-atelier`
- France (3) : `poste-general-bt`, `hta-dgpt2`, `habilitation-prise`

**Dépannages**
- À adapter (2) : `convoyeur-thermique-roulement`, `variateur-ventilateur`
- France (1) : `differentiel-heures-creuses`

**Bancs (circuits)**
- Universel (1) : `eclairage`
- À adapter (2) : `depart-moteur`, `etoile-triangle`
- France (1) : `tableau-logement`

**Pannes de banc**
- Universel (1) : `depart-moteur/contact-95-96`
- À adapter (16) : `depart-moteur/fu1-fondu`, `depart-moteur/bobine-coupee`, `depart-moteur/cable-pupitre`, `depart-moteur/fusible-l2`, `eclairage/lampe-h2`, `eclairage/bobine-kl`, `eclairage/cable-s3`, `eclairage/neutre-boite`, `eclairage/contact-kl`, `etoile-triangle/maintien-coupe`, `etoile-triangle/tempo-hs`, `etoile-triangle/enroulement-desequilibre`, `etoile-triangle/basculement-colle`, `tableau-logement/interrupteur-hs`, `tableau-logement/neutre-prise`, `tableau-logement/radiateur-isolement`

**Mesures d'isolement**
- Universel (4) : `iso-neutre-terre`, `iso-cable-vieillissant`, `iso-alternateur-humide`, `iso-moteur-vernis`
- À adapter (4) : `iso-prises-neuves`, `iso-eclairage-clou`, `iso-moteur-variateur`, `iso-commande-24v`

**Calculs**
- Universel (19) : `ohm`, `puissance`, `alim-24v`, `tensions-reseau`, `tensions-industrie`, `triphase`, `intensite`, `couplage`, `charge-moteur`, `contact-tt`, `test-ddr`, `terre-mesuree`, `compensation`, `desequilibre`, `boucle-4-20`, `magnetique-courbe`, `sortie-api`, `isolement-attendu`, `glissement`
- À adapter (18) : `tension-attendue`, `kilovolts`, `courant-corps`, `rapport-transfo`, `chute-mono`, `chute-24v`, `prise-transfo`, `continuite-pe`, `chute-tri`, `boucherot`, `transfo`, `hta-courant`, `lmax-tn`, `neutre-coupe`, `energie-condensateur`, `iz-correction`, `icc-aval`, `reglage-ir`

**Schémas**
- Universel (3) : `simple-allumage`, `va-et-vient`, `telerupteur`
- À adapter (7) : `plan-chambre`, `plan-couloir`, `minuterie`, `demarrage-direct`, `inversion-sens`, `etoile-triangle`, `temporisations`
- France (1) : `tableau-logement`

**Logique câblée**
- À adapter (9) : `logique-automate-capteur`, `logique-simple-allumage`, `logique-va-et-vient`, `logique-telerupteur`, `logique-minuterie`, `logique-demarrage-direct`, `logique-inversion-sens`, `logique-etoile-triangle`, `logique-temporisations`

**Fiches mémo**
- Universel (15) : `appareils-coupure`, `vat-cat`, `effets-courant`, `slt`, `differentiels`, `loi-ohm-puissance`, `triphase`, `transformateur`, `moteur-asynchrone`, `commande-24v`, `capteurs-api`, `lecture-schema`, `eclairage`, `isolement`, `variateurs`
- À adapter (8) : `bases-electricite`, `contacts-no-nf`, `depart-moteur`, `courbes-calibres`, `chute-tension`, `poste-hta`, `arret-urgence`, `verifications-installation`
- France (4) : `consignation`, `domaines-tension`, `irve-pv`, `tableau-logement`

**Lexique**
- Universel (47) : `tension`, `courant`, `phase`, `pe`, `multimetre`, `loz`, `fantome`, `contacteur`, `bobine`, `relais-thermique`, `sectionneur`, `disjoncteur`, `differentiel`, `fusible`, `am-gg`, `no`, `nf`, `com`, `ol`, `slt`, `selectivite`, `cat`, `megohmmetre`, `pince`, `bornier`, `variateur`, `court-circuit`, `pv`, `onduleur`, `surcharge`, `erreur-securite`, `couplage`, `enroulement`, `auto-maintien`, `verrouillage`, `temporisation`, `coller`, `cos-phi`, `kva`, `kvar`, `automate`, `detecteur`, `pnp-npn`, `triphase`, `asynchrone`, `shunter`, `flottant`
- À adapter (6) : `neutre`, `vat`, `consignation`, `tbt`, `bt`, `volumes`
- France (4) : `habilitation`, `hta`, `irve`, `reperes`

## 10. Décisions que tu dois prendre

### Maintenant (elles bloquent la suite)
1. **Qui relit ?** As-tu un formateur prêt à y passer 25 à 50 h, et à quelles conditions ? *Mon avis : sans lui, publier au plus
   une version gratuite, jamais une version payante.*
2. **Sous quel nom publier ?** En ton nom (rapide, mais adresse publique dès que tu vends) ou avec une structure ? Un compte
   d'organisation évite les 12 testeurs, mais demande un numéro D-U-N-S, gratuit [G16]. *Mon avis : te renseigner sur la
   micro-entreprise et une adresse de domiciliation avant de créer le compte.*
3. **Recruter 12 testeurs Android ?** *Mon avis : oui, viser 15, en les prenant chez les apprentis et leurs formateurs.*

### Avant l'étape 3
4. **Capacitor pour les deux stores ?** *Mon avis : oui.*
5. **Retirer les 6 photos CC BY-SA de la version des stores ?** *Mon avis : oui, puis tes propres photos.*
6. **Âge minimum ?** *Mon avis : 16 ans et plus, pour éviter les règles destinées aux enfants ; à revoir si tu vises les CAP dès 15 ans.*
7. **Le nom « Elec learning » et l'identifiant de l'app** : l'identifiant ne change plus après publication.
8. **Les mentions « En relecture » et « À vérifier »** : les garder dans une app de store ? *Mon avis : ne publier que du contenu
   relu, plutôt que de cacher la mention.*

### Avant l'étape 4
9. **La limite entre gratuit et payant**, et le principe « la sécurité reste gratuite ». *Mon avis : le tableau du § 5.*
10. **Achat unique ou abonnement, et quel prix ?** *Mon avis : achat unique.*
11. **Que devient la PWA, et que gardent les premiers utilisateurs ?** *Mon avis : version gratuite, et ils gardent tout.*
12. **Passer le dépôt en privé, et quand ?** *Mon avis : après l'essai, une fois le nouvel hébergement prêt.*

### Avant les étapes 5 à 8
13. **As-tu un Mac et un iPhone ?** Sinon, il faut louer un Mac en ligne ou en emprunter un.
14. **Quel premier pays ?** *Mon avis : un pays francophone aux règles proches, avant l'anglais.*
