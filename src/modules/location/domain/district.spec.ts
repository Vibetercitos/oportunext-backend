import { District } from './district.js';

const base = {
  code: '080108',
  name: 'Wanchaq',
  province: { code: '0801', name: 'Cusco' },
  department: { code: '08', name: 'Cusco' },
};

describe('Punto central de cada distrito', () => {
  it('usa el punto central del distrito cuando lo tiene', () => {
    const district = District.restore({
      ...base,
      point: { lat: -13.52, lng: -71.97 },
      provincePoint: { lat: -13.53, lng: -71.97 },
    });

    expect(district.referencePoint()).toEqual({ lat: -13.52, lng: -71.97 });
  });

  it('Distrito sin coordenadas propias: usa el punto central de su provincia', () => {
    const district = District.restore({
      ...base,
      point: null,
      provincePoint: { lat: -13.53, lng: -71.97 },
    });

    expect(district.referencePoint()).toEqual({ lat: -13.53, lng: -71.97 });
  });
});
