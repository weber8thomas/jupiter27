import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stringify } from 'yaml';
import { BLOCS } from '../src/lib/echiquier';
import { NB_THEMES, VERDICTS } from '../src/lib/schemas';
import { autrePresse, candidat, position, presse, primaire, theme, verification } from './exemples';

/** Écrit un site complet avec des personnes inventées, pour les essais dans un navigateur. */
const racine = process.argv[2];
if (!racine) throw new Error('usage : tsx tests/contenu-fictif.ts <dossier>');
rmSync(racine, { recursive: true, force: true });
// Astro garde le contenu déjà lu, même quand son schéma change.
if (process.env['CACHE']) rmSync(process.env['CACHE'], { recursive: true, force: true });
const ecrire = (chemin: string, donnees: object) => {
  const fichier = join(racine, `${chemin}.yaml`);
  mkdirSync(dirname(fichier), { recursive: true });
  writeFileSync(fichier, stringify(donnees));
};
const relu = { statut: 'relu' as const, relecture: { par: 'agents IA', le: '2027-01-05' } };
const fait = (titre: string, date: string) => ({ titre, date, detail: 'Détail inventé pour les essais.', sources: [presse], ...relu });

const PERSONNES = ['Exemple', 'Témoin', 'Modèle', 'Essai', 'Gabarit', 'Maquette', 'Patron', 'Canevas', 'Croquis', 'Épreuve', 'Brouillon', 'Esquisse'];
const cle = (nom: string) => nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ids = PERSONNES.map(cle);

PERSONNES.forEach((nom, i) =>
  ecrire(
    `candidats/${ids[i]}`,
    candidat({
      nom,
      parti: `Parti ${nom}`,
      resume: 'Personne inventée. Maire, puis ministre, à la tête de son parti depuis 2023.',
      echiquier: { bloc: BLOCS[i % 5]!, regle: 'Nuance inventée.', sources: [primaire], seDit: { citation: 'ni ici ni là', source: presse }, autresLectures: [{ texte: 'Son parti conteste ce classement.', source: presse }] },
      enBref: { 'theme-1': `Garder le premier point et changer le deuxième, selon ${nom}.` },
      parcours: [fait('Entre au conseil municipal', '2001'), fait('Rejoint un autre parti', '2017')],
      votes: [{ texte: 'Loi inventée', date: '2024-03-12', chambre: 'assemblee', vote: 'abstention', voteDuGroupe: 'pour', scrutin: 'https://assemblee.example/1', ...relu }],
      changements: [{ sujet: 'Une taxe inventée', avant: { annee: 2020, position: 'La créer.', source: presse }, apres: { annee: 2026, position: 'La supprimer.', source: autrePresse }, ...relu }],
      decisions: [{ titre: 'Ouvre un pont', date: '2019', fonction: 'Maire', detail: 'Pont inventé.', resultat: 'Le pont est ouvert.', sources: [primaire], ...relu }],
      conflits: [{ titre: 'Quitte son parti', date: '2017', avec: 'Parti inventé', resume: 'Départ inventé.', suite: 'Le désaccord dure.', sources: [presse, autrePresse], ...relu }],
      polemiques: i % 2 ? [] : [{ titre: 'Phrase inventée', date: '2018', faits: 'Il dit « rien ».', critiques: 'Un élu proteste.', reponse: 'Il maintient sa phrase.', sources: [presse, autrePresse], ...relu }],
      affaires: i % 2 ? [] : [{ titre: 'Marché inventé', statutJuridique: 'relaxe', resume: 'Relaxe prononcée en 2015.', sources: [presse, autrePresse], controleLe: '2027-01-05', ...relu }],
      resultats: [{ scrutin: 'Municipales', annee: 2020, tour: '1', score: 41.5, sources: [primaire], ...relu }],
      equipe: [fait('Direction de campagne', '2026')],
    }),
  ),
);

