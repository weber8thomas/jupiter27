import type { STATUTS_JURIDIQUES } from './schemas';

/** Les mots affichés pour les valeurs codées des fiches. */
export const NOMS_STATUTS: Record<(typeof STATUTS_JURIDIQUES)[number], string> = {
  enquete_en_cours: 'Enquête en cours',
  enquete_close: 'Enquête close, décision attendue',
  temoin_assiste: 'Témoin assisté, pas mis en examen',
  mise_en_examen: 'Mise en examen',
  renvoi_devant_le_tribunal: 'Procès à venir',
  classement_sans_suite: 'Classement sans suite',
  non_lieu: 'Non-lieu',
  relaxe: 'Relaxe',
  condamnation_non_definitive: 'Condamnation non définitive',
  condamnation_a_confirmer: 'Condamnation, caractère définitif à confirmer',
  condamnation_definitive: 'Condamnation définitive',
};
export const NOMS_VOTES = { pour: 'Pour', contre: 'Contre', abstention: 'Abstention', absence: 'Absence', partage: 'Partagé' };
export const NOMS_CHAMBRES = { assemblee: 'Assemblée nationale', senat: 'Sénat', parlement_europeen: 'Parlement européen' };
