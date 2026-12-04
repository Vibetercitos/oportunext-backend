import type {
  ExternalOpportunityInput,
  OpportunityType,
  StudyLevel,
} from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import { OpportunitySource, type PageFetcher } from '../../../application/ports/opportunity-source.port.js';

const DATA = 'https://www2.daad.de/bundles/daadstipendiendatenbanklsh/data/a/js';
/** Country id of Peru in the DAAD scholarship database. */
export const DAAD_PERU = 59;
const DETAIL =
  'https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?status=&origin=59&subjectGrps=&daad=&intention=&q=&page=1&back=1&detail=';

interface DaadProgram {
  sapProgid: number;
  programmnameEn: string;
  isDaad: number;
  status: number[];
  origin: number[];
  intentions: number[];
}

interface DaadDeadline {
  id: number;
  countries: Record<string, { en: string }[]> | [];
}

const LEVELS: Record<number, StudyLevel> = { 1: 'undergraduate', 3: 'graduate', 4: 'doctorate', 2: 'postdoc', 5: 'professional' };
const LEVEL_NAMES: Record<StudyLevel, string> = {
  undergraduate: 'estudiantes de pregrado',
  graduate: 'egresados',
  masters: 'estudiantes de maestría',
  doctorate: 'doctorandos',
  postdoc: 'investigadores con doctorado',
  professional: 'docentes universitarios',
};
const PURPOSES: Record<number, string> = {
  1: 'estudios',
  2: 'investigación o doctorado',
  3: 'cursos de idioma',
  4: 'prácticas',
  5: 'docencia',
};

/** Reads the array inside `var x = TAFFY([...]);`, the format of the DAAD data files. */
export function taffy<T>(script: string): T[] {
  const start = script.indexOf('TAFFY(');
  const end = script.lastIndexOf(')');
  if (start < 0 || end <= start) throw new Error('Formato de datos del DAAD desconocido');
  return JSON.parse(script.slice(start + 6, end)) as T[];
}

function typeOf(intentions: number[]): OpportunityType {
  if (intentions.includes(1)) return 'scholarship';
  if (intentions.includes(2)) return 'research';
  if (intentions.includes(4)) return 'internship';
  if (intentions.includes(3)) return 'summer_school';
  return 'scholarship';
}

/** Earliest deadline for Peru that has not passed (dates come as DD.MM.YYYY). */
export function nextDeadline(deadline: DaadDeadline | undefined, today: string): string | null {
  if (!deadline || Array.isArray(deadline.countries)) return null;
  const texts = (deadline.countries[String(DAAD_PERU)] ?? []).map((entry) => entry.en);
  const dates = texts
    .flatMap((text) => [...text.matchAll(/\b(\d{2})\.(\d{2})\.(\d{4})\b/g)])
    .map(([, day, month, year]) => `${year}-${month}-${day}`)
    .filter((date) => date >= today)
    .sort();
  return dates[0] ?? null;
}

const list = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;

/** Programs of the DAAD database open to applicants from Peru, with a summary written by oXtunity. */
export function parseDaad(scholarships: string, deadlines: string, today: string): ExternalOpportunityInput[] {
  const byProgram = new Map(taffy<DaadDeadline>(deadlines).map((deadline) => [deadline.id, deadline]));
  return taffy<DaadProgram>(scholarships)
    .filter((program) => program.origin?.includes(DAAD_PERU) && program.programmnameEn?.trim())
    .map((program) => {
      const title = program.programmnameEn.trim();
      const studyLevels = [...new Set(program.status.map((id) => LEVELS[id]).filter(Boolean))];
      const purposes = program.intentions.map((id) => PURPOSES[id]).filter(Boolean);
      const sponsor = program.isDaad
        ? 'DAAD (Servicio Alemán de Intercambio Académico)'
        : (title.includes(':') ? title.slice(0, title.indexOf(':')).trim() : 'Institución alemana (vía DAAD)');
      const summary = [
        `Programa ${program.isDaad ? 'del DAAD' : 'listado en la base de datos de becas del DAAD'} para ${
          purposes.length ? list(purposes) : 'estudiar o investigar'
        } en Alemania, abierto a postulantes de Perú.`,
        studyLevels.length ? `Dirigido a ${list(studyLevels.map((level) => LEVEL_NAMES[level]))}.` : '',
        'Los montos, requisitos y fechas de postulación están en la ficha oficial del DAAD.',
      ].filter(Boolean).join(' ');
      return {
        sourceKey: String(program.sapProgid),
        type: typeOf(program.intentions),
        title,
        institutionName: sponsor,
        officialUrl: `${DETAIL}${program.sapProgid}`,
        summary,
        requirements: null,
        deadline: nextDeadline(byProgram.get(program.sapProgid), today),
        funding: null,
        destinationCountry: 'Alemania',
        studyLevels,
        eligibility: 'Postulantes de Perú',
        remote: false,
      } satisfies ExternalOpportunityInput;
    });
}

export class DaadSource extends OpportunitySource {
  readonly key = 'daad';

  constructor(
    private readonly pages: PageFetcher,
    private readonly today: () => string = () => new Date().toISOString().slice(0, 10),
  ) {
    super();
  }

  async fetch(): Promise<ExternalOpportunityInput[]> {
    const scholarships = await this.pages.text(`${DATA}/scholarships.js`);
    const deadlines = await this.pages.text(`${DATA}/deadlines.js`);
    return parseDaad(scholarships, deadlines, this.today());
  }
}
