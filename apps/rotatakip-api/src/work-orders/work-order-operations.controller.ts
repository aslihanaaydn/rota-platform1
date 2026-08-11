import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth-user.interface';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type {
  ArtifactKind,
  CreateHandoverInput,
  CreateWorkOrderTemplateInput,
  EscalateWorkOrderInput,
  ResolveHandoverInput,
  UpdateMaterialUsageInput,
  UpdateWorkOrderOperationsInput,
  UploadedOperationFile,
  UpsertQualificationInput,
} from './work-order-operations.types';
import { WorkOrderOperationsService } from './work-order-operations.service';

@Controller('work-orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkOrderOperationsController {
  constructor(private readonly operations: WorkOrderOperationsService) {}

  @Patch(':id/operations')
  @Roles('province_manager')
  updateOperations(
    @Param('id') id: string,
    @Body() input: UpdateWorkOrderOperationsInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.updateOperations(id, input, actor);
  }

  @Patch(':id/materials/:materialId')
  @Roles('personnel')
  updateMaterialUsage(
    @Param('id') id: string,
    @Param('materialId') materialId: string,
    @Body() input: UpdateMaterialUsageInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.updateMaterialUsage(id, materialId, input, actor);
  }

  @Post(':id/handovers')
  @Roles('personnel')
  requestHandover(
    @Param('id') id: string,
    @Body() input: CreateHandoverInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.requestHandover(id, input, actor);
  }

  @Patch(':id/handovers/:handoverId')
  @Roles('province_manager')
  resolveHandover(
    @Param('id') id: string,
    @Param('handoverId') handoverId: string,
    @Body() input: ResolveHandoverInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.resolveHandover(id, handoverId, input, actor);
  }

  @Post(':id/escalations')
  @Roles('personnel')
  escalate(
    @Param('id') id: string,
    @Body() input: EscalateWorkOrderInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.escalate(id, input, actor);
  }

  @Post(':id/artifacts')
  @Roles('personnel')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  uploadArtifact(
    @Param('id') id: string,
    @Body('kind') kind: ArtifactKind,
    @Body('title') title: string,
    @Body('note') note: string | undefined,
    @Body('approvalName') approvalName: string | undefined,
    @UploadedFile() file: UploadedOperationFile | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.uploadArtifact(
      id,
      kind,
      title,
      note,
      approvalName,
      file,
      actor,
    );
  }

  @Get(':id/artifacts/:artifactId')
  @Roles('personnel')
  async downloadArtifact(
    @Param('id') id: string,
    @Param('artifactId') artifactId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const artifact = await this.operations.downloadArtifact(
      id,
      artifactId,
      actor,
    );
    response.setHeader('Content-Type', artifact.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(artifact.fileName)}`,
    );
    return new StreamableFile(artifact.data);
  }
}

@Controller('work-order-exports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkOrderExportsController {
  constructor(private readonly operations: WorkOrderOperationsService) {}

  @Get('work-orders.csv')
  @Roles('personnel')
  async exportCsv(
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      'attachment; filename="rota-work-orders.csv"',
    );
    return this.operations.exportCsv(actor);
  }
}

@Controller('personnel')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PersonnelQualificationController {
  constructor(private readonly operations: WorkOrderOperationsService) {}

  @Get(':id/qualifications')
  @Roles('personnel')
  list(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.listQualifications(id, actor);
  }

  @Post(':id/qualifications')
  @Roles('province_manager')
  upsert(
    @Param('id') id: string,
    @Body() input: UpsertQualificationInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.upsertQualification(id, input, actor);
  }
}

@Controller('work-order-templates')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkOrderTemplatesController {
  constructor(private readonly operations: WorkOrderOperationsService) {}

  @Get()
  @Roles('province_manager')
  list(@CurrentUser() actor: AuthenticatedUser) {
    return this.operations.listTemplates(actor);
  }

  @Post()
  @Roles('province_manager')
  create(
    @Body() input: CreateWorkOrderTemplateInput,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.operations.createTemplate(input, actor);
  }
}
