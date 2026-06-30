import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): { status: string; service: string; time: string } {
    return {
      status: 'ok',
      service: 'chat_ts',
      time: new Date().toISOString(),
    };
  }
}
