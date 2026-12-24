import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { lireDossier } from '../src/lib/lire-dossier';
import { decouper } from '../src/lib/relecture';
import { candidat, verification } from './exemples';

/** Le parcours complet : 5 propos préparés, 3 acceptés par l'agent de contrôle, 3 publiés. */
const dossier = mkdtempSync(join(tmpdir(), 'relecture-'));
const contenu = join(dossier, 'contenu');
const depot = join(dossier, 'depot');
const jour = 'verifications/2027-01-05';
const noms = ['un', 'deux', 'trois', 'quatre', 'cinq'];
const valides = ['un', 'trois', 'cinq'];
const citation = (nom: string) => `Propos témoin numéro ${nom}.`;
const lancer = (script: string, ...args: string[]) => execFileSync('node_modules/.bin/tsx', [script, ...args], { encoding: 'utf8', stdio: 'pipe' });
const VALIDER = 'scripts/valider-brouillons.ts';
/** Un dossier d'avis : un seul agent, qui accepte la fiche et juge chaque propos. */
const juger = (choisir: (nom: string) => string | undefined) => {
  const avis = decouper(lireDossier(contenu).fichiers).flatMap((u) => {
    const choix = u.fichier.startsWith('candidats/') ? 'ok' : choisir(u.fichier.split('/').at(-1)!);
    return choix ? [{ cle: u.cle, choix, note: 'essai' }] : [];
  });
  const sortie = mkdtempSync(join(dossier, 'avis-'));
  writeFileSync(join(sortie, 'agent.json'), JSON.stringify(avis));
  return sortie;
};
const pages = (base: string): string =>
  readdirSync(base, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => readFileSync(join(f.parentPath, f.name), 'utf8'))
    .join('\n');

beforeAll(() => {
  mkdirSync(join(contenu, jour), { recursive: true });
  mkdirSync(join(contenu, 'candidats'));
  writeFileSync(join(contenu, 'candidats/camille-exemple.yaml'), stringify(candidat()));
  for (const n of noms) writeFileSync(join(contenu, jour, `${n}.yaml`), stringify(verification({ citation: citation(n) })));
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));

describe('relecture de bout en bout', () => {
  it('n’écrit dans le dépôt que les propos acceptés', () => {
    const sortie = lancer(VALIDER, contenu, juger((n) => (valides.includes(n) ? 'ok' : n === 'deux' ? 'corriger' : undefined)), depot);
    expect(sortie).toMatch(/deux .*: corriger, essai/);
    expect(sortie).toMatch(/quatre .*: aucun avis/);
    expect(readdirSync(join(depot, jour)).sort()).toEqual(['cinq.yaml', 'trois.yaml', 'un.yaml']);
    expect(readFileSync(join(depot, jour, 'un.yaml'), 'utf8')).toMatch(/statut: relu[\s\S]*par: agents IA/);
    expect(lancer('scripts/valider-contenu.ts', depot)).toContain('0 problème(s)');
  });

  it('s’arrête avant d’effacer un propos déjà en ligne', () => {
    expect(() => lancer(VALIDER, contenu, juger((n) => (n === 'un' ? 'ok' : undefined)), depot)).toThrow(/Rien n'a été écrit/);
    expect(readdirSync(join(depot, jour))).toHaveLength(3);
  });

  it('remplace un contenu en ligne écrit avant l’ajout d’un champ obligatoire', () => {
    const chemin = join(depot, jour, 'un.yaml');
    writeFileSync(chemin, readFileSync(chemin, 'utf8').replace(/^sujet: .*\n/m, ''));
    const avis = juger((n) => (valides.includes(n) ? 'ok' : undefined));
    expect(() => lancer(VALIDER, contenu, avis, depot)).toThrow(/Rien n'a été écrit/);
    lancer(VALIDER, contenu, avis, depot, '--retirer');
    expect(readFileSync(chemin, 'utf8')).toMatch(/^sujet: /m);
  });

  const construire = (nom: string, source: string, env: Record<string, string>) => {
    const sortie = join(dossier, nom);
    execFileSync('node_modules/.bin/astro', ['build', '--config', 'tests/astro.config.essai.mjs'], {
      env: { ...process.env, CONTENU: source, SORTIE: sortie, CACHE: join(dossier, `cache-${nom}`), NODE_ENV: 'production', ASTRO_TELEMETRY_DISABLED: '1', ...env },
      stdio: 'pipe',
    });
    return sortie;
  };

  it('ne construit que ce qui est contrôlé, même si les brouillons sont donnés par erreur', () => {
    const site = pages(construire('site', depot, { MONTRER_BROUILLONS: 'oui' }));
    expect(noms.filter((n) => site.includes(citation(n))).sort()).toEqual([...valides].sort());
    expect(site).not.toContain('data-bandeau');
    const erreur = pages(construire('erreur', contenu, { MONTRER_BROUILLONS: 'oui' }));
    expect(noms.filter((n) => erreur.includes(citation(n)))).toEqual([]);
  });

  it('montre les brouillons dans la préversion, avec un bandeau sur chaque page', () => {
    const sortie = construire('preversion', contenu, { PREVERSION: 'oui' });
    expect(noms.filter((n) => pages(sortie).includes(citation(n)))).toEqual(noms);
    const html = readdirSync(sortie, { recursive: true, withFileTypes: true }).filter((f) => f.name.endsWith('.html'));
    expect(html.length).toBeGreaterThan(5);
    for (const f of html) expect(readFileSync(join(f.parentPath, f.name), 'utf8'), f.name).toContain('Préversion privée');
  });
});
