/**
 * Offline evaluation set of the Matching IA (ADR-018, add-matching-feedback).
 *
 * Synthetic volunteers against a fixed catalog of opportunities in Lima (plus
 * Arequipa, to check the distance filter). For each volunteer, `relevant`
 * lists the opportunities a person with that profile would plausibly apply
 * to, judged by hand and not derived from the scoring rules, so the model is
 * not graded against itself.
 *
 * The labels were set by one person: the team must review them. If a label
 * changes, rerun `npm run eval:matching` and update MIN_PRECISION_AT_5.
 * The set is small: it catches regressions and compares versions of the
 * weights; it does not measure precision in production.
 */
import type { CandidateOpportunity } from '../../src/modules/recommendation/domain/recommendation.js';

type Point = { lat: number; lng: number };

/** Approximate centers of the districts used by the set. */
export const DISTRICTS = {
  miraflores: { lat: -12.1211, lng: -77.0297 },
  sanJuanDeLurigancho: { lat: -11.98, lng: -77.0 },
  comas: { lat: -11.9333, lng: -77.05 },
  villaMariaDelTriunfo: { lat: -12.16, lng: -76.94 },
  surco: { lat: -12.145, lng: -76.99 },
  callao: { lat: -12.056, lng: -77.118 },
  chorrillos: { lat: -12.17, lng: -77.02 },
  lurin: { lat: -12.2747, lng: -76.8703 },
  lince: { lat: -12.085, lng: -77.035 },
  brena: { lat: -12.06, lng: -77.05 },
  arequipa: { lat: -16.3989, lng: -71.535 },
} satisfies Record<string, Point>;

export interface EvalOpportunity extends Omit<CandidateOpportunity, 'distanceKm'> {
  title: string;
  /** Null for remote opportunities. */
  location: Point | null;
}

const opportunity = (
  id: string,
  organizationId: string,
  title: string,
  category: string | null,
  modality: EvalOpportunity['modality'],
  timeSlots: string[],
  skills: string[],
  location: Point | null,
): EvalOpportunity => ({ id, organizationId, title, category, modality, timeSlots, skills, location });

