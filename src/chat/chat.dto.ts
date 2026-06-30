export type MessageSource = 'web' | 'webhook';
export type MessageKind = 'text' | 'image';

/** A message that flows through the relay. Nothing is stored server-side. */
export interface ChatMessage {
  id: string;
  user: string;
  kind: MessageKind;
  /** Present when kind === 'text'. */
  text?: string;
  /** Present when kind === 'image': base64 of the client-compressed image. */
  image?: string;
  /** MIME type of the compressed image, e.g. image/webp. */
  mime?: string;
  source: MessageSource;
  createdAt: string;
}

/** Heartbeat frame so idle SSE connections aren't dropped by proxies. */
export interface PingFrame {
  ping: true;
}

export interface CreateMessageDto {
  user?: string;
  text?: string;
  image?: string;
  mime?: string;
}
