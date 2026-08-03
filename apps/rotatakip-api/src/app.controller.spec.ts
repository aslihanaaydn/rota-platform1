import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('returns the service health payload', () => {
      const result = appController.getHealth();

      expect(result.success).toBe(true);
      expect(result.data.service).toBe('rotatakip-api');
      expect(result.data.status).toBe('ok');
      expect(result.data.timestamp).toBeDefined();
    });
  });
});
