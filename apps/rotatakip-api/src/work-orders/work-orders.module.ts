import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { RotaChatIntegrationModule } from '../rotachat-integration/rotachat-integration.module';
import { WorkOrdersController } from './work-orders.controller';
import { WorkOrdersService } from './work-orders.service';
import {
  PersonnelQualificationController,
  WorkOrderExportsController,
  WorkOrderOperationsController,
  WorkOrderTemplatesController,
} from './work-order-operations.controller';
import { WorkOrderOperationsService } from './work-order-operations.service';

@Module({
  imports: [AuthModule, VehiclesModule, RotaChatIntegrationModule],
  controllers: [
    WorkOrdersController,
    WorkOrderOperationsController,
    WorkOrderExportsController,
    PersonnelQualificationController,
    WorkOrderTemplatesController,
  ],
  providers: [WorkOrdersService, WorkOrderOperationsService],
})
export class WorkOrdersModule {}
