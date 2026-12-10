# Guía de etiquetado: área académica de las convocatorias

> Versión 1.1 (10/12/2026), aprobada por Shamir. La usan por igual la persona que etiqueta y los etiquetadores automáticos (Claude y Gemini). Cualquier cambio se anota en el **registro de cambios** del final.

## 1. La tarea

Para cada convocatoria lees **el título y la institución** y eliges su **área académica**:

- **una o dos** de las seis áreas, o
- **Cualquier área**, sola.

Si no estás seguro, marca **duda** y explica por qué en el comentario. Es mejor marcar duda que adivinar.

## 2. Las áreas

Las seis primeras son las áreas de la clasificación de campos de I+D de la OCDE (Manual de Frascati, 2015), con dos adaptaciones de oXtunity marcadas con ⚑.

| Código | Área | Incluye | Ejemplos reales que sí van |
|---|---|---|---|
| `natural_sciences` | **Ciencias naturales** | Matemáticas, estadística, física, química, biología, geología, oceanografía, ciencias de la Tierra y del ambiente, ecología, clima | *Máster Universitario en Oceanografía*; *Biología Marina: Biodiversidad y Conservación* |
| `engineering` | **Ingeniería y tecnología** | Todas las ingenierías, energía, materiales, electrónica, telecomunicaciones, robótica, mecatrónica, construcción y edificación. ⚑ También **informática, ciencia de datos e inteligencia artificial** | *Máster Universitario en Mecatrónica*; *HVDC and Converter-based Power Systems Engineering*; *Edificación Sostenible* |
| `medical_sciences` | **Ciencias médicas y de la salud** | Medicina, salud pública, epidemiología, enfermería, farmacia, odontología, nutrición clínica, neurociencia clínica, biomedicina, gerontología | *Máster Universitario en Salud Pública*; *Dirección y gestión de Servicios de Salud* |
| `agricultural_sciences` | **Ciencias agrícolas y veterinarias** | Agronomía, forestal, pesca y acuicultura, veterinaria, ciencia y seguridad de los alimentos, agroindustria | *Calidad y Seguridad Alimentaria*; *Biotecnología en la empresa agroalimentaria* |
| `social_sciences` | **Ciencias sociales** | Economía, empresa, gestión, MBA, finanzas, derecho, ciencia política, relaciones internacionales, sociología, educación, psicología, comunicación y periodismo, turismo, geografía humana, urbanismo, cooperación y desarrollo | *Máster en Gobernanza y Derechos Humanos*; *Periodismo Multimedia*; *Economic policies for new global cooperation* |
| `humanities` | **Humanidades y artes** | Historia, arqueología, filosofía, ética, religión, lenguas, lingüística, literatura, traducción, artes, música, artes escénicas, cine, diseño, patrimonio cultural, museos, comisariado | *Historia y Memoria*; *Uso y Gestión del Patrimonio Cultural*; *Estudios Avanzados en Historia del Arte* |
| `any_field` | **Cualquier área** | Programas que **no nombran ninguna disciplina**: becas generales, estancias de investigación abiertas, doctorados sin tema | *Research Grants in Germany*; *Doctorado 2026*; *Estancias Cortas Postdoctorales 2026* |

⚑ **Adaptación 1.** La OCDE pone la informática en Ciencias naturales. Aquí va en **Ingeniería y tecnología**, porque es donde un estudiante la busca.

⚑ **Adaptación 2.** La OCDE pone la ciencia de los alimentos en Ingeniería. Aquí va en **Ciencias agrícolas y veterinarias**, y suma Ingeniería solo si el título habla de tecnología o de industria.

En la app, los estudiantes ven estos nombres, que no cambian la etiqueta: «Ingeniería y Tecnología», «Ciencias Naturales», «Ciencias de la Salud», «Agrarias y Alimentos», «Ciencias Sociales», «Artes y Humanidades» y «Abierta a todas las carreras».

## 3. Reglas para decidir, en este orden

1. **Manda la disciplina del programa.** Lo que se estudia o investiga, no quién lo paga.
   - Ignora los patrocinadores entre paréntesis o tras dos puntos: *(BANCO SANTANDER)*, *(FUNDACIÓN ACS)*, *(Fundación Ramón Areces)*.
