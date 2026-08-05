import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth/auth.service';
import { PersonnelService } from './personnel.service';

describe('PersonnelService', () => {
  let service: PersonnelService;

  beforeEach(() => {
    service = new PersonnelService(
      new AuthService(new JwtService({ secret: 'test-secret' })),
    );
  });

  it('creates an available person linked to an account', async () => {
    const person = await service.create({
      fullName: 'Ayşe Yılmaz',
      email: 'ayse@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'İstanbul',
    });
    expect(person.availabilityStatus).toBe('available');
    expect(person.userId).toBeDefined();
  });

  it('updates availability and filters personnel by it', async () => {
    const person = await service.create({
      fullName: 'Ayşe Yılmaz',
      email: 'ayse@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
    });
    await service.updateAvailability(
      person.id,
      { availabilityStatus: 'busy' },
      {
        id: person.userId,
        email: person.email,
        role: 'personnel',
        personnelId: person.id,
      },
    );
    expect(await service.findAll({ availabilityStatus: 'busy' })).toHaveLength(
      1,
    );
  });
});
