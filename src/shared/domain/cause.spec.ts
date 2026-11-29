import { CAUSES, toCause } from './cause.js';

describe('Catálogo único de causas', () => {
  it('tiene las seis causas de las convocatorias', () => {
    expect(CAUSES).toEqual(['education', 'environment', 'health', 'culture', 'animals', 'food']);
  });

  it('acepta los códigos del catálogo', () => {
    for (const cause of CAUSES) expect(toCause(cause)).toBe(cause);
  });

  it('traduce los códigos anteriores en español, sin importar tildes ni mayúsculas', () => {
    expect(toCause('educacion')).toBe('education');
    expect(toCause('medio_ambiente')).toBe('environment');
    expect(toCause('Medio Ambiente')).toBe('environment');
    expect(toCause('Alimentación')).toBe('food');
    expect(toCause('animales')).toBe('animals');
  });

  it('devuelve null si no es ninguna causa', () => {
    expect(toCause('deporte')).toBeNull();
    expect(toCause('')).toBeNull();
    expect(toCause(null)).toBeNull();
  });
});
