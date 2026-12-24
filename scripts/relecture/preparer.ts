/**
 * Prépare la page privée de relecture à partir du dossier de contenu, qui reste hors du dépôt.
 *
 *   pnpm relecture:preparer <contenu> <sortie>          la page complète, à créer comme page privée
 *   pnpm relecture:preparer <contenu> <sortie> <date>   un seul fichier : les propos de ce jour,
 *                                                       à écrire dans la base de la page (lots/propos-<date>)
 */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import { type Lot, preparerLots } from '../../src/lib/cartes';
import { controler, lireDossier } from '../../src/lib/lire-dossier';

const [contenu, sortie, jour] = process.argv.slice(2);
if (!contenu || !sortie) throw new Error('usage : pnpm relecture:preparer <contenu> <sortie> [date]');

const { fichiers, problemes } = lireDossier(contenu);
const erreurs = [...problemes, ...controler(fichiers)];
if (erreurs.length) throw new Error(erreurs.map((p) => `${p.fichier} : ${p.message}`).join('\n'));
const lots = preparerLots(fichiers);
const brut = (garder: (nom: string) => boolean) => Object.fromEntries(fichiers.map((f) => [`${f.collection}/${f.id}.yaml`, f.donnees] as const).filter(([nom]) => garder(nom)).map(([nom, d]) => [nom, stringify(d, { lineWidth: 0 })]));
const ecrire = (chemin: string, donnees: unknown) => {
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, JSON.stringify(donnees));
};
const cles = (l: Lot) => l.cartes.map((c) => c.cle);
const paquet = (l: Pick<Lot, 'id'>) => l.id.split('--')[0]!;

if (jour) {
  const lot = lots.find((l) => l.id === `propos-${jour}`);
  if (!lot) throw new Error(`Aucun propos vérifié le ${jour}.`);
  const interviews = fichiers.flatMap((f) => (f.collection === 'verifications' && f.id.startsWith(`${jour}/`) ? [`interviews/${(f.donnees as { interview?: string }).interview}.yaml`] : []));
  ecrire(sortie, { ...lot, cles: cles(lot), fichiers: brut((nom) => nom.startsWith(`verifications/${jour}/`) || interviews.includes(nom)) });
  console.log(`${lot.cartes.length} élément(s) à relire dans ${sortie}`);
} else {
  rmSync(sortie, { recursive: true, force: true });
  cpSync('scripts/relecture/page', sortie, { recursive: true });
  // Un fichier par thème ou par fiche : la page ne charge que ce qu'on ouvre.
  const paquets = new Map<string, Record<string, Lot['cartes']>>();
  for (const l of lots) paquets.set(paquet(l), { ...paquets.get(paquet(l)), [l.id]: l.cartes });
  for (const [nom, cartes] of paquets) ecrire(join(sortie, 'donnees/lots', `${nom}.json`), cartes);
  ecrire(
    join(sortie, 'donnees/index.json'),
    lots.map(({ cartes, ...lot }) => ({ ...lot, paquet: paquet(lot), cles: cartes.map((c) => c.cle) })),
  );
  // De quoi retrouver tout le contenu dans une prochaine session : il n'existe pas ailleurs.
  ecrire(join(sortie, 'donnees/contenu.json'), brut(() => true));
  if (existsSync(join(contenu, 'portraits'))) cpSync(join(contenu, 'portraits'), join(sortie, 'portraits'), { recursive: true });
  for (const [police, motif] of [['@fontsource-variable/bricolage-grotesque', /^bricolage-grotesque-latin-opsz-normal\.woff2$/], ['@fontsource/spectral', /^spectral-latin-(400-normal|400-italic|600-normal)\.woff2$/]] as const) {
    const dossier = join('node_modules', police, 'files');
    for (const f of readdirSync(dossier)) if (motif.test(f)) cpSync(join(dossier, f), join(sortie, 'polices', f));
  }
  console.log(`${lots.length} lot(s), ${lots.reduce((n, l) => n + l.cartes.length, 0)} élément(s) à relire dans ${sortie}/`);
}
