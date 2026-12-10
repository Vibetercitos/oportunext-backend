import { EmbeddingPort } from '../../src/modules/opportunity/application/ports/embedding.port.js';

/**
 * Deterministic stand-in for multilingual-e5-small in the e2e: one dimension
 * per concept, counted by word stems, plus a small constant so no vector is
 * zero. "ayudar a niños" and "Mentoría escolar … primaria" share the
 * children's education concept without sharing words.
 */
const CONCEPTS: string[][] = [
  ['nino', 'nina', 'escolar', 'colegio', 'primaria', 'mentor', 'tutor', 'estudiant', 'ensen', 'tarea', 'lectura'],
  ['playa', 'ambiente', 'arbol', 'reforest', 'reciclaj', 'limpieza', 'naturaleza'],
  ['comer', 'comida', 'olla', 'aliment', 'hambre'],
  ['salud', 'medic', 'enferm', 'auxilio'],
  ['perro', 'gato', 'animal', 'mascota', 'albergue'],
];

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export class ConceptEmbedder extends EmbeddingPort {
  readonly modelVersion = 'concepts-v1';
  calls = 0;

  constructor(private readonly available = true) {
    super();
  }

  embed(texts: string[]): Promise<number[][]> {
    this.calls++;
    if (!this.available) return Promise.reject(new Error('model unavailable'));
    return Promise.resolve(texts.map((text) => this.vector(normalize(text))));
  }

  private vector(text: string): number[] {
    const raw = [
      ...CONCEPTS.map((stems) => stems.filter((stem) => text.includes(stem)).length),
      0.1,
    ];
    const length = Math.hypot(...raw);
    return [...raw.map((value) => value / length), ...Array.from({ length: 384 - raw.length }, () => 0)];
  }
}
