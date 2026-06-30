import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Observable, Subject, interval, map, merge } from 'rxjs';
import {
  ChatMessage,
  CreateMessageDto,
  MessageSource,
  PingFrame,
} from './chat.dto';

/** A single SSE frame: either a real message or a heartbeat. */
type StreamFrame = { data: ChatMessage | PingFrame };

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  /**
   * The relay. This is a hot stream with NO buffer — subscribers only receive
   * messages published while they are connected. The server keeps zero
   * history, so the whole chat is stateless and a page reload starts fresh.
   */
  private readonly events$ = new Subject<ChatMessage>();

  private readonly maxTextLength = Number(process.env.CHAT_MAX_LENGTH ?? 4000);
  // Cap the base64 image payload (~ default 6 MB encoded ≈ 4.5 MB raw).
  private readonly maxImageChars = Number(
    process.env.CHAT_MAX_IMAGE_CHARS ?? 6_000_000,
  );
  private readonly outboundWebhookUrl = process.env.WEBHOOK_URL?.trim();

  /** Live SSE stream consumed by the controller's @Sse() endpoint. */
  stream(): Observable<StreamFrame> {
    const messages$ = this.events$.pipe(map((m): StreamFrame => ({ data: m })));
    const heartbeat$ = interval(20_000).pipe(
      map((): StreamFrame => ({ data: { ping: true } })),
    );
    return merge(messages$, heartbeat$);
  }

  /** Validate, build, and broadcast a message. Returns the broadcast message. */
  publish(input: CreateMessageDto, source: MessageSource): ChatMessage {
    const user = this.sanitize(
      input.user,
      source === 'webhook' ? 'Suporte' : 'Anônimo',
      60,
    );

    const message = this.buildMessage(input, user, source);
    this.events$.next(message);

    // Fan out only UI-originated messages so inbound webhook messages
    // don't loop straight back to their source.
    if (source === 'web') {
      void this.forwardToWebhook(message);
    }

    return message;
  }

  private buildMessage(
    input: CreateMessageDto,
    user: string,
    source: MessageSource,
  ): ChatMessage {
    const base = {
      id: randomUUID(),
      user,
      source,
      createdAt: new Date().toISOString(),
    };

    if (input.image) {
      if (input.image.length > this.maxImageChars) {
        throw new Error('Image is too large after compression.');
      }
      return {
        ...base,
        kind: 'image',
        image: input.image,
        mime: this.sanitize(input.mime, 'image/webp', 40),
      };
    }

    const text = this.sanitize(input.text, '', this.maxTextLength);
    if (!text) {
      throw new Error('Message text is required.');
    }
    return { ...base, kind: 'text', text };
  }

  private sanitize(value: unknown, fallback: string, max: number): string {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    return trimmed.slice(0, max);
  }

  private async forwardToWebhook(message: ChatMessage): Promise<void> {
    if (!this.outboundWebhookUrl) return;

    // Never ship the raw image bytes to the webhook — keep it light.
    const summary =
      message.kind === 'image' ? '[imagem]' : (message.text ?? '');

    try {
      const res = await fetch(this.outboundWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `${message.user}: ${summary}`,
          user: message.user,
          text: summary,
          kind: message.kind,
        }),
      });
      if (!res.ok) {
        this.logger.warn(
          `Outbound webhook returned HTTP ${res.status} ${res.statusText}.`,
        );
      }
    } catch (err) {
      this.logger.error(
        `Failed to forward message to webhook: ${(err as Error).message}`,
      );
    }
  }
}
