import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import type {
  CreatePersonnelInput,
  PersonnelAvailabilityStatus,
  UpdatePersonnelAvailabilityInput,
  UpdatePersonnelInput,
} from './personnel.types';
import { PersonnelService } from './personnel.service';

@Controller('personnel')
export class PersonnelController {
  constructor(private readonly personnelService: PersonnelService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  findAll(
    @Query('region') region?: string,
    @Query('province') province?: string,
    @Query('availabilityStatus')
    availabilityStatus?: PersonnelAvailabilityStatus,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.personnelService.findAll(
      { region, province, availabilityStatus },
      user,
    );
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.personnelService.findOne(id, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('superadmin')
  create(@Body() input: CreatePersonnelInput) {
    return this.personnelService.create(input);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('superadmin')
  update(@Param('id') id: string, @Body() input: UpdatePersonnelInput) {
    return this.personnelService.update(id, input);
  }

  @Patch(':id/availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  updateAvailability(
    @Param('id') id: string,
    @Body() input: UpdatePersonnelAvailabilityInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.personnelService.updateAvailability(id, input, user);
  }
}