for (let t = 1; t <= NB_THEMES; t++) {
  const id = `theme-${t}`;
  const fiche = theme({ nom: `Thème ${t}`, ordre: t, ...relu });
  ecrire(`themes/${id}`, fiche);
  fiche.points.forEach((p, j) =>
    ecrire(
      `positions/${id}/${p.id}`,
      position({
        theme: id,
        point: p.id,
        cases: ids.map((c, i) =>
          (i + j) % 4 === 3
            ? { etat: 'non_publiee', candidat: c, chercheLe: '2027-01-05', ...relu }
            : { etat: 'publiee', candidat: c, resume: `Réponse de ${PERSONNES[i]} au point ${j + 1}.`, citation: 'Phrase inventée pour les essais.', groupe: ['Le garder', 'Le changer', 'Le supprimer'][(i + j) % 4]!, sources: [primaire], ...relu },
        ),
      }),
    ),
  );
}

VERDICTS.forEach((verdict, i) => {
  const interview = `2027-01-04-radio-${ids[i]}`;
  ecrire(`interviews/${interview}`, { media: 'Radio Témoin', emission: 'Le matin', date: '2027-01-04', invite: `Camille ${PERSONNES[i]}`, candidat: ids[i], url: 'https://radio.example/matin', ...(i < 2 ? { video: { plateforme: 'youtube', id: 'AAAAAAAAAA0', integrable: i === 0 } } : {}), ...(i > 1 ? { extraits: [{ sujet: 'Les ponts', passage: `Bonjour. La ville compte ${i + 12} ponts. […] Je changerai le point 1.`, page: 'https://radio.example/matin', notes: [{ mots: `${i + 12} ponts`, texte: 'Le tableau annuel en compte douze.', verification: `2027-01-05/propos-${i + 1}` }, { mots: 'Je changerai le point 1', texte: 'Sa réponse figure au programme.', point: 'theme-1/point-1', sources: [presse] }] }] } : {}), ...relu });
  ecrire(
    `verifications/2027-01-05/propos-${i + 1}`,
    verification({ verdict, secondAvis: { verdict: i === 2 ? 'faux' : verdict }, candidat: ids[i]!, auteur: `Camille ${PERSONNES[i]}`, interview, minutage: 760, citation: `La ville compte ${i + 12} ponts.`, chiffres: [{ valeur: '12 ponts', libelle: 'ouverts en 2026, selon le tableau annuel' }], explication: 'Premier paragraphe.\n\nSecond paragraphe.', ...relu }),
  );
});

/** Une porte-parole inventée : ses phrases restent à part du bilan de son candidat. */
const suivi = { nom: 'Dominique Relais', fonction: 'porte-parole du Parti Témoin' };
ecrire('suivis', { [ids[2]!]: [{ ...suivi, source: 'https://parti.example/equipe', controleLe: '2027-01-05' }] });
ecrire('interviews/2027-01-03-radio-relais', { media: 'Radio Témoin', date: '2027-01-03', invite: suivi.nom, fonction: suivi.fonction, candidat: ids[2], url: 'https://radio.example/relais', ...relu });
ecrire('verifications/2027-01-05/relais', verification({ verdict: 'plutot_vrai', secondAvis: { verdict: 'plutot_vrai' }, candidat: ids[2]!, auteur: suivi.nom, fonction: suivi.fonction, citation: 'La ville compte trente gares.', interview: '2027-01-03-radio-relais', ...relu }));

/** Une personne très vérifiée : la liste s'affiche par vingt, sa fiche en montre cinq. */
for (let i = 0; i < 25; i++)
  ecrire(
    `verifications/2027-01-05/liste-${String(i).padStart(2, '0')}`,
    verification({ candidat: ids[11]!, auteur: `Camille ${PERSONNES[11]}`, citation: `La ville plante ${i + 100} arbres.`, prononce: { le: '2026-12-20', ou: 'Réunion publique' }, ...relu }),
  );
