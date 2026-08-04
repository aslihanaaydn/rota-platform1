import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type {
  AssignVehicleInput,
  CreateVehicleInput,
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
  ) {
    return this.vehiclesService.findAll({ region, province, status });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findOne(@Param('id') id: string) {
    return this.vehiclesService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('region_manager')
  create(@Body() input: CreateVehicleInput) {
    return this.vehiclesService.create(input);
  }

  @Post(':id/assign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  assign(@Param('id') id: string, @Body() input: AssignVehicleInput) {
    return this.vehiclesService.assign(id, input);
  }

  @Post(':id/release')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  release(@Param('id') id: string) {
    return this.vehiclesService.release(id);
  }
}
