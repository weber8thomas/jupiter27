import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

/** Sert un dossier comme le fera l'hébergeur : /comparer renvoie comparer.html. */
const [dossier = 'dist', port = '4327'] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

createServer(async (requete, reponse) => {
  const chemin = normalize(decodeURIComponent(new URL(requete.url ?? '/', 'http://x').pathname));
  const fichier = chemin === '/' ? '/index.html' : extname(chemin) ? chemin : `${chemin}.html`;
  try {
    const corps = await readFile(join(dossier, fichier));
    reponse.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream' }).end(corps);
  } catch {
    const absente = await readFile(join(dossier, '404.html')).catch(() => 'Introuvable');
    reponse.writeHead(404, { 'content-type': TYPES['.html'] }).end(absente);
  }
}).listen(Number(port));