2. **Usa solo lo que dice el texto** (título e institución). No uses lo que sepas de la institución por fuera.
   - Si la institución **nombra** una disciplina, cuenta. Ejemplo: *Leibniz Institute of European History* → Humanidades.
   - Si solo es un nombre propio, no cuenta. Ejemplo: *Boehringer Ingelheim Fonds*.
   - Si tienes la certeza, por conocimiento propio, de que el programa es de un área que el texto no dice, marca **duda** y explícalo.
   - Ejemplos: *Boehringer Ingelheim Fonds: PhD Fellowships*, *Gerda Henkel Foundation: Research Scholarships* y *Federal Training Assistance Act (BAföG)* → **Cualquier área**, aunque sepas a qué se dedica la institución.
3. **Dos áreas solo si el título combina dos disciplinas de verdad.** Pon primero la principal.
   - *Investigación y Diagnóstico de Enfermedades Tropicales* → Salud, Naturales.
   - *Microbiología aplicada a la Salud Pública* → Naturales, Salud.
   - *Tecnología y Sostenibilidad en la Industria Alimentaria* → Agrarias, Ingeniería.
   - *Gerontología, Dependencia y Protección de las Personas Mayores* → Salud, Sociales.
4. **La herramienta no es la disciplina.**
   - *Nuevas fronteras en Educación: Implementación de IA para la mejora del aprendizaje* → solo Sociales (educación). La IA es el medio.
   - *Periodismo, Investigación y Nuevas Herramientas Digitales* → solo Sociales.
5. **«Cualquier área» va sola** y solo cuando el texto no nombra ninguna disciplina, ni un grupo de disciplinas.
   - *Study scholarships for STEM disciplines* **no** es Cualquier área: nombra un grupo → Naturales, Ingeniería.
   - *Heinrich Böll Foundation: PhD scholarship* → Cualquier área.
6. **Títulos en inglés o mezclados:** se aplican las mismas reglas.

## 4. Casos que suelen confundir

| Si el título habla de… | Va en | Ojo |
|---|---|---|
| Arquitectura, edificación, construcción, puertos, costas | Ingeniería | Diseño o historia de la arquitectura → Humanidades |
| Energía (renovables, sistemas eléctricos), materiales, reciclaje, minería y procesamiento de minerales, gestión de riesgos (inundaciones) | Ingeniería, sola | Suma Naturales solo si el título nombra una ciencia: *geociencias*, *física*, *química*, *biología*. Ejemplo: *Planetary Geosciences* → Naturales |
| Urbanismo, ciudades, territorio, desarrollo local | Sociales | *Ciudades Inteligentes* (tecnología urbana) → Ingeniería, Sociales |
| Medio ambiente, clima, biodiversidad | Naturales | Energías renovables o ingeniería ambiental → Ingeniería; políticas o gestión ambiental → Sociales |
| Biotecnología | Según su aplicación | Médica → Salud; industrial → Ingeniería; agrícola o alimentaria → Agrarias |
| Psicología | Sociales | Clínica o neuropsicología → Salud, Sociales |
| Mediación, resolución de conflictos, seguridad, defensa, estudios estratégicos | Sociales | — |
| Gestión cultural, museos, comisariado, patrimonio | Humanidades | Gestión de empresas culturales → Humanidades, Sociales |
| Deporte | Salud | Gestión deportiva → Sociales |
| Idiomas (curso de idioma) | Humanidades | — |
| Hacienda pública, impuestos, políticas públicas | Sociales | — |

## 5. Formato de la respuesta

Por convocatoria:

| Campo | Contenido |
|---|---|
| `fields` | Lista de 1 o 2 códigos de la tabla de la sección 2, o `["any_field"]` |
| `doubt` | `true` / `false` |
| `note` | Texto corto: por qué dudas, o qué regla aplicaste en un caso difícil. Puede ir vacío. |

Los etiquetadores automáticos además dan `reason`, una frase con la regla que aplicaron. La persona la ve solo en el modo «Resolver».

## 6. Registro de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 10/12/2026 | Primera versión, para revisión de Shamir. |
| 1.0 | 10/12/2026 | Aprobada: se quedan las 6 áreas OCDE y «Cualquier área», con las adaptaciones ⚑ y la regla de usar solo el texto. Se agregan los nombres que se muestran en la app. Economía y Derecho siguen dentro de Sociales: en las 480 convocatorias hay ~35 y ~17 casos, muy pocos para medir un área propia. |
| 1.1 | 10/12/2026 | Tras la ronda 1 del piloto (α de Claude 0,667 y de Gemini 0,658; los dos fallaban en las mismas convocatorias). Aclaraciones, sin reglas nuevas: energía, materiales, minería y riesgos van solo en Ingeniería salvo que el título nombre una ciencia; ejemplos de instituciones conocidas que van en Cualquier área (regla 2). |
