export type MessageSource = 'web' | 'webhook';

/** What we keep in memory: the body is encrypted at rest. */
export interface StoredMessage {
  id: number;
  user: string;
  encrypted: string;
  source: MessageSource;
  createdAt: string;
}

/** What we expose over the API: decrypted, no internal fields. */
export interface PublicMessage {
  id: number;
  user: string;
  text: string;
  source: MessageSource;
  createdAt: string;
}

export interface CreateMessageDto {
  user?: string;
  text?: string;
}
