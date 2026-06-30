import { Injectable, Logger } from '@nestjs/common';
import { CryptoService } from '../crypto/crypto.service';
import {
  MessageSource,
  PublicMessage,
  StoredMessage,
} from './chat.dto';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  /** Newest-last ring buffer. Bodies are stored encrypted. */
  private readonly messages: StoredMessage[] = [];
  private nextId = 1;

  private readonly maxMessages = Number(process.env.CHAT_MAX_MESSAGES ?? 500);
  private readonly maxLength = Number(process.env.CHAT_MAX_LENGTH ?? 2000);
  private readonly outboundWebhookUrl = process.env.WEBHOOK_URL?.trim();

  constructor(private readonly crypto: CryptoService) {}

  /** Store a message (encrypting the body) and, for web messages, fan it out. */
  add(rawUser: string, rawText: string, source: MessageSource): PublicMessage {
    const user = this.sanitize(rawUser, 'Anônimo', 60);
    const text = this.sanitize(rawText, '', this.maxLength);

    if (!text) {
      throw new Error('Message text is required.');
    }

    const stored: StoredMessage = {
      id: this.nextId++,
      user,
      encrypted: this.crypto.encrypt(text),
      source,
      createdAt: new Date().toISOString(),
    };

    this.messages.push(stored);
    if (this.messages.length > this.maxMessages) {
      this.messages.shift();
    }

    // Only fan out messages typed in the UI, so inbound webhook
    // messages don't loop straight back to their source.
    if (source === 'web') {
      void this.forwardToWebhook(user, text);
    }

    return this.toPublic(stored);
  }

  /** Decrypted messages with id strictly greater than `sinceId`. */
  getSince(sinceId = 0): PublicMessage[] {
    return this.messages
      .filter((m) => m.id > sinceId)
      .map((m) => this.toPublic(m));
  }

  private toPublic(m: StoredMessage): PublicMessage {
    return {
      id: m.id,
      user: m.user,
      text: this.crypto.decrypt(m.encrypted),
      source: m.source,
      createdAt: m.createdAt,
    };
  }

  private sanitize(value: unknown, fallback: string, max: number): string {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    return trimmed.slice(0, max);
  }

  private async forwardToWebhook(user: string, text: string): Promise<void> {
    if (!this.outboundWebhookUrl) return;

    try {
      const res = await fetch(this.outboundWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // `content` is the field Discord/Slack-style webhooks expect;
        // user/text are included for generic consumers (n8n, Make, etc.).
        body: JSON.stringify({
          content: `${user}: ${text}`,
          user,
          text,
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
