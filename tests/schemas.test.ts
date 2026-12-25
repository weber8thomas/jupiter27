import { describe, expect, it } from 'vitest';
import { controler, type Fichier } from '../src/lib/lire-dossier';
import { schemaCandidat, schemaPosition, schemaSource, schemaTheme, schemaVerification } from '../src/lib/schemas';
import { autrePresse, candidat, position, presse, primaire, theme, verification } from './exemples';

const ok = (r: { success: boolean }) => expect(r.success).toBe(true);
const refuse = (r: { success: boolean; error?: { issues: { message: string }[] } | undefined }, motif?: RegExp) => {
  expect(r.success).toBe(false);
  if (motif) expect(r.error!.issues.map((i) => i.message).join('\n')).toMatch(motif);
};

describe('sources', () => {
  it('refuse une adresse non sécurisée ou une date impossible', () => {
    ok(schemaSource.safeParse(primaire));
    refuse(schemaSource.safeParse({ ...primaire, url: 'http://institut.example' }));
    refuse(schemaSource.safeParse({ ...primaire, url: 'javascript:alert(1)' }));
    refuse(schemaSource.safeParse({ ...primaire, consulteLe: '2027-02-30' }));
  });
  it('lit une date YAML sous ses deux formes', () => {
    const r = schemaSource.safeParse({ ...primaire, consulteLe: new Date('2027-01-05') });
    expect(r.data?.consulteLe).toBe('2027-01-05');
  });
});

describe('vérifications', () => {
  it('demande deux éditeurs différents, dont une source primaire', () => {
    ok(schemaVerification.safeParse(verification()));
    refuse(schemaVerification.safeParse(verification({ sources: [primaire] })), /deux sources/);
    refuse(schemaVerification.safeParse(verification({ sources: [primaire, { ...primaire, editeur: ' institut témoin ' }] })), /deux sources/);
    refuse(schemaVerification.safeParse(verification({ sources: [presse, autrePresse] })), /primaire/);
  });
  it('accepte moins de sources quand le propos est invérifiable, jamais zéro', () => {
    ok(schemaVerification.safeParse(verification({ verdict: 'inverifiable', sources: [presse] })));
    refuse(schemaVerification.safeParse(verification({ verdict: 'inverifiable', sources: [] })));
  });
  it('lie le statut « relu » à une signature et une date', () => {
    refuse(schemaVerification.safeParse(verification({ statut: 'relu' })), /qui l’a relu/);
    refuse(schemaVerification.safeParse(verification({ relecture: { par: 'x', le: '2027-01-05' } })), /statut/);
  });
  it('demande où et quand une phrase a été dite, une seule fois', () => {
    ok(schemaVerification.safeParse(verification({ interview: '2027-01-04-radio-exemple' })));
    refuse(schemaVerification.safeParse({ ...verification(), prononce: undefined }), /où et quand/);
    refuse(schemaVerification.safeParse({ ...verification(), interview: '2027-01-04-radio-exemple' }), /où et quand/);
  });
  it('refuse un champ inconnu, pour attraper les fautes de frappe', () => {
    refuse(schemaVerification.safeParse({ ...verification(), verdikt: 'faux' }));
  });
});

describe('positions et thèmes', () => {
  it('refuse une case sans source', () => {
    ok(schemaPosition.safeParse(position()));
    refuse(schemaPosition.safeParse(position({ cases: [{ etat: 'publiee', candidat: 'camille-exemple', resume: 'Oui.', citation: 'Oui.', groupe: 'Oui', sources: [], statut: 'a_relire' }] })));
  });
  it('accepte « pas de position publiée » avec la date de recherche', () => {
    ok(schemaPosition.safeParse(position({ cases: [{ etat: 'non_publiee', candidat: 'camille-exemple', chercheLe: '2027-01-05', statut: 'a_relire' }] })));
  });
  it('refuse deux cases pour le même candidat', () => {
    const c = position().cases[0]!;
    refuse(schemaPosition.safeParse(position({ cases: [c, c] })), /deux fois/);
  });
  it('impose six points distincts, posés comme des questions', () => {
    ok(schemaTheme.safeParse(theme()));
    refuse(schemaTheme.safeParse(theme({ points: theme().points.slice(1) })));
    refuse(schemaTheme.safeParse(theme({ points: theme().points.map((p) => ({ ...p, id: 'meme' })) })), /même identifiant/);
    refuse(schemaTheme.safeParse(theme({ points: theme().points.map((p) => ({ ...p, question: 'Il faut changer.' })) })), /question/);
  });
});

