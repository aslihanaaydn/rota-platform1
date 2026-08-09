import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SitesService } from './sites.service';
import type { CreateSiteInput, UpdateSiteInput } from './site.types';

@Controller('sites')
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.sitesService.findAll(user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('superadmin')
  create(@Body() input: CreateSiteInput) {
    return this.sitesService.create(input);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('superadmin')
  update(@Param('id') id: string, @Body() input: UpdateSiteInput) {
    return this.sitesService.update(id, input);
  }
}
