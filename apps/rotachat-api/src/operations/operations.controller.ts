import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { OperationsService } from "./operations.service";
import {
  ClaimRotaWorkOrder,
  ExecuteRotaSlashCommand,
  UpdateRotaWorkOrderStatus,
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
}
