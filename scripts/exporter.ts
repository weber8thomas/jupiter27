import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { relativiser, relativiserCss } from '../src/lib/exporter';

/** `pnpm apercu` : copie le site construit vers `preversion/`, avec des liens relatifs. */
const [depuis = 'dist', vers = 'preversion'] = process.argv.slice(2);
rmSync(vers, { recursive: true, force: true });
cpSync(depuis, vers, { recursive: true });
let pages = 0;
for (const f of readdirSync(vers, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const chemin = join(f.parentPath, f.name);
  if (f.name.endsWith('.html')) {
    const html = readFileSync(chemin, 'utf8');
    if (!html.includes('data-bandeau')) throw new Error(`${chemin} n'a pas le bandeau de préversion : lancer « pnpm apercu ».`);
    writeFileSync(chemin, relativiser(html, relative(vers, chemin).split(sep).join('/')));
    pages++;
  } else if (f.name.endsWith('.css')) writeFileSync(chemin, relativiserCss(readFileSync(chemin, 'utf8')));
  else if (/\.woff$|vietnamese/.test(f.name)) rmSync(chemin);
}
console.log(`${pages} page(s) dans ${vers}/`);
