/**
 * Recrée le dossier privé de contenu à partir de la page de relecture.
 *
 *   pnpm relecture:recuperer <contenu.json> <dossier> [lots.json]
 *
 * `contenu.json` est le fichier `donnees/contenu.json` de la page. `lots.json` contient les
 * documents `lots` de sa base : les propos ajoutés chaque jour depuis sa création.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lireDocuments } from '../../src/lib/documents';

const [contenu, dossier, lots] = process.argv.slice(2);
if (!contenu || !dossier) throw new Error('usage : pnpm relecture:recuperer <contenu.json> <dossier> [lots.json]');

const sources = [JSON.parse(readFileSync(contenu, 'utf8')) as Record<string, string>];
if (lots) for (const { donnees } of lireDocuments(readFileSync(lots, 'utf8'))) sources.push(donnees['fichiers'] as Record<string, string>);

const ecrits = new Set<string>();
for (const source of sources)
  for (const [nom, yaml] of Object.entries(source)) {
    // La page l'emporte sur sa base : un propos corrigé puis intégré à la page n'est pas écrasé par sa première version.
    if (ecrits.has(nom)) continue;
    if (!/^(candidats|themes|positions|interviews|verifications)(\/[a-z0-9-]+){1,2}\.yaml$/.test(nom)) throw new Error(`Nom de fichier refusé : ${nom}`);
    mkdirSync(dirname(join(dossier, nom)), { recursive: true });
    writeFileSync(join(dossier, nom), yaml);
    ecrits.add(nom);
  }
console.log(`${ecrits.size} fichier(s) écrit(s) dans ${dossier}/`);
