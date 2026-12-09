/** pgvector text literal: `[0.1,0.2,...]`. */
export function toVectorLiteral(vector: number[]): string {
  if (!vector.every((value) => Number.isFinite(value))) {
    throw new Error('A vector must contain only finite numbers');
  }
  return `[${vector.join(',')}]`;
}
