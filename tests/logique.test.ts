import { identifiant } from '../src/lib/suivis';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compteARebours, ECHEANCES, enReserve, joursAvantVote } from '../src/lib/calendrier';
import { citationPresente } from '../src/lib/citations';
import { BLOCS, parts, position, rayonPoint } from '../src/lib/echiquier';
import { accord, ecrireEtat, lireEtat } from '../src/lib/etat-comparer';
import { bilan } from '../src/lib/bilan';
import { surligner } from '../src/lib/extraits';
import { prefixer, relativiser, relativiserCss } from '../src/lib/exporter';
import { versSite } from '../src/lib/liens';
import { permis } from '../src/lib/robots';
import { de, typo } from '../src/lib/texte';
import { equilibre, ordreVerifications } from '../src/lib/equite';
import { entreesPubliees, montrerBrouillons, publiable } from '../src/lib/publication';
import { chercher, type Fiche, preparer } from '../src/lib/recherche';
import { faceAFace } from '../src/lib/accueil';
import type { Fichier } from '../src/lib/lire-dossier';
import { appliquer, type Avis, decouper, lireAvis, nonRelus, SIGNATURE } from '../src/lib/relecture';
import { LISTES_FICHE } from '../src/lib/schemas';
import { EDITION, manques } from '../src/lib/site';

describe('recherche', () => {
  const f = (titre: string, texte: string, plus = ''): Fiche => ({ type: 'phrase', href: '/x', qui: 'Camille Exemple', titre, texte, plus });
  const prets = preparer([f('Ponts', 'La ville compte 1\u00a0200 ponts.'), f('Retraités', 'Les retraités sont plus nombreux.', 'pension'), f('Arbres', 'La ville plante des arbres.')]);
  const titres = (q: string) => chercher(q, prets).map((x) => x.titre);
  it('ignore les accents, les pluriels et les mots de question', () => {
    expect(titres('Est-ce vrai que la retraite augmente ?')).toEqual(['Retraités']);
    expect(titres('ARBRE')).toEqual(['Arbres']);
  });
  it('lit un nombre écrit avec une espace et ne le confond pas avec un autre', () => {
    expect(titres('1200 ponts')).toEqual(['Ponts']);
    expect(titres('120')).toEqual([]);
  });
  it('préfère ne rien montrer plutôt qu’un hors-sujet', () => {
    expect(titres('zeppelin')).toEqual([]);
    // « nombre » est dans une fiche, mais ce n'est pas le sujet.
    expect(titres('nombre de zeppelins')).toEqual([]);
    expect(titres('est-ce que')).toEqual([]);
  });
});

describe('bilan et extraits', () => {
  it('ne donne un pourcentage qu’à partir de cinq phrases tranchées', () => {
    expect(bilan(['vrai', 'faux', 'vrai', 'inverifiable', 'vrai']).part).toBeUndefined();
    expect(bilan(['vrai', 'faux', 'plutot_vrai', 'inverifiable', 'vrai', 'trompeur'])).toMatchObject({ total: 6, tranchees: 5, exactes: 3, part: 60 });
  });
  it('coupe le passage aux mots surlignés, sans rien perdre', () => {
    const e = { passage: 'Il y a douze ponts et douze quais.', notes: [{ mots: 'douze', texte: 'a', sources: [] }, { mots: 'douze quais', texte: 'b', sources: [] }] };
    expect(surligner(e).map((m) => m.texte).join('')).toBe(e.passage);
    expect(surligner(e).filter((m) => m.note !== undefined)).toEqual([{ texte: 'douze', note: 0 }, { texte: 'douze quais', note: 1 }]);
  });
});

