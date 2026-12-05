import { parseDaad, nextDeadline } from './daad.source.js';
import { parseErasmusMundusPage } from './erasmus-mundus.source.js';
import { parsePronabec } from './pronabec.source.js';

describe('DAAD', () => {
  const program = (overrides: object) => ({
    id: 1,
    sapProgid: 10000092,
    programmnameEn: 'Prussian Cultural Heritage Foundation: Grant Programme',
    isDaad: 0,
    status: [2, 3, 4],
    origin: [1, 59],
    intentions: [2],
    ...overrides,
  });
  const scholarships = `var scholarships = TAFFY(${JSON.stringify([
    program({}),
    program({ sapProgid: 50015171, programmnameEn: 'Study Scholarships for Graduates', isDaad: 1, status: [3], intentions: [1] }),
    program({ sapProgid: 3, origin: [1, 2] }),
  ])});`;
  const deadlines = `var listDeadlines = TAFFY(${JSON.stringify([
    { id: 10000092, general: { en: '' }, countries: [] },
    {
      id: 50015171,
      general: { en: '' },
      countries: { '59': [{ en: '01.12.2025<br />old' }, { en: '15.01.2027<br />Selection in spring' }] },
    },
  ])});`;

  it('keeps only programs open to Peru and links each one by its program id', () => {
    const items = parseDaad(scholarships, deadlines, '2026-12-04');
    expect(items.map((item) => item.sourceKey)).toEqual(['10000092', '50015171']);
    expect(items[0]).toMatchObject({
      type: 'research',
      institutionName: 'Prussian Cultural Heritage Foundation',
      destinationCountry: 'Alemania',
      studyLevels: ['postdoc', 'graduate', 'doctorate'],
      deadline: null,
    });
    expect(items[0].officialUrl).toContain('origin=59');
    expect(items[0].officialUrl).toMatch(/detail=10000092$/);
    expect(items[1]).toMatchObject({ type: 'scholarship', institutionName: expect.stringContaining('DAAD') });
  });

  it('takes the next deadline for Peru that has not passed', () => {
    const items = parseDaad(scholarships, deadlines, '2026-12-04');
    expect(items[1].deadline).toBe('2027-01-15');
    expect(nextDeadline(undefined, '2026-12-04')).toBeNull();
  });

  it('writes its own summary instead of copying the source text', () => {
    const [item] = parseDaad(scholarships, deadlines, '2026-12-04');
    expect(item.summary).toContain('investigación o doctorado en Alemania');
    expect(item.summary).toContain('ficha oficial del DAAD');
  });
});

describe('Erasmus Mundus', () => {
  const card = (href: string, title: string, project: string) => `<article
  class="ecl-card"
><div class="ecl-card__body"><div class="ecl-content-block ecl-card__content-block"><div class="ecl-content-block__title"><a
  href="${href}"
  class="ecl-link ecl-link--standalone ecl-link--icon"
><span
      class="ecl-link__label">${title}</span></a></div><div class="ecl-content-block__description"><p>QuanTEEM plus - Project overview<br /><a href="https://erasmus-plus.ec.europa.eu/projects/search/details/${project}">link</a></p></div></div></div></article>`;

  it('reads each programme with its official site and project id', () => {
    const items = parseErasmusMundusPage(
      `<div>${card('https://www.quanteem.eu/', 'Quantum Technologies &amp; Engineering', '101325739')}${card('javascript:alert(1)', 'Bad', '1')}</div>`,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      sourceKey: '101325739',
      title: 'Quantum Technologies & Engineering',
      officialUrl: 'https://www.quanteem.eu/',
      type: 'scholarship',
      funding: 'full',
      studyLevels: ['masters'],
    });
    expect(items[0].summary).toContain('(QuanTEEM plus)');
  });

  it('returns nothing for a page without cards (end of the catalogue)', () => {
    expect(parseErasmusMundusPage('<main>No results</main>')).toEqual([]);
  });
});

describe('PRONABEC', () => {
  const campaign = (id: string, title: string, date: string, description = '') =>
    `<li><h3 aria-describedby="x-description"><a class="text-primary" data-ga-label="${title}" href="/institucion/pronabec/campa%C3%B1as/${id}-slug">${title}</a></h3>` +
    `<div class="flex-1 mb-6 " id="x-description"><div class="z-10 relative">${description}</div></div>` +
    `<time class="block" datetime="${date} 00:00:00.000">fecha</time></li>`;
  const html = [
    campaign('145205', 'Beca Generación del Bicentenario - Convocatoria 2026', '2026-09-14'),
    campaign('106711', 'Beca Generación del Bicentenario 2025', '2025-04-14'),
    campaign('117075', 'Beca 18 convocatoria 2026', '2025-08-15', 'Para que jóvenes estudien en universidades.'),
    campaign('122724', 'Beca Permanencia convocatoria 2025', '2025-11-25'),
    campaign('142400', 'Segundo seminario de investigación', '2026-06-02'),
    campaign('72051', 'Beca Perú 2024', '2024-07-25'),
  ].join('');

  it('keeps recent scholarship calls, only the newest of each program', () => {
    const items = parsePronabec(html, '2026-12-04');
    expect(items.map((item) => item.sourceKey).sort()).toEqual(['117075', '145205']);
    const bicentenario = items.find((item) => item.sourceKey === '145205')!;
    expect(bicentenario).toMatchObject({
      officialUrl: 'https://www.gob.pe/institucion/pronabec/campa%C3%B1as/145205-slug',
      studyLevels: ['masters', 'doctorate'],
      destinationCountry: null,
      funding: 'full',
    });
    const beca18 = items.find((item) => item.sourceKey === '117075')!;
    expect(beca18).toMatchObject({ studyLevels: ['undergraduate'], destinationCountry: 'Perú' });
    expect(beca18.summary).toContain('Para que jóvenes estudien en universidades.');
  });
});
