import type { z } from 'astro/zod';
import { NOMS_BLOCS } from './echiquier';
import { NOMS_CHAMBRES, NOMS_STATUTS, NOMS_VOTES } from './libelles';
import type { Fichier } from './lire-dossier';
import { decouper, type Unite } from './relecture';
import { type LISTES_FICHE, type Source, schemaCandidat, schemaInterview, schemaPosition, schemaTheme, schemaVerification } from './schemas';
import { dateLongue, typo } from './texte';
import { NOMS_VERDICTS } from './verdicts';

/** Ce que la page de relecture affiche : uniquement du texte et des liens, jamais de balises. */
export interface Ligne {
  genre: 'texte' | 'citation' | 'note';
  texte: string;
}
export interface Carte {
  cle: string;
  /** Titre de la partie, affiché une fois quand il change. */
  partie?: string;
  titre: string;
  portrait?: string;
  /** Verdict, statut juridique ou groupe : le mot le plus important à contrôler. */
  etiquette?: string;
  lignes: Ligne[];
  liens: { texte: string; url: string }[];
  /** Case où rien n'a été trouvé : ces cartes se valident ensemble. */
  vide?: true;
}
export interface Lot {
  id: string;
  groupe: 'propos' | 'fiches' | 'programmes';
  /** Le thème, pour les 90 questions. */
  sousGroupe?: string;
  titre: string;
  portrait?: string;
  intro?: string;
  cartes: Carte[];
}

const texte = (t: string | undefined, genre: Ligne['genre'] = 'texte'): Ligne[] => (t ? [{ genre, texte: typo(t) }] : []);
const citation = (t: string | undefined) => texte(t && `« ${t} »`, 'citation');
const lien = (s: z.input<typeof schemaCandidat>['echiquier']['sources'][number] | Source) => ({ texte: typo(`${s.editeur} : ${s.titre}${s.publieLe ? `, ${dateLongue(String(s.publieLe))}` : ''}`), url: s.url });

type Fiche = z.input<typeof schemaCandidat>;
type Fait = NonNullable<Fiche['parcours']>[number];
type Element<L extends (typeof LISTES_FICHE)[number]> = NonNullable<Fiche[L]>[number];

const PARTIES: Record<(typeof LISTES_FICHE)[number], string> = {
  affaires: 'Affaires judiciaires',
  changements: 'Changements de position',
  votes: 'Votes clés',
  resultats: 'Résultats électoraux',
  parcours: 'Parcours et partis',
  patrimoine: 'Patrimoine et intérêts',
  equipe: 'Équipe et soutiens',
  textes: 'Livres et textes',
};
/** Le plus sensible d'abord. */
const ORDRE_FICHE = Object.keys(PARTIES) as (typeof LISTES_FICHE)[number][];

const fait = (f: Fait): Omit<Carte, 'cle'> => ({ titre: typo(f.titre), ...(f.date && { etiquette: f.date }), lignes: texte(f.detail), liens: f.sources.map(lien) });

const ELEMENTS: { [L in (typeof LISTES_FICHE)[number]]: (e: Element<L>) => Omit<Carte, 'cle'> } = {
  parcours: fait,
  patrimoine: fait,
  equipe: fait,
  textes: fait,
  affaires: (a) => ({ titre: typo(a.titre), etiquette: NOMS_STATUTS[a.statutJuridique], lignes: [...texte(a.resume), ...texte(`État contrôlé le ${dateLongue(String(a.controleLe))}.`, 'note')], liens: a.sources.map(lien) }),
  changements: (c) => ({
    titre: typo(c.sujet),
    lignes: [...texte(`${c.avant.annee} : ${c.avant.position}`), ...texte(`${c.apres.annee} : ${c.apres.position}`), ...texte(c.explication, 'note')],
    liens: [c.avant.source, c.apres.source, ...(c.sourceExplication ? [c.sourceExplication] : [])].map(lien),
  }),
  votes: (v) => ({
    titre: typo(v.texte),
    etiquette: NOMS_VOTES[v.vote],
    lignes: texte(`${NOMS_CHAMBRES[v.chambre]}, ${dateLongue(String(v.date))}.${v.voteDuGroupe ? ` Son groupe : ${NOMS_VOTES[v.voteDuGroupe].toLowerCase()}.` : ''}`, 'note'),
    liens: [{ texte: 'Le scrutin officiel', url: v.scrutin }],
  }),
  resultats: (r) => ({ titre: typo(`${r.scrutin}, ${r.annee}`), etiquette: `${r.score.toLocaleString('fr-FR')} %`, lignes: texte(r.tour === '1' ? 'Premier tour.' : 'Second tour.', 'note'), liens: r.sources.map(lien) }),
};