describe('publication', () => {
  const relu = { statut: 'relu', relecture: { par: 'x', le: '2027-01-05' } };
  it('retire les éléments non relus à tous les niveaux', () => {
    const fiche = { ...relu, nom: 'Exemple', affaires: [{ ...relu, titre: 'a' }, { statut: 'a_relire', titre: 'b' }], bloc: { liste: [{ statut: 'brouillon' }] } };
    expect(publiable(fiche)).toEqual({ ...relu, nom: 'Exemple', affaires: [{ ...relu, titre: 'a' }], bloc: { liste: [] } });
  });
  it('retire une entrée entière quand elle n’est pas relue', () => {
    expect(entreesPubliees([{ id: 'a', data: relu }, { id: 'b', data: { statut: 'a_relire' } }]).map((e) => e.id)).toEqual(['a']);
  });
  it('garde les nombres, les textes et les valeurs fausses', () => {
    expect(publiable({ a: 0, b: '', c: false, d: null })).toEqual({ a: 0, b: '', c: false, d: null });
  });
  it('ne montre jamais les brouillons en production', () => {
    expect(montrerBrouillons({ DEV: false, MONTRER_BROUILLONS: 'oui' })).toBe(false);
    expect(montrerBrouillons({ DEV: true })).toBe(false);
    expect(montrerBrouillons({ DEV: true, MONTRER_BROUILLONS: 'oui' })).toBe(true);
    expect(montrerBrouillons({ DEV: 'true', MONTRER_BROUILLONS: 'oui' })).toBe(false);
    expect(montrerBrouillons({ DEV: false, PREVERSION: 'oui' })).toBe(true);
  });
});

describe('relecture', () => {
  const fichier = (collection: Fichier['collection'], id: string, donnees: unknown): Fichier => ({ collection, id, donnees });
  const theme = fichier('themes', 'sante', { nom: 'Santé', statut: 'a_relire' });
  const personne = fichier('candidats', 'a', { nom: 'A', statut: 'a_relire', votes: [{ titre: 'v1', statut: 'a_relire' }, { titre: 'v2', statut: 'a_relire' }], affaires: [{ titre: 'x', statut: 'a_relire' }] });
  const reponses = fichier('positions', 'sante/soins', { theme: 'sante', point: 'soins', cases: [{ candidat: 'a', resume: 'oui', statut: 'a_relire' }, { candidat: 'b', resume: 'non', statut: 'a_relire' }] });
  const tout = [theme, personne, reponses];
  const cles = decouper(tout);
  const cle = (dans: string) => cles.find((u) => JSON.stringify(u.donnees).includes(dans))!.cle;
  const avis = (...choix: [string, Avis['choix']][]) => JSON.stringify(choix.map(([cle, choix]) => ({ cle, choix, note: 'essai' })));
  const dire = (...textes: string[]) => lireAvis(textes.map((texte, i) => ({ nom: `agent-${i}`, texte })));
  const relu = { statut: 'relu', relecture: { par: SIGNATURE, le: '2027-01-06' } };
  const ok = (...noms: string[]) => avis(...noms.map((n): [string, 'ok'] => [cle(n), 'ok']));

  it('découpe le contenu en éléments qui se relisent un par un', () => {
    expect(cles.map((u) => u.liste ?? u.fichier)).toEqual(['themes/sante', 'candidats/a', 'votes', 'votes', 'affaires', 'positions/sante/soins', 'positions/sante/soins']);
    expect(cles[1]!.donnees).toEqual({ nom: 'A' });
  });
  it('fait perdre sa validation à un texte modifié, mais pas à un simple changement d’ordre ou de suivi', () => {
    const [change] = decouper([fichier('themes', 'sante', { nom: 'Santé publique', statut: 'a_relire' })]);
    const [suivi] = decouper([fichier('themes', 'sante', { statut: 'relu', relecture: { par: 'x', le: '2027-01-06' }, nom: 'Santé' })]);
    expect(change!.cle).not.toBe(cles[0]!.cle);
    expect(suivi!.cle).toBe(cles[0]!.cle);
  });
  it('ne laisse passer que ce qui est accepté, et signale les rubriques incomplètes', () => {
    const r = appliquer(tout, dire(avis([cle('Santé'), 'ok'], [cle('"A"'), 'ok'], [cle('v1'), 'ok'], [cle('v2'), 'corriger'], [cle('oui'), 'ok'], [cle('non'), 'retirer']), ok('"x"')), '2027-01-06');
    expect(r.fichiers.map((f) => f.donnees)).toEqual([
      { nom: 'Santé', ...relu },
      { nom: 'A', ...relu, ...Object.fromEntries(LISTES_FICHE.map((l) => [l, []])), votes: [{ titre: 'v1', ...relu }], incomplet: ['votes'] },
      { theme: 'sante', point: 'soins', cases: [{ candidat: 'a', resume: 'oui', ...relu }] },
    ]);
    expect(nonRelus(r.fichiers)).toEqual([]);
    expect(nonRelus(tout)).toContain('candidats/a.votes.0');
  });
  it('demande deux agents d’accord pour une affaire judiciaire, et une seule objection suffit à l’écarter', () => {
    const affaires = (...a: string[]) => (appliquer(tout, dire(...a), '2027-01-06').fichiers[0]!.donnees as { affaires: unknown[] }).affaires.length;
    expect(affaires(ok('"A"', '"x"'))).toBe(0);
    expect(affaires(ok('"A"', '"x"'), ok('"x"'))).toBe(1);
    expect(affaires(ok('"A"', '"x"'), ok('"x"'), avis([cle('"x"'), 'corriger']))).toBe(0);
    expect(() => dire(ok('"x"', '"x"'))).toThrow(/deux avis/);
  });
  it('demande aussi deux accords pour une polémique, sans signaler celle qui est écartée', () => {
    const fiche = fichier('candidats', 'a', { nom: 'A', statut: 'a_relire', polemiques: [{ titre: 'p', statut: 'a_relire' }], conflits: [{ titre: 'c', statut: 'a_relire' }] });
    const [base, , p] = [...decouper([fiche])].sort((x, y) => (x.liste ?? '').localeCompare(y.liste ?? ''));
    const un = avis([base!.cle, 'ok'], [p!.cle, 'ok']);
    const sortie = (...a: string[]) => appliquer([fiche], dire(...a), '2027-01-06').fichiers[0]!.donnees as { polemiques: unknown[]; incomplet?: string[] };
    expect(sortie(un).polemiques).toHaveLength(0);
    expect(sortie(un).incomplet).toEqual(['conflits']);
    expect(sortie(un, avis([p!.cle, 'ok'])).polemiques).toHaveLength(1);
  });
  it('retient une réponse acceptée tant que sa question ou sa fiche ne l’est pas', () => {
    const r = appliquer(tout, dire(ok('Santé', 'oui')), '2027-01-06');
    expect(r.fichiers.map((f) => f.collection)).toEqual(['themes']);
    expect(r.retenus).toEqual([{ fichier: 'positions/sante/soins', attend: 'candidats/a' }]);
  });
  it('garde un texte déjà en ligne, mais pas s’il a changé en restant marqué « relu »', () => {
    const enLigne = fichier('themes', 'sante', { nom: 'Santé', ...relu });
    const change = fichier('themes', 'sante', { nom: 'Santé publique', ...relu });
    const connus = new Set(decouper([enLigne]).map((u) => u.cle));
    expect(appliquer([enLigne], new Map(), '2027-02-01', connus).fichiers).toEqual([enLigne]);
    expect(appliquer([change], new Map(), '2027-02-01', connus).fichiers).toEqual([]);
  });
  it('refuse un avis mal formé', () => {
    for (const faux of ['{}', '[{"cle":"abc","choix":"ok"}]', `[{"cle":"${cles[0]!.cle}","choix":"relu"}]`, '["ok"]']) expect(() => dire(faux)).toThrow(/illisible|liste/);
  });
});

