import type {
  ExternalOpportunityInput,
  OpportunityType,
  StudyLevel,
} from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import { OpportunitySource, type PageFetcher } from '../../../application/ports/opportunity-source.port.js';
import { annualDateIn, nextAnnual, type SourceDeadline } from './deadlines.js';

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
  general?: { en: string };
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

/**
 * Next deadline for Peru (dates come as DD.MM.YYYY):
 * 1. the earliest published one that has not passed;
 * 2. a recurring date of the general text ("31 July of each year");
 * 3. if every published date passed, the same date a year later, flagged as
 *    estimated: the DAAD says deadlines are usually in the same period as the
 *    previous year and updates them once a year.
 */
export function nextDeadline(deadline: DaadDeadline | undefined, today: string): SourceDeadline | null {
  if (!deadline) return null;
  const texts = Array.isArray(deadline.countries)
    ? []
    : (deadline.countries[String(DAAD_PERU)] ?? []).map((entry) => entry.en);
  const published = texts
    .flatMap((text) => [...text.matchAll(/\b(\d{2})\.(\d{2})\.(\d{4})\b/g)])
    .map(([, day, month, year]) => ({ day: Number(day), month: Number(month), date: `${year}-${month}-${day}` }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = published.find(({ date }) => date >= today);
  if (upcoming) return { date: upcoming.date, estimated: false };
  const annual = annualDateIn(deadline.general?.en ?? '', today);
  if (annual) return { date: annual, estimated: false };
  const last = published.at(-1);
  const estimate = last ? nextAnnual(last.month, last.day, today) : null;
  return estimate ? { date: estimate, estimated: true } : null;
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
      const deadline = nextDeadline(byProgram.get(program.sapProgid), today);
      return {
        sourceKey: String(program.sapProgid),
        type: typeOf(program.intentions),
        title,
        institutionName: sponsor,
        officialUrl: `${DETAIL}${program.sapProgid}`,
        summary,
        requirements: null,
        deadline: deadline?.date ?? null,
        deadlineEstimated: deadline?.estimated ?? false,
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
