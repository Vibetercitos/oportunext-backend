// Exports the published external opportunities from the public API.
//
//   node ml/field-classifier/export.mjs            -> data/items.csv + data/rules.csv
//   node ml/field-classifier/export.mjs --check    -> validates data/labels.csv
//
// items.csv only has what an annotator may see (id, title, institution, source);
// the rules' labels go to a separate file so no annotator sees them by accident.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELDS, ruleFields } from './rules.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, 'data');
const API = process.env.OXTUNITY_API ?? 'https://api.oxtunity.com';

const csvCell = (value) => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const csvLine = (cells) => cells.map(csvCell).join(',');

/** Minimal RFC 4180 parser (quoted cells, doubled quotes, newlines inside quotes). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; }
    else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (char !== '\r') cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])));
}

/** Short source name from the institution shown by the API. */
function sourceOf(institution) {
  if (/fundaci[oó]n carolina/i.test(institution)) return 'fundacion_carolina';
  if (/erasmus mundus/i.test(institution)) return 'erasmus_mundus';
  if (/pronabec/i.test(institution)) return 'pronabec';
  if (/prociencia|concytec/i.test(institution)) return 'prociencia';
  return 'daad';
}

async function exportItems() {
  const items = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`${API}/opportunities?page=${page}&pageSize=50`);
    if (!response.ok) throw new Error(`GET /opportunities page ${page}: HTTP ${response.status}`);
    const body = await response.json();
    items.push(...body.items.filter((item) => item.origin === 'external'));
    if (page * body.pageSize >= body.total) break;
  }
  items.sort((a, b) => a.id.localeCompare(b.id));
  mkdirSync(DATA, { recursive: true });
  writeFileSync(
    join(DATA, 'items.csv'),
    [csvLine(['id', 'title', 'institution', 'source']),
      ...items.map((item) => csvLine([item.id, item.title, item.institutionName, sourceOf(item.institutionName ?? '')]))].join('\n') + '\n',
  );
  writeFileSync(
    join(DATA, 'rules.csv'),
    [csvLine(['id', 'rule_fields']),
      ...items.map((item) => csvLine([item.id, ruleFields(item.title, item.institutionName ?? '').join('|')]))].join('\n') + '\n',
  );
  const bySource = {};
  for (const item of items) bySource[sourceOf(item.institutionName ?? '')] = (bySource[sourceOf(item.institutionName ?? '')] ?? 0) + 1;
  console.log(`Exportadas ${items.length} convocatorias externas el ${new Date().toISOString().slice(0, 10)}`, bySource);
}

/** Validates labels.csv against the guide: catalog values, max 2, any_field alone, no empties. */
function check() {
  const rows = parseCsv(readFileSync(join(DATA, 'labels.csv'), 'utf8'));
  const errors = [];
  for (const row of rows) {
    const fields = row.fields ? row.fields.split('|') : [];
    if (!fields.length) errors.push(`${row.id}: sin etiqueta`);
    if (fields.length > 2) errors.push(`${row.id}: más de 2 áreas`);
    if (new Set(fields).size !== fields.length) errors.push(`${row.id}: áreas repetidas`);
    if (fields.includes('any_field') && fields.length > 1) errors.push(`${row.id}: any_field combinada`);
    for (const field of fields) if (!FIELDS.includes(field)) errors.push(`${row.id}: valor desconocido "${field}"`);
    if (row.doubt === 'true') errors.push(`${row.id}: duda sin resolver`);
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`labels.csv válido: ${rows.length} filas`);
}

// Only when run as a script: embed.mjs imports parseCsv from here.
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--check')) check();
  else await exportItems();
}
