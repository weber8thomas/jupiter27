/** Ramène deux textes à une forme comparable : espaces, apostrophes, guillemets et casse. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFKC')
    .replace(/\u00ad|\u200b/g, '')
    .replace(/[’‘ʼ]/g, "'")
    .replace(/[«»“”„"]/g, ' ')
    .replace(/[‐‑–—]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?])/g, '$1')
    .trim()
    .toLocaleLowerCase('fr');
}

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', thinsp: ' ', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bdquo: '„', ndash: '–', mdash: '—', hellip: '…', euro: '€', deg: '°', oelig: 'œ', aelig: 'æ' };
/** « &ocirc; » : une lettre, puis le nom de son accent. */
const ACCENTS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', cedil: '\u0327', tilde: '\u0303' };
function decoder(tout: string, nom: string): string {
  const [, lettre, accent] = /^([a-z])(acute|grave|circ|uml|cedil|tilde)$/.exec(nom.toLowerCase()) ?? [];
  return lettre && accent ? (lettre + ACCENTS[accent]).normalize('NFC') : (ENTITES[nom.toLowerCase()] ?? tout);
}

export function texteDeLaPage(html: string): string {
  return html
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Une balise de mise en forme ne coupe pas un mot ; les autres séparent.
    .replace(/<\/?(a|b|i|em|strong|span|mark|sup|sub|u|abbr)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, decoder);
}

/** Sans espaces : une lettrine (« E ntre 2017 ») ou une ligne coupée ne change pas les mots. */
const colle = (texte: string) => normaliser(texte).replace(/ /g, '');

/** Vrai si chaque morceau de la citation (séparés par « […] » ou par un mot ajouté entre crochets) se trouve dans la page, dans l'ordre. */
export function citationPresente(html: string, citation: string): boolean {
  const page = colle(texteDeLaPage(html));
  const morceaux = citation.split(/\[[^\]]*\]|\((?:…|\.\.\.)\)/).map(colle).filter(Boolean);
  if (!morceaux.length) return false;
  let depuis = 0;
  for (const morceau of morceaux) {
    const ou = page.indexOf(morceau, depuis);
    if (ou < 0) return false;
    depuis = ou + morceau.length;
  }
  return true;
}
