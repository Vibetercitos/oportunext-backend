import {
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  type Explanation,
  type ScoredOpportunity,
  type VolunteerSnapshot,
} from './recommendation.js';

/**
 * Reasons and warnings built only from the components that weighed in the
 * score, so an explanation never claims something the data does not support.
 */
export class ExplanationBuilder {
  explain(volunteer: VolunteerSnapshot, item: ScoredOpportunity): Explanation {
    const { candidate, components } = item;
    const reasons: string[] = [];
    const warnings: string[] = [];

    if (item.matchedSkills.length > 0) {
      reasons.push(`Coincide en ${joinSpanish(item.matchedSkills.slice(0, 3))}.`);
    }
    if (components.cause === 1 && candidate.category) {
      reasons.push(`Es de ${CATEGORY_LABELS[candidate.category] ?? candidate.category}, una causa que te interesa.`);
    }
    if (components.schedule === 1) {
      reasons.push(
        volunteer.availability === 'flexible'
          ? 'Tu disponibilidad flexible encaja con su horario.'
          : `Es ${AVAILABILITY_LABELS[volunteer.availability ?? ''] ?? 'en tu horario'}, cuando tienes disponibilidad.`,
      );
    } else if (components.schedule === 0) {
      warnings.push('El horario no coincide con tu disponibilidad.');
    }
    if (candidate.modality === 'remote') {
      reasons.push('Es virtual.');
    } else if (candidate.distanceKm !== null && candidate.distanceKm <= 25) {
      reasons.push(`Está a ${formatKm(candidate.distanceKm)} de tu distrito.`);
    }
    if (volunteer.skills.length > 0 && item.missingSkills.length > 0) {
      warnings.push(`Pide habilidades que no están en tu perfil: ${joinSpanish(item.missingSkills.slice(0, 3))}.`);
    }
    return { reasons, warnings };
  }
}

/** "A", "A y B", "A, B y C". */
export function joinSpanish(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

function formatKm(km: number): string {
  return km < 1 ? 'menos de 1 km' : `${Math.round(km)} km`;
}
