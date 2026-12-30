# Les yeux dans les yeux 2027

Site grand public sur la présidentielle 2027 : comparer les programmes point par point et vérifier les propos des candidats. En préparation.

> Ce dépôt est public. Il contient du code, des exemples fictifs et des textes contrôlés. Aucun brouillon n'y entre : ni dans un fichier, ni dans une pull request, ni dans un message de commit.

## Démarrer

Il faut Node 22.23.4 ou plus récent, et pnpm (`corepack enable`).

```sh
pnpm install
pnpm dev        # site en local
pnpm check      # types
pnpm test       # tests
pnpm build      # contrôle du contenu, puis construction dans dist/
pnpm pages      # prépare `dist-pages/` pour GitHub Pages, après `pnpm build`
pnpm e2e        # parcours dans un navigateur et accessibilité, avec des personnes inventées
pnpm apercu     # préversion privée dans preversion/, avec un bandeau sur chaque page
```

Les brouillons vivent dans un dossier hors du dépôt, donné par `CONTENU=/chemin`. `MONTRER_BROUILLONS=oui pnpm dev` et `pnpm apercu` les affichent. `pnpm build`, celui du site public, ne les contient jamais.

## Mise en ligne

Le site est fait de fichiers statiques, servis par Cloudflare (`wrangler.jsonc`). Cloudflare suit la branche `main` : chaque fusion reconstruit le site avec `pnpm build`, puis le met en ligne avec `npx wrangler deploy`. Aucune clé n'est gardée dans le dépôt.

Pour ouvrir le site aux moteurs de recherche, renseigner l'adresse et le contact dans `src/lib/site.ts`, puis passer `ouvert` à `true`. La construction échoue si l'un des deux manque.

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
| `candidats/<id>.yaml` | identité, échiquier, parcours, décisions, votes, conflits, polémiques, affaires, résultats… |
| `themes/<id>.yaml` | un thème et ses 6 questions |
| `positions/<theme>/<point>.yaml` | la réponse de chaque candidat à une question |
| `interviews/<id>.yaml` | média, date, lien, vidéo, extraits annotés |
| `verifications/<date>/<id>.yaml` | un propos vérifié |
| `suivis.yaml` | les figures de chaque parti dont on vérifie aussi les propos |
| `portraits/<id>.svg` et `.webp` | portrait en deux encres, crédité dans la fiche |
| `portraits/<prenom-nom>.webp` | portrait d'une figure suivie, crédité dans `suivis.yaml` ; sans lui, un buste sans visage |

Les règles sont dans `src/lib/schemas.ts`. Les principales :

- chaque affirmation a une source datée ;
- une vérification a deux sources indépendantes, dont une primaire ;
- une affaire judiciaire a un statut juridique exact, et une source officielle ou deux médias ;
- un conflit ou une polémique a deux éditeurs différents, et une polémique donne la réponse de la personne ;
- un texte n'est publié que s'il est marqué `relu`, avec une signature et une date. `pnpm contenu` refuse tout le reste dans `src/content/`.

`pnpm contenu` contrôle tout sans construire le site. `pnpm citations` vérifie que les citations à relire se trouvent mot pour mot dans la page d'origine (il faut `pdftotext` pour les programmes en PDF).

## Contrôle des textes

Des agents IA écrivent les textes, d'autres les contrôlent. Aucune personne ne les relit, et le site le dit sur chaque page.

1. Les brouillons partent d'une copie de `src/content/`, dans un dossier hors du dépôt.
2. Des agents qui n'ont pas écrit les textes rouvrent chaque source. Chacun rend un fichier d'avis : `[{ "cle": "…", "choix": "ok" | "corriger" | "retirer", "note": "…" }]`.
3. `pnpm valider <brouillons> <avis>` copie dans `src/content/` ce que tous acceptent, et rien d'autre.

Les règles, dans `src/lib/relecture.ts` :

- une seule objection écarte un texte ;
- une affaire judiciaire ou une polémique demande l'accord de deux agents ;
- un avis vaut pour un texte exact : s'il change d'un mot, il faut le contrôler de nouveau ;
- une réponse attend que sa question et la fiche de la personne soient acceptées ;
- une fiche dont un élément est écarté dit que la rubrique est incomplète.

Si un texte déjà en ligne devait disparaître, le script s'arrête et le nomme ; `--retirer` confirme.

Deux commandes pour Claude Code suivent ces règles : `/verifier-du-jour` et `/remplir-theme`.
