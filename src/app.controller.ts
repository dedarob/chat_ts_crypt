import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Health check — handy for Railway and uptime probes.
  @Get('health')
  getHealth(): { status: string; service: string; time: string } {
    return this.appService.getHealth();
  }
}
