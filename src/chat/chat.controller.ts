import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import type { CreateMessageDto, PublicMessage } from './chat.dto';

@Controller('api/chat')
export class ChatController {
  private readonly webhookSecret = process.env.WEBHOOK_SECRET?.trim();

  constructor(private readonly chat: ChatService) {}

  /** Poll endpoint used by the frontend. `since` is the last id the client has. */
  @Get('messages')
  getMessages(@Query('since') since?: string): {
    messages: PublicMessage[];
    lastId: number;
  } {
    const sinceId = Number.parseInt(since ?? '0', 10);
    const messages = this.chat.getSince(Number.isNaN(sinceId) ? 0 : sinceId);
    const lastId = messages.length
      ? messages[messages.length - 1].id
      : Number.isNaN(sinceId)
        ? 0
        : sinceId;
    return { messages, lastId };
  }

  /** Messages typed in the UI. These also get forwarded to WEBHOOK_URL. */
  @Post('messages')
  postMessage(@Body() body: CreateMessageDto): PublicMessage {
    try {
      return this.chat.add(body?.user ?? '', body?.text ?? '', 'web');
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  /**
   * Inbound webhook: external systems POST here to inject a message into the
   * chat. Protected by the WEBHOOK_SECRET env var when it is set.
   */
  @Post('webhook')
  @HttpCode(201)
  inbound(
    @Body() body: CreateMessageDto,
    @Headers('x-webhook-secret') secret?: string,
  ): PublicMessage {
    if (this.webhookSecret && secret !== this.webhookSecret) {
      throw new UnauthorizedException('Invalid webhook secret.');
    }

    try {
      return this.chat.add(body?.user ?? 'Webhook', body?.text ?? '', 'webhook');
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }
}
