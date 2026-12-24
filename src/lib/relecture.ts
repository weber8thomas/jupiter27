import { createHash } from 'node:crypto';
import type { Fichier } from './lire-dossier';
import { LISTES_FICHE } from './schemas';

/**
 * La relecture se fait hors du dépôt, qui est public.
 *
 * Le contenu préparé reste dans un dossier privé. Il est découpé en unités : une réponse, une
 * affaire, un vote, un propos vérifié. Une personne valide chaque unité sur la page de relecture,
 * et `appliquer` ne laisse entrer dans le dépôt que ce qu'elle a validé.
 */
type Objet = Record<string, unknown>;
type Liste = (typeof LISTES_FICHE)[number];

export interface Unite {
  /** Empreinte du texte. Une décision vaut pour ce texte exact : s'il change, il faut le relire. */
  cle: string;
  /** `collection/id` du fichier d'où vient l'unité. */
  fichier: string;
  /** Pour un élément de fiche : la liste où il se trouve. */
  liste?: Liste;
  donnees: Objet;
}

export const CHOIX = ['ok', 'corriger', 'retirer'] as const;
export interface Decision {
  choix: (typeof CHOIX)[number];
  le: string;
  note?: string | undefined;
}
export type Decisions = ReadonlyMap<string, Decision>;

const SUIVI = new Set<string>(['statut', 'relecture', 'enRelecture']);

/** Ce que la personne lit vraiment : le contenu sans son suivi, ni les listes relues à part. */
function propre(donnees: Objet, fiche: boolean): Objet {
  return Object.fromEntries(Object.entries(donnees).filter(([cle]) => !SUIVI.has(cle) && !(fiche && (LISTES_FICHE as readonly string[]).includes(cle))));
}

const trier = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(trier)
    : v !== null && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, w]) => [k, trier(w)]),
        )
      : v;

const empreinte = (fichier: string, liste: string, donnees: Objet) =>
  createHash('sha256')
    .update(JSON.stringify([fichier, liste, trier(donnees)]))
    .digest('hex')
    .slice(0, 16);

const nomDe = (f: Fichier) => `${f.collection}/${f.id}`;
const elements = (f: Fichier, cle: string) => ((f.donnees as Objet)[cle] ?? []) as Objet[];

export function decouper(fichiers: Fichier[]): Unite[] {
  return fichiers.flatMap((f) => {
    const fichier = nomDe(f);
    const unite = (brut: Objet, liste?: Liste): Unite => {
      const donnees = propre(brut, f.collection === 'candidats' && !liste);
      return { cle: empreinte(fichier, liste ?? '', donnees), fichier, ...(liste && { liste }), donnees };
    };
    if (f.collection === 'positions') return elements(f, 'cases').map((c) => unite(c));
    if (f.collection === 'candidats') return [unite(f.donnees as Objet), ...LISTES_FICHE.flatMap((l) => elements(f, l).map((e) => unite(e, l)))];
    return [unite(f.donnees as Objet)];
  });
}

export interface Resultat {
  fichiers: Fichier[];
  /** Validés, mais retenus tant que l'élément dont ils dépendent ne l'est pas. */
  retenus: { fichier: string; attend: string }[];
}

/** Ne garde que ce qui a été validé, et marque chaque élément avec le nom du relecteur et la date. */
export function appliquer(fichiers: Fichier[], decisions: Decisions, par: string): Resultat {
  const retenus: Resultat['retenus'] = [];
  const cleDe = (f: Fichier, brut: Objet, liste?: Liste) => empreinte(nomDe(f), liste ?? '', propre(brut, f.collection === 'candidats' && !liste));
  const valide = (f: Fichier, brut: Objet, liste?: Liste): Objet | undefined => {
    const d = decisions.get(cleDe(f, brut, liste));
    return d?.choix === 'ok' ? { ...brut, statut: 'relu', relecture: { par, le: d.le } } : undefined;
  };
  const decide = (f: Fichier, brut: Objet, liste: Liste) => {
    const choix = decisions.get(cleDe(f, brut, liste))?.choix;
    return choix === 'ok' || choix === 'retirer';
  };
  const valides = new Set(fichiers.filter((f) => f.collection !== 'positions' && valide(f, f.donnees as Objet)).map(nomDe));
  /** Une réponse sans sa question, ou un propos sans la fiche de la personne, n'aurait pas de sens sur le site. */
  const attend = (f: Fichier, ...besoins: string[]) => {
    const manque = besoins.find((b) => !valides.has(b));
    if (manque) retenus.push({ fichier: nomDe(f), attend: manque });
    return manque !== undefined;
  };

  const sortie = fichiers.flatMap((f): Fichier[] => {
    const brut = f.donnees as Objet;
    if (f.collection === 'positions') {
      const cases = elements(f, 'cases').flatMap((c) => {
        const v = valide(f, c);
        return v && !attend(f, `themes/${brut['theme']}`, `candidats/${c['candidat']}`) ? [v] : [];
      });
      return cases.length ? [{ ...f, donnees: { ...brut, cases } }] : [];
    }
    const v = valide(f, brut);
    if (!v) return [];
    if (f.collection === 'candidats') {
      const listes = Object.fromEntries(LISTES_FICHE.map((l) => [l, elements(f, l).flatMap((e) => valide(f, e, l) ?? [])]));
      const enRelecture = LISTES_FICHE.filter((l) => elements(f, l).some((e) => !decide(f, e, l)));
      return [{ ...f, donnees: { ...v, ...listes, ...(enRelecture.length && { enRelecture }) } }];
    }
    if (f.collection === 'interviews' && attend(f, `candidats/${brut['candidat']}`)) return [];
    if (f.collection === 'verifications' && attend(f, `candidats/${brut['candidat']}`, ...(brut['interview'] ? [`interviews/${brut['interview']}`] : []))) return [];
    return [{ ...f, donnees: v }];
  });
  return { fichiers: sortie, retenus };
}

/** Chemins de tout ce qui n'est pas « relu », à tous les niveaux. Le dépôt public n'en contient jamais. */
export function nonRelus(fichiers: Fichier[]): string[] {
  const chercher = (v: unknown, chemin: string): string[] => {
    if (v === null || typeof v !== 'object') return [];
    const ici = !Array.isArray(v) && 'statut' in v && v.statut !== 'relu' ? [chemin] : [];
    return [...ici, ...Object.entries(v).flatMap(([cle, w]) => chercher(w, `${chemin}.${cle}`))];
  };
  return fichiers.flatMap((f) => chercher(f.donnees, nomDe(f)));
}
