# ServiceFlow — ajan ve geliştirici talimatı

Tek doğruluk kaynağı `docs/ServiceFlow_SDLC_Cursor.md` dosyasıdır. Bu dosya o spesifikasyondan türetilmiştir. Çelişkide spesifikasyon kazanır. Mevcut faz **P0'dır**. P1 veya sonrası başlatılmaz.

Plan: `docs/DEVELOPMENT_PLAN.md`. Durum: `docs/PROGRESS.md`.

## Şu an kapsamda olan

P0 temel iskelet:

- pnpm workspace, kilitli bağımlılıklar
- NestJS API (`apps/api`), Next.js web (`apps/web`), NestJS worker (`apps/worker`)
- Zod ile ortam doğrulama (`packages/config`)
- Prisma 7 + MySQL şeması: yalnızca `foundation_markers`
- `GET /api/v1/health/live` ve `GET /api/v1/health/ready`
- Docker Compose: MySQL 8.4.13, Redis 7.4.12, MinIO, Mailpit
- Lint, typecheck, birim test, OpenAPI, CI iş akışı

## Şu an kapsam dışı

Kimlik, oturum, CSRF, tenant tabloları, müşteri, talep, iş emri, randevu, teklif, ödeme, BullMQ işlemcisi, WhatsApp, LangChain/LangGraph, shadcn ekranları. Bunlar P1–P9 arasındadır. Klasörü ihtiyaç doğmadan açma. `packages/ai`, `packages/ui` ve `infra/nginx` P0'da yoktur.

## Mimari

- İş kuralları NestJS application katmanındadır. Next.js veritabanına bağlanmaz.
- Denetleyici ince kalır. P0'da hazır oluş kararı `packages/application` içindedir. Yoklamalar `packages/database` içindedir.
- Prisma modeli doğrudan HTTP cevabı olmaz. Cevap zarfı `{ data, meta: { requestId } }` veya `{ error, requestId }` şeklindedir.
- Worker kuyruk işlemcisi yüklemez. İşlemciler P5'te gelir. Worker, API'yi HTTP ile dolaşmaz.
- ADR-001: MVP kuyruğu BullMQ'dur, n8n yoktur.
- ADR-002: LangGraph kalıcılığı P7'ye kalır. AI varsayılan kapalıdır.
- ADR-003: P0 şema ve klasör sınırını kaydeder.

## Güvenlik ve çok kiracılık

- Kiracı verisi P0'da yoktur. P1'den itibaren her tenant tablosunda `tenant_id NOT NULL`, `UNIQUE(tenant_id, id)` ve bileşik yabancı anahtar zorunludur. Ham SQL de aynı filtreyi taşır.
- Kaynak kimliğini bilmek erişim hakkı değildir. Başka kiracının kaydı 404, rol eksiği 403 döner.
- Üretim (`APP_ENV=production`) yer tutucu sırları (`CHANGE_ME`, `CHANGE_LOCAL_ONLY`), sahte e-posta/WhatsApp/AI sağlayıcısını, HTTP kökeni ve LangSmith izini reddeder.
- Web süreci `DATABASE_URL`, Redis, oturum ve nesne deposu sırlarını alamaz.
- Parola Argon2id, oturum çerezi opaque ve hash'lenir. Bu P1'de uygulanır. P0'da oturum yoktur.
- Günlükler `password`, `token`, `authorization`, `cookie` alanlarını redact eder. Bağlantı dizisini cevaba veya hata metnine yazma.
- Sağlık yoklaması parametresiz `SELECT 1` kullanır. Kullanıcı girdisini SQL'e ekleme.
- Yerel Compose portları yalnızca `127.0.0.1` üzerindedir. Yer tutucular gerçek sır değildir.

## Çalıştırma

Node `^22.22.3`, `^24.15.0` veya `>=26`. Doğrulanan sürüm Node 26.7.0. pnpm 10.11.1.

```bash
cp .env.example .env
docker compose -f infra/compose.yaml up -d mysql redis minio minio-init mailpit
pnpm install --frozen-lockfile
pnpm db:migrate:deploy
pnpm db:seed
pnpm dev
```

Komutlar: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm build`, `pnpm openapi:generate`, `pnpm openapi:check`.

API birim ve entegrasyon testleri Nest ESM yüklemek için `NODE_OPTIONS=--experimental-vm-modules` kullanır.

Portlar ve sağlık uçları `README.md` ve `docs/runbook.md` içindedir. P0'da yerel giriş yoktur.

## Test kapısı

Başarısız testi gizleme. Entegrasyon testi `serviceflow_test` veritabanını kullanır ve üretim ortamını reddeder. MySQL, Redis veya MinIO ayakta değilse hazır ucu 200 sayma.

Sonraki oturum yalnızca P1'i uygular: Tenant, User, Membership, Session; T01–T07 ve T47. Mevcut migration'ı kırma.
