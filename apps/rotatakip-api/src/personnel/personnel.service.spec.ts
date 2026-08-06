import { JwtService } from '@nestjs/jwt';
import { ForbiddenException } from '@nestjs/common';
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

  it('limits province managers to personnel in their province', async () => {
    const istanbul = await service.create({
      fullName: 'Istanbul Personnel',
      email: 'istanbul@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
    });
    const kocaeli = await service.create({
      fullName: 'Kocaeli Personnel',
      email: 'kocaeli@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Kocaeli',
    });
    const actor = {
      id: 'province-manager',
      email: 'province-manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: 'Istanbul',
    };

    await expect(service.findAll(undefined, actor)).resolves.toEqual([
      istanbul,
    ]);
    await expect(service.findOne(kocaeli.id, actor)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('only exposes a personnel account to itself', async () => {
    const first = await service.create({
      fullName: 'First Personnel',
      email: 'first@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
    });
    await service.create({
      fullName: 'Second Personnel',
      email: 'second@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
    });
    const actor = {
      id: first.userId,
      email: first.email,
      role: 'personnel' as const,
      personnelId: first.id,
      region: 'Marmara',
      province: 'Istanbul',
    };

    await expect(service.findAll(undefined, actor)).resolves.toEqual([first]);
  });

  it('allows region managers to see personnel across their region only', async () => {
    await service.create({
      fullName: 'Marmara Personnel',
      email: 'marmara@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
    });
    await service.create({
      fullName: 'Aegean Personnel',
      email: 'aegean@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Aegean',
      province: 'Izmir',
    });

    const visible = await service.findAll(undefined, {
      id: 'region-manager',
      email: 'region-manager@example.com',
      role: 'region_manager',
      region: 'Marmara',
    });

    expect(visible.map((person) => person.region)).toEqual(['Marmara']);
  });

  it('limits field managers to personnel assigned to their site', async () => {
    const ownSite = await service.create({
      fullName: 'Own Site Personnel',
      email: 'own-site@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
      siteId: 'site-1',
    });
    await service.create({
      fullName: 'Other Site Personnel',
      email: 'other-site@example.com',
      initialPassword: 'strong-password',
      role: 'personnel',
      region: 'Marmara',
      province: 'Istanbul',
      siteId: 'site-2',
    });

    const visible = await service.findAll(undefined, {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager',
      region: 'Marmara',
      province: 'Istanbul',
      siteId: 'site-1',
    });

    expect(visible).toEqual([ownSite]);
    await expect(
      service.updateAvailability(
        ownSite.id,
        { availabilityStatus: 'offline' },
        {
          id: 'field-manager',
          email: 'field-manager@example.com',
          role: 'field_manager',
          region: 'Marmara',
          province: 'Istanbul',
          siteId: 'site-1',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
