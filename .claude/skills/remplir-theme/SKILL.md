---
name: remplir-theme
description: Remplit ou met à jour les positions des candidats sur les six points d'un thème, avec citation et source pour chaque case. À lancer quand un programme sort ou change.
---

# Remplir un thème

Usage : `/remplir-theme <thème>`, par exemple `/remplir-theme logement`.

Une case vide vaut mieux qu'une case douteuse. Le site affiche « Rien trouvé à ce stade » : ce n'est pas un reproche, c'est une information.

Copie `src/content/` dans un dossier temporaire hors du dépôt et écris-y tes brouillons, en `statut: a_relire`. N'écris jamais `relu` toi-même : `pnpm valider` le fait.

## La question

Elle est neutre et finit par « ? ». Pas de « enfin », « trop », « vraiment », pas de prémisse contestée. Un point qui réunit trois réponses ou moins peut être remplacé si un autre sujet du thème en réunit nettement plus.

## Chaque case

- Position de la campagne 2027 seulement. Un programme de 2022 sert aux « changements de position », jamais ici.
- `resume` commence par un verbe à l'infinitif et répond à la question.
- `citation` est copiée mot pour mot de la page et prouve le résumé à elle seule. Une coupe se note `[…]`.
- `detail` ajoute un montant, une date ou une condition, pas un commentaire.
- `groupe` décrit la mesure sans juger. Il est identique pour les réponses proches, même venues de bords opposés. Cinq groupes au plus.
- Préfère le programme à la presse. Un article convient s'il attribue clairement la position à la personne.
- Ne déduis jamais une position du parti ou du camp de quelqu'un.
- Si tu ne trouves rien : `etat: non_publiee`, avec la date de la recherche.
- Quand une réponse change, relis la phrase du thème dans `enBref` (`candidats/<id>.yaml`). Elle résume en 150 caractères les deux mesures les plus concrètes, sans rien ajouter aux réponses. Même règle pour tous.

## Relire

Relis chaque case comme le ferait l'équipe du candidat, puis une équipe adverse. Si l'une des deux peut dire « c'est déformé », corrige ou vide la case.

```bash
pnpm contenu <brouillons> && pnpm citations <brouillons>
```

## Faire contrôler et publier

Confie les cases nouvelles ou modifiées à un agent neuf, sans lui donner ton avis. Il rouvre chaque source et rend un fichier d'avis au format du README. Corrige ce qu'il signale, redemande un avis sur chaque texte changé, et vide la case quand le doute reste.

```bash
pnpm valider <brouillons> <avis> && pnpm check && pnpm test && pnpm build
```

Si une réponse déjà en ligne change, le script la nomme et s'arrête : vérifie que c'est voulu, puis ajoute `--retirer`. Ouvre ensuite une pull request.
