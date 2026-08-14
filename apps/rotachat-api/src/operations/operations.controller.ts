import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { OperationsService } from "./operations.service";
import {
  ClaimRotaWorkOrder,
  ExecuteRotaSlashCommand,
  UpdateRotaWorkOrderStatus,
  UploadedOperationFile,
} from "./operations.types";

@ApiTags("operations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("operations")
export class OperationsController {
  constructor(private readonly operationsService: OperationsService) {}

  @Get("context")
  getContext(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.getContext(user);
  }

  @Get("work-orders/pending")
  findPendingWorkOrders(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.findPendingWorkOrders(user);
  }

  @Get("work-orders/current")
  findCurrentWorkOrder(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.findCurrentWorkOrder(user);
  }

  @Get("vehicles/available")
  findAvailableVehicles(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.findAvailableVehicles(user);
  }

  @Post("vehicles/:vehicleId/release")
  releaseVehicle(
    @Param("vehicleId") vehicleId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.releaseVehicle(vehicleId, user);
  }

  @Post("work-orders/:workOrderId/claim")
  claimWorkOrder(
    @Param("workOrderId") workOrderId: string,
    @Body() input: ClaimRotaWorkOrder,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.claimWorkOrder(workOrderId, input, user);
  }

  @Get("commands")
  getCommands(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.getSlashCommands(user);
  }

  @Post("commands/execute")
  executeCommand(
    @Body() input: ExecuteRotaSlashCommand,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.executeSlashCommand(input.command, user);
  }

  @Post("work-orders/:workOrderId/withdraw")
  withdrawFromWorkOrder(
    @Param("workOrderId") workOrderId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.withdrawFromWorkOrder(workOrderId, user);
  }

  @Patch("work-orders/:workOrderId/status")
  updateWorkOrderStatus(
    @Param("workOrderId") workOrderId: string,
    @Body() input: UpdateRotaWorkOrderStatus,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.updateWorkOrderStatus(
      workOrderId,
      input,
      user,
    );
  }

  @Post("work-orders/:workOrderId/completion-file")
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
      },
      required: ["file"],
    },
  })
  uploadCompletionFile(
    @Param("workOrderId") workOrderId: string,
    @UploadedFile() file: UploadedOperationFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.uploadCompletionFile(workOrderId, file, user);
  }

  @Post("work-orders/:workOrderId/customer-approval-file")
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        approvalName: { type: "string" },
      },
      required: ["file"],
    },
  })
  uploadCustomerApprovalFile(
    @Param("workOrderId") workOrderId: string,
    @UploadedFile() file: UploadedOperationFile | undefined,
    @Body("approvalName") approvalName: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.uploadCustomerApprovalFile(
      workOrderId,
      file,
      approvalName,
      user,
    );
  }
}
