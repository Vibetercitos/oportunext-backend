import type { ExternalOpportunityInput } from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import { OpportunitySource, type PageFetcher } from '../../../application/ports/opportunity-source.port.js';
import { decodeEntities, textOf } from '../http/html.js';

const CATALOGUE = 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en';
const MAX_PAGES = 20;

/** Joint master programmes of one catalogue page (official site, name and acronym). */
export function parseErasmusMundusPage(html: string): ExternalOpportunityInput[] {
  const cards = html.split(/<article\s+class="ecl-card"/).slice(1);
  return cards.flatMap((card) => {
    const link = /<div class="ecl-content-block__title">\s*<a\s+href="([^"]+)"/.exec(card);
    const label = /<span\s+class="ecl-link__label">([\s\S]*?)<\/span>/.exec(card);
    if (!link || !label) return [];
    const officialUrl = decodeEntities(link[1]).trim();
    const title = textOf(label[1]);
    if (!/^https?:\/\//.test(officialUrl) || !title) return [];
    const description = /<div class="ecl-content-block__description">([\s\S]*?)<\/div>/.exec(card)?.[1] ?? '';
    const project = /projects\/search\/details\/(\d+)/.exec(description)?.[1];
    const acronym = /^([^<]+?)\s+-\s+Project overview/i.exec(textOf(description))?.[1]?.trim();
    return [
      {
        sourceKey: project ?? officialUrl.replace(/\/+$/, '').toLowerCase(),
        type: 'scholarship',
        title,
        institutionName: 'Erasmus Mundus (Unión Europea)',
        officialUrl,
        summary: [
          `Maestría conjunta Erasmus Mundus${acronym ? ` (${acronym})` : ''} que dictan varias universidades europeas: se estudia en al menos dos países y se obtiene un título doble, múltiple o conjunto.`,
          'Los programas ofrecen becas de la Unión Europea que cubren matrícula, viaje y manutención, abiertas a estudiantes de cualquier país, incluida América Latina.',
          'Cada consorcio publica sus fechas, requisitos e idiomas en su sitio oficial.',
        ].join(' '),
        requirements: 'Grado de bachiller o equivalente al iniciar la maestría.',
        deadline: null,
        deadlineEstimated: false,
        funding: 'full',
        destinationCountry: 'Unión Europea',
        studyLevels: ['masters'],
        eligibility: 'Estudiantes de cualquier nacionalidad',
        remote: false,
      } satisfies ExternalOpportunityInput,
    ];
  });
}

/** Official Erasmus Mundus catalogue of the European Commission (EACEA). */
export class ErasmusMundusSource extends OpportunitySource {
  readonly key = 'erasmus_mundus';

  constructor(private readonly pages: PageFetcher) {
    super();
  }

  async fetch(): Promise<ExternalOpportunityInput[]> {
    const items: ExternalOpportunityInput[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const found = parseErasmusMundusPage(await this.pages.text(`${CATALOGUE}?page=${page}`));
      if (found.length === 0) break;
      items.push(...found);
    }
    return items;
  }
}
