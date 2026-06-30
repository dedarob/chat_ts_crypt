import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Sse,
  UnauthorizedException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { ChatService } from './chat.service';
import type { ChatMessage, CreateMessageDto, PingFrame } from './chat.dto';

@Controller('api/chat')
export class ChatController {
  private readonly webhookSecret = process.env.WEBHOOK_SECRET?.trim();

  constructor(private readonly chat: ChatService) {}

  /**
   * Server-Sent Events stream. Clients subscribe with `new EventSource(...)`.
   * No history is replayed — only messages sent while connected arrive here.
   */
  @Sse('stream')
  stream(): Observable<{ data: ChatMessage | PingFrame }> {
    return this.chat.stream();
  }

  /** Messages typed in the UI. Also forwarded to WEBHOOK_URL. */
  @Post('messages')
  @HttpCode(201)
  postMessage(@Body() body: CreateMessageDto): ChatMessage {
    try {
      return this.chat.publish(body ?? {}, 'web');
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  /**
   * Inbound webhook: external systems POST here to inject a message.
   * Protected by the WEBHOOK_SECRET env var when it is set.
   */
  @Post('webhook')
  @HttpCode(201)
  inbound(
    @Body() body: CreateMessageDto,
    @Headers('x-webhook-secret') secret?: string,
  ): ChatMessage {
    if (this.webhookSecret && secret !== this.webhookSecret) {
      throw new UnauthorizedException('Invalid webhook secret.');
    }

    try {
      return this.chat.publish(body ?? {}, 'webhook');
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }
}
