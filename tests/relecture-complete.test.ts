import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { lireDossier } from '../src/lib/lire-dossier';
import { decouper } from '../src/lib/relecture';
import { candidat, verification } from './exemples';

/** Le parcours complet : 5 propos préparés, 3 validés sur la page de relecture, 3 publiés. */
const dossier = mkdtempSync(join(tmpdir(), 'relecture-'));
const contenu = join(dossier, 'contenu');
const depot = join(dossier, 'depot');
const jour = 'verifications/2027-01-05';
const noms = ['un', 'deux', 'trois', 'quatre', 'cinq'];
const valides = ['un', 'trois', 'cinq'];
const citation = (nom: string) => `Propos témoin numéro ${nom}.`;
const lancer = (script: string, ...args: string[]) => execFileSync('node_modules/.bin/tsx', [script, ...args], { encoding: 'utf8', stdio: 'pipe' });
const APPLIQUER = 'scripts/relecture/appliquer.ts';
/** Le fichier que la base de la page rend : un document par lot. */
const decider = (choisir: (nom: string) => string | undefined) => {
  const unites = decouper(lireDossier(contenu).fichiers);
  const data = Object.fromEntries(
    unites.flatMap((u) => {
      const choix = u.fichier.startsWith('candidats/') ? 'ok' : choisir(u.fichier.split('/').at(-1)!);
      return choix ? [[u.cle, { choix, le: '2027-01-06' }]] : [];
    }),
  );
  const fichier = join(dossier, 'decisions.json');
  writeFileSync(fichier, JSON.stringify([{ id: 'relecteur', data: { nom: 'Relectrice' } }, { id: 'lot', data }]));
  return fichier;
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
  it('n’écrit dans le dépôt que les propos validés', () => {
    const decisions = decider((n) => (valides.includes(n) ? 'ok' : n === 'deux' ? 'corriger' : undefined));
    const sortie = lancer(APPLIQUER, contenu, decisions, depot);
    expect(sortie).toContain('1 à corriger');
    expect(sortie).toContain('1 à relire');
    expect(readdirSync(join(depot, jour)).sort()).toEqual(['cinq.yaml', 'trois.yaml', 'un.yaml']);
    expect(readFileSync(join(depot, jour, 'un.yaml'), 'utf8')).toMatch(/statut: relu[\s\S]*par: Relectrice/);
    expect(lancer('scripts/valider-contenu.ts', depot)).toContain('0 problème(s)');
  });

  it('s’arrête avant d’effacer un propos déjà en ligne', () => {
    const decisions = decider((n) => (n === 'un' ? 'ok' : undefined));
    expect(() => lancer(APPLIQUER, contenu, decisions, depot)).toThrow(/Rien n'a été écrit/);
    expect(readdirSync(join(depot, jour))).toHaveLength(3);
  });

  const construire = (nom: string, source: string, env: Record<string, string>) => {
    const sortie = join(dossier, nom);
    execFileSync('node_modules/.bin/astro', ['build', '--config', 'tests/astro.config.essai.mjs'], {
      env: { ...process.env, CONTENU: source, SORTIE: sortie, CACHE: join(dossier, `cache-${nom}`), NODE_ENV: 'production', ASTRO_TELEMETRY_DISABLED: '1', ...env },
      stdio: 'pipe',
    });
    return sortie;
  };

  it('ne construit que ce qui est relu, même si le contenu privé est donné par erreur', () => {
    const site = pages(construire('site', depot, { MONTRER_BROUILLONS: 'oui' }));
    expect(noms.filter((n) => site.includes(citation(n))).sort()).toEqual([...valides].sort());
    expect(site).not.toContain('data-bandeau');
    const erreur = pages(construire('erreur', contenu, { MONTRER_BROUILLONS: 'oui' }));
    expect(noms.filter((n) => erreur.includes(citation(n)))).toEqual([]);
  });

  it('montre le contenu non relu dans la préversion, avec un bandeau sur chaque page', () => {
    const sortie = construire('preversion', contenu, { PREVERSION: 'oui' });
    expect(noms.filter((n) => pages(sortie).includes(citation(n)))).toEqual(noms);
    const html = readdirSync(sortie, { recursive: true, withFileTypes: true }).filter((f) => f.name.endsWith('.html'));
    expect(html.length).toBeGreaterThan(5);
    for (const f of html) expect(readFileSync(join(f.parentPath, f.name), 'utf8'), f.name).toContain('Préversion privée');
  });
});
