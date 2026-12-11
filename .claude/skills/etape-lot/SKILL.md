---
name: etape-lot
description: Mener une étape d'un lot de la refonte d'Elec learning (ex. « 2.4 », « lot 3 étape 3.1 ») selon la méthode du porteur. Couvre la lecture du code réel, la branche, la caractérisation, l'implémentation par petits commits, les tests éprouvés par mutation, la suite complète comparée à main et le bilan, puis l'arrêt en attendant l'accord. À utiliser dès qu'on commence ou reprend une étape de lot.
argument-hint: "<numéro d'étape, ex. 2.4>"
---

# Mener l'étape $ARGUMENTS

Règles absolues : CLAUDE.md › Invariants. Bonnes pratiques BP1 à BP8 (adoptées le 2026-12-11, tirées de Ponytail et
d'Agent skills) aux sections 2, 3, 5 et 6. Une étape à la fois. Fusionner, déployer et enchaîner l'étape suivante :
dans le cadre de CLAUDE.md › Délégation (feuille de route validée, CI verte, revue de Sourcery finie), sinon jamais sans
l'accord explicite du porteur. Au moindre problème, ne pas enchaîner et le dire tel quel.

## 0. Cadrer

1. Lire `docs/etat.md` : l'étape est-elle bien la prochaine de la feuille de route validée (ou a-t-elle reçu son
   accord) ? Sinon, la poser dans les questions du jour.
2. Relire les consignes du porteur pour ce lot (message de la session, directive) et la section du README sur le sujet.
3. Lire le CODE RÉEL concerné (Grep, Read), pas seulement le plan. Noter ce qui existe déjà, ce qui manque et ce qui
   risque de régresser.
4. Si une décision revient au porteur (règle pédagogique, assertion à modifier, format de sauvegarde, comportement
   visible), la poser AVANT de coder, avec une recommandation argumentée. Sinon, annoncer ses choix d'interprétation
   en une liste courte.

## 1. Branche et référence

```bash
git switch main && git pull --ff-only && git switch -c lot<N>-etape-<x.y>
```

Journal de référence de main, s'il n'en existe pas déjà un dans le scratchpad pour ce commit de main. La suite dure
environ 3 minutes (en parallèle ; 10 en série) : la lancer en arrière-plan, puis attendre avec Monitor
(`until grep -q "^FIN" $L; do sleep 5; done`).

```bash
L=<scratchpad>/verif-main-$(git rev-parse --short HEAD).log; npm run verifier > $L 2>&1; echo "FIN $?" >> $L
```

## 2. Caractériser avant de changer

