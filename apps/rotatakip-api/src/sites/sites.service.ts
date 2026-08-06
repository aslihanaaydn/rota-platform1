import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { canAccessGeographicScope } from '../auth/geographic-scope';
import { PrismaService } from '../database/prisma.service';
import type { CreateSiteInput, UpdateSiteInput } from './site.types';

@Injectable()
export class SitesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: AuthenticatedUser) {
    if (!this.prisma.enabled) return [];

    const sites = await this.prisma.rotaSite.findMany({
      include: { region: true, province: true },
      orderBy: [{ region: { name: 'asc' } }, { name: 'asc' }],
    });

    return sites
      .filter((site) =>
        canAccessGeographicScope(
          actor,
          site.region.name,
          site.province.name,
          site.id,
        ),
      )
      .map((site) => this.toSite(site));
  }

  async create(input: CreateSiteInput, _actor: AuthenticatedUser) {
    this.validateInput(input);
    const code = this.requiredText(input.code, 'code').toUpperCase();
    const mapPinCode = this.requiredText(
      input.mapPinCode,
      'mapPinCode',
    ).toUpperCase();
    const duplicate = await this.prisma.rotaSite.findFirst({
      where: { OR: [{ code }, { mapPinCode }] },
    });
    if (duplicate) {
      throw new ConflictException(
        'A site with this code or map pin already exists.',
      );
    }
    const scope = await this.ensureScope(input);
    const site = await this.prisma.rotaSite.create({
      data: {
        regionId: scope.regionId,
        provinceId: scope.provinceId,
        code,
        mapPinCode,
        name: input.name.trim(),
        address: input.address.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
      },
      include: { region: true, province: true },
    });
    return this.toSite(site);
  }

  async update(id: string, input: UpdateSiteInput, _actor: AuthenticatedUser) {
    const existing = await this.prisma.rotaSite.findUnique({
      where: { id },
      include: { region: true, province: true },
    });
    if (!existing) throw new NotFoundException('Site was not found.');
    const merged: CreateSiteInput = {
      code: input.code ?? existing.code,
      mapPinCode: input.mapPinCode ?? existing.mapPinCode,
      name: input.name ?? existing.name,
      address: input.address ?? existing.address,
      region: input.region ?? existing.region.name,
      regionCode: input.regionCode ?? existing.region.code,
      province: input.province ?? existing.province.name,
      provinceCode: input.provinceCode ?? existing.province.code,
      latitude: input.latitude ?? existing.latitude.toNumber(),
      longitude: input.longitude ?? existing.longitude.toNumber(),
    };
    this.validateInput(merged);
    const code = merged.code.trim().toUpperCase();
    const mapPinCode = merged.mapPinCode.trim().toUpperCase();
    const duplicate = await this.prisma.rotaSite.findFirst({
      where: {
        id: { not: id },
        OR: [{ code }, { mapPinCode }],
      },
    });
    if (duplicate) {
      throw new ConflictException(
        'A site with this code or map pin already exists.',
      );
    }
    const scope = await this.ensureScope(merged);
    const site = await this.prisma.rotaSite.update({
      where: { id },
      data: {
        regionId: scope.regionId,
        provinceId: scope.provinceId,
        code,
        mapPinCode,
        name: merged.name.trim(),
        address: merged.address.trim(),
        latitude: merged.latitude,
        longitude: merged.longitude,
      },
      include: { region: true, province: true },
    });
    return this.toSite(site);
  }

  private async ensureScope(input: CreateSiteInput) {
    const regionName = this.requiredText(input.region, 'region');
    const regionCode = (
      input.regionCode?.trim() || this.scopeCode(regionName)
    ).toUpperCase();
    const matchingRegion = await this.prisma.rotaRegion.findFirst({
      where: { OR: [{ name: regionName }, { code: regionCode }] },
    });
    if (matchingRegion && matchingRegion.name !== regionName) {
      throw new ConflictException('The region code belongs to another region.');
    }
    const region =
      matchingRegion ??
      (await this.prisma.rotaRegion.create({
        data: { name: regionName, code: regionCode },
      }));
    const provinceName = this.requiredText(input.province, 'province');
    const provinceCode = (
      input.provinceCode?.trim() || this.scopeCode(provinceName)
    ).toUpperCase();
    const matchingProvince = await this.prisma.rotaProvince.findFirst({
      where: {
        regionId: region.id,
        OR: [{ name: provinceName }, { code: provinceCode }],
      },
    });
    if (matchingProvince && matchingProvince.name !== provinceName) {
      throw new ConflictException(
        'The province code belongs to another province in this region.',
      );
    }
    const province =
      matchingProvince ??
      (await this.prisma.rotaProvince.create({
        data: {
          regionId: region.id,
          name: provinceName,
          code: provinceCode,
        },
      }));
    return { regionId: region.id, provinceId: province.id };
  }

  private validateInput(input: CreateSiteInput): void {
    ['code', 'mapPinCode', 'name', 'address', 'region', 'province'].forEach(
      (field) =>
        this.requiredText(
          input[field as keyof CreateSiteInput] as string,
          field,
        ),
    );
    if (
      !Number.isFinite(input.latitude) ||
      input.latitude < -90 ||
      input.latitude > 90
    ) {
      throw new BadRequestException('latitude must be between -90 and 90.');
    }
    if (
      !Number.isFinite(input.longitude) ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      throw new BadRequestException('longitude must be between -180 and 180.');
    }
  }

  private requiredText(value: string, field: string): string {
    if (!value?.trim()) throw new BadRequestException(`${field} is required.`);
    return value.trim();
  }

  private scopeCode(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toUpperCase();
  }

  private toSite(site: {
    id: string;
    code: string;
    mapPinCode: string;
    name: string;
    address: string;
    latitude: { toNumber(): number };
    longitude: { toNumber(): number };
    region: { name: string; code: string };
    province: { name: string; code: string };
  }) {
    return {
      id: site.id,
      code: site.code,
      mapPinCode: site.mapPinCode,
      name: site.name,
      address: site.address,
      region: site.region.name,
      regionCode: site.region.code,
      province: site.province.name,
      provinceCode: site.province.code,
      latitude: site.latitude.toNumber(),
      longitude: site.longitude.toNumber(),
    };
  }
}
