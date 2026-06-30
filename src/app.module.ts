import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ChatModule } from './chat/chat.module';
import { CryptoModule } from './crypto/crypto.module';

@Module({
  imports: [CryptoModule, ChatModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
