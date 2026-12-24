import { type CollectionKey, getCollection } from 'astro:content';
import { entreesPubliees, montrerBrouillons } from './publication';

/** Seul point d'accès au contenu pour les pages : le filtre de relecture y est toujours appliqué. */
export async function lire<C extends CollectionKey>(nom: C) {
  return entreesPubliees(await getCollection(nom), montrerBrouillons(import.meta.env));
}
