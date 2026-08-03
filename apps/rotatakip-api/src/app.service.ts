import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getServiceInfo() {
    return {
      name: 'rotatakip-api',
      version: '0.1.0',
    };
  }

  getHealth() {
    return {
      service: 'rotatakip-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
