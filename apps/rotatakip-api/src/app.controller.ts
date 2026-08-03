import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getServiceInfo() {
    return {
      success: true,
      data: this.appService.getServiceInfo(),
    };
  }

  @Get('health')
  getHealth() {
    return {
      success: true,
      data: this.appService.getHealth(),
    };
  }
}
