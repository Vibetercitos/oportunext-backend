import {
  latestCarolinaCall,
  parseCarolina,
  parseCarolinaCall,
} from './fundacion-carolina.source.js';
import { parseProciencia, procienciaDeadline } from './prociencia.source.js';

describe('Fundación Carolina', () => {
  const program = (id: number, title: string, institution: string) =>
    `<div class="row row-programa"><div class="col-md-8 texto-programa">
<a
href=/programas/${id}><p
class="prog-desc">
${title}</p><p
class="prog-ent">${institution}</p>
</a></div><span class="badge bg-color-red"><i class="fa"></i>  Plazo Cerrado</span></div>`;
  const area = (name: string) => `<a class="collapsed" href=#c><span
style="font-size:12px;">${name}</span></a>`;
  const html = [
    '<h6>Postgrado</h6>',
    area('Personas'),
    program(
      6551,
      'M&aacute;ster Universitario en Desarrollo Local',
      'Universidad de Alicante',
    ),
    '<h6>Programas de Becas y Estudios Institucionales</h6>',
    area('POSTGRADO. BECAS ESCUELA COMPLUTENSE DE VERANO'),
    program(
      7001,
      'Curso de verano en Big Data',
      'Universidad Complutense de Madrid',
    ),
    area('POSTGRADO. PROGRAMA DE BECAS INSTITUCIONALES PARA MEXICANOS'),
    program(7002, 'M&aacute;ster en Finanzas', 'Universidad de Navarra'),
    '<h6>Movilidad. Estancias de Investigaci&oacute;n</h6>',
    area('PROFESORADO BRASILE&Ntilde;O'),
    program(7003, 'Estancia de profesorado', 'Universidades españolas'),
    '<h6>Doctorado y Estancias Cortas</h6>',
    area('DOCTORADO '),
    program(7004, 'Becas de doctorado', 'Universidades españolas'),
    area('ESTANCIAS CORTAS POSTDOCTORALES'),
    program(7005, 'Estancias cortas postdoctorales', 'Universidades españolas'),
  ].join('\n');
  const call =
    'Convocatoria. Plazos de presentación de solicitudes Las fechas de apertura y cierre de la convocatoria de becas de posgrado y ' +
    'estudios institucionales será del 12 de enero al 2 de marzo de 2026, excepto el programa de la ECV (Escuela Complutense de ' +
    'Verano), que cerrará el 18 de febrero. En el caso de las becas de doctorado y estancias cortas y de movilidad, la ' +
    'convocatoria se abrirá el 12 de enero y finalizará el 9 de abril.';

  it('lee los plazos de la convocatoria más reciente', () => {
    const pages = JSON.stringify([
      {
        title: { rendered: 'Convocatoria de becas 2025-2026' },
        content: { rendered: '<p>vieja</p>' },
      },
      {
        title: { rendered: 'Convocatoria de becas 2026-2027' },
        content: { rendered: `<p>${call}</p>` },
      },
      { title: { rendered: 'Red Carolina' }, content: { rendered: '' } },
    ]);
    expect(parseCarolinaCall(latestCarolinaCall(pages)!)).toEqual({
      postgraduate: '2026-03-02',
      summer: '2026-02-18',
      doctorate: '2026-04-09',
    });
  });

  it('publica los programas para el Perú con el cierre de su modalidad, estimado si ya pasó', () => {
    const items = parseCarolina(html, parseCarolinaCall(call), '2026-12-07');
    expect(
      items.map((item) => [
        item.sourceKey,
        item.type,
        item.studyLevels,
        item.deadline,
      ]),
    ).toEqual([
      ['6551', 'scholarship', ['masters'], '2027-03-02'],
      ['7001', 'summer_school', ['graduate'], '2027-02-18'],
      ['7004', 'scholarship', ['doctorate'], '2027-04-09'],
      ['7005', 'research', ['postdoc'], '2027-04-09'],
    ]);
    expect(items[0]).toMatchObject({
      title: 'Máster Universitario en Desarrollo Local',
      institutionName: 'Fundación Carolina · Universidad de Alicante',
      officialUrl: 'https://gestion.fundacioncarolina.es/programas/6551',
      destinationCountry: 'España',
      deadlineEstimated: true,
    });
  });

  it('antes del cierre usa la fecha publicada; sin convocatoria, no inventa una', () => {
    expect(
      parseCarolina(html, parseCarolinaCall(call), '2026-01-20')[0],
    ).toMatchObject({
      deadline: '2026-03-02',
      deadlineEstimated: false,
    });
    expect(parseCarolina(html, {}, '2026-12-07')[0]).toMatchObject({
      deadline: null,
      deadlineEstimated: false,
    });
  });
});

describe('PROCIENCIA', () => {
  const post = (id: number, title: string, content: string) => ({
    id,
    link: `https://prociencia.gob.pe/2026/08/${id}/`,
    title: { rendered: title },
    content: { rendered: content },
  });

  it('lee la fecha de cierre, aunque le falte un espacio', () => {
    expect(
      procienciaDeadline(
        'Fecha de cierre: Jueves, 08 de octubrede 2026 a las 13:00:00',
      ),
    ).toBe('2026-10-08');
    expect(procienciaDeadline('Fecha de cierre: 3 de setiembre de 2027')).toBe(
      '2027-09-03',
    );
    expect(procienciaDeadline('Cierra pronto')).toBeNull();
  });

  it('publica los concursos abiertos y omite los cerrados y las ofertas de trabajo', () => {
    const json = JSON.stringify([
      post(
        1,
        'Proyectos de Investigación Básica 2027-01',
        '<p>Fecha de cierre: Jueves, 08 de octubrede 2026</p>',
      ),
      post(
        2,
        'Pasantías en el extranjero 2027',
        '<p>Fecha de cierre: Lunes, 15 de febrero de 2027</p>',
      ),
      post(
        3,
        'PE-PROCIENCIA-560055-CS-INDV &#8211; Líder Técnico',
        '<p>Fecha de cierre: 1 de marzo de 2027</p>',
      ),
    ]);
    const items = parseProciencia(json, '2026-12-07');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      sourceKey: '2',
      type: 'internship',
      title: 'Pasantías en el extranjero 2027',
      officialUrl: 'https://prociencia.gob.pe/2026/08/2/',
      deadline: '2027-02-15',
      deadlineEstimated: false,
      destinationCountry: 'Perú',
    });
  });
});
