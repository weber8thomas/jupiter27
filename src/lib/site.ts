/** Ce qui identifie le site. Tout changer ici suffit : pages, mentions légales, icône de partage. */
export const NOM = 'Les yeux dans les yeux 2027';

interface Edition {
  /** `true` le jour de l'ouverture : les moteurs de recherche sont alors admis. */
  ouvert: boolean;
  /** Adresse publique complète, sans « / » final. */
  adresse?: string;
  /** Adresse électronique ou page où signaler une erreur et demander un droit de réponse. */
  contact?: string;
}

export const EDITION: Edition = {
  ouvert: true,
  adresse: 'https://weber8thomas.github.io/jupiter27',
  contact: 'https://github.com/weber8thomas/jupiter27/issues/new',
};

/** Ce qui manque encore pour ouvrir. La construction s'arrête si le site est déclaré ouvert sans cela. */
export function manques({ ouvert, adresse, contact }: Edition): string[] {
  if (!ouvert) return [];
  return [!adresse?.match(/^https:\/\/\S*[^/\s]$/) && 'une adresse en https, sans « / » final', !contact && 'un contact'].filter((m) => m !== false);
}
