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
      comment:
        'El dominio no depende de NestJS, TypeORM, BullMQ, Redis ni de la infraestructura. ' +
        'Corrección: deja en domain/ solo reglas y tipos propios; lo técnico va en infrastructure/ detrás de un puerto de application/ports/.',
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
      comment:
        'Los casos de uso definen puertos; no conocen adaptadores ni TypeORM. ' +
        'Corrección: declara una clase abstracta en application/ports/, impórtala en el caso de uso y cablea el adaptador en <modulo>.module.ts.',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: ['^src/modules/[^/]+/infrastructure/', 'node_modules/(@nestjs/typeorm|typeorm)/'] },
    },
    {
      name: 'modulos-solo-por-puertos',
      severity: 'error',
      comment:
        'Otro módulo se usa por sus puertos públicos (application/ports). Excepciones documentadas: ' +
        'importar su clase de módulo de NestJS (cableado) y sus modelos ORM (claves foráneas, ' +
        'lecturas de solo lectura y el outbox de notificaciones). ' +
        'Corrección: crea un puerto (clase abstracta) en application/ports/ del módulo dueño, haz que su servicio lo implemente, ' +
        'expórtalo en su <modulo>.module.ts e inyecta el puerto (ejemplo: ProfileCompletionPort).',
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
      comment:
        'Los modelos ORM de otro módulo solo se usan desde infraestructura o el cableado del módulo. ' +
        'Corrección: mueve el uso a un adaptador en infrastructure/out/ o pide el dato por el puerto público del otro módulo.',
      from: { path: '^src/modules/([^/]+)/(domain|application)/' },
      to: { path: '\\.orm\\.entity\\.ts$', pathNot: '^src/modules/$1/' },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      comment:
        'Hay un ciclo de dependencias. Corrección: el módulo que provee expone un puerto y el que consume lo inyecta; ' +
        'ninguno importa el cableado (.module.ts) del otro en ambos sentidos.',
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
