import type {
  ExternalOpportunityInput,
  OpportunityType,
  StudyLevel,
} from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import {
  OpportunitySource,
  type PageFetcher,
} from '../../../application/ports/opportunity-source.port.js';
import { decodeEntities, textOf } from '../http/html.js';
import {
  publishedOrNextYear,
  spanishDate,
  type SourceDeadline,
} from './deadlines.js';

const PROGRAMS_SITE = 'https://gestion.fundacioncarolina.es';
const PROGRAMS = `${PROGRAMS_SITE}/programas`;
/** Pages of the official site whose title is "Convocatoria de becas YYYY-YYYY". */
const CALL_PAGES =
  'https://www.fundacioncarolina.es/wp-json/wp/v2/pages?search=convocatoria%20de%20becas&per_page=20&_fields=title,content';

/** Areas exclusive to other nationalities or institutions: not for students in Peru. */
const NOT_FOR_PERU = /brasile|paraguay|mexican|tordesillas/i;

/** Which deadline of the call each program follows. */
type Calendar = 'postgraduate' | 'summer' | 'doctorate';

export interface CarolinaProgram {
  id: string;
  title: string;
  institution: string;
  section: string;
  area: string;
}

/** Programs of the call, in their section (h6) and area (accordion). */
export function parseCarolinaPrograms(html: string): CarolinaProgram[] {
  const programs = new Map<string, CarolinaProgram>();
  const tokens =
    /<h6[^>]*>([\s\S]*?)<\/h6>|<span\s+style="font-size:12px;">([\s\S]*?)<\/span>|<a\s+href="?\/programas\/(\d+)"?\s*>\s*<p\s+class="prog-desc">([\s\S]*?)<\/p>\s*<p\s+class="prog-ent">([\s\S]*?)<\/p>/g;
  let section = '';
  let area = '';
  for (const [, heading, accordion, id, title, institution] of html.matchAll(
    tokens,
  )) {
    if (heading !== undefined) [section, area] = [textOf(heading), ''];
    else if (accordion !== undefined) area = textOf(accordion);
    else if (!programs.has(id)) {
      programs.set(id, {
        id,
        title: textOf(title),
        institution: textOf(institution),
        section,
        area,
      });
    }
  }
  return [...programs.values()];
}

/** Deadlines in the «Plazos» paragraph of the call page, by calendar. */
export function parseCarolinaCall(
  callText: string,
): Partial<Record<Calendar, string>> {
  const plazos = callText.search(/plazos de presentaci/i);
  const text = plazos >= 0 ? callText.slice(plazos) : callText;
  const month = '([a-záéíóú]+)';
  const postgraduate = new RegExp(
    `posgrado[^.]*?\\bal\\s+(\\d{1,2})\\s+de\\s+${month}\\s+de\\s+(\\d{4})`,
    'i',
  ).exec(text);
  if (!postgraduate) return {};
  const year = postgraduate[3];
  const summer = new RegExp(
    `(?:ECV|Escuela Complutense de Verano)[^.]*?cerrar[áa]\\s+el\\s+(\\d{1,2})\\s+de\\s+${month}`,
    'i',
  ).exec(text);
  const doctorate = new RegExp(
    `doctorado[^.]*?finalizar[áa]\\s+el\\s+(\\d{1,2})\\s+de\\s+${month}`,
    'i',
  ).exec(text);
  const dates: Partial<Record<Calendar, string | null>> = {
    postgraduate: spanishDate(postgraduate[1], postgraduate[2], year),
    summer: summer ? spanishDate(summer[1], summer[2], year) : null,
    doctorate: doctorate ? spanishDate(doctorate[1], doctorate[2], year) : null,
  };
  return Object.fromEntries(
    Object.entries(dates).filter(([, date]) => date),
  ) as Partial<Record<Calendar, string>>;
}