describe('accueil', () => {
  it('propose chacun aussi souvent que les autres, et jamais deux fois la même personne', () => {
    const noms = Array.from({ length: 12 }, (_, i) => i);
    const vus = noms.flatMap((jour) => faceAFace(noms, 20_000 + jour)!);
    expect(noms.map((n) => vus.filter((v) => v === n).length)).toEqual(noms.map(() => 2));
    for (const jour of noms) expect(new Set(faceAFace(noms, jour)).size).toBe(2);
    expect(faceAFace(['seul'], 1)).toBeUndefined();
  });
});

describe('citations', () => {
  const page = '<p>Elle a dit&nbsp;: «&nbsp;La ville <em>compte</em> douze&#32;ponts, c’est un fait. On en construira d&#x27;autres.&nbsp;»</p><script>var x="cent ponts"</script>';
  it('retrouve la citation malgré la typographie et les balises', () => {
    expect(citationPresente(page, "La ville compte douze ponts, c'est un fait.")).toBe(true);
    expect(citationPresente(page, 'La ville compte […] On en construira d’autres.')).toBe(true);
    expect(citationPresente(page, '[Lyon] compte douze ponts')).toBe(true);
    expect(citationPresente(page, '[Lyon] compte treize ponts')).toBe(false);
  });
  it('lit les lettres accentuées écrites en code HTML', () => {
    expect(citationPresente('<p>Un imp&ocirc;t sur le co&ucirc;t du c&oelig;ur, &Agrave; No&euml;l&hellip;</p>', 'Un impôt sur le coût du cœur, à Noël…')).toBe(true);
  });
  it('lit une phrase qui commence par une lettrine', () => {
    expect(citationPresente('E\n\nntre 2017 et 2027, la ville a grandi.', 'Entre 2017 et 2027, la ville a grandi.')).toBe(true);
  });
  it('refuse un mot changé, un ordre inversé, un texte de script ou une citation vide', () => {
    expect(citationPresente(page, 'La ville compte treize ponts')).toBe(false);
    expect(citationPresente(page, 'On en construira […] La ville')).toBe(false);
    expect(citationPresente(page, 'cent ponts')).toBe(false);
    expect(citationPresente(page, '[…]')).toBe(false);
  });
});

