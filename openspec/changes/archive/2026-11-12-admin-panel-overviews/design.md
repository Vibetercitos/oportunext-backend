# Design

## Lecturas

Dos casos de uso consultan un puerto abstracto `AdminOverviewPort`. Un adaptador TypeORM ejecuta lecturas agregadas sobre organizaciones, usuarios, perfiles, convocatorias, postulaciones y denuncias. No escribe en módulos ajenos. Los controladores de identidad exponen `GET /admin/organizations/:id/overview` y `GET /admin/users/:id/overview` con validación UUID y rol admin.

El resumen de organización incluye ubicación, conteo total de convocatorias, bajas y postulaciones recibidas, y las convocatorias más recientes. El resumen de usuario incluye nombre de perfil si existe, ubicación, presencia de CV y conteos de postulaciones, aceptadas y denuncias propias. Los datos ausentes son `null` o cero, nunca valores de muestra.
