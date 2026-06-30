import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import _sodium from 'libsodium-wrappers';

/**
 * Authenticated symmetric encryption using libsodium's secretbox
 * (XSalsa20 stream cipher + Poly1305 MAC).
 *
 * The key is read from the CHAT_ENCRYPTION_KEY env var (base64, 32 bytes).
 * If it is missing, an ephemeral key is generated at boot so the app still
 * runs locally — but data won't survive a restart, so set the env var in prod.
 */
@Injectable()
export class CryptoService implements OnModuleInit {
  private readonly logger = new Logger(CryptoService.name);
  private sodium!: typeof _sodium;
  private key!: Uint8Array;

  async onModuleInit(): Promise<void> {
    await _sodium.ready;
    this.sodium = _sodium;
    this.key = this.loadKey();
  }

  private loadKey(): Uint8Array {
    const fromEnv = process.env.CHAT_ENCRYPTION_KEY?.trim();

    if (fromEnv) {
      const key = this.sodium.from_base64(
        fromEnv,
        this.sodium.base64_variants.ORIGINAL,
      );
      if (key.length !== this.sodium.crypto_secretbox_KEYBYTES) {
        throw new Error(
          `CHAT_ENCRYPTION_KEY must decode to ${this.sodium.crypto_secretbox_KEYBYTES} bytes (got ${key.length}).`,
        );
      }
      this.logger.log('Encryption key loaded from CHAT_ENCRYPTION_KEY.');
      return key;
    }

    const generated = this.sodium.crypto_secretbox_keygen();
    const asBase64 = this.sodium.to_base64(
      generated,
      this.sodium.base64_variants.ORIGINAL,
    );
    this.logger.warn(
      'CHAT_ENCRYPTION_KEY is not set — generated an EPHEMERAL key. ' +
        'Encrypted data will be lost on restart. Set this in your environment:\n' +
        `CHAT_ENCRYPTION_KEY=${asBase64}`,
    );
    return generated;
  }

  /** Generate a fresh base64-encoded key (handy for `node -e` / docs). */
  static generateKeyBase64(): Promise<string> {
    return _sodium.ready.then(() =>
      _sodium.to_base64(
        _sodium.crypto_secretbox_keygen(),
        _sodium.base64_variants.ORIGINAL,
      ),
    );
  }

  /**
   * Encrypts a UTF-8 string. The random nonce is prepended to the ciphertext
   * and the whole blob is returned as base64.
   */
  encrypt(plaintext: string): string {
    const nonce = this.sodium.randombytes_buf(
      this.sodium.crypto_secretbox_NONCEBYTES,
    );
    const cipher = this.sodium.crypto_secretbox_easy(
      this.sodium.from_string(plaintext),
      nonce,
      this.key,
    );

    const combined = new Uint8Array(nonce.length + cipher.length);
    combined.set(nonce);
    combined.set(cipher, nonce.length);

    return this.sodium.to_base64(combined, this.sodium.base64_variants.ORIGINAL);
  }

  /** Reverses {@link encrypt}. Throws if the data was tampered with. */
  decrypt(payload: string): string {
    const combined = this.sodium.from_base64(
      payload,
      this.sodium.base64_variants.ORIGINAL,
    );
    const nonceBytes = this.sodium.crypto_secretbox_NONCEBYTES;
    const nonce = combined.slice(0, nonceBytes);
    const cipher = combined.slice(nonceBytes);

    const decrypted = this.sodium.crypto_secretbox_open_easy(
      cipher,
      nonce,
      this.key,
    );
    return this.sodium.to_string(decrypted);
  }
}
