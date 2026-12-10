/**
 * Offline evaluation set of the semantic search (openspec
 * add-busqueda-semantica): a fixed catalog of volunteering and academic
 * opportunities (ADR-023) and 40 searches with the opportunities a student
 * typing them would want to find, judged by hand and not derived from either
 * ranking, so no variant is graded against itself.
 *
 * Three groups of searches:
 * - `meaning`: different words from the opportunity ("ayudar a niños").
 * - `words`: words that appear in it, to catch regressions of the fusion.
 * - `mixed`: without accents, partial or ambiguous.
 *
 * The labels were set by one person: the team must review them. If a label
 * changes, rerun `npm run eval:search` and update MIN_MRR_AT_10.
 */
import type { OpportunityCategory } from '../../src/modules/opportunity/domain/opportunity.js';
import type { OpportunityType } from '../../src/modules/opportunity/domain/opportunity-kind.js';

export interface EvalOpportunity {
  key: string;
  title: string;
  category: OpportunityCategory | null;
  type: OpportunityType;
  skills: string[];
  description: string;
}

export interface EvalQuery {
  text: string;
  group: 'meaning' | 'words' | 'mixed';
  relevant: string[];
}

const o = (
  key: string,
  title: string,
  category: OpportunityCategory | null,
  type: OpportunityType,
  skills: string[],
  description: string,
): EvalOpportunity => ({ key, title, category, type, skills, description });

