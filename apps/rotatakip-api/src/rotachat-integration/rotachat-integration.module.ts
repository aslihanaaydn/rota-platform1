import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RotaChatIntegrationController } from './rotachat-integration.controller';
import { RotaChatIntegrationService } from './rotachat-integration.service';

@Module({
  imports: [AuthModule],
  controllers: [RotaChatIntegrationController],
  providers: [RotaChatIntegrationService],
  exports: [RotaChatIntegrationService],
})
export class RotaChatIntegrationModule {}
