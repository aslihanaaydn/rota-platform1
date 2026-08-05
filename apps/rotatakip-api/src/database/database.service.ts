import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as sql from 'mssql';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private pool: sql.ConnectionPool | null = null;

  async onModuleInit() {
    const user = process.env.MSSQL_USER?.trim();
    const password = process.env.MSSQL_PASSWORD;
    const server = process.env.MSSQL_HOST?.trim();
    const database = process.env.MSSQL_DATABASE?.trim();

    if (!user || !password || !server || !database) {
      console.warn(
        'MSSQL integration is disabled because its connection variables are incomplete.',
      );
      return;
    }

    try {
      const config: sql.config = {
        user,
        password,
        server,
        database,
        port: Number(process.env.MSSQL_PORT ?? 1433),
        options: {
          encrypt: process.env.MSSQL_ENCRYPT === 'true',
          trustServerCertificate:
            process.env.MSSQL_TRUST_SERVER_CERTIFICATE !== 'false',
          enableArithAbort: true,
        },
      };

      this.pool = await new sql.ConnectionPool(config).connect();
      console.log('MSSQL connection established.');
    } catch (error) {
      console.error('MSSQL connection failed:', error);
    }
  }

  getPool(): sql.ConnectionPool {
    if (!this.pool) {
      throw new ServiceUnavailableException('MSSQL connection is unavailable.');
    }

    return this.pool;
  }
}