Tout comportement existant que l'étape touche reçoit d'abord des tests de caractérisation qui passent sur le code
actuel (ex. : `tests/maitrise/reference.json`, 300 sauvegardes générées, à l'étape 2.2). Les commiter seuls :
`Tests de caractérisation de … avant <étape>`.

- **Bug : d'abord un test qui le reproduit** (BP1). Il échoue sur la version fautive avant le correctif : main pour un
  bug déjà en ligne, le commit de la branche d'avant le correctif pour une régression de l'étape. Garder la sortie de
  cet échec pour le bilan, puis corriger. La caractérisation fige ce qui marche ; ce test prouve qu'on aurait vu le bug.

## 3. Implémenter par petits pas

- Logique pure dans un nouveau module sans DOM ni stockage, ajouté à `files` de `jsconfig.json`. Interface séparée.
  Nouveau fichier de l'app : à ajouter dans `FICHIERS` de `sw.js`.
- Nouveau champ de sauvegarde : `etatParDefaut()` ET `controler()` (`js/sauvegarde.js`), non rétroactif si possible,
  sans changer de version. Une migration s'ajoute à `migrer()` avec un instantané, et ne réécrit jamais l'existant.
- Seuils dans `js/seuils.js` seulement. Textes en français, tutoiement, `esc()` partout.
- Un commit par sous-étape : `Lot N · x.y : <ce qui change pour l'utilisateur>`.
- **Corriger à la source** (BP2) : avant de toucher une fonction, chercher tous ses appelants (Grep) ; corriger une
  seule fois, dans le code partagé, jamais dans un seul écran.
- **Rien hors du sujet de l'étape** (BP3) : ni remaniement, ni renommage, ni suppression sans rapport. Un remaniement
  n'est jamais dans le commit d'un changement de comportement. Le code devenu inutile est listé au bilan, et supprimé
  seulement s'il vient de l'étape.
- **Retour en arrière sans perte** (BP8) : `controler()` efface les champs qu'il ne connaît pas, donc annuler une fusion
  qui ajoute un champ de sauvegarde efface ce champ chez l'apprenant. Dire au bilan ce que perdrait un retour en
  arrière. Ne jamais retirer ni renommer un champ dans le même déploiement que son remplaçant : d'abord ajouter le
  nouveau et lire les deux, retirer l'ancien dans une étape ultérieure.

## 4. Tester

- Nouvelle suite ou nouvelles vérifications dans la suite concernée, déclarée dans `tests/lancer.mjs`. Réutiliser
  `tests/outils.mjs` (`nouvellePage`, `creerTesteur`). En navigation par hash, attendre le nouvel écran avant de le lire.
- Mutation : casser exprès chaque règle ajoutée (inverser une condition, retirer un appel) et vérifier qu'au moins
  une vérification échoue ; puis restaurer et vérifier que `git diff` ne garde aucune trace de la mutation. Noter le
  résultat pour le bilan.
- Lancer `npm run lint && npm run types` souvent, et les suites concernées : `node tests/lancer.mjs <suite…>`.

## 5. Suite complète et comparaison

```bash
L=<scratchpad>/verif-<x.y>.log; npm run verifier > $L 2>&1; echo "FIN $?" >> $L
node .claude/skills/etape-lot/comparer.mjs <scratchpad>/verif-main-<sha>.log $L
```

Le comparateur sépare les variantes tirées au hasard, les vérifications nouvelles et les disparues. Une DISPARUE est
soit une assertion modifiée avec l'accord du porteur, soit un problème : jamais un détail à taire. Un échec
intermittent s'explique (cause prouvée, par exemple par un délai ajouté exprès) et se corrige sans relâcher
l'attente, dans un commit séparé.

- **Échec intermittent jamais relancé en silence** (BP6) : une vérification qui échoue puis passe à la relance est
  notée au bilan (suite, vérification, nombre de passages) et suivie dans `docs/etat.md` tant qu'elle n'est pas expliquée.
- **Commit testé nommé** (BP7) : la suite complète tourne sur un arbre propre (`git status --short` vide) ; le bilan
  nomme le commit de chaque journal (`git rev-parse --short HEAD`) et, pour tout commit fait après, ce qui a été relancé.

## 6. Livrer sur la branche et s'arrêter

```bash
git push -u origin lot<N>-etape-<x.y>
```

- **Une remarque n'est retenue qu'avec un cas concret** (BP4) : Sourcery, relecteur ou revue, il faut « telle entrée
  ou telle situation → tel mauvais résultat », vérifié dans le code. Sans cas concret : faux positif, tranché seul
  (délégation), cité au bilan avec la raison. Exception : un doute critique en sécurité remonte toujours au porteur
  (questions du jour), même sans cas concret (CLAUDE.md › Délégation).
- **Relecture du diff avant une fusion déléguée** (BP5) : `/ponytail-review` sur `git diff main...HEAD` (sans
  sous-agent). Ce qui est « à corriger » l'est avant la fusion ; le reste va au bilan.

Puis rédiger le bilan avec la skill `bilan-etape`. Fusion : dans le cadre de la délégation (CI verte, revue de Sourcery
finie et triée, sur le dernier commit poussé), sinon après l'accord seulement. Jamais de `git push` vers main (refusé
par les garde-fous) : pull request vers main puis fusion (confirmation demandée par le hook ; commandes dans la skill
`verifier-production`), suivi de la CI, puis skill `verifier-production`. Mettre à jour `docs/etat.md` (skill `clore-session`).
