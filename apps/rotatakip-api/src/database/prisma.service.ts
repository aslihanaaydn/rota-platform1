import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  readonly enabled = Boolean(process.env.DATABASE_URL?.trim());

  async onModuleInit(): Promise<void> {
    if (!this.enabled) {
      this.logger.warn(
        'DATABASE_URL is not configured; RotaTakip is using in-memory test mode.',
      );
      return;
    }

    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.enabled) await this.$disconnect();
  }
}
