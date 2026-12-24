/**
 * Retire tout ce qui n'a pas passé le contrôle, à tous les niveaux d'un contenu.
 *
 * Règle : un objet qui porte un `statut` n'est gardé que s'il vaut « relu ».
 * Elle s'applique aussi aux éléments imbriqués (une affaire dans une fiche,
 * une case dans une position), sans avoir à lister les champs un par un :
 * une rubrique ajoutée plus tard est protégée d'office.
 */
export function publiable<T>(valeur: T): T | undefined {
  if (Array.isArray(valeur)) return valeur.map(publiable).filter((v) => v !== undefined) as T;
  if (valeur === null || typeof valeur !== 'object' || valeur instanceof Date) return valeur;
  if ('statut' in valeur && valeur.statut !== 'relu') return undefined;
  const sortie: Record<string, unknown> = {};
  for (const [cle, v] of Object.entries(valeur)) {
    const garde = publiable(v);
    if (garde !== undefined) sortie[cle] = garde;
  }
  return sortie as T;
}

/**
 * Deux cas seulement montrent un texte non contrôlé : `pnpm dev` quand on le demande, et la
 * préversion privée (`pnpm apercu`), qui porte un bandeau sur chaque page. Le build
 * normal, celui du site public, ne contient jamais que des textes contrôlés.
 *
 * `DEV` doit valoir exactement `true` : une variable d'environnement du même nom, toujours
 * un texte, ne peut donc pas ouvrir le verrou.
 */
export function montrerBrouillons(env: { DEV: unknown; MONTRER_BROUILLONS?: string | undefined; PREVERSION?: string | undefined }): boolean {
  return env.PREVERSION === 'oui' || (env.DEV === true && env.MONTRER_BROUILLONS === 'oui');
}

export function entreesPubliees<T extends { data: object }>(entrees: T[], brouillons = false): T[] {
  if (brouillons) return entrees;
  return entrees.flatMap((e) => {
    const data = publiable(e.data);
    return data === undefined ? [] : [{ ...e, data }];
  });
}
