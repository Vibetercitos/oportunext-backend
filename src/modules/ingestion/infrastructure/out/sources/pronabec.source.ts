import type {
  ExternalOpportunityInput,
  StudyLevel,
} from '../../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import { OpportunitySource, type PageFetcher } from '../../../application/ports/opportunity-source.port.js';
import { textOf } from '../http/html.js';
import { isoDate } from './deadlines.js';

const SITE = 'https://www.gob.pe';
const CAMPAIGNS = `${SITE}/institucion/pronabec/campa%C3%B1as`;
/** Campaigns older than this are past calls, not current ones. */
const WINDOW_MONTHS = 16;

interface Campaign {
  id: string;
  path: string;
  title: string;
  publishedAt: string;
  description: string;
}

/** Campaign cards of the PRONABEC page on gob.pe (one per id). */
export function parsePronabecCampaigns(html: string): Campaign[] {
  const campaigns = new Map<string, Campaign>();
  const link = /<a[^>]*href="(\/institucion\/pronabec\/campa%C3%B1as\/(\d+)-[^"]*)"[^>]*>([^<]{3,})<\/a>/g;
  for (const match of html.matchAll(link)) {
    const [, path, id, rawTitle] = match;
    if (campaigns.has(id)) continue;
    const after = html.slice(match.index + match[0].length, match.index + match[0].length + 4000);
    const publishedAt = /datetime="(\d{4}-\d{2}-\d{2})/.exec(after)?.[1];
    if (!publishedAt) continue;
    const description = /-description"[^>]*>\s*<div[^>]*>([\s\S]*?)<\/div>/.exec(after)?.[1] ?? '';
    campaigns.set(id, { id, path, title: textOf(rawTitle), publishedAt, description: textOf(description) });
  }
  return [...campaigns.values()];
}

/** Name of the program without year or call number, to keep only its latest campaign. */
const programOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/\b(convocatoria|ordinaria)\b|\b20\d{2}\b|[-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function levelsOf(title: string): StudyLevel[] {
  if (/postdoc/i.test(title)) return ['postdoc'];
  if (/doctorado/i.test(title) && !/maestr/i.test(title)) return ['doctorate'];
  if (/bicentenario|posgrado|cooperaci[oó]n internacional/i.test(title)) return ['masters', 'doctorate'];
  if (/maestr|mba/i.test(title)) return ['masters'];
  if (/investigador|cient[ií]fic/i.test(title)) return ['doctorate', 'postdoc'];
  return ['undergraduate'];
}

const abroad = (title: string) => /internacional|bicentenario|extranjero|italia|irlanda|españa|francia|suiza|corea/i.test(title);

/** Current scholarship calls of PRONABEC, the newest campaign of each program. */
export function parsePronabec(html: string, today: string): ExternalOpportunityInput[] {
  const since = new Date(`${today}T00:00:00Z`);
  since.setUTCMonth(since.getUTCMonth() - WINDOW_MONTHS);
  const from = since.toISOString().slice(0, 10);
  const currentYear = Number(today.slice(0, 4));
  const latest = new Map<string, Campaign>();
  for (const campaign of parsePronabecCampaigns(html)) {
    if (!/\bbecas?\b|cr[ée]dito|apoyo econ[óo]mico/i.test(campaign.title) || campaign.publishedAt < from) continue;
    const campaignYears = [...campaign.title.matchAll(/\b20\d{2}\b/g)].map(([year]) => Number(year));
    if (campaignYears.length && Math.max(...campaignYears) < currentYear) continue;
    const program = programOf(campaign.title);
    const current = latest.get(program);
    if (!current || campaign.publishedAt > current.publishedAt) latest.set(program, campaign);
  }
  return [...latest.values()].map((campaign) => {
    const loan = /cr[ée]dito/i.test(campaign.title);
    return {
      sourceKey: campaign.id,
      type: 'scholarship',
      title: campaign.title,
      institutionName: 'PRONABEC (Programa Nacional de Becas y Crédito Educativo)',
      officialUrl: `${SITE}${campaign.path}`,
      summary: [
        `Convocatoria del PRONABEC, el programa de becas del Estado peruano${abroad(campaign.title) ? ', para estudiar en el extranjero' : ''}.`,
        campaign.description,
        'Las bases, requisitos y el cronograma de postulación están en la página oficial de la convocatoria.',
      ].filter(Boolean).join(' '),
      requirements: null,
      deadline: null,
      deadlineEstimated: false,
      funding: loan ? 'partial' : 'full',
      destinationCountry: abroad(campaign.title) ? null : 'Perú',
      studyLevels: levelsOf(campaign.title),
      eligibility: 'Peruanos que cumplan las bases de la convocatoria',
      remote: false,
    } satisfies ExternalOpportunityInput;
  });
}

const APPLICATION_PHASE =
  /postulaci[oó]n[^:.]{0,80}:\s*del\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+al\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/gi;

/**
 * Deadline of a campaign page: the end of its application phase in the
 * «Cronograma» ("Fase de postulación…: del 30/10/2026 al 13/11/2026"). With
 * several phases, the next one to close; if all closed, the last one, so the
 * call stops showing as open.
 */
export function pronabecDeadline(html: string, today: string): string | null {
  const text = textOf(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '));
  const schedule = text.search(/cronograma/i);
  const scope = schedule >= 0 ? text.slice(schedule, schedule + 3000) : text;
  const ends = [...scope.matchAll(APPLICATION_PHASE)]
    .map((match) => isoDate(Number(match[6]), Number(match[5]), Number(match[4])))
    .filter((date): date is string => date !== null)
    .sort();
  return ends.find((date) => date >= today) ?? ends.at(-1) ?? null;
}

/** Scholarship campaigns PRONABEC publishes on gob.pe. */
export class PronabecSource extends OpportunitySource {
  readonly key = 'pronabec';

  constructor(
    private readonly pages: PageFetcher,
    private readonly today: () => string = () => new Date().toISOString().slice(0, 10),
  ) {
    super();
  }

  async fetch(): Promise<ExternalOpportunityInput[]> {
    const today = this.today();
    const items = parsePronabec(await this.pages.text(CAMPAIGNS), today);
    const withDeadlines: ExternalOpportunityInput[] = [];
    for (const item of items) {
      // A campaign page that fails only loses its deadline, not the call.
      const page = await this.pages.text(item.officialUrl).catch(() => null);
      withDeadlines.push({ ...item, deadline: page ? pronabecDeadline(page, today) : null });
    }
    return withDeadlines;
  }
}
