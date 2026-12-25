import type { Extrait } from './schemas';

/** Coupe un passage en morceaux : du texte, ou des mots surlignés avec le rang de leur note. */
export function surligner({ passage, notes }: Pick<Extrait, 'passage' | 'notes'>): { texte: string; note?: number }[] {
  const morceaux: { texte: string; note?: number }[] = [];
  let fin = 0;
  notes.forEach(({ mots }, note) => {
    const debut = passage.indexOf(mots, fin);
    if (debut < 0) return;
    if (debut > fin) morceaux.push({ texte: passage.slice(fin, debut) });
    morceaux.push({ texte: mots, note });
    fin = debut + mots.length;
  });
  if (fin < passage.length) morceaux.push({ texte: passage.slice(fin) });
  return morceaux;
}
