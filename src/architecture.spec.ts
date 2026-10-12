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
});
