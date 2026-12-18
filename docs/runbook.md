# Yerel çalıştırma

Ayrıntılı durum `docs/PROGRESS.md` içindedir. Üretim yayını P0–P6 bitmeden yapılmaz.

## Gerekenler

- Node `^22.22.3`, `^24.15.0` veya `>=26`. Bu depo Node 26.7.0 ile doğrulanır.
- pnpm 10.11.1 (`packageManager` alanı).
- Docker, Compose dosyasını çalıştırmak için.

## Portlar

| Servis | Adres |
| --- | --- |
| Web | http://127.0.0.1:3000 |
| API | http://127.0.0.1:3001/api/v1 |
| Worker | http://127.0.0.1:3002/api/v1 |
| MySQL | 127.0.0.1:3306 |
| Redis | 127.0.0.1:6379 |
| MinIO | http://127.0.0.1:9000 , konsol http://127.0.0.1:9001 |
| Mailpit | SMTP 127.0.0.1:1025 , arayüz http://127.0.0.1:8025 |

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

Sağlık:

- `GET /api/v1/health/live` süreç ayakta
- `GET /api/v1/health/ready` MySQL, Redis ve nesne deposu

P0'da yerel giriş yoktur. Demo kullanıcılar P1 ile gelir.

## Üretim reddi

`APP_ENV=production` iken yer tutucu sır, sahte e-posta/WhatsApp/AI sağlayıcısı, HTTP köken ve LangSmith izi açılışı durdurur. Web sürecinde `DATABASE_URL` bulunursa süreç açılmaz.

## Olay

Kiracı verisi sızıntısı şüphesinde ilgili tenant ve ucu kapatın, audit'i saklayın, sırları döndürün. P0'da kiracı verisi yoktur. Kuyruk birikimi P5 runbook'una aittir.
