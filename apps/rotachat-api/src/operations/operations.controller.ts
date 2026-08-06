import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { OperationsService } from "./operations.service";
import { ClaimRotaWorkOrder } from "./operations.types";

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

  @Get("vehicles/available")
  findAvailableVehicles(@CurrentUser() user: AuthenticatedUser) {
    return this.operationsService.findAvailableVehicles(user);
  }

  @Post("work-orders/:workOrderId/claim")
  claimWorkOrder(
    @Param("workOrderId") workOrderId: string,
    @Body() input: ClaimRotaWorkOrder,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operationsService.claimWorkOrder(workOrderId, input, user);
  }
}
