ServiceFlow için **Cursor'a doğrudan verebileceğin kapsamlı bir Software Development Life Cycle (SDLC) dokümanı** hazırladım.

**ServiceFlow_SDLC_Cursor.md**

Markdown · 1.015 satır · Yaklaşık 11.000 kelime25 bölüm · 10 geliştirme aşaması · 50 test senaryosu

Dosyayı aç

## **1. Belirlediğim teknoloji altyapısı**

| Katman                     | Teknoloji                           |
| -------------------------- | ----------------------------------- |
| Frontend                   | Next.js, TypeScript                 |
| UI                         | Tailwind CSS, shadcn/ui             |
| Backend                    | NestJS                              |
| Database                   | MySQL                               |
| ORM                        | Prisma                              |
| AI Framework               | LangChain.js                        |
| AI Orchestration           | LangGraph.js                        |
| AI Monitoring & Evaluation | LangSmith                           |
| Background Jobs            | BullMQ                              |
| Cache & Queue              | Redis                               |
| Object Storage             | S3 / MinIO                          |
| API Documentation          | Swagger / OpenAPI                   |
| Mobil uygulama             | PWA, ileride React Native           |
| Testing                    | Jest, Vitest, Supertest, Playwright |
| Monorepo                   | pnpm Workspace, Turborepo           |
| Deployment                 | Docker, Nginx                       |
| CI/CD                      | GitHub Actions                      |

## **2. n8n yerine önerdiğim mimari**

Her teknolojinin sorumluluğunu birbirinden ayırdım:

- **NestJS:** İş kuralları, yetkilendirme, servis yönetimi ve API işlemleri.
- **BullMQ:** Otomatik bakım hatırlatmaları, zamanlanmış görevler, PDF oluşturma, WhatsApp mesajları ve başarısız işlemlerin tekrar denenmesi.
- **LangChain:** LLM entegrasyonu, prompt yönetimi ve yapılandırılmış AI çıktıları.
- **LangGraph:** Birden fazla aşamadan oluşan AI iş akışları ve karar mekanizmaları.
- **LangSmith:** AI performansını, maliyetini, hata oranlarını ve çıktı kalitesini ölçme.

NestJS'in BullMQ için resmî entegrasyonu bulunuyor.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.nestjs.com\&sz=32)

NestJS - A progressive Node.js framework

&#x20;LangGraph ise çok aşamalı ve insan onayını içeren AI iş akışlarını oluşturmayı destekliyor.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.langchain.com\&sz=32)

Docs by LangChain



İlerleyen aşamalarda çok daha karmaşık ve uzun süreli otomasyonlar gerekirse **Temporal.io** değerlendirilebilir. Şimdilik BullMQ yeterli olacaktır.

## **3. Dokümanın içeriği**

| Dokümantasyon         | İçerik                                                |
| --------------------- | ----------------------------------------------------- |
| PRD                   | Ürün vizyonu, hedef müşteri, MVP kapsamı              |
| SRS                   | Fonksiyonel ve fonksiyonel olmayan gereksinimler      |
| Business Process Flow | İşletme, müşteri ve teknisyen süreçleri               |
| State Machine         | İş emri, teklif, ödeme ve bakım durumları             |
| System Architecture   | Sistem ve modül mimarisi                              |
| Database Design       | Entity alanları, ilişkiler, indeksler, constraint'ler |
| ER Diagram            | Mermaid veritabanı ilişki şeması                      |
| API Contract          | REST endpoint'leri, request/response örnekleri        |
| AI Architecture       | LangChain ve LangGraph iş akışları                    |
| Security Architecture | Multi-tenancy, RBAC, IDOR, CSRF, session güvenliği    |
| UI/UX Specification   | Sayfalar, ekranlar, kullanıcı etkileşimleri           |
| Testing Strategy      | 50 detaylı test senaryosu                             |
| Deployment            | Docker, Nginx, CI/CD ve production ortamı             |
| Disaster Recovery     | Backup, restore ve hata yönetimi                      |
| Product Roadmap       | Aşamalı geliştirme ve yayınlama planı                 |
| Cursor Instructions   | Her aşama için geliştirme talimatları                 |

## **4. Geliştirme sıralaması**

### **Development roadmap**

0/10

# **0%**

P0

Project Foundation

Monorepo, Docker, MySQL, Redis, CI/CD

P1

Authentication & Multi-tenancy

Firma, kullanıcı, roller, yetkilendirme

P2

CRM & Customer Management

Müşteri, adres, cihaz, servis talepleri

P3

Field Service Management

İş emirleri, randevular, teknisyen paneli

P4

Quote & Payment Management

Teklifler, müşteri onayı, servis raporu, tahsilat

P5

Background Processing

BullMQ, bildirimler, PDF, hata yönetimi

P6

Maintenance & MVP Release

Periyodik bakım, dashboard, production hazırlığı

P7

AI & WhatsApp Integration

LangChain, LangGraph, LangSmith

P8

Commercial Features

Abonelikler, stok, sesli mesaj analizi

P9

Scale & Expansion

RAG, Native Mobile, Marketplace

## **5. Cursor ile projeyi nasıl başlatacaksın?**

Yeni bir proje klasörü oluştur:

```
mkdir serviceflow
cd serviceflow

git init
mkdir docs
```

İndirdiğin Markdown dosyasını `docs` klasörüne yerleştir. Ardından Cursor'u Agent Mode'da açıp aşağıdaki prompt'u ver.

**Cursor başlangıç prompt'u**

&#x20;Kopyala

@docs/ServiceFlow_SDLC_Cursor.md dosyasını tamamen oku.

Bu dokümanı projenin ana teknik spesifikasyonu olarak kabul et. Senior Software Architect ve Senior Full Stack Developer olarak hareket et.

Önce geliştirme planını ve repository yapısını oluştur. Ardından yalnızca P0 aşamasını gerçekleştir.

AGENTS.md ve docs/PROGRESS.md dosyalarını oluştur. Her aşamada testleri gerçekten çalıştır. Dokümandaki güvenlik, multi-tenancy ve mimari kurallara uy.

P0 tamamlanmadan sonraki aşamaya geçme.

**Önemli tavsiyem:** Cursor'a tek seferde bütün projeyi geliştirmesini söyleme. Hazırladığım doküman aşama aşama ilerlemesi, her aşamayı test etmesi ve geliştirme durumunu kaydetmesi için tasarlandı.

MVP aşamasında mikroservis yerine modüler monolit, native mobil yerine PWA ve AI işlemlerinde insan onaylı LangGraph akışları kullanmayı tercih ettim. Bu kararlar geliştirme maliyetini ve karmaşıklığını azaltmak içindir. Doküman teknik spesifikasyondur; henüz çalışan kaynak kod veya test edilmiş bir uygulama değildir.