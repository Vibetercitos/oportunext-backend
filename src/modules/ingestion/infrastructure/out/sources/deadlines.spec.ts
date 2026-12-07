import { PageFetcher } from '../../../application/ports/opportunity-source.port.js';
import { nextDeadline } from './daad.source.js';
import { annualDateIn, isoDate, nextAnnual, publishedOrNextYear, spanishDate } from './deadlines.js';
import { PronabecSource, pronabecDeadline } from './pronabec.source.js';

const TODAY = '2026-12-05';

describe('fechas de cierre', () => {
  it('valida fechas y calcula la próxima ocurrencia anual', () => {
    expect(isoDate(2027, 2, 30)).toBeNull();
    expect(nextAnnual(12, 5, TODAY)).toBe('2026-12-05');
    expect(nextAnnual(10, 15, TODAY)).toBe('2027-10-15');
    expect(nextAnnual(2, 29, TODAY)).toBe('2028-02-29');
    expect(annualDateIn('31 July of each year, 23:59 (Central European Time).', TODAY)).toBe('2027-07-31');
    expect(annualDateIn('Applications are accepted on a rolling basis.', TODAY)).toBeNull();
  });
});

describe('DAAD: cierre para Perú', () => {
  const deadline = (peru: string[], general = '') => ({
    id: 1,
    general: { en: general },
    countries: (peru.length ? { '59': peru.map((en) => ({ en })) } : []) as Record<string, { en: string }[]> | [],
  });

  it('usa la fecha publicada más próxima que no pasó', () => {
    expect(nextDeadline(deadline(['03.09.2026<br />old', '11.03.2027<br />next']), TODAY)).toEqual({
      date: '2027-03-11',
      estimated: false,
    });
  });

  it('usa la fecha anual del texto general', () => {
    expect(nextDeadline(deadline([], '31 July of each year'), TODAY)).toEqual({ date: '2027-07-31', estimated: false });
  });

  it('si todas pasaron, estima la misma fecha un año después y lo marca', () => {
    expect(nextDeadline(deadline(['15.10.2026<br />Selection in April 2027']), TODAY)).toEqual({
      date: '2027-10-15',
      estimated: true,
    });
  });

  it('sin fechas, no inventa una', () => {
    expect(nextDeadline(deadline([], 'Depending on chosen study programme.'), TODAY)).toBeNull();
    expect(nextDeadline(undefined, TODAY)).toBeNull();
  });
});

describe('PRONABEC: cierre del cronograma', () => {
  const page = (schedule: string) =>
    `<main><h2>Requisitos</h2><p>Inicio de estudios desde el 1 de julio de 2026.</p><h2>Cronograma</h2>${schedule}</main>`;

  it('toma el fin de la fase de postulación', () => {
    expect(
      pronabecDeadline(
        page('<p>Fase de postulación para la Selección: del 30/10/2026 al 13/12/2026 (23:59 horas)</p><p>Fase de subsanación: del 03/11/2026 al 24/12/2026</p>'),
        TODAY,
      ),
    ).toBe('2026-12-13');
  });

  it('con varias fases, la próxima en cerrar; si todas cerraron, la última', () => {
    const schedule =
      '<p>Primera fase de postulación: del 01/09/2026 al 30/09/2026</p><p>Segunda fase de postulación: del 01/01/2027 al 31/01/2027</p>';
    expect(pronabecDeadline(page(schedule), TODAY)).toBe('2027-01-31');
    expect(pronabecDeadline(page(schedule), '2027-03-01')).toBe('2027-01-31');
  });

  it('sin cronograma de postulación, no hay cierre', () => {
    expect(pronabecDeadline(page('<p>Segundo momento de postulación (Actualmente en proceso)</p>'), TODAY)).toBeNull();
  });

  it('lee el cierre de cada campaña y, si su página falla, la publica sin cierre', async () => {
    const list = (id: string, title: string) =>
      `<h3><a href="/institucion/pronabec/campa%C3%B1as/${id}-slug">${title}</a></h3><time datetime="2026-10-01 00:00:00.000">x</time>`;
    class Pages extends PageFetcher {
      async text(url: string) {
        if (url.endsWith('campa%C3%B1as')) return list('1', 'Beca Perú 2026') + list('2', 'Beca 18 2026');
        if (url.includes('/1-slug')) return page('<p>Fase de postulación: del 01/12/2026 al 20/12/2026</p>');
        throw new Error('503');
      }
    }
    const items = await new PronabecSource(new Pages(), () => TODAY).fetch();
    expect(items.map((item) => [item.sourceKey, item.deadline])).toEqual([
      ['1', '2026-12-20'],
      ['2', null],
    ]);
  });
});

describe('fechas en español', () => {
  it('reconoce los meses, también «setiembre»', () => {
    expect(spanishDate('8', 'Octubre', '2026')).toBe('2026-10-08');
    expect(spanishDate('3', 'setiembre', 2027)).toBe('2027-09-03');
    expect(spanishDate('31', 'febrero', 2027)).toBeNull();
    expect(spanishDate('1', 'brumario', 2027)).toBeNull();
  });

  it('usa la fecha publicada o, si pasó, la estima un año después', () => {
    expect(publishedOrNextYear('2027-03-02', '2026-12-07')).toEqual({
      date: '2027-03-02',
      estimated: false,
    });
    expect(publishedOrNextYear('2026-03-02', '2026-12-07')).toEqual({
      date: '2027-03-02',
      estimated: true,
    });
  });
});
