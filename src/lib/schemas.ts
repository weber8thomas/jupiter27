import { z } from 'astro/zod';
import { BLOCS } from './echiquier';

/**
 * Les règles éditoriales du site, écrites sous forme de schémas.
 * Tout fichier de contenu passe par ici : une source manquante ou un statut
 * juridique absent bloque la construction du site.
 */

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'minuscules, chiffres et tirets uniquement');
/** Astro lit une date YAML sans guillemets comme un objet Date, le script de contrôle comme un texte : on accepte les deux. */
const jour = z.preprocess((v) => (v instanceof Date && !Number.isNaN(v.valueOf()) ? v.toISOString().slice(0, 10) : v), z.iso.date());
const adresse = z.url({ protocol: /^https$/ });
const texte = (max: number) => z.string().trim().min(1).max(max);

export const TYPES_SOURCE = ['primaire', 'presse', 'verification', 'candidat'] as const;

export const schemaSource = z.strictObject({
  titre: texte(200),
  editeur: texte(100),
  url: adresse,
  /** primaire : document officiel ou statistique publique ; candidat : programme, discours, site de campagne. */
  type: z.enum(TYPES_SOURCE),
  publieLe: jour.optional(),
  consulteLe: jour,
});
export type Source = z.infer<typeof schemaSource>;

const editeurs = (sources: Source[]) => new Set(sources.map((s) => s.editeur.trim().toLocaleLowerCase('fr')));

/** Un texte ne sort en production que s'il est « relu », c'est-à-dire contrôlé par des agents qui ne l'ont pas écrit (voir relecture.ts et publication.ts). */
export const STATUTS = ['brouillon', 'a_relire', 'relu'] as const;

const relisible = {
  statut: z.enum(STATUTS),
  relecture: z.strictObject({ par: texte(80), le: jour }).optional(),
};

type Relisible = { statut: (typeof STATUTS)[number]; relecture?: { par: string; le: string } | undefined };
type Contexte = { addIssue: (probleme: { code: 'custom'; message: string; path: (string | number)[] }) => void };

function verifierRelecture(entree: Relisible, ctx: Contexte) {
  if (entree.statut === 'relu' && !entree.relecture)
    ctx.addIssue({ code: 'custom', message: 'un contenu « relu » indique qui l’a relu et quand', path: ['relecture'] });
  if (entree.statut !== 'relu' && entree.relecture)
    ctx.addIssue({ code: 'custom', message: 'une relecture est renseignée mais le statut n’est pas « relu »', path: ['statut'] });
}

/* ---------- Thèmes ---------- */

export const NB_THEMES = 15;
export const NB_POINTS = 6;

export const schemaTheme = z
  .strictObject({
    nom: texte(40),
    ordre: z.int().min(1).max(NB_THEMES),
    points: z
      .array(z.strictObject({ id: slug, titre: texte(60), question: texte(160).endsWith('?', 'une question finit par « ? »') }))
      .length(NB_POINTS),
    ...relisible,
  })
  .superRefine((theme, ctx) => {
    verifierRelecture(theme, ctx);
    if (new Set(theme.points.map((p) => p.id)).size !== theme.points.length)
      ctx.addIssue({ code: 'custom', message: 'deux points portent le même identifiant', path: ['points'] });
  });

/* ---------- Positions : un fichier par point, une case par candidat ---------- */

export const schemaCase = z
  .discriminatedUnion('etat', [
    z.strictObject({
      etat: z.literal('publiee'),
      candidat: slug,
      resume: texte(220),
      detail: texte(1200).optional(),
      citation: texte(600),
      /** Regroupe les réponses proches dans la vue « tous sur un point ». */
      groupe: texte(80),
      sources: z.array(schemaSource).min(1),
      ...relisible,
    }),
    z.strictObject({
      etat: z.literal('non_publiee'),
      candidat: slug,
      chercheLe: jour,
      ...relisible,
    }),
  ])
  .superRefine((c, ctx) => verifierRelecture(c, ctx));

export const schemaPosition = z
  .strictObject({ theme: slug, point: slug, cases: z.array(schemaCase).min(1) })
  .superRefine((position, ctx) => {
    if (new Set(position.cases.map((c) => c.candidat)).size !== position.cases.length)
      ctx.addIssue({ code: 'custom', message: 'un candidat apparaît deux fois sur ce point', path: ['cases'] });
  });

/* ---------- Candidats ---------- */

