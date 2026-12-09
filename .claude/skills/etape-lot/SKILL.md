---
name: etape-lot
description: Mener une étape d'un lot de la refonte d'Elec learning (ex. « 2.4 », « lot 3 étape 3.1 ») selon la méthode du porteur. Couvre la lecture du code réel, la branche, la caractérisation, l'implémentation par petits commits, les tests éprouvés par mutation, la suite complète comparée à main et le bilan, puis l'arrêt en attendant l'accord. À utiliser dès qu'on commence ou reprend une étape de lot.
argument-hint: "<numéro d'étape, ex. 2.4>"
---

# Mener l'étape $ARGUMENTS

Règles absolues : CLAUDE.md › Invariants. Une étape à la fois. Ne jamais commencer l'étape suivante, fusionner ni
déployer sans l'accord explicite du porteur. Au moindre problème, s'arrêter et le dire tel quel.

## 0. Cadrer

1. Lire `docs/etat.md` : l'étape est-elle bien la prochaine, et a-t-elle reçu son accord ? Sinon, demander.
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

## 3. Implémenter par petits pas

- Logique pure dans un nouveau module sans DOM ni stockage, ajouté à `files` de `jsconfig.json`. Interface séparée.
  Nouveau fichier de l'app : à ajouter dans `FICHIERS` de `sw.js`.
- Nouveau champ de sauvegarde : `etatParDefaut()` ET `controler()` (`js/sauvegarde.js`), non rétroactif si possible,
  sans changer de version. Une migration s'ajoute à `migrer()` avec un instantané, et ne réécrit jamais l'existant.
- Seuils dans `js/seuils.js` seulement. Textes en français, tutoiement, `esc()` partout.
- Un commit par sous-étape : `Lot N · x.y : <ce qui change pour l'utilisateur>`.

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

## 6. Livrer sur la branche et s'arrêter

```bash
git push -u origin lot<N>-etape-<x.y>
```

Puis rédiger le bilan avec la skill `bilan-etape` et ATTENDRE. Ne pas fusionner : un `git push` vers main est refusé
par les garde-fous. Après l'accord seulement : pull request vers main puis fusion (confirmation demandée ; commandes
dans la skill `verifier-production`), suivi de la CI, puis skill `verifier-production`. Mettre à jour `docs/etat.md` (skill `clore-session`).
