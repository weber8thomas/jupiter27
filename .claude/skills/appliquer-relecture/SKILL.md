---
name: appliquer-relecture
description: Fait entrer dans le dépôt les textes validés sur la page privée de relecture, et traite les corrections demandées. À lancer quand la personne dit qu'elle a relu une partie.
---

# Appliquer la relecture

Seuls les choix de la personne comptent. N'écris jamais dans la collection `decisions`, ne marque jamais un texte `relu` à la main, ne devine jamais un choix manquant.

## 1. Récupérer

Sur la page privée « Relecture du Carnet 27 » de la personne :

1. lis `donnees/contenu.json` et les fichiers `portraits/` ;
2. enregistre dans des fichiers les collections `lots` et `decisions` (`db_list` avec `as_file`, toutes les pages) ;
3. recrée le dossier de brouillons, hors du dépôt : `pnpm relecture:recuperer contenu.json <dossier> lots.json`, puis copie `portraits/` dedans.

## 2. Appliquer

```bash
pnpm relecture:appliquer <dossier> decisions.json
```

Le script annonce ce qui est validé, à corriger, retiré ou en attente. S'il s'arrête parce qu'un texte déjà en ligne disparaîtrait, demande à la personne avant d'ajouter `--retirer`. Un texte publié qui change donne lieu à une entrée dans ses `corrections`.

## 3. Corriger ce qui est demandé

Pour chaque élément « À corriger », suis la note, rouvre les sources et modifie le brouillon. Si la note contredit les sources, ne tranche pas : montre les deux. Refais ensuite la page. Le texte corrigé y revient comme non relu.

## 4. Publier le reste

```bash
pnpm check && pnpm test && pnpm build
```

Relis `git diff --stat` : rien d'autre que `src/content/` ne doit bouger. Ouvre une pull request qui donne le nombre de textes par type, sans parler de ceux qui attendent. La personne fusionne elle-même.
