/**
 * Reglas de la arquitectura hexagonal (CLAUDE.md, ADR-005), verificadas en CI
 * (ADR-022, Architecture drift reduction with LLMs). `npm run lint:arch`.
 *
 * Las violaciones que ya existían cuando se agregó el control están en
 * `.dependency-cruiser-known-violations.json`: no bloquean, pero cualquier
 * violación nueva sí. Al corregir una, se regenera la línea base con
 * `npm run lint:arch:baseline`.
 */
module.exports = {
  forbidden: [
    {
      name: 'domain-sin-frameworks',
      severity: 'error',
      comment: 'El dominio no depende de NestJS, TypeORM, BullMQ, Redis ni de la infraestructura.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: {
        path: [
          'node_modules/(@nestjs|typeorm|bullmq|ioredis)/',
          '^src/modules/[^/]+/infrastructure/',
          '^src/shared/infrastructure/',
        ],
      },
    },
    {
      name: 'application-sin-infraestructura',
      severity: 'error',
      comment: 'Los casos de uso definen puertos; no conocen adaptadores ni TypeORM.',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: ['^src/modules/[^/]+/infrastructure/', 'node_modules/(@nestjs/typeorm|typeorm)/'] },
    },
    {
      name: 'modulos-solo-por-puertos',
      severity: 'error',
      comment:
        'Otro módulo se usa por sus puertos públicos (application/ports). Excepciones documentadas: ' +
        'importar su clase de módulo de NestJS (cableado) y sus modelos ORM (claves foráneas, ' +
        'lecturas de solo lectura y el outbox de notificaciones).',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/',
        pathNot: [
          '^src/modules/$1/',
          '^src/modules/[^/]+/application/ports/',
          '^src/modules/[^/]+/[^/]+\\.module\\.ts$',
          '\\.orm\\.entity\\.ts$',
        ],
      },
    },
    {
      name: 'orm-ajeno-solo-en-infraestructura',
      severity: 'error',
      comment: 'Los modelos ORM de otro módulo solo se usan desde infraestructura o el cableado del módulo.',
      from: { path: '^src/modules/([^/]+)/(domain|application)/' },
      to: { path: '\\.orm\\.entity\\.ts$', pathNot: '^src/modules/$1/' },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: { path: '^src/' },
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$|/testing/' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
  },
};
