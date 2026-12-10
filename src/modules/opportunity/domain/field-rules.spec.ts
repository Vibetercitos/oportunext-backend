import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ruleFields } from './field-rules.js';

/** Minimal CSV reader (quoted fields) for the labeled data of ml/field-classifier. */
function readCsv(path: string): Record<string, string>[] {
  const text = readFileSync(path, 'utf8');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const [header, ...data] = rows;
  return data.map((values) =>
    Object.fromEntries(header.map((name, k) => [name, values[k]])),
  );
}

const DATA = resolve('ml/field-classifier/data');

describe('Reglas de palabras clave en TypeScript', () => {
  it('dan las mismas áreas que rules.mjs en las 480 convocatorias etiquetadas', () => {
    const expected = new Map(
      readCsv(`${DATA}/rules.csv`).map((r) => [r.id, r.rule_fields]),
    );
    const items = readCsv(`${DATA}/items.csv`);
    expect(items).toHaveLength(480);
    const differences = items.filter(
      (item) =>
        ruleFields(item.title, item.institution).join('|') !==
        expected.get(item.id),
    );
    expect(differences.map((item) => item.title)).toEqual([]);
  });

  it('ignoran a los patrocinadores entre paréntesis', () => {
    expect(
      ruleFields(
        'Máster en Historia (BANCO SANTANDER)',
        'Fundación Carolina (España)',
      ),
    ).toEqual(['humanities']);
  });

  it('un programa sin disciplina va en any_field y un texto vacío queda sin áreas', () => {
    expect(ruleFields('Research Grants in Germany', 'DAAD')).toEqual([
      'any_field',
    ]);
    expect(ruleFields('Convocatoria 2026', null)).toEqual([]);
  });
});
