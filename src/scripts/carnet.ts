import { annoncer } from './annonce';

/**
 * « Ma sélection » : les candidats que la personne garde pour les comparer.
 * Ce choix peut révéler une opinion politique. Il reste dans son navigateur et n'est jamais envoyé.
 */
export const MAX = 4;
const CLE = 'carnet';
const EVENEMENT = 'carnet';
let secours: string[] = [];

export function lireCarnet(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLE) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[a-z]+$/.test(x)).slice(0, MAX) : [];
  } catch {
    return secours;
  }
}

export function ecrireCarnet(ids: string[]) {
  secours = ids.slice(0, MAX);
  try {
    localStorage.setItem(CLE, JSON.stringify(secours));
  } catch {
    // Stockage refusé par le navigateur : le carnet dure le temps de la page.
  }
  dispatchEvent(new Event(EVENEMENT));
}

/** Ajoute ou retire quelqu'un. À quatre, rien ne change : remplacer une personne sans le dire tromperait. */
export function basculer(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  if (ids.length < MAX) return [...ids, id];
  annoncer('Quatre candidats au maximum. Retirez-en un pour en ajouter un autre.');
  return ids;
}

export function suivreCarnet(action: () => void) {
  addEventListener(EVENEMENT, action);
  addEventListener('storage', action);
  return () => {
    removeEventListener(EVENEMENT, action);
    removeEventListener('storage', action);
  };
}

/** Adresse d'une page du site, y compris quand il est servi dans un sous-dossier (préversion privée). */
export function lien(chemin: string) {
  const { racine = '/', ext = '' } = document.documentElement.dataset;
  return racine + chemin.replace(/^([^#]+)/, `$1${ext}`);
}
