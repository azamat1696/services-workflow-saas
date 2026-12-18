# ServiceFlow

Çok kiracılı saha servis SaaS iskeleti. Ürün ve mimari kuralları `docs/ServiceFlow_SDLC_Cursor.md` içindedir. Şu an yalnızca P0 temeli vardır.

## Gerekenler

- Node `^22.22.3`, `^24.15.0` veya `>=26` (bu depo Node 26.7.0 ile doğrulanır)
- pnpm 10.11.1
- Docker, MySQL 8.4, Redis ve MinIO için

## Portlar

| Servis | Adres |
| --- | --- |
| Web | http://127.0.0.1:3000 |
| API | http://127.0.0.1:3001/api/v1 |
| Worker | http://127.0.0.1:3002/api/v1 |
| MySQL | 127.0.0.1:3306 |
| Redis | 127.0.0.1:6379 |
| MinIO | http://127.0.0.1:9000 |
| Mailpit | http://127.0.0.1:8025 |

## Sağlık

- `GET /api/v1/health/live` — süreç ayakta, bağımlılık ayrıntısı yok
- `GET /api/v1/health/ready` — MySQL, Redis ve nesne deposu
- Web: `GET /health/live`, `GET /health/ready` (ready, API canlı ucunu sorar; veritabanına bağlanmaz)

## Açılış

```bash
cp .env.example .env
docker compose -f infra/compose.yaml up -d mysql redis minio minio-init mailpit
pnpm install --frozen-lockfile
pnpm db:migrate:deploy
pnpm db:seed
pnpm storage:ensure-bucket
pnpm dev
```

P0'da yerel giriş yoktur. Demo kullanıcılar P1 ile gelir. `.env.example` içindeki değerler yer tutucudur.

## Komutlar

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm build
pnpm openapi:generate
pnpm openapi:check
```