describe('calendrier', () => {
  it('compte les jours à l’heure de Paris', () => {
    expect(joursAvantVote(new Date('2026-12-24T12:00:00Z'))).toEqual({ tour: 1, jours: 108 });
    expect(joursAvantVote(new Date('2027-04-10T22:30:00Z'))).toEqual({ tour: 1, jours: 0 });
    expect(joursAvantVote(new Date('2027-04-12T08:00:00Z'))).toEqual({ tour: 2, jours: 13 });
    expect(joursAvantVote(new Date('2027-04-26T08:00:00Z'))).toBeNull();
  });
  it('écrit le compte à rebours, y compris la veille, le jour même et après', () => {
    expect(compteARebours(new Date('2027-01-05T12:00:00Z'))).toBe('Premier tour dans 96 jours');
    expect(compteARebours(new Date('2027-04-10T12:00:00Z'))).toBe('Premier tour demain');
    expect(compteARebours(new Date('2027-04-25T08:00:00Z'))).toBe('Second tour aujourd’hui');
    expect(compteARebours(new Date('2027-04-26T08:00:00Z'))).toBeNull();
  });
  it('déduit les échéances du premier tour', () => {
    expect(ECHEANCES.map((e) => e.date)).toEqual(['2027-03-05', '2027-03-19', '2027-03-29', '2027-04-11', '2027-04-25']);
  });
  it('bloque les nouveautés de vendredi minuit à dimanche 20 h', () => {
    expect(enReserve(new Date('2027-04-09T21:59:00Z'))).toBe(false);
    expect(enReserve(new Date('2027-04-09T22:00:00Z'))).toBe(true);
    expect(enReserve(new Date('2027-04-11T17:59:00Z'))).toBe(true);
    expect(enReserve(new Date('2027-04-11T18:00:00Z'))).toBe(false);
  });
});

describe('équité', () => {
  const v = (candidat: string, n: number, date = '2027-01-10') => Array.from({ length: n }, () => ({ candidat, date }));
  it('signale un écart, seulement quand il y a assez de données', () => {
    expect(equilibre([...v('a', 9), ...v('b', 2), ...v('c', 1)], ['a', 'b', 'c'], '2027-01-10').map((e) => e.signal)).toEqual(['trop', 'ok', 'trop_peu']);
    expect(equilibre(v('a', 3), ['a', 'b', 'c'], '2027-01-10').every((e) => e.signal === 'ok')).toBe(true);
  });
  it('ne compte que les 14 derniers jours', () => {
    expect(equilibre([...v('a', 1, '2026-12-27'), ...v('a', 1, '2026-12-28')], ['a'], '2027-01-10')[0]!.nombre).toBe(1);
  });
  it('met à la une le propos le plus récent, sans regarder l’ordre alphabétique', () => {
    const f = (id: string, date: string, dit: string) => ({ id, date, dit });
    const liste = [f('a', '2027-01-10', '2027-01-07'), f('z', '2027-01-10', '2027-01-09'), f('b', '2027-01-09', '2027-01-09')];
    expect(liste.sort(ordreVerifications).map((x) => x.id)).toEqual(['z', 'a', 'b']);
  });
});

