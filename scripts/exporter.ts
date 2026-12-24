import { cpSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { relativiser, relativiserCss } from '../src/lib/exporter';

/**
 * `pnpm apercu` : copie le site construit vers `preversion/`, avec des liens relatifs, et
 * l'enveloppe dans une page d'entrée (`scripts/apercu/`) pour la visionneuse privée.
 */
const [depuis = 'dist', vers = 'preversion'] = process.argv.slice(2);
rmSync(vers, { recursive: true, force: true });
cpSync(depuis, vers, { recursive: true });
// Réglages d'hébergeur et de moteur de recherche : sans objet dans une page privée.
for (const f of ['_headers', 'robots.txt', 'plan-du-site.xml', 'partage.png', 'icone.png', '404.html']) rmSync(join(vers, f), { force: true });
renameSync(join(vers, 'index.html'), join(vers, 'accueil.html'));

const pages: [nom: string, page: string][] = [];
for (const f of readdirSync(vers, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const chemin = join(f.parentPath, f.name);
  const page = relative(vers, chemin).split(sep).join('/');
  if (f.name.endsWith('.html')) {
    const html = readFileSync(chemin, 'utf8');
    if (!html.includes('data-bandeau')) throw new Error(`${page} n'a pas le bandeau de préversion : lancer « pnpm apercu ».`);
    writeFileSync(chemin, relativiser(html, page));
    pages.push([page.slice(0, -5).replaceAll('/', '-'), page]);
  } else if (f.name.endsWith('.css')) writeFileSync(chemin, relativiserCss(readFileSync(chemin, 'utf8')));
  else if (/\.woff$|vietnamese/.test(f.name)) rmSync(chemin);
}
if (new Set(pages.map(([nom]) => nom)).size !== pages.length) throw new Error('Deux pages ont le même nom court.');
cpSync('scripts/apercu/page.js', join(vers, 'apercu.js'));
writeFileSync(join(vers, 'index.html'), readFileSync('scripts/apercu/cadre.html', 'utf8').replace('/*PAGES*/', JSON.stringify(pages.sort())));
console.log(`${pages.length} page(s) dans ${vers}/`);
