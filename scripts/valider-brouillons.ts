/**
 * Fait entrer dans le dépôt les textes que les agents de contrôle acceptent, et rien d'autre.
 *
 *   pnpm valider <brouillons> <avis> [sortie] [--retirer]
 *
 * `avis` est un dossier avec un fichier JSON par agent. La sortie, par défaut `src/content`, est
 * réécrite en entier : les brouillons partent donc d'une copie de `src/content`. Si un texte déjà
 * en ligne devait disparaître, le script s'arrête et le nomme : relancer avec --retirer quand c'est voulu.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import { jourAParis } from '../src/lib/calendrier';
import { controler, type Fichier, lireDossier } from '../src/lib/lire-dossier';
import { lireSuivis } from '../src/lib/suivis';
import { accordsRequis, appliquer, decouper, lireAvis, nonRelus } from '../src/lib/relecture';

const [brouillons, dossierAvis, sortie = 'src/content'] = process.argv.slice(2).filter((a) => a !== '--retirer');
if (!brouillons || !dossierAvis) throw new Error('usage : pnpm valider <brouillons> <avis> [sortie] [--retirer]');

const lire = (racine: string): Fichier[] => {
  const { fichiers, problemes, suivis } = lireDossier(racine);
  const erreurs = [...problemes, ...controler(fichiers, suivis)];
  if (erreurs.length) throw new Error(erreurs.map((p) => `${p.fichier} : ${p.message}`).join('\n'));
  return fichiers;
};

const avant = lire(brouillons);
const decisions = lireAvis(readdirSync(dossierAvis).filter((n) => n.endsWith('.json')).map((nom) => ({ nom, texte: readFileSync(join(dossierAvis, nom), 'utf8') })));
// Le contenu en ligne sert seulement à comparer : un champ ajouté depuis au schéma ne doit pas tout bloquer.
const enLigne = existsSync(sortie) ? decouper(lireDossier(sortie).fichiers) : [];
const { fichiers, retenus } = appliquer(avant, decisions, jourAParis(new Date()), new Set(enLigne.map((u) => u.cle)));

// Tout est contrôlé avant d'écrire quoi que ce soit.
const problemes = [...controler(fichiers, lireSuivis(brouillons)).map((p) => `${p.fichier} : ${p.message}`), ...nonRelus(fichiers).map((f) => `${f} : pas contrôlé`)];
if (problemes.length) throw new Error(problemes.join('\n'));

const unites = decouper(avant);
const gardes = new Set(decouper(fichiers).map((u) => u.cle));
const disparus = enLigne.filter((u) => !gardes.has(u.cle));
const nommer = (u: (typeof unites)[number]) => `${u.fichier}${u.liste ? ` (${u.liste})` : ''}${u.donnees['candidat'] ? ` (${u.donnees['candidat']})` : ''}`;

console.log(`${unites.length} texte(s) : ${gardes.size} gardé(s), ${unites.length - gardes.size} écarté(s).`);
for (const u of unites) {
  if (gardes.has(u.cle)) continue;
  const d = decisions.get(u.cle);
  const motif = d?.objection ? `${d.objection.choix}, ${d.objection.note}` : !d ? 'aucun avis' : d.accords < accordsRequis(u.liste) ? 'un seul accord, il en faut deux' : undefined;
  // Sans motif propre, le texte attend une fiche ou un thème, nommé plus bas.
  if (motif) console.log(`  ${nommer(u)} ${u.cle} : ${motif}`);
}
for (const attend of new Set(retenus.map((r) => r.attend))) console.log(`  En attente de ${attend} : ${retenus.filter((r) => r.attend === attend).length} texte(s)`);

if (disparus.length && !process.argv.includes('--retirer')) {
  console.error(`Déjà en ligne, et absents ou modifiés :\n${disparus.map((u) => `  ${nommer(u)}`).join('\n')}\nRien n'a été écrit. Relancer avec --retirer si c'est voulu.`);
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
for (const f of fichiers)
  if (f.collection === 'candidats' && (f.donnees as { portrait?: unknown }).portrait)
    for (const ext of ['svg', 'webp']) {
      const portrait = `portraits/${f.id}.${ext}`;
      if (existsSync(join(brouillons, portrait))) cpSync(join(brouillons, portrait), join(sortie, portrait));
    }
console.log(`${fichiers.length} fichier(s) écrit(s) dans ${sortie}/`);
