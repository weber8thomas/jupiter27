/**
 * Fait entrer dans le dépôt ce qu'une personne a validé sur la page de relecture, et rien d'autre.
 *
 *   pnpm relecture:appliquer <contenu> <decisions.json> [sortie] [--retirer]
 *
 * `decisions.json` contient les documents `decisions` de la base de la page. La sortie, par défaut
 * `src/content`, est réécrite en entier. Si un élément déjà en ligne devait disparaître, le script
 * s'arrête et le nomme : relancer avec --retirer quand c'est voulu.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import { lireDecisions, lireDocuments } from '../../src/lib/documents';
import { controler, type Fichier, lireDossier } from '../../src/lib/lire-dossier';
import { appliquer, decouper, nonRelus } from '../../src/lib/relecture';

const args = process.argv.slice(2).filter((a) => a !== '--retirer');
const [contenu, fichierDecisions, sortie = 'src/content'] = args;
if (!contenu || !fichierDecisions) throw new Error('usage : pnpm relecture:appliquer <contenu> <decisions.json> [sortie] [--retirer]');

const lire = (racine: string): Fichier[] => {
  const { fichiers, problemes } = lireDossier(racine);
  const erreurs = [...problemes, ...controler(fichiers)];
  if (erreurs.length) throw new Error(erreurs.map((p) => `${p.fichier} : ${p.message}`).join('\n'));
  return fichiers;
};

const prive = lire(contenu);
const { decisions, par } = lireDecisions(lireDocuments(readFileSync(fichierDecisions, 'utf8')));
const { fichiers, retenus } = appliquer(prive, decisions, par);

// Tout est contrôlé avant d'écrire quoi que ce soit.
const problemes = [...controler(fichiers).map((p) => `${p.fichier} : ${p.message}`), ...nonRelus(fichiers).map((f) => `${f} : pas relu`)];
if (problemes.length) throw new Error(problemes.join('\n'));

const unites = decouper(prive);
const compte = (choix: string) => unites.filter((u) => decisions.get(u.cle)?.choix === choix).length;
const publies = new Set(decouper(fichiers).map((u) => u.cle));
const disparus = existsSync(sortie) ? decouper(lire(sortie)).filter((u) => !publies.has(u.cle)) : [];

console.log(`${unites.length} élément(s) : ${compte('ok')} validé(s), ${compte('corriger')} à corriger, ${compte('retirer')} retiré(s), ${unites.filter((u) => !decisions.has(u.cle)).length} à relire.`);
for (const u of unites) {
  const d = decisions.get(u.cle);
  if (d?.choix === 'corriger') console.log(`  À corriger, ${u.fichier}${u.liste ? ` (${u.liste})` : ''}${u.donnees['candidat'] ? ` (${u.donnees['candidat']})` : ''} ${u.cle} : ${d.note ?? 'sans précision'}`);
}
for (const attend of new Set(retenus.map((r) => r.attend))) console.log(`  En attente de ${attend} : ${retenus.filter((r) => r.attend === attend).length} élément(s) validé(s)`);

if (disparus.length && !process.argv.includes('--retirer')) {
  console.error(`Déjà en ligne et absents de cette relecture :\n${disparus.map((u) => `  ${u.fichier}${u.liste ? ` (${u.liste})` : ''}`).join('\n')}\nRien n'a été écrit. Relancer avec --retirer si c'est voulu.`);
  process.exit(1);
}

for (const collection of ['candidats', 'themes', 'positions', 'interviews', 'verifications']) {
  rmSync(join(sortie, collection), { recursive: true, force: true });
  mkdirSync(join(sortie, collection), { recursive: true });
  writeFileSync(join(sortie, collection, '.gitkeep'), '');
}
for (const f of fichiers) {
  const chemin = join(sortie, f.collection, `${f.id}.yaml`);
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, stringify(f.donnees, { lineWidth: 0 }));
}
rmSync(join(sortie, 'portraits'), { recursive: true, force: true });
for (const f of fichiers)
  if (f.collection === 'candidats' && (f.donnees as { portrait?: unknown }).portrait)
    for (const ext of ['svg', 'webp']) {
      const portrait = `portraits/${f.id}.${ext}`;
      if (existsSync(join(contenu, portrait))) cpSync(join(contenu, portrait), join(sortie, portrait));
    }
console.log(`${fichiers.length} fichier(s) écrit(s) dans ${sortie}/`);
