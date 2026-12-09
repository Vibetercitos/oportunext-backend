import { describe, expect, it } from 'vitest';
import {
  passageText,
  queryText,
  reciprocalRankFusion,
  RRF_K,
} from './semantic-search.js';

describe('reciprocalRankFusion', () => {
  it('ranks first what both rankings place high', () => {
    const fused = reciprocalRankFusion([
      ['a', 'b', 'c'],
      ['b', 'd', 'a'],
    ]);
    expect(fused).toEqual(['b', 'a', 'd', 'c']);
  });

  it('keeps items found by only one ranking', () => {
    expect(reciprocalRankFusion([['a'], ['z']])).toEqual(['a', 'z']);
  });

  it('breaks ties by the order of the first ranking, then by id', () => {
    // Same rank in each list: the full-text one wins.
    expect(reciprocalRankFusion([['fts'], ['sem']])).toEqual(['fts', 'sem']);
    expect(reciprocalRankFusion([[], ['b', 'a']])).toEqual(['b', 'a']);
  });

  it('scores with 1 / (k + rank), k = 60', () => {
    expect(RRF_K).toBe(60);
    // a: 1/61 + 1/63; c: 1/62 + 1/61 → c wins by a hair.
    expect(reciprocalRankFusion([['a', 'c'], ['c', 'x', 'a']])).toEqual([
      'c',
      'a',
      'x',
    ]);
  });

  it('returns nothing for empty rankings', () => {
    expect(reciprocalRankFusion([[], []])).toEqual([]);
  });
});

describe('E5 input texts', () => {
  it('prefixes the query as E5 expects and trims it', () => {
    expect(queryText('  ayudar a niños ')).toBe('query: ayudar a niños');
  });

  it('builds the passage from title, category, skills and description', () => {
    expect(
      passageText({
        title: 'Mentoría escolar',
        category: 'education',
        skills: ['Paciencia', 'Enseñanza'],
        description: 'Acompaña a estudiantes de primaria.',
      }),
    ).toBe(
      'passage: Mentoría escolar. Educación. Paciencia, Enseñanza. Acompaña a estudiantes de primaria.',
    );
  });

  it('skips missing parts and cuts long descriptions', () => {
    const text = passageText({
      title: 'Beca',
      category: null,
      skills: [],
      description: 'x'.repeat(5000),
    });
    expect(text.startsWith('passage: Beca. x')).toBe(true);
    expect(text.length).toBeLessThanOrEqual(1600);
  });
});
