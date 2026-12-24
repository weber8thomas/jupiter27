import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Les portraits sont rangés avec le contenu : `portraits/<id>.svg` (dessin) et `portraits/<id>.webp` (vignette). */
export const DOSSIER_PORTRAITS = join(process.env['CONTENU'] ?? 'src/content', 'portraits');
export const casePortrait = (id: string) => ['svg', 'webp'].every((ext) => existsSync(join(DOSSIER_PORTRAITS, `${id}.${ext}`)));