export const CATALOG: EvalOpportunity[] = [
  opportunity('o01', 'sembrando', 'Tutorías de matemática en San Juan de Lurigancho', 'education', 'in_person', ['weekends'], ['Matemática', 'Enseñanza'], DISTRICTS.sanJuanDeLurigancho),
  opportunity('o02', 'ayni', 'Clases de lectura virtuales para primaria', 'education', 'remote', ['weekday_evenings'], ['Lectura en voz alta', 'Enseñanza'], null),
  opportunity('o03', 'ayni', 'Mentoría para niñas en Villa María del Triunfo', 'education', 'hybrid', ['weekends'], ['Trabajo con niños', 'Liderazgo'], DISTRICTS.villaMariaDelTriunfo),
  opportunity('o04', 'rio-vivo', 'Talleres de reciclaje en Comas', 'environment', 'in_person', ['weekends'], ['Educación ambiental', 'Comunicación'], DISTRICTS.comas),
  opportunity('o05', 'rio-vivo', 'Limpieza de playa en Chorrillos', 'environment', 'in_person', ['weekends'], ['Trabajo en equipo'], DISTRICTS.chorrillos),
  opportunity('o06', 'lomas-verdes', 'Reforestación de lomas en Villa María del Triunfo', 'environment', 'in_person', ['weekends'], ['Trabajo en equipo', 'Jardinería'], DISTRICTS.villaMariaDelTriunfo),
  opportunity('o07', 'red-salud', 'Charlas de primeros auxilios en colegios de Surco', 'health', 'in_person', ['weekday_afternoons'], ['Primeros auxilios', 'Oratoria'], DISTRICTS.surco),
  opportunity('o08', 'red-salud', 'Acompañamiento a adultos mayores en Miraflores', 'health', 'in_person', ['weekday_mornings'], ['Escucha activa', 'Paciencia'], DISTRICTS.miraflores),
  opportunity('o09', 'salud-callao', 'Apoyo en el triaje de una campaña médica en el Callao', 'health', 'in_person', ['weekends'], ['Enfermería', 'Primeros auxilios'], DISTRICTS.callao),
  opportunity('o10', 'cultura-viva', 'Orientación al público en eventos culturales', 'culture', 'in_person', ['weekends'], ['Atención al público', 'Idiomas', 'Organización de eventos'], DISTRICTS.lince),
  opportunity('o11', 'cultura-viva', 'Talleres de teatro para adolescentes en Comas', 'culture', 'in_person', ['weekday_afternoons'], ['Teatro', 'Trabajo con jóvenes'], DISTRICTS.comas),
  opportunity('o12', 'puentes', 'Traducción de materiales para ONG', 'culture', 'remote', [], ['Inglés', 'Traducción', 'Redacción'], null),
  opportunity('o13', 'olla-solidaria', 'Olla común: cocina y reparto en San Juan de Lurigancho', 'food', 'in_person', ['weekday_mornings'], ['Cocina', 'Trabajo en equipo'], DISTRICTS.sanJuanDeLurigancho),
  opportunity('o14', 'banco-alimentos', 'Clasificación de donaciones en el banco de alimentos', 'food', 'in_person', ['weekends'], ['Logística', 'Trabajo en equipo'], DISTRICTS.callao),
  opportunity('o15', 'patitas', 'Paseo de perros rescatados en Lurín', 'animals', 'in_person', ['weekends'], ['Cuidado de animales'], DISTRICTS.lurin),
  opportunity('o16', 'patitas', 'Diseño de publicaciones para un albergue de animales', 'animals', 'remote', [], ['Diseño gráfico', 'Redes sociales'], null),
  opportunity('o17', 'codigo-social', 'Desarrollo web para una ONG educativa', 'education', 'remote', ['weekday_evenings'], ['Programación', 'Desarrollo web'], null),
  opportunity('o18', 'codigo-social', 'Clases de computación para adultos mayores en Miraflores', 'education', 'in_person', ['weekday_mornings'], ['Computación', 'Paciencia', 'Enseñanza'], DISTRICTS.miraflores),
  opportunity('o19', 'arequipa-educa', 'Taller de matemática en Arequipa', 'education', 'in_person', ['weekends'], ['Matemática', 'Enseñanza'], DISTRICTS.arequipa),
  opportunity('o20', 'aves-peru', 'Monitoreo de aves en los Pantanos de Villa', 'environment', 'in_person', ['weekday_mornings'], ['Fotografía', 'Biología'], DISTRICTS.chorrillos),
  opportunity('o21', 'lomas-verdes', 'Huertos urbanos en Surco', 'environment', 'in_person', ['weekday_afternoons'], ['Jardinería', 'Educación ambiental'], DISTRICTS.surco),
  opportunity('o22', 'derecho-justo', 'Asesoría legal gratuita', null, 'remote', ['weekday_evenings'], ['Derecho', 'Redacción'], null),
  opportunity('o23', 'linea-amiga', 'Escucha telefónica para personas en crisis', 'health', 'remote', ['weekday_evenings'], ['Psicología', 'Escucha activa'], null),
  opportunity('o24', 'ayni', 'Lectura de cuentos en un hospital del niño', 'education', 'in_person', ['weekday_afternoons'], ['Lectura en voz alta', 'Trabajo con niños'], DISTRICTS.brena),
  opportunity('o25', 'sembrando', 'Tutorías virtuales de matemática para secundaria', 'education', 'remote', ['weekends'], ['Matemática', 'Enseñanza'], null),
  opportunity('o26', 'olla-solidaria', 'Reparto de canastas en Comas', 'food', 'in_person', ['weekends'], ['Logística', 'Conducción'], DISTRICTS.comas),
  opportunity('o27', 'museo-vivo', 'Guías en el museo de sitio de Pachacamac', 'culture', 'in_person', ['weekends'], ['Atención al público', 'Historia'], DISTRICTS.lurin),
];

export interface EvalVolunteer {
  name: string;
  skills: string[];
  interests: string[];
  availability: string | null;
  /** Null when the profile has no recognized district. */
  district: Point | null;
  relevant: string[];
  /** Why those are the relevant ones. */
  rationale: string;
}

