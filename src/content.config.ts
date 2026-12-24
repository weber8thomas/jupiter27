import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { SCHEMAS } from './lib/schemas';

/** `CONTENU` ne sert qu'aux tests, pour construire le site avec des exemples fictifs. */
const racine = process.env['CONTENU'] ?? './src/content';
const dossier = (nom: keyof typeof SCHEMAS) => glob({ base: `${racine}/${nom}`, pattern: '**/*.yaml' });

export const collections = {
  candidats: defineCollection({ loader: dossier('candidats'), schema: SCHEMAS.candidats }),
  themes: defineCollection({ loader: dossier('themes'), schema: SCHEMAS.themes }),
  positions: defineCollection({ loader: dossier('positions'), schema: SCHEMAS.positions }),
  interviews: defineCollection({ loader: dossier('interviews'), schema: SCHEMAS.interviews }),
  verifications: defineCollection({ loader: dossier('verifications'), schema: SCHEMAS.verifications }),
};
