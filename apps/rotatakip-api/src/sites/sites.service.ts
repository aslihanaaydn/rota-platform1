import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class SitesService {
  constructor(private readonly databaseService: DatabaseService) {}

  // Veritabanındaki mevcut sahaları listele (Uygulamadan seçim yapmak için)
  async findAll() {
    const pool = this.databaseService.getPool();
    const result = await pool.request().query('SELECT * FROM Sites');
    return result.recordset;
  }
}
