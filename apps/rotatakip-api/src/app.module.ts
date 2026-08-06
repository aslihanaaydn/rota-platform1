import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { PersonnelModule } from './personnel/personnel.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { WorkOrdersModule } from './work-orders/work-orders.module';
import { DatabaseModule } from './database/database.module';
import { SitesModule } from './sites/sites.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    PersonnelModule,
    VehiclesModule,
    WorkOrdersModule,
    SitesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
