import { createHash } from 'node:crypto';
import type { Fichier } from './lire-dossier';
import { LISTES_FICHE } from './schemas';

/**
 * Rien n'entre dans le dépôt, qui est public, sans avoir été contrôlé par des agents qui n'ont pas
 * écrit le texte.
 *
 * Les brouillons restent dans un dossier à part. Ils sont découpés en unités : une réponse, une
 * affaire, un vote, un propos vérifié. Chaque agent rend un avis par unité, dans son propre fichier.
 * `appliquer` ne garde que ce que tous acceptent.
 */
type Objet = Record<string, unknown>;
type Liste = (typeof LISTES_FICHE)[number];

export interface Unite {
  /** Empreinte du texte. Un avis vaut pour ce texte exact : s'il change, il faut le contrôler de nouveau. */
  cle: string;
  /** `collection/id` du fichier d'où vient l'unité. */
  fichier: string;
  /** Pour un élément de fiche : la liste où il se trouve. */
  liste?: Liste;
  donnees: Objet;
}

const CHOIX = ['ok', 'corriger', 'retirer'] as const;
export interface Avis {
  cle: string;
  choix: (typeof CHOIX)[number];
  note?: string | undefined;
}
/** Ce que les agents ont dit d'une unité : combien l'acceptent, et la première objection. */
export interface Decision {
  accords: number;
  objection?: { choix: 'corriger' | 'retirer'; note: string };
}
export type Decisions = ReadonlyMap<string, Decision>;

/** Une erreur sur une affaire judiciaire ou une polémique ferait le plus de tort : il faut deux agents d'accord. */
const SENSIBLES: readonly (Liste | undefined)[] = ['affaires', 'polemiques'];
export const accordsRequis = (liste?: Liste) => (SENSIBLES.includes(liste) ? 2 : 1);
const accepte = (d: Decision | undefined, liste?: Liste) => d !== undefined && !d.objection && d.accords >= accordsRequis(liste);

export const SIGNATURE = 'agents IA';

/** Réunit les avis, un fichier par agent. Tout ce qui est mal formé arrête l'opération. */
export function lireAvis(fichiers: { nom: string; texte: string }[]): Map<string, Decision> {
  const decisions = new Map<string, Decision>();
  for (const { nom, texte } of fichiers) {
    const vues = new Set<string>();
    const avis: unknown = JSON.parse(texte);
    if (!Array.isArray(avis)) throw new Error(`${nom} : il faut une liste d'avis`);
    for (const a of avis as Partial<Avis>[]) {
      if (typeof a?.cle !== 'string' || !/^[0-9a-f]{16}$/.test(a.cle) || !a.choix || !CHOIX.includes(a.choix)) throw new Error(`${nom} : avis illisible, ${JSON.stringify(a).slice(0, 80)}`);
      // Le même agent compte une seule fois.
      if (vues.has(a.cle)) throw new Error(`${nom} : deux avis pour ${a.cle}`);
      vues.add(a.cle);
      const d = decisions.get(a.cle) ?? { accords: 0 };
      if (a.choix === 'ok') d.accords++;
      else d.objection ??= { choix: a.choix, note: a.note ?? 'sans précision' };
      decisions.set(a.cle, d);
    }
  }
  return decisions;
}

const SUIVI = new Set<string>(['statut', 'relecture', 'incomplet']);

/** Le contenu sans son suivi, ni les listes contrôlées à part. */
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
  /** Acceptés, mais retenus tant que l'élément dont ils dépendent ne l'est pas. */
  retenus: { fichier: string; attend: string }[];
}

/**
 * Ne garde que ce que les agents acceptent, et ce qui était déjà en ligne sans changement.
 * `enLigne` : les clés du contenu actuel. Un brouillon marqué « relu » mais modifié n'y est pas,
 * il lui faut donc de nouveaux avis.
 */
export function appliquer(fichiers: Fichier[], decisions: Decisions, le: string, enLigne: ReadonlySet<string> = new Set()): Resultat {
  const retenus: Resultat['retenus'] = [];
  const valide = (f: Fichier, brut: Objet, liste?: Liste): Objet | undefined => {
    const cle = empreinte(nomDe(f), liste ?? '', propre(brut, f.collection === 'candidats' && !liste));
    if (brut['statut'] === 'relu' && enLigne.has(cle)) return brut;
    return accepte(decisions.get(cle), liste) ? { ...brut, statut: 'relu', relecture: { par: SIGNATURE, le } } : undefined;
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
      // La fiche dit qu'une rubrique est incomplète, au lieu de laisser croire qu'il n'y a rien.
      const avant = (brut['incomplet'] ?? []) as Liste[];
      // Pas pour les affaires ni les polémiques : dire « il en manque une » sous un seul nom ferait peser un soupçon. Toutes les fiches portent le même avertissement.
      const incomplet = LISTES_FICHE.filter((l) => !SENSIBLES.includes(l) && (avant.includes(l) || listes[l]!.length < elements(f, l).length));
      return [{ ...f, donnees: { ...v, ...listes, ...(incomplet.length && { incomplet }) } }];
    }
    if (f.collection === 'interviews' && attend(f, `candidats/${brut['candidat']}`)) return [];
    if (f.collection === 'verifications' && attend(f, `candidats/${brut['candidat']}`, ...(brut['interview'] ? [`interviews/${brut['interview']}`] : []))) return [];
    return [{ ...f, donnees: v }];
  });
  return { fichiers: sortie, retenus };
}

/** Chemins de tout ce qui n'est pas contrôlé, à tous les niveaux. Le dépôt public n'en contient jamais. */
export function nonRelus(fichiers: Fichier[]): string[] {
  const chercher = (v: unknown, chemin: string): string[] => {
    if (v === null || typeof v !== 'object') return [];
    const ici = !Array.isArray(v) && 'statut' in v && v.statut !== 'relu' ? [chemin] : [];
    return [...ici, ...Object.entries(v).flatMap(([cle, w]) => chercher(w, `${chemin}.${cle}`))];
  };
  return fichiers.flatMap((f) => chercher(f.donnees, nomDe(f)));
}