/** Les listes d'une fiche dont chaque élément se relit séparément. */
export const LISTES_FICHE = ['parcours', 'decisions', 'votes', 'changements', 'conflits', 'polemiques', 'affaires', 'resultats', 'patrimoine', 'equipe', 'textes'] as const;

export const STATUTS_JURIDIQUES = [
  'enquete_en_cours',
  // Les juges ont fini d’enquêter : non-lieu ou procès, la décision n’est pas encore connue.
  'enquete_close',
  'temoin_assiste',
  'mise_en_examen',
  'renvoi_devant_le_tribunal',
  'classement_sans_suite',
  'non_lieu',
  'relaxe',
  'condamnation_non_definitive',
  // Condamnation certaine, mais une seule source dit qu’elle est devenue définitive.
  'condamnation_a_confirmer',
  'condamnation_definitive',
] as const;

export const schemaAffaire = z
  .strictObject({
    titre: texte(120),
    statutJuridique: z.enum(STATUTS_JURIDIQUES),
    resume: texte(800),
    sources: z.array(schemaSource).min(1),
    controleLe: jour,
    ...relisible,
  })
  .superRefine((affaire, ctx) => {
    verifierRelecture(affaire, ctx);
    const officielle = affaire.sources.some((s) => s.type === 'primaire');
    const presse = editeurs(affaire.sources.filter((s) => s.type === 'presse')).size;
    if (!officielle && presse < 2)
      ctx.addIssue({ code: 'custom', message: 'il faut une source officielle ou deux médias différents', path: ['sources'] });
  });

const fait = z
  .strictObject({ titre: texte(140), detail: texte(600).optional(), date: texte(40).optional(), sources: z.array(schemaSource).min(1), ...relisible })
  .superRefine((f, ctx) => verifierRelecture(f, ctx));

/** Une décision prise dans une fonction exécutive : ministre, maire, président de région ou de département. */
const schemaDecision = z
  .strictObject({
    titre: texte(140),
    date: texte(40),
    /** La fonction occupée à ce moment-là. */
    fonction: texte(120),
    detail: texte(600),
    /** Ce que la décision a donné, d'après un bilan publié. Absent si aucun bilan n'a été trouvé. */
    resultat: texte(400).optional(),
    sources: z.array(schemaSource).min(1),
    ...relisible,
  })
  .superRefine((d, ctx) => verifierRelecture(d, ctx));

/** Deux médias différents, ou un document officiel et un média : ces textes parlent aussi d'autres personnes. */
function verifierDeuxEditeurs(sources: Source[], ctx: Contexte) {
  if (editeurs(sources.filter((s) => s.type !== 'candidat')).size < 2) ctx.addIssue({ code: 'custom', message: 'il faut deux éditeurs différents, sans compter la personne elle-même', path: ['sources'] });
}

/** Un désaccord politique public : départ d'un parti, rivalité, exclusion, alliance rompue. */
const schemaConflit = z
  .strictObject({
    titre: texte(140),
    date: texte(40),
    /** Avec qui : une personne, un parti ou un gouvernement. */
    avec: texte(120),
    resume: texte(700),
    /** Où en est ce désaccord, si une source le dit. */
    suite: texte(300).optional(),
    sources: z.array(schemaSource).min(2),
    ...relisible,
  })
  .superRefine((c, ctx) => {
    verifierRelecture(c, ctx);
    verifierDeuxEditeurs(c.sources, ctx);
  });

/** Des propos ou des actes publics contestés, sans procédure judiciaire. Celles-ci vont dans `affaires`. */
const schemaPolemique = z
  .strictObject({
    titre: texte(140),
    date: texte(40),
    /** Ce qui a été dit ou fait, avec les mots exacts entre guillemets. */
    faits: texte(600),
    /** Qui a critiqué, et pourquoi. */
    critiques: texte(400),
    /** Ce que la personne a répondu, ou la mention qu'aucune réponse n'a été trouvée. */
    reponse: texte(500),
    sources: z.array(schemaSource).min(2),
    ...relisible,
  })
  .superRefine((p, ctx) => {
    verifierRelecture(p, ctx);
    verifierDeuxEditeurs(p.sources, ctx);
  });

