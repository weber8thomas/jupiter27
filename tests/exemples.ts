import type { z } from 'astro/zod';
import type { schemaCandidat, schemaPosition, schemaSource, schemaTheme, schemaVerification } from '../src/lib/schemas';

/** Exemples entièrement fictifs. Aucun nom réel ici. */
export const primaire: z.input<typeof schemaSource> = { titre: 'Tableau annuel', editeur: 'Institut Témoin', url: 'https://institut.example/tableau', type: 'primaire', consulteLe: '2027-01-05' };
export const presse: z.input<typeof schemaSource> = { titre: 'Article', editeur: 'Le Quotidien Témoin', url: 'https://quotidien.example/article', type: 'presse', consulteLe: '2027-01-05' };
export const autrePresse: z.input<typeof schemaSource> = { ...presse, editeur: 'La Gazette Témoin', url: 'https://gazette.example/article' };

export const verification = (ajout: Partial<z.input<typeof schemaVerification>> = {}): z.input<typeof schemaVerification> => ({
  date: '2027-01-05',
  candidat: 'camille-exemple',
  auteur: 'Camille Exemple',
  citation: 'La ville compte douze ponts.',
  pageCitation: 'https://quotidien.example/entretien',
  verdict: 'vrai',
  sujet: 'Sujet inventé',
  ...(ajout.interview ? {} : { prononce: { le: '2027-01-04', ou: 'Réunion publique inventée' } }),
  secondAvis: { verdict: 'vrai' },
  resume: 'Le tableau annuel en recense douze.',
  explication: 'Le tableau annuel liste douze ponts ouverts à la circulation.',
  sources: [primaire, presse],
  statut: 'a_relire',
  ...ajout,
});

export const candidat = (ajout: Partial<z.input<typeof schemaCandidat>> = {}): z.input<typeof schemaCandidat> => ({
  prenom: 'Camille',
  nom: 'Exemple',
  parti: 'Parti Témoin',
  sigle: 'PT',
  candidature: 'declaree',
  echiquier: { bloc: 'centre', regle: 'Nuance fictive', sources: [primaire] },
  statut: 'relu',
  relecture: { par: 'relectrice', le: '2027-01-05' },
  ...ajout,
});

export const theme = (ajout: Partial<z.input<typeof schemaTheme>> = {}): z.input<typeof schemaTheme> => ({
  nom: 'Thème témoin',
  ordre: 1,
  points: Array.from({ length: 6 }, (_, i) => ({ id: `point-${i + 1}`, titre: `Point ${i + 1}`, question: `Faut-il changer le point ${i + 1} ?` })),
  statut: 'a_relire',
  ...ajout,
});

export const position = (ajout: Partial<z.input<typeof schemaPosition>> = {}): z.input<typeof schemaPosition> => ({
  theme: 'theme-temoin',
  point: 'point-1',
  cases: [{ etat: 'publiee', candidat: 'camille-exemple', resume: 'Oui.', citation: 'Je le ferai.', groupe: 'Changer', sources: [primaire], statut: 'a_relire' }],
  ...ajout,
});
