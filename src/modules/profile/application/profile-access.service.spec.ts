import { Profile } from '../domain/profile.js';
import { ProfileAccessService } from './profile-access.service.js';
import { ProfilePresenter } from './profile-presenter.js';
import {
  ProfileFileStoragePort,
  type ProfileUploadTarget,
} from './ports/profile-file-storage.port.js';
import { ProfileRepositoryPort } from './ports/profile.repository.port.js';

class MemoryProfiles extends ProfileRepositoryPort {
  constructor(private readonly profile: Profile | null) {
    super();
  }

  async findByUserId() {
    return this.profile;
  }

  async insert() {}

  async update() {}
}

class FakeStorage extends ProfileFileStoragePort {
  async createUploadTarget(): Promise<ProfileUploadTarget> {
    throw new Error('not needed');
  }

  async assertObjectExists() {}

  async createReadUrl(key: string) {
    return `signed://${key}`;
  }
}

describe('ProfileAccessService', () => {
  it('la vista de gestor oculta el número de documento y expone CV vigente', async () => {
    const profile = Profile.create({
      id: 'p1',
      userId: 'u1',
      now: new Date('2026-10-12T10:00:00Z'),
      accountName: { firstName: 'Ana', lastName: 'Torres' },
      input: {
        documentType: 'dni',
        documentNumber: '12345678',
      },
    });
    profile.setCvKey('profiles/u1/cv/cv.pdf', new Date());
    const access = new ProfileAccessService(
      new MemoryProfiles(profile),
      new ProfilePresenter(new FakeStorage()),
    );

    const view = await access.managerView('u1');

    expect(view).not.toHaveProperty('documentNumber');
    expect(view.cvDownloadUrl).toBe('signed://profiles/u1/cv/cv.pdf');
  });
});
