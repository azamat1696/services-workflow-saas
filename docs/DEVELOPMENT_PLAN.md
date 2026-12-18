# ServiceFlow geliştirme planı

Kaynak: `docs/ServiceFlow_SDLC_Cursor.md`. Bir faz bitmeden sonrakine geçilmez. Bu dosya P0 teslimat planıdır; P1 ve sonrası yalnızca sıra olarak durur.

## Faz kapıları

| Faz | Teslim | Kapı |
| --- | --- | --- |
| P0 | pnpm monorepo, Compose, API/web/worker iskeleti, sağlık uçları, lint/typecheck/test/CI, ADR | Temiz açılış; derlemeler; MySQL, Redis ve MinIO hazır oluşu |
| P1 | Kimlik, oturum, CSRF, tenant geçişi, roller | T01–T07, T47 |
| P2 | Müşteri, adres, cihaz, talep, taslak iş | T08–T09 |
| P3 | Teknisyen, randevu kilidi, durum makinesi, takvim, PWA | T10–T15, T42–T43 |
| P4 | Teklif, onay, dosya, rapor, tahsilat, audit | T16–T30, T46 |
| P5 | Outbox, BullMQ, PDF, bildirim, uzlaştırma | T34–T36, T48–T49 |
| P6 | Bakım, portal, pano, i18n/a11y, staging | T31–T33, T44–T46, T50 |
| P7 | WhatsApp ve LangGraph | T37–T41 |
| P8 | Abonelik, stok, MFA | Ayrı kabul |
| P9 | Şube, çevrimdışı, RAG, pazaryeri | Ayrı PRD |

## P0 hikayeleri

| Hikaye | Dosyalar |
| --- | --- |
| SF-001 pnpm repo | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/*`, `packages/*` |
| SF-002 ortam ve Compose | `.env.example`, `infra/compose.yaml`, `infra/mysql/init.sql` |
| SF-003 iskelet | `apps/api`, `apps/web`, `apps/worker`, `packages/config`, `packages/contracts`, `packages/application`, `packages/database` |
| SF-004 CI ve sağlık | `.github/workflows/ci.yml`, `GET /api/v1/health/live`, `GET /api/v1/health/ready` |
| SF-005 ADR ve ilerleme | `docs/adr/*`, `docs/PROGRESS.md`, `AGENTS.md` |

## P0 dosya ağacı

```text
apps/api          NestJS REST, sağlık, OpenAPI
apps/web          Next.js App Router, tr/en temel sayfa
apps/worker       NestJS süreç, sağlık, boş işlemci kaydı
packages/config   Zod ortam şemaları
packages/contracts  Sağlık zarfı
packages/application  Hazır oluş kararı
packages/database Prisma, yoklamalar, seed
infra/compose.yaml
infra/docker
infra/mysql
.github/workflows/ci.yml
```

## P0 kabulü

- `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm build` geçer.
- Compose ile MySQL 8.4, Redis ve MinIO kalkar.
- `pnpm db:migrate:deploy` ve `pnpm db:seed` yerel veritabanında çalışır.
- API hazır ucu üç bağımlılık da ayaktayken 200 döner ve bağlantı bilgisini sızdırmaz.
- Web sayfası ürün ekranı gibi davranmaz; giriş formu yoktur.
- Üretim ortamı yer tutucu sır ve sahte sağlayıcı ile açılmaz.
- Web sürecine veritabanı adresi verilmez.

## Bilinçli olarak yapılmayanlar

Kimlik, tenant tabloları, müşteri, iş emri, teklif, ödeme, BullMQ işlemcisi, WhatsApp, LangChain/LangGraph ve shadcn ekranları P0 dışındadır.

## Sonraki iş

P0 kapısı yeşil olduktan sonra yalnızca P1. Mevcut migration kırılmaz. İki tenant saldırı testleri P1'in çıkış koşuludur.