const parFichier = (fichiers: Fichier[]) => {
  const unites = new Map<string, Unite[]>();
  for (const u of decouper(fichiers)) unites.set(u.fichier, [...(unites.get(u.fichier) ?? []), u]);
  return (f: Fichier) => unites.get(`${f.collection}/${f.id}`)!;
};

/** Range tout le contenu en lots courts, chacun relisible en une fois. */
export function preparerLots(fichiers: Fichier[]): Lot[] {
  const unitesDe = parFichier(fichiers);
  const de = (c: Fichier['collection']) => fichiers.filter((f) => f.collection === c);
  const fiches = new Map(de('candidats').map((f) => [f.id, schemaCandidat.parse(f.donnees)]));
  const nom = (id: string) => (fiches.has(id) ? `${fiches.get(id)!.prenom} ${fiches.get(id)!.nom}` : id);
  const themes = de('themes')
    .map((f) => ({ f, id: f.id, ...schemaTheme.parse(f.donnees) }))
    .sort((a, b) => a.ordre - b.ordre);

  const carteInterview = (f: Fichier, partie: string): Carte => {
    const i = schemaInterview.parse(f.donnees);
    return {
      cle: unitesDe(f)[0]!.cle,
      partie,
      portrait: i.candidat,
      titre: typo(`${i.invite}, ${i.media}`),
      lignes: texte([i.emission, dateLongue(i.date)].filter(Boolean).join(', '), 'note'),
      liens: [{ texte: 'Ouvrir l’interview', url: i.url }, ...(i.video ? [{ texte: 'Ouvrir la vidéo', url: `https://www.youtube.com/watch?v=${i.video.id}` }] : [])],
    };
  };

  const verifications = de('verifications').map((f) => ({ f, ...schemaVerification.parse(f.donnees) }));
  const citees = new Map(verifications.flatMap((v) => (v.interview ? [[v.interview, v.date] as const] : [])));
  const jours = [...new Set(verifications.map((v) => v.date))].sort().reverse();
  const propos: Lot[] = jours.map((jour) => ({
    id: `propos-${jour}`,
    groupe: 'propos',
    titre: `Propos du ${dateLongue(jour)}`,
    intro: 'Un verdict se valide seulement si les sources le prouvent. Ouvre-les.',
    cartes: [
      ...verifications
        .filter((v) => v.date === jour)
        .map((v) => ({
          cle: unitesDe(v.f)[0]!.cle,
          partie: 'Propos vérifiés',
          portrait: v.candidat,
          etiquette: NOMS_VERDICTS[v.verdict],
          titre: typo(`« ${v.citation} »`),
          lignes: [
            ...texte(v.auteur, 'note'),
            ...texte(v.resume),
            ...v.chiffres.flatMap((c) => texte(`${c.valeur} : ${c.libelle}`, 'note')),
            ...v.explication.split(/\n\s*\n/).flatMap((p) => texte(p)),
            ...texte(`Second avis : ${NOMS_VERDICTS[v.secondAvis.verdict]}.${v.secondAvis.remarque ? ` ${v.secondAvis.remarque}` : ''}`, 'note'),
          ],
          liens: [{ texte: 'La page où la phrase a été dite', url: v.pageCitation }, ...v.sources.map(lien)],
        })),
      ...de('interviews')
        .filter((f) => citees.get(f.id) === jour)
        .map((f) => carteInterview(f, 'Interviews d’où viennent ces phrases')),
    ],
  }));
  const autres = de('interviews')
    .filter((f) => !citees.has(f.id))
    .sort((a, b) => b.id.localeCompare(a.id));
  if (autres.length) propos.push({ id: 'interviews', groupe: 'propos', titre: 'Les autres interviews', cartes: autres.map((f) => carteInterview(f, 'Interviews')) });

  const lotsFiches: Lot[] = de('candidats').map((f) => {
    const c = fiches.get(f.id)!;
    const [identite, ...reste] = unitesDe(f);
    const e = c.echiquier;
    return {
      id: `fiche-${f.id}`,
      groupe: 'fiches',
      titre: nom(f.id),
      portrait: f.id,
      cartes: [
        {
          cle: identite!.cle,
          partie: 'Présentation et place sur l’échiquier',
          titre: `${nom(f.id)}, ${typo(c.parti)}`,
          etiquette: NOMS_BLOCS[e.bloc],
          lignes: [...texte(c.resume), ...texte(e.regle), ...citation(e.seDit?.citation), ...e.autresLectures.flatMap((l) => texte(l.texte, 'note')), ...(c.portrait ? texte(`Portrait dessiné d’après une photo de ${c.portrait.auteurPhoto}, ${c.portrait.licence}.`, 'note') : [])],
          liens: [...e.sources, ...(e.seDit ? [e.seDit.source] : []), ...e.autresLectures.map((l) => l.source)].map(lien).concat(c.portrait ? [{ texte: 'La photo d’origine', url: c.portrait.urlPhoto }] : []),
        },
        ...ORDRE_FICHE.flatMap((liste) =>
          reste.filter((u) => u.liste === liste).map((u): Carte => ({ cle: u.cle, partie: PARTIES[liste], ...(ELEMENTS[liste] as (e: unknown) => Omit<Carte, 'cle'>)(u.donnees) })),
        ),
      ],
    };
  });

  const positions = new Map(de('positions').map((f) => [f.id, f]));
  const programmes: Lot[] = themes.length
    ? [
        {
          id: 'questions',
          groupe: 'programmes',
          titre: `Les ${themes.length * 6} questions`,
          intro: 'À valider en premier : une réponse ne s’affiche que si sa question est validée. Une question ne doit pas suggérer la réponse.',
          cartes: themes.map((t) => ({ cle: unitesDe(t.f)[0]!.cle, titre: typo(t.nom), lignes: t.points.flatMap((p) => texte(`${p.titre} : ${p.question}`)), liens: [] })),
        },
      ]
    : [];
  for (const t of themes)
    for (const p of t.points) {
      const f = positions.get(`${t.id}/${p.id}`);
      if (!f) continue;
      const { cases } = schemaPosition.parse(f.donnees);
      const unites = unitesDe(f);
      programmes.push({
        id: `${t.id}--${p.id}`,
        groupe: 'programmes',
        sousGroupe: typo(t.nom),
        titre: typo(p.titre),
        intro: typo(p.question),
        cartes: cases.map((c, i): Carte => {
          const base = { cle: unites[i]!.cle, portrait: c.candidat, titre: nom(c.candidat) };
          if (c.etat === 'non_publiee') return { ...base, lignes: [], liens: [], vide: true };
          return { ...base, etiquette: typo(c.groupe), lignes: [...texte(c.resume), ...texte(c.detail), ...citation(c.citation)], liens: c.sources.map(lien) };
        }),
      });
    }
  return [...propos, ...lotsFiches, ...programmes];
}
