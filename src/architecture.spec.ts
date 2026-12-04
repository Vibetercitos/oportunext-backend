import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = dirname(fileURLToPath(import.meta.url));

/** Packages the domain and application layers must not depend on. */
const FORBIDDEN_IMPORTS = [
  /^@nestjs\//,
  /^typeorm$/,
  /^express$/,
  /^bcryptjs$/,
  /^nodemailer$/,
  /\/infrastructure\//,
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

/**
 * Owner module of each table, from the `@Entity('<table>')` of its ORM models.
 * Folders other than `modules/<module>/` (shared, migrations) are not scanned.
 */
function tableOwners(modulesDir: string): Map<string, string> {
  const owners = new Map<string, string>();
  for (const file of sourceFiles(modulesDir).filter((path) => path.endsWith('.orm.entity.ts'))) {
    const module = relative(modulesDir, file).split('/')[0];
    for (const match of readFileSync(file, 'utf8').matchAll(/@Entity\(\s*(?:\{\s*name:\s*)?'([a-z_]+)'/g)) {
      owners.set(match[1], module);
    }
  }
  return owners;
}

/** SQL statements that write a table: INSERT INTO, UPDATE, DELETE FROM and TRUNCATE. */
const SQL_WRITE = /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+"?([a-z_]+)"?/gi;

function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
}

describe('Arquitectura hexagonal', () => {
  const modulesDir = join(srcDir, 'modules');
  const coreFiles = readdirSync(modulesDir).flatMap((module) =>
    ['domain', 'application'].flatMap((layer) => {
      try {
        return sourceFiles(join(modulesDir, module, layer));
      } catch {
        return [];
      }
    }),
  );

  it('domain y application no importan frameworks, ORM ni infraestructura', () => {
    const violations = coreFiles.flatMap((file) =>
      importsOf(file)
        .filter((path) => FORBIDDEN_IMPORTS.some((rule) => rule.test(path)))
        .map((path) => `${relative(srcDir, file)} -> ${path}`),
    );

    expect(coreFiles.length).toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });

  it('los archivos de dominio no usan el sufijo .entity.ts', () => {
    const misnamed = coreFiles.filter((file) => file.endsWith('.entity.ts'));
    expect(misnamed).toEqual([]);
  });

  it('el SQL de un módulo no escribe en tablas de otro módulo', () => {
    // dependency-cruiser solo ve los import; el SQL escrito en strings lo revisa esta prueba
    // (ADR-022). Hallazgo de /arch-review convertido en regla determinista.
    const owners = tableOwners(modulesDir);
    const violations = sourceFiles(modulesDir).flatMap((file) => {
      const module = relative(modulesDir, file).split('/')[0];
      return [...readFileSync(file, 'utf8').matchAll(SQL_WRITE)]
        .map((match) => match[1].toLowerCase())
        .filter((table) => owners.has(table) && owners.get(table) !== module)
        .map(
          (table) =>
            `${relative(srcDir, file)} escribe en "${table}", que es de "${owners.get(table)}". ` +
            `Corrección: usa un puerto público de "${owners.get(table)}" en application/ports/ ` +
            `(como ExternalOpportunityCatalogPort) y deja el SQL en un adaptador de ese módulo.`,
        );
    });

    expect(owners.size).toBeGreaterThan(10);
    expect(violations).toEqual([]);
  });
});