/** The latest «Convocatoria de becas YYYY-YYYY» among the official pages, as text. */
export function latestCarolinaCall(pagesJson: string): string | null {
  const pages = JSON.parse(pagesJson) as {
    title?: { rendered?: string };
    content?: { rendered?: string };
  }[];
  const calls = pages
    .map((page) => ({
      year: /convocatoria de becas (\d{4})-\d{4}/i.exec(
        decodeEntities(page.title?.rendered ?? ''),
      )?.[1],
      content: page.content?.rendered ?? '',
    }))
    .filter(
      (call): call is { year: string; content: string } =>
        call.year !== undefined,
    )
    .sort((a, b) => b.year.localeCompare(a.year));
  return calls[0] ? textOf(calls[0].content) : null;
}

interface Kind {
  type: OpportunityType;
  levels: StudyLevel[];
  calendar: Calendar;
}

function kindOf({ title, section, area }: CarolinaProgram): Kind {
  const where = `${section} ${area}`;
  if (/escuela complutense de verano/i.test(where))
    return { type: 'summer_school', levels: ['graduate'], calendar: 'summer' };
  if (/postdoctoral/i.test(where))
    return { type: 'research', levels: ['postdoc'], calendar: 'doctorate' };
  if (/doctorado/i.test(where))
    return {
      type: 'scholarship',
      levels: ['doctorate'],
      calendar: 'doctorate',
    };
  if (/movilidad/i.test(where))
    return {
      type: 'research',
      levels: ['doctorate', 'postdoc'],
      calendar: 'doctorate',
    };
  return {
    type: 'scholarship',
    levels: /m[áa]ster/i.test(title) ? ['masters'] : ['graduate'],
    calendar: 'postgraduate',
  };
}

const labelOf = (type: OpportunityType) =>
  ({
    summer_school: 'Beca de la Fundación Carolina para un curso de verano',
    research:
      'Beca de la Fundación Carolina para una estancia de investigación',
  })[type as string] ?? 'Beca de la Fundación Carolina';

/** Scholarships of the Fundación Carolina call that people in Peru can apply to. */
export function parseCarolina(
  html: string,
  deadlines: Partial<Record<Calendar, string>>,
  today: string,
): ExternalOpportunityInput[] {
  return parseCarolinaPrograms(html)
    .filter((program) => !NOT_FOR_PERU.test(program.area))
    .map((program) => {
      const kind = kindOf(program);
      const published = deadlines[kind.calendar];
      const deadline: SourceDeadline | null = published
        ? publishedOrNextYear(published, today)
        : null;
      return {
        sourceKey: program.id,
        type: kind.type,
        title: program.title,
        institutionName: program.institution
          ? `Fundación Carolina · ${program.institution}`
          : 'Fundación Carolina',
        officialUrl: `${PROGRAMS}/${program.id}`,
        summary: [
          `${labelOf(kind.type)}, que impulsa la formación de profesionales de Iberoamérica en España.`,
          'La convocatoria abre una vez al año; los requisitos, la cobertura y la postulación están en la página oficial del programa.',
        ].join(' '),
        requirements: null,
        deadline: deadline?.date ?? null,
        deadlineEstimated: deadline?.estimated ?? false,
        funding: 'partial',
        destinationCountry: 'España',
        studyLevels: kind.levels,
        eligibility: 'Nacionales de países iberoamericanos, incluido el Perú',
        remote: false,
      } satisfies ExternalOpportunityInput;
    });
}

/** Scholarship programs of the Fundación Carolina (Spain) for Ibero-America. */
export class FundacionCarolinaSource extends OpportunitySource {
  readonly key = 'fundacion-carolina';

  constructor(
    private readonly pages: PageFetcher,
    private readonly today: () => string = () =>
      new Date().toISOString().slice(0, 10),
  ) {
    super();
  }

  async fetch(): Promise<ExternalOpportunityInput[]> {
    const html = await this.pages.text(PROGRAMS);
    // Without the call page the programs are still listed, only without a deadline.
    const call = await this.pages
      .text(CALL_PAGES)
      .then(latestCarolinaCall)
      .catch(() => null);
    return parseCarolina(
      html,
      call ? parseCarolinaCall(call) : {},
      this.today(),
    );
  }
}
