/** Typographie française : apostrophe courbe, et espaces insécables pour qu'un signe ou une unité ne passe jamais seul à la ligne. */
export const typo = (texte: string) =>
  texte
    .replace(/(?<=\p{L})'(?=[\p{L}\d«])/gu, '’')
    .replace(/« ?/g, '«\u00a0')
    .replace(/ ?»/g, '\u00a0»')
    .replace(/ ([?!;:%€])/g, '\u00a0$1')
    .replace(/(\d) (\d{3})(?!\d)/g, '$1\u00a0$2')
    .replace(/(\d) (milliards?|millions?|euros|ans|mois|heures|points?)(?!\p{L})/gu, '$1\u00a0$2')
    .replace(/(?<!\d)(\d{1,2}(?:er)?) (?=(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?!\p{L}))/gu, '$1\u00a0');

/** Pour un grand titre : « doit-on » reste sur la même ligne. À part de `typo`, car le signe invisible gênerait la recherche. */
export const soude = (texte: string) => texte.replace(/(?<=\p{L}-)(?=(?:je|tu|ils?|elles?|on|nous|vous|ce)(?!\p{L})|t-(?:il|elle|on))/gu, '\u2060');

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options });
  return (jour: string) => typo(f.format(new Date(`${jour}T00:00:00Z`)).replace(/^1 /, '1er '));
};
export const dateLongue = format({ day: 'numeric', month: 'long', year: 'numeric' });
export const dateCourte = format({ day: 'numeric', month: 'long' });

/** « d’Édouard », « de Marine ». */
export const de = (nom: string) => (/^[aeiouyéèêëàâîïôûœ]/i.test(nom) ? `d’${nom}` : `de ${nom}`);

/** Donne à `.nom-ligne` la longueur du texte, pour calculer la taille qui tient sur une ligne. `place` : la longueur du plus long de la liste, pour que tous aient la même taille. */
export const tientSur = (texte: string, place = 0) => `--lettres:${Math.max(texte.length, place)}`;

export const nombre = (n: number) => n.toLocaleString('fr-FR');
export const pluriel = (n: number, mot: string) => `${nombre(n)} ${mot}${n > 1 ? 's' : ''}`;