export const VOLUNTEERS: EvalVolunteer[] = [
  {
    name: 'Lucía, docente en Miraflores',
    skills: ['Enseñanza', 'Trabajo con niños', 'Matemática', 'Lectura en voz alta'],
    interests: ['educacion', 'medio_ambiente'],
    availability: 'weekends',
    district: DISTRICTS.miraflores,
    relevant: ['o01', 'o25', 'o03', 'o02', 'o24', 'o05'],
    rationale: 'Enseña matemática y lectura a niños; aceptaría un horario entre semana para leer o dar clases, y una jornada ambiental de fin de semana cerca.',
  },
  {
    name: 'Diego, programador en San Juan de Lurigancho',
    skills: ['Programación', 'Desarrollo web', 'Diseño gráfico'],
    interests: ['educacion'],
    availability: 'weekday_evenings',
    district: DISTRICTS.sanJuanDeLurigancho,
    relevant: ['o17', 'o16', 'o02'],
    rationale: 'Aporta con lo técnico y a distancia por las noches; las clases virtuales de lectura encajan con su interés en educación.',
  },
  {
    name: 'Rosa, promotora ambiental en Comas',
    skills: ['Educación ambiental', 'Comunicación', 'Jardinería'],
    interests: ['medio_ambiente'],
    availability: 'weekends',
    district: DISTRICTS.comas,
    relevant: ['o04', 'o06', 'o21', 'o05'],
    rationale: 'Todo lo ambiental donde use sus habilidades; los huertos son entre semana, pero son exactamente lo suyo.',
  },
  {
    name: 'Carlos, enfermero en el Callao',
    skills: ['Enfermería', 'Primeros auxilios', 'Escucha activa'],
    interests: ['salud'],
    availability: 'weekends',
    district: DISTRICTS.callao,
    relevant: ['o09', 'o07', 'o08', 'o23'],
    rationale: 'Salud en cualquier formato donde use enfermería, primeros auxilios o escucha.',
  },
  {
    name: 'Ana, profesora de matemática en Arequipa',
    skills: ['Matemática', 'Enseñanza'],
    interests: ['educacion'],
    availability: 'weekends',
    district: DISTRICTS.arequipa,
    relevant: ['o19', 'o25', 'o02'],
    rationale: 'Lo presencial de Lima le queda lejos; solo lo de Arequipa y lo virtual de educación.',
  },
  {
    name: 'Mateo, cocinero sin distrito en el perfil',
    skills: ['Cocina', 'Logística', 'Trabajo en equipo'],
    interests: ['alimentacion'],
    availability: 'flexible',
    district: null,
    relevant: ['o13', 'o14', 'o26'],
    rationale: 'Alimentación, donde sirven la cocina y la logística.',
  },
  {
    name: 'Valeria, organizadora de eventos en Surco',
    skills: ['Atención al público', 'Inglés', 'Organización de eventos'],
    interests: ['cultura'],
    availability: 'weekends',
    district: DISTRICTS.surco,
    relevant: ['o10', 'o27', 'o12'],
    rationale: 'Cultura con público, eventos o inglés.',
  },
  {
    // Synonyms that share no word with the catalog: the case TF-IDF misses
    // and embeddings (second stage, ADR-018) should improve.
    name: 'Sofía, estudiante de educación que escribe sus habilidades con otras palabras',
    skills: ['Docencia', 'Apoyo escolar', 'Cuentacuentos'],
    interests: ['educacion'],
    availability: 'weekends',
    district: DISTRICTS.surco,
    relevant: ['o01', 'o25', 'o03', 'o24', 'o02'],
    rationale: 'Docencia ≈ enseñanza y cuentacuentos ≈ lectura en voz alta: tutorías, mentoría y lectura con niños.',
  },
  {
    name: 'Jorge, jubilado en Miraflores',
    skills: ['Computación', 'Paciencia', 'Escucha activa'],
    interests: ['salud', 'educacion'],
    availability: 'weekday_mornings',
    district: DISTRICTS.miraflores,
    relevant: ['o18', 'o08', 'o23'],
    rationale: 'Acompañar o enseñar computación a adultos mayores cerca de casa, o escuchar por teléfono.',
  },
];

/** Kilometers between two points (haversine). */
export function distanceKm(from: Point, to: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
