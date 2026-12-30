import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { identifiant, lireSuivis } from './suivis';

/** Les portraits sont rangés avec le contenu : `portraits/<id>.svg` (dessin) et `portraits/<id>.webp` (vignette). */
export const DOSSIER_PORTRAITS = join(process.env['CONTENU'] ?? 'src/content', 'portraits');
export const casePortrait = (id: string) => ['svg', 'webp'].every((ext) => existsSync(join(DOSSIER_PORTRAITS, `${id}.${ext}`)));

const suivis = lireSuivis();
/** Les figures suivies dont le portrait est crédité et présent : `portraits/<prenom-nom>.webp`, une vignette seulement. */
export const figures = Object.entries(suivis).flatMap(([camp, liste]) =>
  liste.flatMap((s) => (s.portrait && existsSync(join(DOSSIER_PORTRAITS, `${identifiant(s.nom)}.webp`)) ? [{ camp, nom: s.nom, id: identifiant(s.nom), portrait: s.portrait }] : [])),
);
export const vignette = (camp: string, nom: string) => figures.find((f) => f.camp === camp && f.nom === nom)?.id;
