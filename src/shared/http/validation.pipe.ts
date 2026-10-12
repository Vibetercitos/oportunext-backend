import {
  StandardSchemaValidationPipe,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';
import { ValidationError } from '../domain/application-error.js';

type Issue = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0][number];

function fieldOf(issue: Issue): string {
  const path = (issue.path ?? []).map((segment) =>
    typeof segment === 'object' ? segment.key : segment,
  );
  return path.length > 0 ? path.map(String).join('.') : '(root)';
}

/**
 * Validates parameters declared with `@Body({ schema })`, `@Query({ schema })`
 * or `@Param(..., { schema })` (Zod) and turns the issues into a
 * VALIDATION_ERROR with one entry per rejected field.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) =>
      new ValidationError(
        issues.map((issue) => ({
          field: fieldOf(issue),
          message: issue.message,
        })),
      ),
  });
}
