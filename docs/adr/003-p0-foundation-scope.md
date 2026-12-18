# ADR-003 — P0 temel kapsamı

**Durum:** Kabul edildi

## Bağlam

Spesifikasyon P0'ı monorepo, ortam, Nest/Next/worker iskeleti, CI, sağlık uçları, lint ve ADR/PROGRESS olarak tanımlar. Tam Prisma şeması P1/P2'de genişler. Klasörler ihtiyaç doğmadan açılmaz.

## Karar

- P0 veritabanında yalnızca `foundation_markers` vardır. Tenant, kullanıcı ve iş tabloları yoktur.
- `packages/ai`, `packages/ui`, `packages/test-utils` ve `infra/nginx` P0'da yoktur.
- Sağlık kararı `packages/application` içindeki saf fonksiyondadır. MySQL, Redis ve nesne deposu yoklamaları `packages/database` içindedir. HTTP denetleyicileri API ve worker uygulamalarındadır.
- Yerel parola ve anahtarlar `CHANGE_ME` / `CHANGE_LOCAL_ONLY` yer tutucularıdır. Üretim açılışı bunları ve sahte sağlayıcıları reddeder.
- Web süreci veritabanı ve gizli ortam değişkenlerini kabul etmez.
- MySQL, Redis ve MinIO portları yalnızca `127.0.0.1` üzerinde yayınlanır.
- Prisma Migrate için `SHADOW_DATABASE_URL` eklenmiştir. Spesifikasyon örneğinde yoktur; MySQL gölge veritabanı gerektirir.
- next-intl, React Hook Form, TanStack Query ve shadcn/ui ilk gerçek formla birlikte gelir. P0 sayfası yerel sözlük kullanır.
- Turborepo eklenmedi. pnpm workspace yeterlidir.

## TypeScript

TypeScript 6.0.3 pinlenir. `@nestjs/swagger` ve `ts-jest` TypeScript 7 kabul etmez. `moduleResolution: node` TS 6'da kullanımdan kalkmıştır; Nest CommonJS derlemesi için `ignoreDeprecations: "6.0"` açıktır.

## Node

Doğrulanan çalışma zamanı Node 26.7.0'dır. `@nestjs/schematics@12` `^22.22.3 || ^24.15.0 || >=26` ister. Bu makinedeki Node 24.5.0 bu aralığın dışındadır.
