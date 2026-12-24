import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { candidat, verification } from './exemples';

/** Le parcours complet : 5 propos proposés, 3 cochés, 3 publiés. */
const dossier = mkdtempSync(join(tmpdir(), 'relecture-'));
const contenu = join(dossier, 'contenu');
const jour = join(contenu, 'verifications/2027-01-05');
const noms = ['un', 'deux', 'trois', 'quatre', 'cinq'];
const coches = ['un', 'trois', 'cinq'];
const citation = (nom: string) => `Propos témoin numéro ${nom}.`;
const lancer = (script: string, env: Record<string, string>, ...args: string[]) =>
  execFileSync('node_modules/.bin/tsx', [script, ...args], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: 'pipe' });
const description = (coche: (nom: string) => boolean) =>
  ['## À relire', ...noms.map((n) => `- [${coche(n) ? 'x' : ' '}] **Vrai** « ${citation(n)} » <!-- relecture:verifications/2027-01-05/${n} -->`)].join('\n');
const pages = (base: string): string =>
  readdirSync(base, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => readFileSync(join(f.parentPath, f.name), 'utf8'))
    .join('\n');

beforeAll(() => {
  mkdirSync(jour, { recursive: true });
  mkdirSync(join(contenu, 'candidats'));
  writeFileSync(join(contenu, 'candidats/camille-exemple.yaml'), stringify(candidat()));
  for (const n of noms) writeFileSync(join(jour, `${n}.yaml`), stringify(verification({ citation: citation(n) })));
  // Fusionné par erreur sans figurer dans la liste à cocher.
  writeFileSync(join(jour, 'oubli.yaml'), stringify(verification({ citation: citation('oubli') })));
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));

describe('relecture de bout en bout', () => {
  it('refuse une pull request ouverte avec une case déjà cochée', () => {
    expect(() => lancer('scripts/appliquer-relecture.ts', { DESCRIPTION: description((n) => n === 'un') }, '--vierge')).toThrow();
    expect(lancer('scripts/appliquer-relecture.ts', { DESCRIPTION: description(() => false) }, '--vierge')).toContain('5 élément(s)');
  });

  it('valide les cases cochées et retire les autres', () => {
    const sortie = lancer('scripts/appliquer-relecture.ts', { CONTENU: contenu, DESCRIPTION: description((n) => coches.includes(n)), RELECTEUR: 'relectrice', DATE: '2027-01-06' });
    expect(sortie).toContain('Relu : 3. Retiré : 2.');
    expect(readdirSync(jour).sort()).toEqual(['cinq.yaml', 'oubli.yaml', 'trois.yaml', 'un.yaml']);
    expect(lancer('scripts/valider-contenu.ts', {}, contenu)).toContain('0 problème(s)');
  });

  const construire = (nom: string, env: Record<string, string>) => {
    const sortie = join(dossier, nom);
    execFileSync('node_modules/.bin/astro', ['build', '--config', 'tests/astro.config.essai.mjs'], {
      env: { ...process.env, CONTENU: contenu, SORTIE: sortie, CACHE: join(dossier, `cache-${nom}`), NODE_ENV: 'production', ASTRO_TELEMETRY_DISABLED: '1', ...env },
      stdio: 'pipe',
    });
    return sortie;
  };

  it('ne construit que les 3 propos relus, même si un oubli a été fusionné', () => {
    const site = pages(construire('site', { MONTRER_BROUILLONS: 'oui' }));
    const publies = [...noms, 'oubli'].filter((n) => site.includes(citation(n)));
    expect(publies.sort()).toEqual([...coches].sort());
    expect(site).not.toContain('data-bandeau');
  });

  it('montre le contenu non relu dans la préversion, avec un bandeau sur chaque page', () => {
    const sortie = construire('preversion', { PREVERSION: 'oui' });
    expect(pages(sortie)).toContain(citation('oubli'));
    const html = readdirSync(sortie, { recursive: true, withFileTypes: true }).filter((f) => f.name.endsWith('.html'));
    expect(html.length).toBeGreaterThan(5);
    for (const f of html) expect(readFileSync(join(f.parentPath, f.name), 'utf8'), f.name).toContain('Préversion privée');
  });
});
