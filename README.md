# Le Carnet 27

Site grand public sur la présidentielle 2027 : comparer les programmes point par point et vérifier les propos des candidats. En préparation.

> Tant que ce dépôt est public, il ne contient que du code et des exemples fictifs. Aucun brouillon éditorial n'y est déposé.

## Démarrer

Il faut Node 22.23.4 ou plus récent, et pnpm (`corepack enable`).

```sh
pnpm install
pnpm dev        # site en local
pnpm check      # types
pnpm test       # tests
pnpm build      # contrôle du contenu, puis construction dans dist/
pnpm e2e        # parcours dans un navigateur et accessibilité, avec des personnes inventées
pnpm apercu     # préversion privée dans preversion/, avec un bandeau sur chaque page
```

`MONTRER_BROUILLONS=oui pnpm dev` et `pnpm apercu` affichent aussi les contenus non relus. `pnpm build`, celui du site public, ne les contient jamais.

`CONTENU=/chemin` fait lire le contenu ailleurs que dans `src/content/`. Tant que le dépôt est public, c'est ainsi que l'on travaille sur de vrais textes.

## Direction graphique

Une risographie en deux encres, définie dans `src/styles/theme.css`.

- L'échiquier a cinq zones égales, une par bloc de la grille des nuances du ministère de l'Intérieur. Personne n'est classé à l'intérieur d'une zone (`src/lib/echiquier.ts`).
- La part de rouge et de bleu d'un portrait découle de cette zone.
- Les verdicts restent à l'encre noire : aucun ne doit prendre la teinte d'un camp. Un test le contrôle.
- Les polices (Bricolage Grotesque et Spectral, licence OFL) sont servies par le site, sans appel à un tiers.

## Contenu

Un fichier YAML par élément, dans `src/content/` :

| Dossier | Contenu |
|---|---|
| `candidats/<id>.yaml` | identité, échiquier, parcours, votes, affaires, résultats… |
| `themes/<id>.yaml` | un thème et ses 6 questions |
| `positions/<theme>/<point>.yaml` | la réponse de chaque candidat à une question |
| `interviews/<id>.yaml` | média, date, lien, vidéo |
| `verifications/<date>/<id>.yaml` | un propos vérifié |
| `portraits/<id>.svg` et `.webp` | portrait en deux encres, crédité dans la fiche |

Les règles sont dans `src/lib/schemas.ts`. Les principales :

- chaque affirmation a une source datée ;
- une vérification a deux sources indépendantes, dont une primaire ;
- une affaire judiciaire a un statut juridique exact, et une source officielle ou deux médias ;
- un contenu n'est publié que s'il est marqué `relu`, avec un nom et une date.

`pnpm contenu` contrôle tout sans construire le site. `pnpm citations` vérifie que les citations à relire se trouvent mot pour mot dans la page d'origine (il faut `pdftotext` pour les programmes en PDF).

## Relecture quotidienne

1. Une pull request étiquetée `relecture` propose les propos du jour, une case par propos.
2. Le propriétaire du dépôt coche ce qu'il valide, puis fusionne.
3. L'action « Relecture » marque les éléments cochés comme relus et retire les autres.

Format d'une ligne :

```md
- [ ] **Vrai** « Le propos exact » <!-- relecture:verifications/2027-01-05/identifiant -->
```
