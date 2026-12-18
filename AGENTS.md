# ServiceFlow — ajan ve geliştirici talimatı

Tek doğruluk kaynağı `docs/ServiceFlow_SDLC_Cursor.md` dosyasıdır. Bu dosya o spesifikasyondan türetilmiştir. Çelişkide spesifikasyon kazanır. Mevcut faz **P1'dir**. P2 veya sonrası başlatılmaz. P1 içinde açık kalan iş: doğrulama, sıfırlama ve davet için Mailpit'e giden yerel e-posta adaptörü. Kuyruk entegrasyonu P5'tedir.

Plan: `docs/DEVELOPMENT_PLAN.md`. Durum: `docs/PROGRESS.md`.

## Şu an kapsamda olan

P0 temel iskelet durur. P1 kimlik ve kiracılık:

- Tenant, User, Membership, Session, Invite, PasswordResetToken, EmailVerificationToken
- Kayıt, e-posta doğrulama, giriş, çıkış, parola sıfırlama
- Opaque oturum ve CSRF koruması
- Kiracı geçişi, davet, roller, son sahip kuralı
- Temel giriş ve firma ayarları sayfaları
- İki kiracılı yerel seed

## Şu an kapsam dışı

Müşteri, talep, iş emri, randevu, teklif, ödeme, BullMQ işlemcisi, WhatsApp, LangChain/LangGraph, shadcn ekranları. Bunlar P2–P9 arasındadır. Klasörü ihtiyaç doğmadan açma. `packages/ai`, `packages/ui` ve `infra/nginx` yoktur.

## Mimari

- İş kuralları NestJS application katmanındadır. Next.js veritabanına bağlanmaz.
- Denetleyici ince kalır. Hazır oluş kararı ve kimlik kuralları `packages/application` içindedir. Prisma erişimi `packages/database` içindedir.
- Prisma modeli doğrudan HTTP cevabı olmaz. Cevap zarfı `{ data, meta: { requestId } }` veya `{ error, requestId }` şeklindedir.
- Worker kuyruk işlemcisi yüklemez. İşlemciler P5'te gelir. Worker, API'yi HTTP ile dolaşmaz.
- ADR-001: MVP kuyruğu BullMQ'dur, n8n yoktur.
- ADR-002: LangGraph kalıcılığı P7'ye kalır. AI varsayılan kapalıdır.
- ADR-003: P0 şema ve klasör sınırını kaydeder.

## Güvenlik ve çok kiracılık

- Kiracı tablolarında `tenant_id NOT NULL`, `UNIQUE(tenant_id, id)` ve bileşik yabancı anahtar zorunludur. Ham SQL de aynı filtreyi taşır. User, Tenant ve Session bu kuralın global istisnalarıdır.
- Kaynak kimliğini bilmek erişim hakkı değildir. Başka kiracının kaydı 404, rol eksiği 403 döner.
- Üretim (`APP_ENV=production`) yer tutucu sırları (`CHANGE_ME`, `CHANGE_LOCAL_ONLY`), sahte e-posta/WhatsApp/AI sağlayıcısını, HTTP kökeni ve LangSmith izini reddeder.
- Web süreci `DATABASE_URL`, Redis, oturum ve nesne deposu sırlarını alamaz.
- Parola Argon2id'dir. Oturum çerezi opaque'tur ve veritabanında yalnızca SHA-256 özeti durur.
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

Portlar ve sağlık uçları `README.md` ve `docs/runbook.md` içindedir. Yerel demo girişleri `README.md` içindedir.

## Test kapısı

Başarısız testi gizleme. Entegrasyon testi `serviceflow_test` veritabanını kullanır ve üretim ortamını reddeder. MySQL, Redis veya MinIO ayakta değilse hazır ucu 200 sayma.

Sonraki oturum P1'de kalan e-posta adaptörünü tamamlar. P2'ye geçilmez. Mevcut migration'lar kırılmaz.