export const schemaCandidat = z
  .strictObject({
    prenom: texte(60),
    nom: texte(60),
    parti: texte(80),
    sigle: texte(12),
    candidature: z.enum(['declaree', 'officielle', 'retiree']),
    /** Une ou deux phrases neutres : fonctions et parcours, sans qualificatif. */
    resume: texte(400).optional(),
    /** Le programme en bref : une phrase par thème, tirée des seules réponses du site. À revoir quand une réponse change. */
    enBref: z.record(slug, texte(170)).default({}),
    naissance: z.int().min(1930).max(1990).optional(),
    fonctions: z.array(texte(120)).max(5).default([]),
    site: adresse.optional(),
    programme: adresse.optional(),
    echiquier: z.strictObject({
      /** Bloc de la grille des nuances du ministère de l'Intérieur. La place sur l'axe en découle, elle ne se saisit pas. */
      bloc: z.enum(BLOCS),
      /** Comment le bloc a été attribué : nuance du parti, ou nuance de la dernière élection de la personne. */
      regle: texte(300),
      sources: z.array(schemaSource).min(1),
      seDit: z.strictObject({ citation: texte(200), source: schemaSource }).optional(),
      /** Qui place autrement cette personne ou son parti : contestation, chercheurs, autre classement. */
      autresLectures: z.array(z.strictObject({ texte: texte(300), source: schemaSource })).max(4).default([]),
    }),
    portrait: z
      .strictObject({ fichier: texte(200), auteurPhoto: texte(120), licence: texte(60), urlPhoto: adresse, methode: z.enum(['script', 'ia']) })
      .optional(),
    parcours: z.array(fait).default([]),
    decisions: z.array(schemaDecision).default([]),
    votes: z
      .array(
        z
          .strictObject({
            texte: texte(200),
            date: jour,
            chambre: z.enum(['assemblee', 'senat', 'parlement_europeen']),
            vote: z.enum(['pour', 'contre', 'abstention', 'absence']),
            voteDuGroupe: z.enum(['pour', 'contre', 'abstention', 'partage']).optional(),
            scrutin: adresse,
            ...relisible,
          })
          .superRefine((v, ctx) => verifierRelecture(v, ctx)),
      )
      .default([]),
    changements: z
      .array(
        z
          .strictObject({
            sujet: texte(120),
            avant: z.strictObject({ annee: z.int().min(1970).max(2027), position: texte(300), source: schemaSource }),
            apres: z.strictObject({ annee: z.int().min(1970).max(2027), position: texte(300), source: schemaSource }),
            explication: texte(400).optional(),
            /** À remplir quand l’explication ne vient ni de la source d’avant, ni de celle d’après. */
            sourceExplication: schemaSource.optional(),
            ...relisible,
          })
          .superRefine((c, ctx) => {
            verifierRelecture(c, ctx);
            if (c.avant.annee >= c.apres.annee)
              ctx.addIssue({ code: 'custom', message: 'la position d’avant doit être antérieure', path: ['avant', 'annee'] });
          }),
      )
      .default([]),
    conflits: z.array(schemaConflit).default([]),
    polemiques: z.array(schemaPolemique).default([]),
    affaires: z.array(schemaAffaire).default([]),
    resultats: z
      .array(
        z
          .strictObject({ scrutin: texte(120), annee: z.int().min(1970).max(2027), tour: z.enum(['1', '2']), score: z.number().min(0).max(100), sources: z.array(schemaSource).min(1), ...relisible })
          .superRefine((r, ctx) => verifierRelecture(r, ctx)),
      )
      .default([]),
    patrimoine: z.array(fait).default([]),
    equipe: z.array(fait).default([]),
    textes: z.array(fait).default([]),
    /** Listes dont un élément n'a pas passé le contrôle : la fiche le dit au lieu d'affirmer qu'il n'y a rien. Rempli par `pnpm valider`. */
    incomplet: z.array(z.enum(LISTES_FICHE)).default([]),
    ...relisible,
  })
  .superRefine((candidat, ctx) => verifierRelecture(candidat, ctx));

/* ---------- Interviews ---------- */

/** Une note accrochée à quelques mots d'un extrait : un propos vérifié, une réponse du programme, ou un fait avec sa source. */
const schemaNote = z
  .strictObject({
    /** Les mots surlignés, tels qu'ils sont dans le passage. */
    mots: texte(300),
    texte: texte(320),
    /** `<date>/<identifiant>` d'un propos vérifié. */
    verification: z.string().regex(/^\d{4}-\d\d-\d\d\/[a-z0-9-]+$/).optional(),
    /** `<thème>/<point>` d'une question du site. */
    point: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/).optional(),
    sources: z.array(schemaSource).max(3).default([]),
  })
  .refine((n) => n.verification || n.point || n.sources.length, 'une note renvoie à un propos vérifié, à une question ou à une source');

