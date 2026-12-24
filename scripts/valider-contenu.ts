/** Contrôle tous les fichiers de contenu, sans construire le site. */
import { controler, lireDossier } from '../src/lib/lire-dossier';

const { fichiers, problemes } = lireDossier(process.argv[2] ?? 'src/content');
const tous = [...problemes, ...controler(fichiers)];
for (const p of tous) console.error(`${p.fichier}\n  ${p.message}`);
console.log(`${fichiers.length} fichier(s) lu(s), ${tous.length} problème(s).`);
process.exit(tous.length ? 1 : 0);
