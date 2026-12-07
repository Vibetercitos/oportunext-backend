import type {
  ExternalOpportunityInput,
  OpportunityType,
  StudyLevel,
} from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import {
  OpportunitySource,
  type PageFetcher,
} from '../../../application/ports/opportunity-source.port.js';
import { textOf } from '../http/html.js';
import { spanishDate } from './deadlines.js';

/** Posts of the «abiertas» category (8) of PROCIENCIA: its open calls. */
const OPEN_CALLS =
  'https://prociencia.gob.pe/wp-json/wp/v2/posts?categories=8&per_page=50&_fields=id,link,title,content';

interface Post {
  id: number;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
}

/** "Fecha de cierre: Jueves, 08 de octubre de 2026 a las 13:00" (the site sometimes omits a space). */
export function procienciaDeadline(text: string): string | null {
  const match =
    /fecha\s+de\s+cierre\s*:?\s*(?:[a-záéíóú]+\s*,\s*)?(\d{1,2})\s+de\s+([a-záéíóú]+?)\s*de\s+(\d{4})/i.exec(
      text,
    );
  return match ? spanishDate(match[1], match[2], match[3]) : null;
}

function kindOf(title: string): {
  type: OpportunityType;
  levels: StudyLevel[];
  what: string;
} {
  if (/pasant[íi]a/i.test(title))
    return {
      type: 'internship',
      levels: ['graduate', 'professional'],
      what: 'pasantías de investigación',
    };
  if (/movilidad|estancia/i.test(title))
    return {
      type: 'exchange',
      levels: ['graduate', 'professional'],
      what: 'estancias y movilidad de investigadores',
    };
  if (/doctor/i.test(title))
    return {
      type: 'scholarship',
      levels: ['doctorate'],
      what: 'estudios de doctorado',
    };
  if (/maestr/i.test(title))
    return {
      type: 'scholarship',
      levels: ['masters'],
      what: 'estudios de maestría',
    };
  if (/tesis/i.test(title))
    return {
      type: 'research',
      levels: ['undergraduate', 'graduate'],
      what: 'tesis de investigación',
    };
  if (/postdoc/i.test(title))
    return {
      type: 'research',
      levels: ['postdoc'],
      what: 'investigación posdoctoral',
    };
  return {
    type: 'research',
    levels: ['graduate', 'professional'],
    what: 'proyectos de investigación',
  };
}

/** Open calls of PROCIENCIA that have not closed (job offers are not calls). */
export function parseProciencia(
  json: string,
  today: string,
): ExternalOpportunityInput[] {
  const posts = JSON.parse(json) as Post[];
  return posts.flatMap((post) => {
    const title = textOf(post.title.rendered);
    if (/\bCS-INDV\b|^PE-PROCIENCIA-/i.test(title)) return [];
    const deadline = procienciaDeadline(textOf(post.content.rendered));
    if (deadline && deadline < today) return [];
    const kind = kindOf(title);
    return [
      {
        sourceKey: String(post.id),
        type: kind.type,
        title,
        institutionName: 'PROCIENCIA (CONCYTEC)',
        officialUrl: post.link,
        summary: [
          `Concurso de PROCIENCIA, el programa del CONCYTEC que financia ${kind.what} en el Perú.`,
          'Las bases, los requisitos y la postulación están en la página oficial del concurso.',
        ].join(' '),
        requirements: null,
        deadline,
        deadlineEstimated: false,
        funding: 'full',
        destinationCountry: 'Perú',
        studyLevels: kind.levels,
        eligibility:
          'Investigadores y estudiantes que cumplan las bases del concurso',
        remote: false,
      } satisfies ExternalOpportunityInput,
    ];
  });
}

/** Competitive funds for research, theses, internships and mobility of PROCIENCIA (Peru). */
export class ProcienciaSource extends OpportunitySource {
  readonly key = 'prociencia';

  constructor(
    private readonly pages: PageFetcher,
    private readonly today: () => string = () =>
      new Date().toISOString().slice(0, 10),
  ) {
    super();
  }

  async fetch(): Promise<ExternalOpportunityInput[]> {
    return parseProciencia(await this.pages.text(OPEN_CALLS), this.today());
  }
}
