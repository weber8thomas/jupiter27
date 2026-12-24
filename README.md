# Le Carnet 27

Site grand public sur la présidentielle 2027 : comparer les programmes point par point et vérifier les propos des candidats. En préparation.

> Ce dépôt est public. Il contient du code, des exemples fictifs et des textes relus par une personne. Aucun brouillon n'y entre : ni dans un fichier, ni dans une pull request, ni dans un message de commit.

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

Les brouillons vivent dans un dossier hors du dépôt, donné par `CONTENU=/chemin`. `MONTRER_BROUILLONS=oui pnpm dev` et `pnpm apercu` les affichent. `pnpm build`, celui du site public, ne les contient jamais.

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
- un contenu n'est publié que s'il est marqué `relu`, avec un nom et une date. `pnpm contenu` refuse tout le reste dans `src/content/`.

`pnpm contenu` contrôle tout sans construire le site. `pnpm citations` vérifie que les citations à relire se trouvent mot pour mot dans la page d'origine (il faut `pdftotext` pour les programmes en PDF).

## Relecture

Elle se fait sur une page privée, que seul son propriétaire peut ouvrir.

1. `pnpm relecture:preparer <contenu> <page>` découpe les brouillons en éléments : une réponse, un vote, une affaire, un propos vérifié.
2. Sur la page, une personne choisit pour chacun « C'est bon », « À corriger » ou « Retirer ». Les propos vérifiés et les affaires judiciaires se valident un par un.
3. `pnpm relecture:appliquer <contenu> <decisions.json>` copie dans `src/content/` ce qui est validé, et rien d'autre. Une réponse attend que sa question et la fiche de la personne soient validées aussi.

Une décision vaut pour un texte exact. S'il change d'un mot, il faut le relire. Si un élément déjà en ligne devait disparaître, le script s'arrête et le nomme ; `--retirer` confirme.

`pnpm relecture:recuperer <contenu.json> <contenu> [lots.json]` recrée le dossier de brouillons à partir de la page.

Trois commandes pour Claude Code suivent ces règles : `/verifier-du-jour`, `/remplir-theme` et `/appliquer-relecture`.
