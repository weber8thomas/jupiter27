import type { VERDICTS } from './schemas';

type Cle = (typeof VERDICTS)[number];

export const NOMS_VERDICTS: Record<Cle, string> = { vrai: 'Vrai', plutot_vrai: 'Plutôt vrai', trompeur: 'Trompeur', faux: 'Faux', inverifiable: 'Invérifiable' };

export const SENS_VERDICTS: Record<Cle, string> = {
  vrai: 'Les sources disent la même chose.',
  plutot_vrai: 'Juste, à un détail ou un arrondi près.',
  trompeur: 'Le chiffre existe, mais la phrase en tire une conclusion que les sources ne permettent pas.',
  faux: 'Une source officielle dit le contraire.',
  inverifiable: 'Aucune source publique ne permet de trancher.',
};
