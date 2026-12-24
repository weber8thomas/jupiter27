/**
 * Applique la relecture d'une pull request fusionnée.
 *   DESCRIPTION, RELECTEUR et DATE viennent de l'environnement : la description
 *   est un texte non fiable, elle n'est jamais insérée dans une commande.
 *   --vierge : échoue si une case est déjà cochée (contrôle à l'ouverture).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lireLignes, marquerRelu, planifier } from '../src/lib/relecture';

const racine = process.env['CONTENU'] ?? 'src/content';
const lignes = lireLignes(process.env['DESCRIPTION'] ?? '');

if (process.argv.includes('--vierge')) {
  const cochees = lignes.filter((l) => l.coche);
  if (cochees.length) {
    console.error(`Cases déjà cochées à l'ouverture : ${cochees.map((l) => l.id).join(', ')}`);
    process.exit(1);
  }
  console.log(`${lignes.length} élément(s) à relire, aucun coché.`);
  process.exit(0);
}

const par = process.env['RELECTEUR']?.trim();
const le = process.env['DATE']?.trim();
if (!par || !le) throw new Error('RELECTEUR et DATE sont obligatoires');

const fichier = (id: string) => join(racine, `${id}.yaml`);
const plan = planifier(lignes, (id) => existsSync(fichier(id)));

// On prépare tout avant d'écrire : une erreur ne laisse pas une relecture à moitié appliquée.
const prets = plan.valides.map((id) => [fichier(id), marquerRelu(readFileSync(fichier(id), 'utf8'), par, le)] as const);
for (const [chemin, contenu] of prets) writeFileSync(chemin, contenu);
for (const id of plan.retires) rmSync(fichier(id));

console.log(`Relu : ${plan.valides.length}. Retiré : ${plan.retires.length}. Introuvable : ${plan.absents.length}.`);
if (plan.absents.length) console.log(plan.absents.map((id) => `  ${id}`).join('\n'));
