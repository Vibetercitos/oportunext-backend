import type { OpportunityField } from './opportunity-field.js';

/**
 * Keyword rules of the field classifier (add-clasificacion-areas, D2): the
 * baseline the trained model had to beat, and 7 of its features. Port of
 * `ml/field-classifier/rules.mjs`, which is the reference; a test checks both
 * give the same fields for the 480 labeled opportunities (data/rules.csv).
 */

/** Lowercase, without accents, punctuation as spaces, padded with spaces. */
function normalize(text: string): string {
  return ` ${text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
}

/** Sponsors in brackets do not say anything about the discipline (guide, rule 1). */
const stripSponsors = (title: string): string =>
  title.replace(/\([^)]*\)/g, ' ');

const PATTERNS: Record<Exclude<OpportunityField, 'any_field'>, RegExp> = {
  natural_sciences:
    /\b(physic\w*|fisica\w*|chemi\w*|quimica\w*|biolog\w*|bioquimica|mathemat\w*|matematic\w*|statistic\w*|estadistic\w*|geolog\w*|geoscien\w*|earth|ocean\w*|marin\w*|marine|astro\w*|ecolog\w*|biodivers\w*|climat\w*|clima|microbiolog\w*|genetic\w*|genetica|natural sciences|ciencias naturales)\b/,
  engineering:
    /\b(engineer\w*|ingenier\w*|technolog\w*|tecnolog\w*|comput\w*|software|data science|ciencia de datos|robot\w*|mecatronica|mechatronic\w*|electr\w*|energ\w*|power|telecom\w*|informatic\w*|artificial intelligence|inteligencia artificial|cyber\w*|ciberseg\w*|materials|materiales|mechanic\w*|mecanica|construc\w*|edificacion|aerospace|aeronaut\w*|automat\w*|photonic\w*|nano\w*|quantum|industrial|manufactur\w*|puertos|costas|naval|mining|minas|stem)\b/,
  medical_sciences:
    /\b(health|salud|medic\w*|clinic\w*|clinica|nurs\w*|enfermeria|pharma\w*|farmac\w*|epidemiolog\w*|neuro\w*|biomedic\w*|tropical\w*|disease\w*|enfermedades|nutri\w*|dent\w*|odontolog\w*|cancer|oncolog\w*|cardio\w*|gerontolog\w*|sanitari\w*|public health)\b/,
  agricultural_sciences:
    /\b(agri\w*|agro\w*|agronom\w*|food|aliment\w*|forest\w*|fores\w*|soil|suelos|veterinar\w*|fisher\w*|pesca|aquacult\w*|acuicult\w*|crop\w*|cultivos|vitic\w*|enolog\w*)\b/,
  social_sciences:
    /\b(econom\w*|business|empresa\w*|management|gestion|direccion|administra\w*|mba|financ\w*|finanz\w*|law|laws|derecho\w*|juridic\w*|legal|politic\w*|international relations|relaciones internacionales|sociolog\w*|social|sociales|educat\w*|educacion|pedagog\w*|communicat\w*|comunicacion|periodismo|journalism|marketing|touris\w*|turismo|development|desarrollo|cooperacion|cooperation|migra\w*|gender|genero|urban\w*|territor\w*|security|seguridad|defens\w*|estrateg\w*|strateg\w*|human rights|derechos humanos|hacienda|public policy|politicas publicas|psicolog\w*|psycholog\w*|mediacion|gobernanza|governance|logistic\w*)\b/,
  humanities:
    /\b(histor\w*|philosoph\w*|filosof\w*|literat\w*|linguist\w*|lingu\w*|language\w*|idioma\w*|lengua\w*|translat\w*|traduccion|arts?|artes|artistic\w*|music\w*|musica|film|cine|heritage|patrimonio|archaeolog\w*|arqueolog\w*|cultur\w*|museo\w*|museum\w*|comisariado|curatorial|theolog\w*|teolog\w*|religio\w*|design|diseno|humanities|humanidades|performing)\b/,
};

/** Programs that name no discipline (guide, rule 5). */
const GENERIC =
  /\b(research grants?|scholarships?|stipend\w*|becas?|doctorado|doctoral|phd|postdoc\w*|postdoctoral\w*|estancias?|fellowships?|exchange|intercambio|movilidad|mobility|cotutelle|visiting)\b/;

/**
 * Fields the keyword rules give: up to two, ordered by the number of keyword
 * hits (ties keep the order above); `any_field` when only generic words
 * appear; [] when nothing matches.
 */
export function ruleFields(
  title: string,
  institution: string | null = '',
): OpportunityField[] {
  const text = normalize(`${stripSponsors(title)} ${institution ?? ''}`);
  const hits = (Object.entries(PATTERNS) as [OpportunityField, RegExp][])
    .map(
      ([field, pattern]) =>
        [field, text.match(new RegExp(pattern, 'g'))?.length ?? 0] as const,
    )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  if (hits.length > 0) return hits.slice(0, 2).map(([field]) => field);
  return GENERIC.test(text) ? ['any_field'] : [];
}
