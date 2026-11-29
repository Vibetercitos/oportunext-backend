import { ValidationError } from '../../../shared/domain/application-error.js';
import { PersonName } from './person-name.js';

describe('PersonName', () => {
  it('recorta y colapsa los espacios', () => {
    const name = PersonName.create('  Rosa   María ', ' Quispe  Mamani ');
    expect(name).toMatchObject({ firstName: 'Rosa María', lastName: 'Quispe Mamani' });
  });

  it('acepta tildes, eñes y apóstrofos', () => {
    expect(PersonName.create('Iñaki', "D'Ángelo").lastName).toBe("D'Ángelo");
  });

  it('rechaza menos de 2 o más de 80 caracteres e indica cada campo', () => {
    try {
      PersonName.create(' A ', 'x'.repeat(81));
      expect.fail('debió rechazar');
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).fields?.map((field) => field.field)).toEqual(['firstName', 'lastName']);
    }
  });

  it('usa los nombres de campo que se le indiquen', () => {
    expect(() => PersonName.create('', 'Pérez', { firstName: 'managerFirstName', lastName: 'managerLastName' }))
      .toThrow(ValidationError);
  });
});
