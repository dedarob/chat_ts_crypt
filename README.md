# Chat Suporte Técnico

Chat de suporte em **NestJS** + frontend estático, **100% stateless**:

- **Sem estado no servidor** — as mensagens passam por um **relay em tempo real (SSE)** e **não são armazenadas**. Recarregar a página = sessão limpa, as mensagens somem.
- **Frontend estático** (`public/index.html`) — visual moderno (dark/glassmorphism), sem build.
- **Envio de imagens com compressão no cliente** — o navegador faz downscale + re-encode (WebP/JPEG) antes de enviar; o servidor só **repassa o base64 comprimido** (não decodifica, não guarda); a **descompressão/decode acontece no destino**, também no cliente. Assim o mínimo de dados passa/para no servidor.
- **Checkbox de "tratada" por mensagem** para o suporte: quando o nome começa com **`ti`** (ex.: `ti-roberto`), cada mensagem ganha um checkbox (visual, só no cliente). Nomes normais (ex.: `roberto`) não veem o checkbox.
- **Chat por webhook** nos dois sentidos (saída para `WEBHOOK_URL`, entrada em `POST /api/chat/webhook`).
- **Dockerfile** multi-stage pronto pro **Railway**.

> Observação sobre criptografia: como nada é armazenado, a criptografia *em repouso* deixou de fazer sentido. O transporte é HTTPS no Railway. Se quiser **ponta-a-ponta** (o servidor só vê dados opacos — combina com o objetivo de "mínimo de dados no servidor"), dá para cifrar/decifrar no cliente; veja o final.

## Rodando localmente

```bash
npm install
npm run start:dev
# abre http://localhost:3000
```

## Como funciona o realtime

- O frontend abre `new EventSource('/api/chat/stream')` e recebe as mensagens publicadas **enquanto está conectado**. Não há replay de histórico.
- Enviar: `POST /api/chat/messages`. A mensagem volta para todos os conectados pelo próprio stream.
- O servidor mantém apenas as conexões SSE abertas (estado de conexão, efêmero) — nenhuma mensagem é guardada.

## Variáveis de ambiente

Veja [`.env.example`](.env.example).

| Variável | Descrição |
| --- | --- |
| `PORT` | Porta (o Railway define sozinho). |
| `WEBHOOK_URL` | Webhook de saída — recebe cada mensagem da UI (imagens viram `[imagem]`). |
| `WEBHOOK_SECRET` | Segredo exigido no header `x-webhook-secret` do webhook de entrada. |
| `CHAT_MAX_LENGTH` / `CHAT_MAX_IMAGE_CHARS` / `BODY_LIMIT` | Limites opcionais. |

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/chat/stream` | Stream SSE de mensagens (tempo real). |
| `POST` | `/api/chat/messages` | Publica `{ user, text }` ou `{ user, image, mime }`. |
| `POST` | `/api/chat/webhook` | Webhook de entrada (header `x-webhook-secret`). |

Injetar uma mensagem via webhook de entrada:

```bash
curl -X POST http://localhost:3000/api/chat/webhook \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: SEU_SEGREDO" \
  -d '{"user":"CI Bot","text":"deploy concluído ✅"}'
```

## Deploy no Railway

O repositório traz `Dockerfile` e `railway.json` (builder = Dockerfile, healthcheck em `/api/health`).

1. Crie um projeto no Railway a partir deste repositório (ou `railway up`).
2. Em **Variables**, defina `WEBHOOK_URL` / `WEBHOOK_SECRET` se for usar webhook. Não precisa de `PORT`.
3. Mantenha **1 réplica**: como o estado vive nas conexões SSE de cada instância, várias réplicas não compartilham mensagens. Para escalar horizontalmente seria preciso um relay compartilhado (ex.: Redis pub/sub).

## Testes

```bash
npm test
npm run test:e2e
```

## Próximos passos opcionais

- **Criptografia ponta-a-ponta**: cifrar texto/imagem no cliente (libsodium no browser) e o servidor só repassa o blob opaco. Maximiza o "mínimo de dados no servidor".
- **Multi-réplica**: trocar o `Subject` em memória por Redis pub/sub no `ChatService` (sem mexer no controller nem no frontend).
- **WebRTC (P2P)**: para imagens não passarem pelo servidor de jeito nenhum.
