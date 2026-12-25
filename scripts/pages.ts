import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { prefixer, relativiserCss } from '../src/lib/exporter';
import { EDITION } from '../src/lib/site';

/** `pnpm pages` : copie le site construit vers `dist-pages/`, prêt pour GitHub Pages. */
const [depuis = 'dist', vers = 'dist-pages'] = process.argv.slice(2);
if (!EDITION.adresse) throw new Error('Il manque l’adresse publique dans src/lib/site.ts.');
rmSync(vers, { recursive: true, force: true });
cpSync(depuis, vers, { recursive: true });
rmSync(join(vers, '_headers'), { force: true });
let pages = 0;
for (const f of readdirSync(vers, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const chemin = join(f.parentPath, f.name);
  if (/\.(html|xml)$/.test(f.name)) {
    writeFileSync(chemin, prefixer(readFileSync(chemin, 'utf8'), EDITION.adresse));
    pages++;
  } else if (f.name.endsWith('.css')) writeFileSync(chemin, relativiserCss(readFileSync(chemin, 'utf8')));
}
console.log(`${pages} page(s) dans ${vers}/`);
