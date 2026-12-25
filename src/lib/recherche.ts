/** Une fiche du site, prête à être cherchée dans le navigateur. */
export interface Fiche {
  /** Phrase vérifiée, ou réponse d'un programme. */
  type: 'phrase' | 'programme';
  href: string;
  /** Qui a dit la phrase, ou à qui est la réponse. */
  qui: string;
  titre: string;
  texte: string;
  /** Texte cherché mais pas montré dans la liste. */
  plus: string;
  verdict?: string;
  quand?: string;
}

export const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Les petits mots et ceux qui servent à poser la question : ils ne disent rien du sujet. */
const VIDES = new Set(
  'a ai as au aux avait avec avoir ca ce cela ces cet cette ceci c comme comment combien d dans de des dire dit doit donc du elle elles en est et etait etre eu fait faut faux il ils info information j je l la le les leur leurs lui m ma mais me meme moi mon n ne nos notre nous on ont ou par pas plus pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sans se sera ses si son sont sur t te tous tout toute tres tu un une verifier veut vous vrai y'.split(' '),
);

/** Les mots d'une question, sans accent ni pluriel. « 1 000 » reste un seul nombre. */
export const motsUtiles = (t: string) => [
  ...new Set(
    simple(t)
      .replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, '$1')
      .replace(/(\d)[.,](?=\d)/g, '$1,')
      .split(/[^a-z0-9,]+/)
      .map((m) => m.replace(/^,+|,+$/g, ''))
      .filter((m) => m && !VIDES.has(m))
      .map((m) => (m.length > 4 ? m.replace(/(?:aux|[sx])$/, (f) => (f === 'aux' ? 'a' : '')) : m)),
  ),
];

/** Les mots passe-partout disent ce qui arrive au sujet, pas quel est le sujet. Ils départagent, sans jamais suffire. */
const VAGUE = /^(?:augment|baiss|hauss|cout|record|nombre|nombreu|chiffre|taux|part|an$|annee|mois|jour|million|milliard|euro|pourcent|france|francai|pays|europe$|monde|sous$|fois|premier|dernier|jamai|doubl|recul|progress|grand|gros|mieux|pire|chaque|propos)/;

/** Un mot en trouve un autre s'il en est le début : « retraite » trouve « retraités ». Un nombre doit être le même. */
const trouve = (cherche: string, mots: string[]) => mots.some((m) => (/^\d/.test(cherche) || cherche.length < 4 ? m === cherche : m.startsWith(cherche) || (cherche.length > 6 && m.length > 6 && m.slice(0, 7) === cherche.slice(0, 7))));

export function preparer(fiches: Fiche[]) {
  return fiches.map((fiche) => ({ fiche, fort: motsUtiles(`${fiche.qui} ${fiche.titre} ${fiche.texte}`), faible: motsUtiles(fiche.plus) }));
}

/**
 * Les fiches les plus proches d'une question. Un mot rare compte plus qu'un mot courant, et une fiche
 * doit porter au moins la moitié du poids de la question : mieux vaut ne rien montrer qu'un hors-sujet.
 */
export function chercher(question: string, prets: ReturnType<typeof preparer>): Fiche[] {
  const mots = motsUtiles(question);
  if (!mots.length || !prets.length) return [];
  const vus = prets.map((p) => mots.map((m) => (trouve(m, p.fort) ? 1 : trouve(m, p.faible) ? 0.6 : 0)));
  const poids = mots.map((m, i) => (/^\d/.test(m) ? 0.4 : VAGUE.test(m) ? 0.15 : 1) * Math.log(1 + prets.length / (1 + vus.filter((v) => v[i]).length)));
  const total = poids.reduce((a, b) => a + b, 0);
  return prets
    .map(({ fiche }, n) => ({ fiche, n, note: vus[n]!.reduce<number>((s, v, i) => s + v * poids[i]!, 0) / total }))
    .filter((r) => r.note >= 0.5)
    .sort((a, b) => b.note - a.note || a.n - b.n)
    .map((r) => r.fiche);
}
