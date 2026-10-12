import { ValidationError } from '../../../shared/domain/application-error.js';
import { Profile } from './profile.js';

const now = new Date('2026-10-12T10:00:00Z');

function minimalInput(overrides: Partial<Parameters<typeof Profile.create>[0]['input']> = {}) {
  return {
    firstName: ' Ana Maria ',
    lastName: ' Torres Ruiz ',
    documentType: 'dni' as const,
    documentNumber: '12345678',
    ...overrides,
  };
}

function createProfile(overrides: Partial<Parameters<typeof Profile.create>[0]['input']> = {}) {
  return Profile.create({
    id: 'profile-1',
    userId: 'user-1',
    input: minimalInput(overrides),
    now,
  });
}

describe('Profile domain', () => {
  it('permite crear con mínimos duros y calcula campos faltantes', () => {
    const profile = createProfile();

    expect(profile.toProps()).toMatchObject({
      firstName: 'Ana Maria',
      lastName: 'Torres Ruiz',
      documentType: 'dni',
      documentNumber: '12345678',
    });
    expect(profile.isComplete).toBe(false);
    expect(profile.missingFields).toEqual([
      'birthDate',
      'location',
      'profilePhoto',
      'skills',
      'interests',
      'experience',
      'bio',
      'availability',
    ]);
  });

  it('rechaza mínimos duros inválidos', () => {
    expect(() =>
      createProfile({ firstName: ' ', documentNumber: '***' }),
    ).toThrow(ValidationError);
  });

  it('marca completo cuando tiene todos los campos requeridos excepto banner, galería y CV', () => {
    const profile = createProfile({
      birthDate: '1998-04-12',
      department: 'Lima',
      province: 'Lima',
      district: 'Miraflores',
      skills: [
        { label: 'Fotografia', source: 'catalog' },
        { label: 'Organizacion de rifas', source: 'free_text' },
      ],
      interests: ['educacion'],
      experience: 'He apoyado campanas comunitarias.',
      bio: 'Me interesa colaborar en proyectos educativos.',
      availability: 'weekends',
    });
    profile.setImageKey('profile_photo', 'profiles/user-1/profile-photo/a.jpg', now);

    expect(profile.isComplete).toBe(true);
    expect(profile.missingFields).toEqual([]);
    expect(profile.toProps().bannerPhotoKey).toBeNull();
    expect(profile.toProps().galleryPhotoKeys).toEqual([]);
    expect(profile.toProps().cvKey).toBeNull();
  });

  it('deduplica habilidades e intereses y limita habilidades a 25', () => {
    const profile = createProfile({
      skills: [
        { label: 'Fotografia', source: 'catalog' },
        { label: ' fotografia ', source: 'free_text' },
      ],
      interests: ['Educacion', ' educacion '],
    });
    expect(profile.toProps().skills).toEqual([
      { label: 'Fotografia', source: 'catalog' },
    ]);
    expect(profile.toProps().interests).toEqual(['Educacion']);

    expect(() =>
      createProfile({
        skills: Array.from({ length: 26 }, (_, index) => ({
          label: `Skill ${index}`,
          source: 'catalog' as const,
        })),
      }),
    ).toThrow(ValidationError);
  });

  it('rechaza disponibilidad fuera del catálogo', () => {
    expect(() =>
      createProfile({ availability: 'always' as never }),
    ).toThrow(ValidationError);
  });
});
