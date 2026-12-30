import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import { parse } from 'yaml';

/** Les figures importantes d'un parti dont on vérifie aussi les propos. La même règle vaut pour tous : elle est écrite dans la méthode. */
const schemaSuivi = z.strictObject({
  nom: z.string().trim().min(3).max(80),
  fonction: z.string().trim().min(3).max(80),
  source: z.url({ protocol: /^https$/ }),
  controleLe: z.iso.date(),
  /** La photo libre dont le portrait est tiré. Sans elle, un buste sans visage. */
  portrait: z.strictObject({ auteurPhoto: z.string().trim().min(2).max(120), licence: z.string().trim().min(2).max(60), urlPhoto: z.url({ protocol: /^https$/ }) }).optional(),
  /** La personne a quitté sa fonction : ses anciennes phrases restent, on n'en ajoute plus. */
  fin: z.iso.date().optional(),
});
export const schemaSuivis = z.record(z.string(), z.array(schemaSuivi).max(12));
export type Suivis = z.infer<typeof schemaSuivis>;

/** `suivis.yaml` est rangé à la racine du contenu. Sans lui, seuls les candidats sont suivis. */
export function lireSuivis(racine = process.env['CONTENU'] ?? 'src/content'): Suivis {
  const chemin = join(racine, 'suivis.yaml');
  return existsSync(chemin) ? schemaSuivis.parse(parse(readFileSync(chemin, 'utf8'))) : {};
}

/** Le nom du fichier de portrait d'une figure suivie : « Étienne Blanc » donne `etienne-blanc`. */
export const identifiant = (nom: string) =>
  nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/** Le nom à écrire sous une phrase : « Prénom Nom », ou « Prénom Nom, sa fonction » pour quelqu'un d'autre que le candidat. */
export const signature = (nom: string, fonction?: string) => (fonction ? `${nom}, ${fonction}` : nom);
