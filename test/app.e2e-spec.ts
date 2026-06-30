import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Chat (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(() => {
    // Set before the module is created so the controller picks it up.
    process.env.WEBHOOK_SECRET = 'test-secret';
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect(({ body }) => {
        if (body.status !== 'ok') {
          throw new Error(`expected status ok, got ${body.status}`);
        }
      });
  });

  it('publishes a text message', () => {
    return request(app.getHttpServer())
      .post('/api/chat/messages')
      .send({ user: 'Tester', text: 'olá suporte' })
      .expect(201)
      .expect(({ body }) => {
        if (body.kind !== 'text' || body.text !== 'olá suporte') {
          throw new Error('text message did not round-trip');
        }
      });
  });

  it('publishes an image message', () => {
    return request(app.getHttpServer())
      .post('/api/chat/messages')
      .send({ user: 'Tester', image: 'AAAA', mime: 'image/webp' })
      .expect(201)
      .expect(({ body }) => {
        if (body.kind !== 'image' || body.image !== 'AAAA') {
          throw new Error('image message did not round-trip');
        }
      });
  });

  it('rejects empty messages', () => {
    return request(app.getHttpServer())
      .post('/api/chat/messages')
      .send({ user: 'Tester' })
      .expect(400);
  });

  it('blocks inbound webhook without the secret', () => {
    return request(app.getHttpServer())
      .post('/api/chat/webhook')
      .send({ user: 'Bot', text: 'deploy ok' })
      .expect(401);
  });

  it('accepts inbound webhook with the secret', () => {
    return request(app.getHttpServer())
      .post('/api/chat/webhook')
      .set('x-webhook-secret', 'test-secret')
      .send({ user: 'Bot', text: 'deploy ok' })
      .expect(201)
      .expect(({ body }) => {
        if (body.source !== 'webhook') {
          throw new Error('expected webhook source');
        }
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
