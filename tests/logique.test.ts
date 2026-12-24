import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { enReserve, joursAvantVote } from '../src/lib/calendrier';
import { citationPresente } from '../src/lib/citations';
import { parts, rayonPoint } from '../src/lib/echiquier';
import { equilibre } from '../src/lib/equite';
import { entreesPubliees, montrerBrouillons, publiable } from '../src/lib/publication';
import { lireLignes, marquerRelu } from '../src/lib/relecture';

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
    expect(montrerBrouillons({ PROD: true, MONTRER_BROUILLONS: 'oui' })).toBe(false);
    expect(montrerBrouillons({ PROD: false })).toBe(false);
    expect(montrerBrouillons({ PROD: false, MONTRER_BROUILLONS: 'oui' })).toBe(true);
  });
});

describe('relecture', () => {
  const ligne = (id: string, x = ' ') => `- [${x}] **Vrai** « Propos » <!-- relecture:${id} -->`;
  it('lit les cases cochées ou non', () => {
    expect(lireLignes([ligne('verifications/2027-01-05/a', 'x'), 'texte', '- [x] case sans repère', ligne('verifications/2027-01-05/b')].join('\r\n'))).toEqual([
      { id: 'verifications/2027-01-05/a', coche: true },
      { id: 'verifications/2027-01-05/b', coche: false },
    ]);
  });
  it('ignore une ligne citée dans un bloc de code', () => {
    expect(lireLignes(['```', ligne('verifications/2027-01-05/a', 'x'), '```'].join('\n'))).toEqual([]);
  });
  it.each(['../../package', 'verifications/../../a', 'candidats/camille-exemple', 'verifications/2027-01-05/A'])('refuse l’identifiant %s', (id) => {
    expect(() => lireLignes(ligne(id, 'x'))).toThrow(/refusé/);
  });
  it('refuse un doublon', () => {
    const l = ligne('verifications/2027-01-05/a');
    expect(() => lireLignes(`${l}\n${l}`)).toThrow(/deux fois/);
  });
  it('garde les commentaires et refuse un fichier déjà relu ou en brouillon', () => {
    const sortie = marquerRelu('# note\nverdict: vrai\nstatut: a_relire\n', 'relectrice', '2027-01-06');
    expect(sortie).toBe('# note\nverdict: vrai\nstatut: relu\nrelecture:\n  par: relectrice\n  le: 2027-01-06\n');
    expect(() => marquerRelu(sortie, 'x', '2027-01-06')).toThrow(/a_relire/);
    expect(() => marquerRelu('statut: brouillon\n', 'x', '2027-01-06')).toThrow(/a_relire/);
  });
});

describe('citations', () => {
  const page = '<p>Elle a dit&nbsp;: «&nbsp;La ville <em>compte</em> douze&#32;ponts, c’est un fait. On en construira d&#x27;autres.&nbsp;»</p><script>var x="cent ponts"</script>';
  it('retrouve la citation malgré la typographie et les balises', () => {
    expect(citationPresente(page, "La ville compte douze ponts, c'est un fait.")).toBe(true);
    expect(citationPresente(page, 'La ville compte […] On en construira d’autres.')).toBe(true);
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
    expect(joursAvantVote(new Date('2026-12-24T12:00:00Z'))).toEqual({ tour: 1, jours: 115 });
    expect(joursAvantVote(new Date('2027-04-17T22:30:00Z'))).toEqual({ tour: 1, jours: 0 });
    expect(joursAvantVote(new Date('2027-04-19T08:00:00Z'))).toEqual({ tour: 2, jours: 13 });
    expect(joursAvantVote(new Date('2027-05-03T08:00:00Z'))).toBeNull();
  });
  it('bloque les nouveautés de vendredi minuit à dimanche 20 h', () => {
    expect(enReserve(new Date('2027-04-16T21:59:00Z'))).toBe(false);
    expect(enReserve(new Date('2027-04-16T22:00:00Z'))).toBe(true);
    expect(enReserve(new Date('2027-04-18T17:59:00Z'))).toBe(true);
    expect(enReserve(new Date('2027-04-18T18:00:00Z'))).toBe(false);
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
});

describe('échiquier', () => {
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
