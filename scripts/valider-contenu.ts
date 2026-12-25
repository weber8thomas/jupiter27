/**
 * Contrôle tous les fichiers de contenu, sans construire le site.
 * Sans argument, c'est le contenu du dépôt, donc public : tout doit y être relu.
 */
import { controler, lireDossier } from '../src/lib/lire-dossier';
import { nonRelus } from '../src/lib/relecture';
import { EDITION, manques } from '../src/lib/site';

const prive = process.argv[2];
const { fichiers, problemes, suivis } = lireDossier(prive ?? 'src/content');
const tous = [...problemes, ...controler(fichiers, suivis), ...(prive ? [] : nonRelus(fichiers).map((fichier) => ({ fichier, message: 'pas relu : ce contenu ne doit pas entrer dans un dépôt public' })))];
for (const manque of manques(EDITION)) tous.push({ fichier: 'src/lib/site.ts', message: `le site est déclaré ouvert, mais il manque ${manque}` });
for (const p of tous) console.error(`${p.fichier}\n  ${p.message}`);
console.log(`${fichiers.length} fichier(s) lu(s), ${tous.length} problème(s).`);
process.exit(tous.length ? 1 : 0);