describe('échiquier', () => {
  it('place chaque bloc au milieu d’une zone égale, sans départager personne à l’intérieur', () => {
    expect(BLOCS.map(position)).toEqual([1, 3, 5, 7, 9]);
  });
  it('mélange les deux encres selon la place et borne les valeurs', () => {
    expect(parts(0)).toEqual({ rouge: 1, bleu: 0 });
    expect(parts(5)).toEqual({ rouge: 0.5, bleu: 0.5 });
    expect(parts(12)).toEqual(parts(10));
    expect(parts(-3)).toEqual(parts(0));
  });
  it('traite la gauche et la droite en miroir', () => {
    for (const p of [0, 1.5, 3, 4.5]) expect(parts(p).rouge).toBeCloseTo(parts(10 - p).bleu, 10);
  });
  it('donne des points plus gros quand la part augmente, jusqu’à l’aplat', () => {
    const rayons = [0.1, 0.3, 0.5, 0.7, 0.9, 1].map((p) => rayonPoint(p, 6));
    expect(rayons).toEqual([...rayons].sort((a, b) => a - b));
    expect(new Set(rayons).size).toBe(6);
    expect(rayons.at(-1)!).toBeGreaterThan(3);
  });
  it('ne donne jamais à un verdict l’encre d’un camp', () => {
    expect(readFileSync('src/components/Verdict.astro', 'utf8')).not.toMatch(/rouge|bleu|text-encre|#[0-9a-f]{3}/i);
  });
});

describe('état de la page Comparer', () => {
  const reperes = { themes: [{ id: 'sante', points: [{ id: 'a' }, { id: 'b' }] }, { id: 'impots-dette', points: [{ id: 'c' }] }], candidats: ['un', 'deux', 'trois', 'quatre', 'cinq'].map((id) => ({ id })) };
  it('fait l’aller-retour avec l’adresse', () => {
    for (const ancre of ['#impots-dette--un--deux', '#impots-dette--un--deux--ecarts', '#sante--point--b']) expect(ecrireEtat(lireEtat(ancre, reperes))).toBe(ancre);
  });
  it('ignore ce qu’il ne connaît pas, les doublons et le cinquième nom', () => {
    expect(lireEtat('#sante--un--un--inconnu--deux--trois--quatre--cinq', reperes).choix).toEqual(['un', 'deux', 'trois', 'quatre']);
    expect(lireEtat('#<script>--x', reperes)).toEqual({ theme: 'sante', point: 'a', choix: [], vue: 'tous', ecarts: false });
  });
  it('reprend le carnet quand l’adresse ne dit rien', () => {
    expect(lireEtat('', reperes, ['deux', 'un'])).toMatchObject({ choix: ['deux', 'un'], vue: 'cote' });
  });
  it('ne parle d’accord que si tout le monde a répondu', () => {
    expect([accord(['x', 'x']), accord(['x', 'y', undefined]), accord(['x', undefined]), accord([undefined, undefined])]).toEqual(['proches', 'differentes', 'incomplet', 'incomplet']);
  });
});

describe('préversion', () => {
  it('rend les liens relatifs depuis n’importe quel dossier', () => {
    const page = '<html data-racine="/" data-ext=""><a href="/">x</a><a href="/themes/sante#a">x</a><a href="https://a.example/b">x</a><img src="/portraits/un.webp"><i component-url="/fichiers/c.js"></i>';
    expect(relativiser(page, 'candidats/un.html')).toBe('<html data-racine="../" data-ext=".html" data-video="lien"><a href="../accueil.html">x</a><a href="../themes/sante.html#a">x</a><a href="https://a.example/b">x</a><img src="../portraits/un.webp"><i component-url="../fichiers/c.js"></i>');
    expect(relativiser(page, 'comparer.html')).toContain('data-racine="" data-ext=".html"');
    expect(relativiser(page, 'comparer.html')).toContain('component-url="./fichiers/c.js"');
  });
  it('prépare un site servi dans un sous-dossier, chaque adresse nommant son fichier', () => {
    const p = (t: string) => prefixer(t, 'https://a.example/site');
    expect(p('<html data-racine="/" data-ext="">')).toBe('<html data-racine="/site/" data-ext=".html">');
    expect(p('<a href="/">')).toBe('<a href="/site/">');
    expect(p('<a href="/themes/sante#a">')).toBe('<a href="/site/themes/sante.html#a">');
    expect(p('<img src="/portraits/un.webp">')).toBe('<img src="/site/portraits/un.webp">');
    expect(p('<link href="https://a.example/site/candidats"><a href="https://b.example/c">')).toBe('<link href="https://a.example/site/candidats.html"><a href="https://b.example/c">');
    expect(p('<loc>https://a.example/site/</loc><loc>https://a.example/site/themes</loc>')).toBe('<loc>https://a.example/site/</loc><loc>https://a.example/site/themes.html</loc>');
  });
  it('trouve les polices à côté de la feuille de style', () => {
    expect(relativiserCss('src:url(/fichiers/a.woff2)')).toBe('src:url(./a.woff2)');
  });
});

describe('typographie', () => {
  it('garde ensemble le jour et le mois', () => {
    expect(typo('Le 26 mars 2025, puis le 1er mai')).toBe('Le 26\u00a0mars 2025, puis le 1er\u00a0mai');
    expect(typo('en 2026 mai arrive')).toBe('en 2026 mai arrive');
  });

  it('garde un signe ou une unité avec son mot', () => {
    expect(typo('« Oui » : 20 % et 1 200 euros ?')).toBe('«\u00a0Oui\u00a0»\u00a0: 20\u00a0% et 1\u00a0200\u00a0euros\u00a0?');
  });
});

describe('liens vers les interviews', () => {
  it('dit si le lien mène au média de l’interview ou à un autre site', () => {
    expect(versSite('https://lcp.fr/a', 'LCP - Assemblée nationale')).toBe('Ouvrir sur LCP');
    expect(versSite('https://fr.hespress.com/a', 'LCI')).toBe('Compte rendu sur Hespress');
    expect(versSite('https://www.youtube.com/watch?v=x', 'CNews')).toBe('Ouvrir sur YouTube');
    expect(versSite('https://www.lefigaro.fr/a', 'Le Figaro')).toBe('Ouvrir sur Le Figaro');
    expect(versSite('https://www.exemple.fr/a', 'Le Figaro')).toBe('Compte rendu sur exemple.fr');
  });
  it('écrit « d’ » devant une voyelle', () => {
    expect([de('Édouard'), de('Marine')]).toEqual(['d’Édouard', 'de Marine']);
  });
});

describe('ouverture du site', () => {
  it('demande une adresse et un contact, seulement le jour où le site ouvre', () => {
    expect(manques({ ouvert: false })).toEqual([]);
    expect(manques({ ouvert: true })).toHaveLength(2);
    expect(manques({ ouvert: true, adresse: 'https://exemple.fr/', contact: 'mailto:a@exemple.fr' })).toHaveLength(1);
    expect(manques({ ouvert: true, adresse: 'https://exemple.fr', contact: 'mailto:a@exemple.fr' })).toEqual([]);
    expect(manques({ ouvert: true, adresse: 'https://exemple.fr/site', contact: 'mailto:a@exemple.fr' })).toEqual([]);
    expect(manques(EDITION)).toEqual([]);
  });
});

describe('portraits des figures suivies', () => {
  it('nomme le fichier d’après la personne', () => {
    expect(identifiant('Étienne Blanc')).toBe('etienne-blanc');
    expect(identifiant('François-Xavier Bellamy')).toBe('francois-xavier-bellamy');
  });
});

describe('règles des sites pour les robots', () => {
  it('suit la règle générale quand le site ne nous nomme pas', () => {
    const r = 'User-agent: *\nDisallow: /recherche*\nDisallow: /*.pdf$\n\nUser-agent: AutreRobot\nDisallow: /';
    expect(permis(r, '/politique/')).toBe(true);
    expect(permis(r, '/recherche?q=x')).toBe(false);
    expect([permis(r, '/a.pdf'), permis(r, '/a.pdf?x')]).toEqual([false, true]);
    expect(permis('', '/x')).toBe(true);
  });
  it('s’arrête dès qu’un de nos noms est refusé, même dans un groupe partagé', () => {
    const r = 'User-agent: *\nAllow: /\n\nUser-agent: AutreRobot\nUser-agent: Claude-User # assistant\nDisallow: /\nAllow: /voyages';
    expect([permis(r, '/politique'), permis(r, '/voyages/x')]).toEqual([false, true]);
  });
  it('n’ouvre pas les pages vidéo quand elles seules sont refusées', () => {
    const r = 'User-agent: Claude-User\nDisallow: /*_VN-';
    expect([permis(r, '/a_AV-1.html'), permis(r, '/a_VN-1.html')]).toEqual([true, false]);
  });
});
