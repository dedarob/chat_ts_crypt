import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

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

  it('chat round-trip (POST then GET)', async () => {
    await request(app.getHttpServer())
      .post('/api/chat/messages')
      .send({ user: 'Tester', text: 'hello encrypted world' })
      .expect(201);

    return request(app.getHttpServer())
      .get('/api/chat/messages')
      .expect(200)
      .expect(({ body }) => {
        const last = body.messages[body.messages.length - 1];
        if (last?.text !== 'hello encrypted world') {
          throw new Error('message did not round-trip through encryption');
        }
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