export const schemaExtrait = z
  .strictObject({
    sujet: texte(48),
    /** Mots exacts, retrouvés dans la page par le contrôle automatique. Court : le reste se lit chez le média. */
    passage: texte(700),
    page: adresse,
    minutage: z.int().min(0).optional(),
    notes: z.array(schemaNote).min(1).max(4),
  })
  .superRefine((e, ctx) => {
    let fin = 0;
    for (const [i, n] of e.notes.entries()) {
      const debut = e.passage.indexOf(n.mots, fin);
      if (debut < 0) ctx.addIssue({ code: 'custom', message: 'ces mots ne sont pas dans le passage, ou les notes ne suivent pas son ordre', path: ['notes', i, 'mots'] });
      else fin = debut + n.mots.length;
    }
  });
export type Extrait = z.infer<typeof schemaExtrait>;

export const schemaInterview = z
  .strictObject({
    media: texte(80),
    emission: texte(120).optional(),
    date: jour,
    invite: texte(120),
    candidat: slug,
    /** Fonction de l'invité, s'il n'est pas le candidat mais une figure suivie de son camp (`suivis.yaml`). */
    fonction: texte(80).optional(),
    url: adresse,
    video: z.strictObject({ plateforme: z.literal('youtube'), id: z.string().regex(/^[\w-]{11}$/), integrable: z.boolean() }).optional(),
    /** Peu d'extraits, et courts : c'est une citation, pas une copie de l'interview. */
    extraits: z.array(schemaExtrait).max(5).default([]),
    ...relisible,
  })
  .superRefine((i, ctx) => verifierRelecture(i, ctx));

/* ---------- Vérifications ---------- */

export const VERDICTS = ['vrai', 'plutot_vrai', 'trompeur', 'faux', 'inverifiable'] as const;

export const schemaVerification = z
  .strictObject({
    date: jour,
    candidat: slug,
    auteur: texte(120),
    /** Fonction de l'auteur, s'il n'est pas le candidat. Sa phrase ne compte alors jamais dans le bilan du candidat. */
    fonction: texte(80).optional(),
    interview: slug.optional(),
    /** Pour une phrase dite ailleurs que dans une interview du site : la date et l'endroit, « Discours à Lyon ». */
    prononce: z.strictObject({ le: jour, ou: texte(80) }).optional(),
    /** De quoi parle la phrase, en trois ou quatre mots neutres : « Article 49.3 », « Colonies de vacances ». */
    sujet: texte(48),
    /** Mots exacts, retrouvés dans la page `pageCitation` par le contrôle automatique. */
    citation: texte(600),
    pageCitation: adresse,
    minutage: z.int().min(0).optional(),
    verdict: z.enum(VERDICTS),
    /** Analyse refaite sans voir le premier verdict. */
    secondAvis: z.strictObject({ verdict: z.enum(VERDICTS), remarque: texte(600).optional() }),
    resume: texte(300),
    /** Chiffres mis en avant, dans le même sens que la phrase. Un calcul de notre part le dit dans son libellé. */
    chiffres: z.array(z.strictObject({ valeur: texte(24), libelle: texte(160) })).max(4).default([]),
    explication: texte(3000),
    sources: z.array(schemaSource).min(1),
    corrections: z.array(z.strictObject({ date: jour, texte: texte(600) })).default([]),
    ...relisible,
  })
  .superRefine((v, ctx) => {
    verifierRelecture(v, ctx);
    if (!v.interview === !v.prononce) ctx.addIssue({ code: 'custom', message: 'il faut soit `interview`, soit `prononce` : où et quand la phrase a été dite', path: ['prononce'] });
    if (v.verdict === 'inverifiable') return;
    if (editeurs(v.sources).size < 2)
      ctx.addIssue({ code: 'custom', message: 'il faut deux sources indépendantes', path: ['sources'] });
    if (!v.sources.some((s) => s.type === 'primaire'))
      ctx.addIssue({ code: 'custom', message: 'il faut au moins une source primaire', path: ['sources'] });
  });

export type Theme = z.infer<typeof schemaTheme>;
export type Position = z.infer<typeof schemaPosition>;
export type Candidat = z.infer<typeof schemaCandidat>;
export type Interview = z.infer<typeof schemaInterview>;
export type Verification = z.infer<typeof schemaVerification>;

export const SCHEMAS = {
  candidats: schemaCandidat,
  themes: schemaTheme,
  positions: schemaPosition,
  interviews: schemaInterview,
  verifications: schemaVerification,
} as const;
export type NomCollection = keyof typeof SCHEMAS;
