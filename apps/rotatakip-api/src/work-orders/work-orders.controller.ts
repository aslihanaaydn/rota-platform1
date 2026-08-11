import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import type {
  ClaimWorkOrderInput,
  CreateWorkOrderInput,
  RespondToReapprovalInput,
  UpdateWorkOrderInput,
  UpdateWorkOrderChecklistItemInput,
  UpdateWorkOrderStatusInput,
  UploadedChecklistEvidenceFile,
  WorkOrderStatus,
} from './work-order.types';
import { WorkOrdersService } from './work-orders.service';
import { RotaChatIntegrationService } from '../rotachat-integration/rotachat-integration.service';

@Controller('work-orders')
export class WorkOrdersController {
  constructor(
    private readonly workOrdersService: WorkOrdersService,
    private readonly rotaChatIntegration: RotaChatIntegrationService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findAll(
    @Query('status') status: WorkOrderStatus | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.findAll(status, user);
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findPending(@CurrentUser() user: AuthenticatedUser) {
    return this.workOrdersService.findPending(user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workOrdersService.findOne(id, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  create(
    @Body() input: CreateWorkOrderInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.create(input, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  update(
    @Param('id') id: string,
    @Body() input: UpdateWorkOrderInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.update(id, input, user);
  }

  @Post(':id/claim')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  claim(
    @Param('id') id: string,
    @Body() input: Pick<ClaimWorkOrderInput, 'vehicleId'>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!user.personnelId) {
      throw new ForbiddenException(
        'Only a linked personnel account can claim a work order.',
      );
    }
    return this.workOrdersService.claim(
      id,
      { personnelId: user.personnelId, vehicleId: input?.vehicleId },
      user,
    );
  }

  @Post(':id/withdraw')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  withdraw(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workOrdersService.withdraw(id, user);
  }

  @Post(':id/decline')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  decline(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workOrdersService.decline(id, user);
  }

  @Post(':id/reapproval/respond')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  respondToReapproval(
    @Param('id') id: string,
    @Body() input: RespondToReapprovalInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.respondToReapproval(id, input, user);
  }

  @Get(':id/audit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('province_manager')
  findAuditTrail(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.findAuditTrail(id, user);
  }

  @Get(':id/chat/embed')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  async createChatEmbed(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.workOrdersService.findOne(id, user);
    return this.rotaChatIntegration.createEmbedUrl(id, user.id);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  updateStatus(
    @Param('id') id: string,
    @Body() input: UpdateWorkOrderStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.updateStatus(id, input, user);
  }

  @Patch(':id/checklist/:itemId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  updateChecklistItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() input: UpdateWorkOrderChecklistItemInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.updateChecklistItem(id, itemId, input, user);
  }

  @Post(':id/checklist/:itemId/evidence')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  uploadChecklistEvidence(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @UploadedFile() file: UploadedChecklistEvidenceFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workOrdersService.uploadChecklistEvidence(
      id,
      itemId,
      file,
      user,
    );
  }

  @Get(':id/checklist/:itemId/evidence')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('personnel')
  async downloadChecklistEvidence(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const evidence = await this.workOrdersService.downloadChecklistEvidence(
      id,
      itemId,
      user,
    );
    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(evidence.fileName)}`,
    );
    return new StreamableFile(evidence.data);
  }
}
