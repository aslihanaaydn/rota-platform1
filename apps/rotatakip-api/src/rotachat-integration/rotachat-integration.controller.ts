import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RotaChatIntegrationService } from './rotachat-integration.service';

@Controller('integrations/rotachat/outbox')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superadmin')
export class RotaChatIntegrationController {
  constructor(private readonly integration: RotaChatIntegrationService) {}

  @Get()
  findEvents(
    @Query('status') status: string | undefined,
    @Query('limit') limit: string | undefined,
  ) {
    const parsedLimit = limit === undefined ? 50 : Number.parseInt(limit, 10);
    return this.integration.findOutboxEvents(status, parsedLimit);
  }

  @Post(':id/retry')
  retryEvent(@Param('id') id: string) {
    return this.integration.retryOutboxEvent(id);
  }
}