export const CATALOG: EvalOpportunity[] = [
  // Volunteering: education
  o('e01', 'Mentoría escolar', 'education', 'volunteering', ['Paciencia', 'Comunicación'], 'Acompaña a estudiantes de primaria de Comas una vez por semana para reforzar sus hábitos de estudio.'),
  o('e02', 'Tutorías de matemática para secundaria', 'education', 'volunteering', ['Matemática'], 'Refuerzo de álgebra y geometría para adolescentes de colegios públicos de San Juan de Lurigancho.'),
  o('e03', 'Club de lectura infantil', 'education', 'volunteering', ['Lectura en voz alta'], 'Leemos cuentos con chicos de 6 a 10 años en la biblioteca comunal de Villa El Salvador.'),
  o('e04', 'Alfabetización digital para la tercera edad', 'education', 'volunteering', ['Informática básica', 'Paciencia'], 'Enseña a personas mayores a usar el celular, WhatsApp y la banca por internet.'),
  o('e05', 'Clases de inglés virtuales', 'education', 'volunteering', ['Inglés'], 'Sesiones en línea de conversación en inglés para jóvenes de zonas rurales de Ayacucho.'),
  o('e06', 'Apoyo en tareas en un albergue', 'education', 'volunteering', ['Paciencia'], 'Ayuda con los deberes del colegio a menores que viven en un albergue de Lima.'),
  o('e07', 'Profesores voluntarios de música', 'culture', 'volunteering', ['Guitarra', 'Canto'], 'Enseña guitarra y canto a los integrantes de un coro infantil parroquial.'),
  // Volunteering: environment
  o('v01', 'Limpieza de playas en Chorrillos', 'environment', 'volunteering', ['Trabajo en equipo'], 'Recogemos plásticos y residuos en la orilla durante la mañana del sábado.'),
  o('v02', 'Reforestación de lomas de Villa María del Triunfo', 'environment', 'volunteering', ['Jardinería'], 'Sembramos especies nativas y regamos los viveros de las lomas costeras.'),
  o('v03', 'Talleres de reciclaje en colegios', 'environment', 'volunteering', ['Educación ambiental'], 'Enseñamos a separar residuos y a compostar en instituciones educativas.'),
  o('v04', 'Monitoreo de aves en los Pantanos de Villa', 'environment', 'volunteering', ['Observación de fauna'], 'Registro de especies de aves migratorias junto a biólogos del humedal.'),
  o('v05', 'Huertos urbanos comunitarios', 'environment', 'volunteering', ['Jardinería'], 'Cultivamos hortalizas en espacios públicos con los vecinos del distrito.'),
  o('v06', 'Brigada contra incendios forestales', 'environment', 'volunteering', ['Resistencia física'], 'Prevención y control de quemas en los bosques de la sierra de Piura.'),
  // Volunteering: health
  o('h01', 'Acompañamiento a adultos mayores', 'health', 'volunteering', ['Escucha activa'], 'Visitas a personas mayores que viven solas para conversar y acompañarlas a sus citas médicas.'),
  o('h02', 'Campaña de salud en el Callao', 'health', 'volunteering', ['Enfermería', 'Primeros auxilios'], 'Apoyo en el triaje, la toma de presión y el registro de pacientes en una campaña médica gratuita.'),
  o('h03', 'Charlas de primeros auxilios en colegios', 'health', 'volunteering', ['Primeros auxilios', 'Oratoria'], 'Capacita a escolares en RCP básica y en qué hacer ante una emergencia.'),
  o('h04', 'Línea de escucha emocional', 'health', 'volunteering', ['Psicología', 'Escucha activa'], 'Atiende llamadas de jóvenes que atraviesan ansiedad o tristeza, con supervisión de psicólogos.'),
  o('h05', 'Promotores de la colecta del hospital', 'health', 'volunteering', ['Comunicación'], 'Convoca donantes y orienta a las personas durante la colecta de sangre del hospital.'),
  o('h06', 'Apoyo a víctimas de violencia', 'health', 'volunteering', ['Psicología'], 'Acompañamiento emocional y orientación legal a mujeres en un centro de emergencia.'),
  // Volunteering: culture
  o('c01', 'Guías en el santuario de Pachacamac', 'culture', 'volunteering', ['Historia', 'Oratoria'], 'Recorridos guiados para visitantes sobre el pasado del santuario prehispánico.'),
  o('c02', 'Taller de teatro con adolescentes', 'culture', 'volunteering', ['Actuación'], 'Montamos una obra con jóvenes del barrio para trabajar autoestima y expresión.'),
  o('c03', 'Festival de danzas folclóricas', 'culture', 'volunteering', ['Logística'], 'Apoyo en la organización del festival regional de danzas andinas en Cusco.'),
  o('c04', 'Digitalización de documentos antiguos', 'culture', 'volunteering', ['Ofimática'], 'Escaneo y catalogación del archivo colonial de la municipalidad.'),
  // Volunteering: animals
  o('a01', 'Paseo de perros en un refugio', 'animals', 'volunteering', ['Amor por los animales'], 'Saca a pasear y socializa a canes rescatados que esperan adopción.'),
  o('a02', 'Campaña de esterilización de mascotas', 'animals', 'volunteering', ['Logística'], 'Registro de dueños y apoyo a veterinarios en una jornada de esterilización a bajo costo.'),
  o('a03', 'Centro de rescate de fauna silvestre', 'animals', 'volunteering', ['Biología'], 'Cuidado de monos y aves decomisados del tráfico ilegal en la selva de Madre de Dios.'),
  // Volunteering: food
  o('f01', 'Olla común en San Juan de Lurigancho', 'food', 'volunteering', ['Cocina'], 'Preparamos almuerzos para familias del asentamiento humano que no llegan a cubrir sus alimentos.'),
  o('f02', 'Banco de alimentos: clasificación de donaciones', 'food', 'volunteering', ['Orden'], 'Clasifica y empaca víveres donados que se reparten a comedores populares.'),
  o('f03', 'Desayunos escolares en Ventanilla', 'food', 'volunteering', ['Cocina'], 'Servimos un desayuno nutritivo a escolares antes de que entren a clases.'),
  o('f04', 'Reparto de víveres en zonas altoandinas', 'food', 'volunteering', ['Logística'], 'Llevamos canastas a comunidades campesinas de Puno afectadas por las heladas.'),
  o('f05', 'Comedor para personas en situación de calle', 'food', 'volunteering', ['Cocina'], 'Servimos la cena a quienes duermen en la calle en el Centro de Lima.'),
  // Scholarships
  o('s01', 'Beca Generación del Bicentenario', null, 'scholarship', [], 'Financia estudios de pregrado en universidades del Perú a estudiantes de alto rendimiento y bajos recursos.'),
  o('s02', 'Beca DAAD para maestrías en Alemania', null, 'scholarship', [], 'Cubre matrícula, manutención y pasajes para cursar un máster en una universidad alemana.'),
  o('s03', 'Erasmus Mundus Joint Master', null, 'scholarship', [], 'Maestría conjunta en varias universidades europeas con financiamiento completo.'),
  o('s04', 'Fundación Carolina: posgrados', null, 'scholarship', [], 'Ayudas para estudiar especializaciones y maestrías en España.'),
  o('s05', 'Beca Chevening', null, 'scholarship', [], 'Maestría de un año en el Reino Unido para profesionales con potencial de liderazgo.'),
  o('s06', 'Beca MEXT de lengua japonesa', null, 'scholarship', [], 'Estudios de idioma y cultura de Japón con estipendio mensual del gobierno japonés.'),
  o('s07', 'Beca Fulbright', null, 'scholarship', [], 'Estudios de maestría o doctorado en Estados Unidos.'),
  o('s08', 'Subvención de tesis doctorales Prociencia', null, 'fellowship', [], 'Fondos para tesis de doctorado en ciencia y tecnología en universidades peruanas.'),
  o('s09', 'Beca Presidente de la República', null, 'scholarship', [], 'Financia maestrías y doctorados en las mejores universidades del mundo.'),
  // Research
  o('r01', 'Pasantía en un laboratorio de biotecnología', null, 'research', ['Biología molecular'], 'Estudiantes de últimos ciclos se integran a un equipo de genética durante el verano.'),
  o('r02', 'Semillero de inteligencia artificial', null, 'research', ['Python'], 'Grupo de estudiantes que desarrolla proyectos de aprendizaje automático con un docente asesor.'),
  o('r03', 'Fondo para jóvenes investigadores', null, 'competition', [], 'Fondos concursables para proyectos de investigación aplicada liderados por menores de 35 años.'),
  o('r04', 'Ayudantía en ciencias sociales', null, 'research', ['Estadística'], 'Apoyo en encuestas y análisis de datos sobre pobreza urbana.'),
  // Internships
  o('i01', 'Prácticas preprofesionales en el BCRP', null, 'internship', ['Economía'], 'Prácticas pagadas para estudiantes de economía en el Banco Central de Reserva.'),
  o('i02', 'Prácticas en una ONG de desarrollo', null, 'internship', ['Gestión de proyectos'], 'Prácticas en gestión de proyectos sociales y monitoreo de indicadores.'),
  o('i03', 'Internship de verano en ingeniería de software', null, 'internship', ['JavaScript'], 'Desarrollo de aplicaciones web durante diez semanas en una empresa tecnológica.'),
  o('i04', 'Prácticas en el Ministerio del Ambiente', null, 'internship', ['Gestión ambiental'], 'Apoyo en la evaluación de impacto ambiental y la gestión de residuos sólidos.'),
  // Summer schools
  o('w01', 'Escuela de verano en energías renovables', null, 'summer_school', [], 'Curso intensivo de dos semanas sobre paneles solares y energía eólica en Chile.'),
  o('w02', 'Escuela de verano de matemática aplicada', null, 'summer_school', [], 'Cursos cortos de modelamiento y estadística para estudiantes de ciencias.'),
  o('w03', 'Curso de verano de economía del desarrollo', null, 'summer_school', [], 'Clases con profesores invitados sobre desigualdad y políticas públicas.'),
  // Exchanges
  o('x01', 'Intercambio estudiantil con universidades de México', null, 'exchange', [], 'Un semestre académico en una universidad mexicana convalidando cursos.'),
  o('x02', 'Movilidad académica a Corea del Sur', null, 'exchange', [], 'Semestre de intercambio con alojamiento cubierto en una universidad coreana.'),
  o('x03', 'Intercambio de voluntariado en Brasil', null, 'exchange', [], 'Seis semanas de trabajo comunitario y clases de portugués en Salvador de Bahía.'),
  // Leadership, events and competitions
  o('l01', 'Programa de liderazgo juvenil', null, 'leadership', ['Oratoria'], 'Formación en liderazgo, oratoria y gestión de proyectos para jóvenes de 18 a 25 años.'),
  o('l02', 'Hackathon de innovación social', null, 'competition', ['Programación'], 'Equipos crean soluciones tecnológicas a problemas de su comunidad en 48 horas.'),
  o('l03', 'Modelo de Naciones Unidas', null, 'event', ['Debate'], 'Simulación de debates de la ONU para estudiantes universitarios.'),
  o('l04', 'Concurso de ensayos sobre cambio climático', null, 'competition', ['Redacción'], 'Premia los mejores ensayos de estudiantes sobre adaptación al calentamiento global.'),
];