describe('conflits et polémiques', () => {
  const polemique = { titre: 'x', date: '2018', faits: 'f', critiques: 'c', reponse: 'r', sources: [presse, autrePresse], statut: 'a_relire' as const };
  it('demande deux éditeurs et la réponse de la personne', () => {
    ok(schemaCandidat.safeParse(candidat({ polemiques: [polemique] })));
    refuse(schemaCandidat.safeParse(candidat({ polemiques: [{ ...polemique, sources: [presse, presse] }] })), /deux éditeurs/);
    refuse(schemaCandidat.safeParse(candidat({ polemiques: [{ ...polemique, sources: [presse, { ...autrePresse, type: 'candidat' }] }] })), /deux éditeurs/);
    const { reponse: _, ...sansReponse } = polemique;
    refuse(schemaCandidat.safeParse(candidat({ polemiques: [sansReponse as typeof polemique] })));
  });
});

describe('affaires judiciaires', () => {
  const affaire = { titre: 'Affaire témoin', statutJuridique: 'relaxe' as const, resume: 'Relaxe prononcée.', sources: [primaire], controleLe: '2027-01-05', statut: 'a_relire' as const };
  it('exige un statut juridique', () => {
    ok(schemaCandidat.safeParse(candidat({ affaires: [affaire] })));
    const { statutJuridique: _, ...sansStatut } = affaire;
    refuse(schemaCandidat.safeParse(candidat({ affaires: [sansStatut as typeof affaire] })));
  });
  it('exige une source officielle ou deux médias différents', () => {
    refuse(schemaCandidat.safeParse(candidat({ affaires: [{ ...affaire, sources: [presse] }] })), /deux médias/);
    refuse(schemaCandidat.safeParse(candidat({ affaires: [{ ...affaire, sources: [presse, presse] }] })), /deux médias/);
    ok(schemaCandidat.safeParse(candidat({ affaires: [{ ...affaire, sources: [presse, autrePresse] }] })));
  });
});

describe('liens entre fichiers', () => {
  const base: Fichier[] = [
    { collection: 'candidats', id: 'camille-exemple', donnees: candidat() },
    { collection: 'themes', id: 'theme-temoin', donnees: theme() },
    { collection: 'positions', id: 'theme-temoin/point-1', donnees: position() },
    { collection: 'verifications', id: '2027-01-05/ponts', donnees: verification() },
  ];
  it('accepte un ensemble cohérent', () => expect(controler(base)).toEqual([]));
  it('ne confond jamais le candidat et une autre figure de son camp', () => {
    const suivis = { 'camille-exemple': [{ nom: 'Dominique Témoin', fonction: 'porte-parole', source: 'https://parti.example', controleLe: '2027-01-01', fin: '2027-01-04' }] };
    const dit = (ajout: Parameters<typeof verification>[0]) => controler([...base, { collection: 'verifications', id: '2027-01-05/autre', donnees: verification(ajout) }], suivis).map((p) => p.message);
    expect(dit({ auteur: 'Dominique Témoin', fonction: 'porte-parole' })).toEqual([]);
    expect(dit({ auteur: 'Dominique Témoin' })[0]).toMatch(/n'est pas le candidat/);
    expect(dit({ fonction: 'porte-parole' })[0]).toMatch(/pas de `fonction`/);
    expect(dit({ auteur: 'Sacha Inconnu', fonction: 'porte-parole' })[0]).toMatch(/suivis.yaml/);
    // Après son départ, plus rien de nouveau.
    expect(dit({ auteur: 'Dominique Témoin', fonction: 'porte-parole', prononce: { le: '2027-01-05', ou: 'Réunion inventée' } })[0]).toMatch(/suivis.yaml/);
  });
  it('signale un candidat, un point ou un dossier inattendu', () => {
    const messages = controler([
      ...base,
      { collection: 'positions', id: 'theme-temoin/point-9', donnees: position({ point: 'point-9' }) },
      { collection: 'positions', id: 'theme-temoin/point-2', donnees: position() },
      { collection: 'verifications', id: '2027-01-06/ponts', donnees: verification({ candidat: 'inconnu' }) },
    ]).map((p) => p.message);
    expect(messages).toEqual([
      'point inconnu : theme-temoin/point-9',
      'le chemin attendu est positions/theme-temoin/point-1.yaml',
      'le fichier doit être rangé dans verifications/2027-01-05/',
      'candidat inconnu : inconnu',
    ]);
  });
});
