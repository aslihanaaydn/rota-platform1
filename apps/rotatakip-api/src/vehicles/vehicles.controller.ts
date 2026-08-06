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
  AssignVehicleInput,
  CreateVehicleInput,
  ReleaseVehicleInput,
  UpdateVehicleInput,
  VehicleStatus,
} from './vehicle.types';
import { VehiclesService } from './vehicles.service';

@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findAll(
    @Query('region') region?: string,
    @Query('province') province?: string,
    @Query('status') status?: VehicleStatus,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.vehiclesService.findAll({ region, province, status }, user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.vehiclesService.findOne(id, user);
  }

  @Get(':id/assignments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findAssignmentHistory(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vehiclesService.findAssignmentHistory(id, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('region_manager')
  create(
    @Body() input: CreateVehicleInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vehiclesService.create(input, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('region_manager')
  update(
    @Param('id') id: string,
    @Body() input: UpdateVehicleInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vehiclesService.update(id, input, user);
  }

  @Post(':id/assign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  assign(
    @Param('id') id: string,
    @Body() input: AssignVehicleInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vehiclesService.assign(id, input, user);
  }

  @Post(':id/release')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  release(
    @Param('id') id: string,
    @Body() input: ReleaseVehicleInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vehiclesService.release(id, user, input);
  }
}