export const QUERIES: EvalQuery[] = [
  // Meaning: the words of the search do not appear in what it should find.
  { group: 'meaning', text: 'ayudar a niños', relevant: ['e01', 'e02', 'e03', 'e06', 'e07', 'f03'] },
  { group: 'meaning', text: 'enseñar a chicos de colegio', relevant: ['e01', 'e02', 'e06', 'h03', 'v03'] },
  { group: 'meaning', text: 'cuidar el planeta', relevant: ['v01', 'v02', 'v03', 'v05', 'v06', 'l04'] },
  { group: 'meaning', text: 'dar de comer a personas', relevant: ['f01', 'f02', 'f03', 'f04', 'f05'] },
  { group: 'meaning', text: 'acompañar a abuelitos', relevant: ['h01', 'e04'] },
  { group: 'meaning', text: 'rescatar perritos', relevant: ['a01', 'a02'] },
  { group: 'meaning', text: 'estudiar en Europa gratis', relevant: ['s02', 's03', 's04', 's05'] },
  { group: 'meaning', text: 'financiamiento para posgrado en el extranjero', relevant: ['s02', 's03', 's04', 's05', 's07', 's09'] },
  { group: 'meaning', text: 'trabajar en un laboratorio', relevant: ['r01'] },
  { group: 'meaning', text: 'primera experiencia laboral pagada', relevant: ['i01', 'i02', 'i03', 'i04'] },
  { group: 'meaning', text: 'salud mental', relevant: ['h04', 'h06'] },
  { group: 'meaning', text: 'aprender otro idioma', relevant: ['e05', 's06', 'x03'] },
  { group: 'meaning', text: 'plantar árboles', relevant: ['v02', 'v05'] },
  { group: 'meaning', text: 'programación y tecnología', relevant: ['i03', 'r02', 'l02'] },
  { group: 'meaning', text: 'viajar a Asia a estudiar', relevant: ['x02', 's06'] },
  { group: 'meaning', text: 'voluntariado con animales salvajes', relevant: ['a03', 'v04'] },
  { group: 'meaning', text: 'personas sin hogar', relevant: ['f05'] },
  { group: 'meaning', text: 'historia y patrimonio', relevant: ['c01', 'c04'] },
  // Words: the search appears in what it should find.
  { group: 'words', text: 'limpieza de playas', relevant: ['v01'] },
  { group: 'words', text: 'olla común', relevant: ['f01'] },
  { group: 'words', text: 'beca DAAD', relevant: ['s02'] },
  { group: 'words', text: 'primeros auxilios', relevant: ['h03', 'h02'] },
  { group: 'words', text: 'teatro', relevant: ['c02'] },
  { group: 'words', text: 'reciclaje', relevant: ['v03', 'i04'] },
  { group: 'words', text: 'Fulbright', relevant: ['s07'] },
  { group: 'words', text: 'inteligencia artificial', relevant: ['r02'] },
  { group: 'words', text: 'escuela de verano', relevant: ['w01', 'w02', 'w03'] },
  { group: 'words', text: 'intercambio estudiantil', relevant: ['x01', 'x02'] },
  { group: 'words', text: 'banco de alimentos', relevant: ['f02'] },
  { group: 'words', text: 'esterilización de mascotas', relevant: ['a02'] },
  { group: 'words', text: 'hackathon', relevant: ['l02'] },
  { group: 'words', text: 'Pachacamac', relevant: ['c01'] },
  // Mixed: no accents, partial words or a mix of both groups.
  { group: 'mixed', text: 'beca para maestria en alemania', relevant: ['s02', 's03'] },
  { group: 'mixed', text: 'educacion ambiental con escolares', relevant: ['v03'] },
  { group: 'mixed', text: 'practicas en ministerio', relevant: ['i04', 'i01'] },
  { group: 'mixed', text: 'reforestacion', relevant: ['v02'] },
  { group: 'mixed', text: 'apoyo a comunidades rurales', relevant: ['e05', 'f04', 'x03'] },
  { group: 'mixed', text: 'liderazgo para jovenes', relevant: ['l01'] },
  { group: 'mixed', text: 'cambio climatico', relevant: ['l04', 'w01'] },
  { group: 'mixed', text: 'donar sangre', relevant: ['h05'] },
];
