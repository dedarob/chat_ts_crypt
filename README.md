# chat_ts

Chat simples em **NestJS** com:

- **Frontend estático** (`public/index.html`) — visual moderno (dark/glassmorphism), sem build, faz polling da API.
- **Criptografia** das mensagens em repouso com **libsodium** (`secretbox` — XSalsa20 + Poly1305).
- **Chat por webhook** em duas direções:
  - **Saída**: toda mensagem enviada na UI é repassada para `WEBHOOK_URL` (formato Discord/Slack `{ content }` + `{ user, text }`).
  - **Entrada**: sistemas externos dão `POST /api/chat/webhook` para injetar mensagens no chat (protegido por `WEBHOOK_SECRET`).
- **Dockerfile** multi-stage pronto pro **Railway**.

## Rodando localmente

```bash
npm install
npm run start:dev
# abre http://localhost:3000
```

Sem `CHAT_ENCRYPTION_KEY`, uma chave efêmera é gerada no boot (o log mostra a chave que você pode fixar no `.env`).

## Variáveis de ambiente

Veja [`.env.example`](.env.example). Resumo:

| Variável | Descrição |
| --- | --- |
| `PORT` | Porta do servidor (o Railway define sozinho). |
| `CHAT_ENCRYPTION_KEY` | Chave base64 de 32 bytes pra criptografia. Se vazia, gera uma efêmera. |
| `WEBHOOK_URL` | Webhook de saída — recebe cada mensagem da UI. |
| `WEBHOOK_SECRET` | Segredo exigido no header `x-webhook-secret` do webhook de entrada. |
| `CHAT_MAX_MESSAGES` / `CHAT_MAX_LENGTH` | Limites opcionais. |

Gerar uma chave de criptografia:

```bash
node -e "const s=require('libsodium-wrappers');s.ready.then(()=>console.log(s.to_base64(s.crypto_secretbox_keygen(),s.base64_variants.ORIGINAL)))"
```

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/chat/messages?since=<id>` | Mensagens com id maior que `since`. |
| `POST` | `/api/chat/messages` | Envia mensagem `{ user, text }` (também repassa pro `WEBHOOK_URL`). |
| `POST` | `/api/chat/webhook` | Webhook de entrada `{ user, text }` (header `x-webhook-secret`). |

Exemplo de injeção via webhook de entrada:

```bash
curl -X POST http://localhost:3000/api/chat/webhook \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: SEU_SEGREDO" \
  -d '{"user":"CI Bot","text":"deploy concluído ✅"}'
```

## Deploy no Railway

O repositório já traz `Dockerfile` e `railway.json` (builder = Dockerfile, healthcheck em `/api/health`).

1. Crie um projeto no Railway a partir deste repositório (ou `railway up` com a CLI).
2. Em **Variables**, defina pelo menos `CHAT_ENCRYPTION_KEY` (e `WEBHOOK_URL` / `WEBHOOK_SECRET` se for usar webhook).
3. Não precisa setar `PORT` — o Railway injeta e o app já faz bind em `0.0.0.0:$PORT`.

## Testes

```bash
npm test        # unitários
npm run test:e2e
```
