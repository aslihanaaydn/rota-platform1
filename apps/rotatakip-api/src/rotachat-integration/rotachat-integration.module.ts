import { Module } from '@nestjs/common';
import { RotaChatIntegrationService } from './rotachat-integration.service';

@Module({
  providers: [RotaChatIntegrationService],
  exports: [RotaChatIntegrationService],
})
export class RotaChatIntegrationModule {}
