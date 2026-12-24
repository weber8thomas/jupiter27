---
name: remplir-theme
description: Remplit ou met à jour les positions des candidats sur les six points d'un thème, avec citation et source pour chaque case. À lancer quand un programme sort ou change.
---

# Remplir un thème

Usage : `/remplir-theme <thème>`, par exemple `/remplir-theme logement`.

Une case vide vaut mieux qu'une case douteuse. Le site affiche « Rien trouvé à ce stade » : ce n'est pas un reproche, c'est une information.

Travaille dans le dossier de brouillons, jamais dans `src/content/` : le dépôt est public. `pnpm relecture:recuperer` le recrée à partir de la page privée de relecture (voir le README).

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

## Relire

Relis chaque case comme le ferait l'équipe du candidat, puis une équipe adverse. Si l'une des deux peut dire « c'est déformé », corrige ou vide la case.

```bash
pnpm contenu <dossier> && pnpm citations <dossier>
```

Tout reste en `statut: a_relire`. Refais ensuite la page (`pnpm relecture:preparer <dossier> <page>`) et mets à jour la page privée, sans toucher à sa base. Les cases modifiées y redeviennent à relire ; les autres gardent leur décision.
