# ServiceFlow — Ürün, teknik mimari ve SDLC geliştirme rehberi

**Sürüm:** 1.0 | **Tarih:** 18.12.2026 | **Durum:** MVP tasarım spesifikasyonu  
**Hedef:** Cursor Agent ile adım adım geliştirilebilecek, üretime hazırlanabilir, çok kiracılı (multi-tenant) saha servis SaaS'ı.  
**Dil:** Ürün Türkçe ve İngilizce; kaynak kodu, model ve API isimleri İngilizce.  
**Belge niteliği:** Bir ürün ve uygulama tasarımıdır; henüz çalışan kaynak kod, sertifikasyon veya ticari talep doğrulaması değildir. Fiyatlar, ölçek ve takvim hedefleri varsayımdır.

---

## 0. Cursor için ana talimat (ilk oturumda oku)

Bu doküman projenin tek doğruluk kaynağıdır. Boş repo ile çalışıyorsan önce P0'ı başlat. Mevcut repo ise ilk olarak mevcut dosyaları, kilit dosyasını, migration ve testleri incele; çalışan kodu gereksiz yere yeniden yazma.

1. Repo köküne bu dosyayı `docs/ServiceFlow_SDLC_Cursor.md` olarak yerleştir. `AGENTS.md` dosyasında bu spesifikasyona referans ver ve aşağıdaki temel kuralları kopyala.
2. Her faz için önce kısa uygulama planı ve değiştirilecek dosyaları yaz. Bir seferde yalnızca bir faz veya bir bağımsız story uygula.
3. Kod, migration, seed, test, API sözleşmesi ve kullanıcı dokümantasyonunu aynı teslimatta güncelle.
4. Faz sonunda gerçekten lint/typecheck/build/test çalıştır; başarısız testleri gizleme. Güvenlik ve tenant izolasyonu testleri geçmeden ilerleme.
5. `docs/PROGRESS.md` içinde faz/story, durum, commit, karar, test çıktısı, bilinen eksik ve sonraki işi kaydet. Test edilmeyen entegrasyonu tamamlandı diye işaretleme.
6. Belge belirsizse önce sade ve güvenli olanı seç; iş kuralını değiştirecek kararları ADR olarak kaydet, veri kaybı veya dış hizmet kullanımı doğuracak kararlar için kullanıcıya sor.
7. Secret üretiminde placeholder kullan; gerçek credential, müşteri verisi, ödeme kartı veya API anahtarını repo/log/trace içine yazma.
8. Tüm iş kuralları NestJS domain/application katmanında uygulanır. Next.js, mobil istemci, işçi süreçleri ve AI bunları atlayamaz.
9. Gerçek WhatsApp, e-posta, AI, ödeme ve storage sağlayıcılarına geçmeden fake provider ile test et. Üretim ortamında test provider kullanımını engelle.
10. `done` tanımı: acceptance criteria + testler + tenant yetkileri + hata/boş/loading durumları + migration + doküman + güvenli konfigürasyon.

### Cursor'a verilecek ilk prompt

> @docs/ServiceFlow_SDLC_Cursor.md dosyasını tamamen oku. Projeyi bir anda yazma. Önce mevcut repository'yi analiz et, P0 teknik planını ve dosya ağacını çıkar, ardından yalnızca P0'ı uygula. Uyumlu güncel stabil dependency sürümlerini resmi dokümantasyondan doğrula ve lockfile ile sabitle. MySQL, Redis ve MinIO geliştirme ortamını Docker Compose ile çalıştır. Uygulamalar için health endpointleri, lint, typecheck, test ve CI ekle. Başarılı ve başarısız kontrolleri docs/PROGRESS.md içine kaydet ve sonraki aşamaya geçmeden dur.

### Her sonraki faz için prompt

> @docs/ServiceFlow_SDLC_Cursor.md @docs/PROGRESS.md oku. Son tamamlanan fazın çıktısını ve Git diff'ini incele. Yalnızca P[X] kapsamını uygula; bu fazın acceptance kriterlerini otomatik test et. Mevcut API ve migration'ları kırma. Gerekli ADR'leri, OpenAPI sözleşmesini, seed ve PROGRESS.md dosyasını güncelle. Test komutlarını gerçekten çalıştır ve sonuçları raporla. Sonraki faza geçme.

### Kodlama kuralları (AGENTS.md / Cursor rules)
- TypeScript strict; domain kodunda gereksiz any, non-null assertion, sessiz catch ve fake başarı yok.
- API controller ince, use case/service iş kurallarını yönetsin, repository veri erişimini tenant bağlamıyla kapsüllesin.
- Prisma modellerini doğrudan public response olarak göndermek yok; açık DTO allowlist kullan.
- Her mutasyonda authorization, validation ve gerekiyorsa transaction/idempotency; tüm kritik değişikliklerde audit.
- Rol sadece ön koşuldur; tenant, şube (ileride) ve kaynak sahipliği/atama kontrolleri ayrıca yapılır.
- Frontend state sunucu gerçeğini temsil eder; stale veride optimistic UI rollback ve refetch.
- Para hesabında JS number/float kullanılmaz. BigInt minor units veya doğrulanmış decimal math.
- Sadece gerekli dependency eklenir. Sürümleri tek tek doğrula; deprecated API uydurma.
- Dış provider çağrılarında timeout, limit, hata sınıflandırma, retry policy ve fake contract testleri bulunur.
- AI üreten içerik, dış mesaj, dosya ve URL güvenilmez girdidir. Prompt injection ile iş kuralı atlanamaz.
- P0-P6 tamamlanmadan gerçek ticari üretim yayını yapılmaz; AI ve ek entegrasyonlar feature flag ile açılır.

---

# PART I — PRODUCT DISCOVERY / PRD

## 1. Ürün vizyonu

ServiceFlow; klima, elektrik, tesisat, güneş paneli, havuz, beyaz eşya, güvenlik sistemi ve benzeri işletmelerin müşteri taleplerini, randevularını, cihazlarını, saha çalışanlarını, servis kayıtlarını, tahsilatlarını ve periyodik bakımlarını tek sistemde yöneten abonelik tabanlı bir yazılımdır.

İlk hedef: KKTC'de 2–15 saha personeli olan klima satış/bakım firmaları. İlk ürün dikey SaaS'tır, genel ERP veya herkese açık usta pazaryeri değildir. Aynı domain ileride diğer servis türlerine genişler.

### 1.1 Çözülecek sorunlar
| Problem | Çözüm | Ölçüm |
|---|---|---|
| WhatsApp ve telefon talepleri kayboluyor | Tek talep ve iş emri kaydı | Kaybolan talep, talep→iş emri süresi |
| Randevular çakışıyor | Teknisyen takvimi ve kapasite kontrolü | Çakışma sayısı |
| Teknisyen geçmişi bilmiyor | Mobil cihaz/müşteri servis geçmişi | Tekrar ziyaret oranı |
| İş kapanışı düzensiz | Checklist, fotoğraf, imza, rapor | Eksiksiz servis oranı |
| Tahsilat unutuluyor | Operasyonel ödeme defteri, bakiye | Vadesi geçmiş tutar |
| Periyodik bakım geliri kaçıyor | Hatırlatma ve rezervasyon | Hatırlatma→randevu dönüşümü |
| Destek tekrar eden sorularla meşgul | Takip linki, AI taslakları | Telefon trafiği, iş başına operasyon süresi |

### 1.2 MVP sınırı

**MUST (P0–P6, AI'sız da çalışmalı):**
- Firma ve kullanıcı onboarding, yetki/rol, firma ayarları, müşteri/adres/cihaz.
- Manuel talep, iş emri, tek teknisyen atama, çakışmasız randevu takvimi, teknisyen PWA.
- Teklif, müşteri onayı, yapılan işler, fotoğraf, checklist, imza veya alternatif onay kaydı, servis raporu.
- Ödeme kaydı (kart bilgisi saklamadan, online tahsilat yok), bakiye, temel dashboard.
- Bakım planı, izinli e-posta/mesaj hatırlatma, kişiye özel takip linki.
- Çoklu tenant, TR/EN, timezone, audit, backup, yetki ve güvenlik testleri.

**SHOULD (P7–P8, ücretli pilot sonrası):**
- WhatsApp Business API, LangChain + LangGraph ile talep taslağı, teknisyen rapor taslağı, müşteri cevap taslağı.
- LangSmith üzerinden yalnızca maskelenmiş AI trace ve değerlendirme.
- Basit stok hareketi, ödeme sağlayıcı entegrasyonu, lisans/abonelik.

**LATER (P9+):**
- Native mobil, offline mutasyon sync, çok teknisyenli iş, birden çok şube, rotalama, gelişmiş stok ve satın alma, muhasebe/ERP bağlantısı, RAG, Temporal, tüketici pazaryeri.
- Otomatik fiyat/arıza teşhisi, canlı konum takibi, çalışan izleme ve serbest AI agent yetkileri MVP'nin dışında.
- Resmi mali belge, e-fatura ve vergisel raporlama MVP'nin dışında; mevcut PDF servis raporu bir vergi faturası değildir.

### 1.3 Başarı ölçütleri (pilot hedefler, taahhüt değil)
- 5 pilot işletme, her biri 20 gerçek iş emri.
- Haftalık aktif işletme oranı ≥ %80; iş emri oluşturma medyanı < 90 saniye.
- Tamamlanan işlerin ≥ %90'ında servis raporu ve ödeme durumu kaydı.
- Çift rezervasyon 0; tenant verisi sızıntısı 0; kritiklik Sev1 açık 0.
- En az 3 işletme pilot sonunda ücretli kullanım taahhüdü.
- AI açıldığında taslak kabul oranı ≥ %70; doğrulanmamış veya onaysız dış aksiyon 0.
- Analitik: tenant pseudonymous ID, event, timestamp; müşteri PII analytics events içinde bulunmaz.

## 2. Personalar ve roller

| Rol | Yetkiler / sınırlar |
|---|---|
| PLATFORM_ADMIN | Tenant durumu, plan, teknik metrik; müşteri verisini varsayılan olarak göremez. Support access ayrı onaylı, süreli, auditable işlem (MVP'de yok). |
| OWNER | Firma tüm verileri, ayarlar, üyeler, finans, rapor, abonelik |
| MANAGER | İş/teklif/takvim/müşteri/rapor; fiyat değişimi onaylı, owner atayamaz |
| DISPATCHER | Müşteri/talep oluşturma, iş planlama/atama; mali rapor yok |
| TECHNICIAN | Sadece kendisine atanan iş, gerekli müşteri/adres/cihaz alanları; servis başlat/bitir, fotoğraf/checklist; finans toplamı ve başka teknisyen verisi yok |
| FINANCE | İşin minimum gerekli kimliği, teklif tutarları, ödeme kaydı, iade/ters kayıt, bakiye/rapor |
| CUSTOMER_LINK | Hesap yok; tek bir işe ait güvenli, süreli, scope'lu takip/onay erişimi |

Kullanıcı global e-posta ile kimliklenir; tenant üyeliği ayrı kayıttır. Bir kullanıcı farklı işletmelerde farklı rollere sahip olabilir. Technician kaydı bir tenant membership ile birebir eşleşir. Sahada kişisel telefon/konum paylaşımı sınırlı.

### 2.1 Yetki matrisi (R=read, W=write, A=assigned, —=yok)
| Kaynak | Owner | Manager | Dispatcher | Technician | Finance |
|---|---|---|---|---|---|
| Customer/address/device | RW | RW | RW | R(A) | R(min) |
| Requests/jobs | RW | RW | RW (planlama) | R(A), durum/rapor W(A) | R(min) |
| Quotes | RW | RW | R | R(A), yetkili taslak | R |
| Payments | RW | R | — | — | RW |
| Reminder plans | RW | RW | R | R(A) | — |
| Team/roles | RW | R | — | — | — |
| Audit/finance exports | RW | R(ops) | — | — | R(finance) |
| Company settings | RW | R | — | — | — |

Ek: yalnız Owner ikinci Owner atayabilir; son aktif Owner silinemez/rolü düşürülemez. Archived veya disabled üyelik işlem yapamaz. Kaynak ID'si bilinmesi erişim hakkı değildir. Platform admin için ayrı API guard ve ayrı admin UI.

---

# PART II — FUNCTIONAL REQUIREMENTS / PROCESS FLOW

## 3. Ana iş akışı

```mermaid
flowchart TD
  A[Telefon / Web / WhatsApp talebi] --> B[Talep kaydı]
  B --> C{Bilgiler yeterli mi?}
  C -- Hayır --> D[Müşteriden bilgi al]
  D --> B
  C -- Evet --> E[İş emri oluştur]
  E --> F[Randevu + teknisyen ata]
  F --> G[Yolda / müşteri adresinde]
  G --> H[İnceleme ve servis checklist]
  H --> I{Fiyat onayı gerekli mi?}
  I -- Evet --> J[Teklif sürümü oluştur]
  J --> K{Müşteri onayı}
  K -- Ret --> L[İptal veya yeni teklif]
  L --> J
  K -- Onay --> M[Uygula]
  I -- Hayır --> M
  M --> N[Rapor, fotoğraf, onay kanıtı]
  N --> O[Tamamla]
  O --> P[Ödeme / bakiye kaydı]
  O --> Q[Sonraki bakım planı]
  Q --> R[Hatırlatma / yeni talep]
  R --> B
```

## 4. İş emri state machine — FR-JOB

Durumlar: DRAFT, SCHEDULED, EN_ROUTE, IN_PROGRESS, ON_HOLD, COMPLETED, CANCELED. Teklif ve ödeme ayrı state machine; ödeme yapılmamış olması işin tamamlanmasını engellemez.

| From | To | Actor | Guard / işlem |
|---|---|---|---|
| DRAFT | SCHEDULED | Owner/Manager/Dispatcher | Aktif müşteri, adres, cihaz opsiyonel, teknisyen, geçerli slot; takvim transaction |
| SCHEDULED | EN_ROUTE | assigned Tech | Atama aktif, membership aktif |
| SCHEDULED/EN_ROUTE | IN_PROGRESS | assigned Tech | startedAt set; mevcut atama doğrulanır |
| IN_PROGRESS | ON_HOLD | assigned Tech/Manager | reason zorunlu (parça, onay, müşteri yok vb.) |
| ON_HOLD | IN_PROGRESS | assigned Tech/Manager | Açık hold kapanır |
| IN_PROGRESS | COMPLETED | assigned Tech/Manager | zorunlu checklist; rapor; ücretliyse kabul edilmiş son teklif; onay kanıtı veya manager override reason |
| DRAFT/SCHEDULED/EN_ROUTE/IN_PROGRESS/ON_HOLD | CANCELED | Owner/Manager; Dispatcher sadece DRAFT/SCHEDULED | reason; rezervasyon serbest; mevcut ödemeler ayrı mutabakat |
| SCHEDULED | SCHEDULED | Owner/Manager/Dispatcher | reschedule; yeni slot ve version; müşteriye bildirim |
| ON_HOLD | ON_HOLD | Owner/Manager | yeni plan / teknisyen; slot kontrolü |
| COMPLETED/CANCELED | — | — | terminal; düzeltme ayrı amendment/follow-up job, geçmiş silinemez |

- DRAFT: henüz aktif rezervasyon yok.
- İş başlatmadan önce teklif isteğe bağlıdır; fakat ekstra ücretli iş uygulamadan önce onay gerekir. En başta onaylanmış fiyat dahilindeki işte yeniden onay gerekmez.
- Tamamlama ve rapor snapshot oluşturma aynı DB transaction'ında. PDF üretimi asenkron; PDF hatası tamamlanmış işi geri açmaz.
- Planlı slot [start,end) yarı açık interval. Bitişin diğer başlangıca eşit olması çakışma değildir.
- EN_ROUTE, IN_PROGRESS, ON_HOLD işlerin planlı rezervasyonu korunur; hold sırasında slot ancak yetkili reschedule ile değişebilir. Gerçek sürenin aşılması dispatcher'a uyarı; plan verileri sessizce değişmez.
- Technician kendi işini başka personele devredemez. EN_ROUTE/IN_PROGRESS reassign yalnız Manager/Owner tarafından sebep ve audit ile yapılır; aktif servis kesintisi ON_HOLD yapılarak planlanır.
- Her write için optimistic version, geçersiz durum değişikliği 409 JOB_INVALID_TRANSITION.
- Geçiş history: actor, from, to, timestamp, reason, requestId. İlk creation başlangıç durumu audit'e yazılır.

### 4.1 Randevu eşzamanlılık kuralları
MySQL'de genel zaman aralığı unique constraint ile korunamaz. Scheduling service transaction içinde tenant'a ait Technician satırını `SELECT ... FOR UPDATE` ile kilitler (parametreli SQL); ardından active appointment aralıklarını sorgular: existing.start < new.end AND existing.end > new.start. Kilit tüm planlama yazıları için zorunlu. Reassign iki teknisyen kilidini ID sırasıyla alır. İş ve randevu version kontrolü transaction içinde yapılır. Deadlock retry sınırlı, idempotent. Vardiya/izin kuralları P8'de; MVP'de çalışma saatleri kontrolü işletme timezone'unda.
- Aynı işin tek güncel rezervasyonu; Appointment history update yerine eski rezervasyon RELEASED, yeni ACTIVE.
- Müşterinin adresi değişirse iş snapshot adresi otomatik değişmez, dispatcher açıkça günceller ve geçmiş saklanır.

### 4.2 Talep state machine — FR-REQ
NEW → NEEDS_INFO → READY → CONVERTED; NEW/NEEDS_INFO/READY → REJECTED. NEW doğrudan READY olabilir. Convert yalnız READY; customer, address, description ve serviceType zorunlu. Bir talep en çok bir ana iş emri oluşturur; ServiceRequest.jobId bağını unique yap, convert tekrarında mevcut işi dön. Manuel başlatılan işin requestId'si null olabilir.

## 5. Teklif / servis / finans akışı

### 5.1 FR-QUOTE
Quote revision statüleri DRAFT → SENT → ACCEPTED/REJECTED/EXPIRED; SENT → SUPERSEDED (yeni sürüm yayınlanınca). DRAFT revizyonu düzenlenebilir, SENT ve sonrası immutable. Accepted revision değiştirilmez; yeni sürüm yayınlanırsa accepted önceki sürüm tarihsel olarak kalır fakat en yeni gönderilen ve kabul edilmiş revizyon üzerinden servis yapılır; onay beklerken ek ücretli işlem yapılmaz. Yeni quote gönderilmeden eski kabul geçerlidir; yeni gönderildiğinde yeni onay gerekir. İş tamamlandıktan sonra yeni quote yok (ayrı follow-up).
- Ürün/hizmet satırı: description, quantity decimal 3, unitPriceMinor, taxBps, discountMinor. Tutarlar server hesaplar; currency tek.
- Formül: lineBaseMinor = ROUND_HALF_UP(quantity * unitPriceMinor); net = lineBaseMinor - discountMinor; tax = ROUND_HALF_UP(net * taxBps / 10000); gross = net + tax. Net hiçbir zaman negatif olamaz. Toplamlar satır toplamları.
- Müşteri onay linki revisionId ve scope QUOTE_APPROVE ile sınırlı, expiry; kabul/red işlemi POST, GET yan etkisiz. Onay zamanı, yöntem, revision id, consent text version, actor/contact evidence kaydedilir. IP sadece gereklilik/retention kararı sonrası. Dispatcher telefon onayı kaydı ekleyemez; Owner/Manager açık reason ile manuel müşteri onayı kaydı ekleyebilir.
- Ücretsiz iş: accepted quote zorunlu değil, manager tarafından freeOfCharge=true ve reason; ücretli kabul olmadan completion reddedilir. Resmi/vergi hesaplaması yerel muhasebe kurallarına göre sonradan doğrulanır.

### 5.2 FR-REPORT
Teknisyen mobil arayüzünde:
- Problem açıklaması, teşhis notu (insan tarafından), yapılan işler, kullanılan parçalar (MVP serbest metin ve miktar, stok P8), öncesi/sonrası fotoğraf, checklist, not, müşteri adı/onay kanıtı.
- Checklist template serviceType bazlı versiyonlanır. İş açılırken template snapshot ve item listesi; required item tamamlanmadan kapanmaz.
- Müşteri servis onayı dijital çizim imzası veya takip linki onayı; imza dosyası özel storage'da tutulur. Hukuken nitelikli elektronik imza olarak tanıtılmaz. İmza vermezse reason ve Manager override; audit.
- PDF raporu servis numarası, firma/müşteri, cihaz, tarih, yapılan iş, onay yöntemi ve varsa onay imzası içerir. Fotoğraf linkleri public değil. Report PDF version, generatedAt, SHA-256, attachment ID. Rapor güncelleme amendment ile; eski snapshot korunur.
- PDF renderer: sunucu tarafı HTML + Playwright/Chromium veya PDFKit; offline/font desteği; HTML escape, remote URL load kapalı. PDF queue.

### 5.3 FR-PAY — operasyonel tahsilat takibi (resmi muhasebe değil)
- Accepted quote tutarı borç referansı; free job 0. Borç, iş tamamlandığında veya onaylı quote erken ödemeye açık olduğunda görüntülenir.
- Payment ledger append-only: PAYMENT (pozitif), REVERSAL (negatif etki, orijinal kayda referans). Her amountMinor >0; aynı para birimi. Gerçek nakit/havale/kart POS ödemesi yalnız manuel doğrulama ile kaydedilir. Kart no/CVV yok.
- Payment exists → quote değiştirilmek istenirse yeni quote onayı için netPaid <= proposed gross; aksi halde finansın ters kayıt/iade işlemi gerekir. İş iptali ödeme kaydını otomatik iptal etmez, reconciliation flag açar.
- Payment status türetilir: netPaid=0 & due>0 UNPAID; 0<netPaid<due PARTIAL; netPaid=due PAID; due=0 & netPaid=0 NOT_REQUIRED. Canceled veya netPaid>due istisnası RECONCILIATION_REQUIRED, asla eksi bakiye gösterme; ayrı fazla ödeme alanı.
- Ödeme transaction: iş/quote satırını lock, accepted revision ve net total'i oku, overpayment engelle, ledger/audit/outbox yaz. Reversal toplamı orijinal ödeme tutarını aşamaz.
- Raporlar currency bazında gruplanır. TRY+GBP toplanmaz; FX conversion P9. Gelir ekranı nakit tahsilatı ve tamamlanan iş bedelini ayrı gösterir.
- Online ödeme entegrasyonu sonraki faz: provider hosted checkout, webhook signature, paymentIntent ve benzersiz external event IDs. Redirect ile paid yapılmaz; provider sonucu doğrulanır. SaaS abonelik tahsilatı müşteri servis ödemesinden ayrı domain.

## 6. Periyodik bakım — FR-MAINT
- MaintenancePlan: customerId, deviceId, serviceType, intervalMonths, timezone, status ACTIVE/PAUSED/ARCHIVED, nextDueDate (yerel DATE), reminderDaysBefore (örn. 14,3), contact preference.
- Tamamlanan ve plan kalemine bağlı işte bir occurrence COMPLETE olur; sonraki tarih completion yerel tarihine interval eklenerek hesaplanır; ay sonu taşması son geçerli güne clamp. Plan değişiklikleri geleceği etkiler.
- Scanner günde saat başı çalışır; tenant yerel gününe göre uygun hatırlatma üretir; yeniden başlatmada missed window catch-up; geçmişte kaçırılan hatırlatmalar paketlenir, spam yok.
- Unique occurrence (tenantId, planId, dueDate) ve unique reminder (occurrenceId, daysBefore, channel).
- İletişim izni yoksa otomatik pazarlama/bakım bildirimi yok; çalışan panelinde due listesi göster. Opt-out anında geçerli; worker göndermeden önce tekrar kontrol eder. Servis işlemsel bildirim tercihleri ayrı.
- Reminder CTA: tekil bakım talebi oluşturur; rezervasyon doğrudan yapılmaz; dispatcher müsaitliği ile randevu onaylar. Duplicate tıklama aynı talebi döndürür.
- Occurrence: PENDING, REQUESTED, COMPLETED, SKIPPED. REQUESTED sadece request oluşturuldu demektir. İptal edilen işten sonra occurrence manuel PENDING'e alınabilir; talep geçmişi korunur; unique aktif request bağı ve idempotency key uygulanır.

## 7. Genel edge cases
- Müşteri aynı telefonla birden fazla aile/işletme hesabı olabilir; tenant + normalizedPhone unique zorunlu değil, arama ve merge adayı; PWA yanlış kişiyi varsaymaz.
- Phone E.164 normalize; ülke varsayılanı firma ayarında, +90/+357 senaryoları test edilir; ülke bilinmiyorsa otomatik tahmin yok.
- İşletme timezone IANA (KKTC için örnek Asia/Famagusta; firma seçer); tüm timestamp UTC DATETIME(3), randevu UI yerel timezone, tarih-only DATE.
- Yaz saati geçişlerinde ambiguous/nonexistent local time reddedilir veya explicit offset istenir.
- Cihaz müşteriyle ilişkilidir, adresi opsiyonel. Adres değişimi/satış ile geçmiş snapshot korunur.
- Hesap pasifleşirse açık görevler ve bekleyen işler Owner ekranında reassign uyarısı.
- Teknisyen telefonunda internet yok: read-only cache sadece güvenli ve minimum veri (MVP varsayılan kapalı); mutation offline ise gönderilmiş gibi gösterme; yeniden bağlantı iste. Tam offline P9.
- Duplicate request/ödeme/webhook, job retry, aynı anda iki onay, revoked link, provider timeout ve yanlış tenant ID senaryoları test edilmelidir.

---

# PART III — SOFTWARE ARCHITECTURE / ADR

## 8. Seçilen teknoloji ve görev sınırları

| Katman | Teknoloji | Karar |
|---|---|---|
| Web/PWA | Next.js App Router, React, TypeScript, Tailwind, shadcn/ui | Responsive admin + technician + public portal |
| Form/data | React Hook Form + Zod, TanStack Query, next-intl | API client tek, UI validation; server asıl otorite |
| API | NestJS (REST), Swagger/OpenAPI, class-validator DTO, Express başlangıç adaptörü | Modüler monolit |
| Database | MySQL 8.4 LTS (uyumluluk doğrula), InnoDB, utf8mb4 | Transaction ve ilişkisel model |
| ORM | Prisma ORM | Migration, typed repositories, gerektiğinde parametreli raw SQL |
| Queue | Redis + BullMQ + @nestjs/bullmq | Retry, delayed/deduped background iş, worker ayrı process |
| AI | LangChain JS + provider adapter (@langchain/openai örneği), Zod | Structured outputs, prompt templates, controlled tools |
| AI workflow | LangGraph JS | Durumlu AI sınıflandırma/çıkarım, taslak, kontrollü routing; iş kuralları NestJS |
| AI gözlem | LangSmith | Redacted trace, model latency/cost, dataset/eval, feature flag |
| Storage | S3-compatible private bucket; local MinIO | Fotoğraf, imza, PDF; presigned upload/read |
| Auth | NestJS opaque server-side session + Argon2id | Tek auth otoritesi; browser cookie; MFA P8 |
| Logs | Pino structured logs, OpenTelemetry (opsiyonel), Sentry compatible | requestId, no PII, error tracking |
| Test | Jest + Supertest API, Vitest UI, Playwright E2E, Testcontainers veya Compose MySQL/Redis | Gerçek DB integration |
| Repo | pnpm workspace + Turborepo (opsiyonel), Docker Compose, GitHub Actions | Monorepo, CI |
| Deploy | Nginx reverse proxy, TLS, Docker VM; staging ayrı | Başlangıçta Kubernetes yok |

Sürüm numaraları için P0'da resmi stable release uyumluluğu kontrolü; Node desteklenen LTS, pin edilmiş container image tags, pnpm packageManager, lockfile. Next.js, NestJS, Prisma, LangChain, LangGraph ve LangSmith JS sürümlerinin Node/peer dependency uyumunu doğrula. Belge değişken API'lerin örnek kodunu birebir derlenebilir garanti etmez.

### 8.1 n8n yerine hangi araç? ADR-001
- BullMQ: email, PDF, outbox, CRM import, webhook, reminder gibi görevlerin queue/retry çalıştırılması. Redis zorunlu. Az aşamalı ve güvenilir workflow için ideal.
- LangGraph: AI kararları ve adım ilişkileri; LLM ile extraction, kontrollü branching, human review taslağı. Her iş emrinin state machine'i LangGraph'a konulmaz.
- LangChain: model, structured output, prompt ve tool çağrısı soyutlaması; LangGraph ile birlikte.
- LangSmith: değerlendirme ve izleme, production veritabanı veya orchestration değil.
- Temporal: günler/haftalar süren, çok servisli telafi işlemi ve durable execution çok büyüdüğünde değerlendir. MVP'de ek cluster ve öğrenme yükü gereksiz.
- Trigger.dev / Inngest: managed job/workflow alternatifi; ops kolaylığı karşılığında sağlayıcı maliyeti/veri aktarımı ve bağımlılık. Tek bir seçenek seç; BullMQ ile aynı işi iki kez yapma.
- Kesin karar: MVP'de NestJS + MySQL transaction/outbox + BullMQ; P7 AI LangGraph. n8n yok.

### 8.2 Sistem bağlamı
```mermaid
flowchart LR
  Browser[Admin / Technician PWA] --> Edge[Nginx TLS]
  Customer[Customer tracking link] --> Edge
  Edge --> Next[Next.js web]
  Edge --> API[NestJS REST / webhook]
  Next --> API
  API --> DB[(MySQL)]
  API --> S3[(Private Object Storage)]
  API --> Redis[(Redis / BullMQ)]
  DB --> Relay[Outbox relay]
  Relay --> Redis
  Redis --> Worker[NestJS worker]
  Worker --> DB
  Worker --> S3
  Worker --> Provider[Email / WhatsApp]
  Worker --> Graph[LangGraph + LangChain]
  Graph --> LLM[LLM provider]
  Graph -. Redacted trace .-> Smith[LangSmith]
```
- Browser aynı origin `/api/v1` erişir (reverse proxy doğrudan Nest). Next Server Components gerektiğinde internal Nest URL ve cookie kullanır; cache no-store; Next DB'ye doğrudan bağlanmaz.
- Webhooks ayrı controller; CSRF yerine provider imzası. Public portal scope token ile.
- Worker API ile aynı application services/repositories paylaşır, HTTP çağrısı ile kendi API'sini gereksiz yere dolaşmaz. Worker tenant context yalnız DB kayıtlarından kurulur; queue job payload'una güvenilmez.
- DB kaynak gerçekliği; Redis cache/queue kaybı outbox/reconciliation ile toparlanır. Dosya binary DB'de değil.
- Polling/refetch + bildirim MVP; SSE/WebSocket P8. Frontend doğrudan sağlayıcı secret bilmez.

### 8.3 Repo ağacı
```text
serviceflow/
  apps/
    web/
      app/[locale]/(auth)/
      app/[locale]/(dashboard)/
      app/[locale]/(technician)/
      app/[locale]/track/
      components/ features/ lib/api/ messages/
    api/
      src/main.ts
      src/app.module.ts
      src/modules/
    worker/
      src/main.ts
      src/processors/
  packages/
    application/        # Nest modules, use cases, guards-independent domain logic
    database/           # Prisma schema, migrations, client, seed/repositories
    contracts/          # DTO types/enums, generated OpenAPI client, schemas
    ai/                 # LangChain models, graphs, prompts, evals
    config/             # validated env schemas per process
    ui/
    test-utils/
  infra/
    compose.yaml
    nginx/
    docker/
  docs/
    ServiceFlow_SDLC_Cursor.md
    PROGRESS.md
    adr/
    openapi.json
    runbook.md
    threat-model.md
  .github/workflows/ci.yml
  .env.example
  AGENTS.md
  package.json
  pnpm-workspace.yaml
  pnpm-lock.yaml
```
Başta packages/application içinde tenant/customer/job vb. Nest feature modülleri; HTTP controller apps/api/src/modules içinde bağlanır. Worker sadece ihtiyaç modüllerini yükler. Domain service API/worker'a ters bağımlı olmaz. Klasörleri ihtiyaç doğmadan üretme.

### 8.4 NestJS modülleri
Auth, Tenancy, Memberships, Customers, Addresses, Devices, ServiceTypes, Requests, Jobs, Scheduling, Quotes, Reports, Payments, Maintenance, Notifications, Files, PublicPortal, Dashboard, Audit, Outbox, Webhooks, AI, Billing (P8), Inventory (P8), Platform.
Her modül: controller (API app), DTO, service/use-case, policy, repository, tests. Cross-domain mutations application service ve transaction üzerinden; circular imports önlenir. Event sadece commit sonrası etkileri başlatır.

---

# PART IV — DATA MODEL / DATABASE DESIGN

## 9. Veritabanı kuralları
- PK UUID string (CHAR(36), ASCII/binary collation; UUID üretimi merkezi), iş numarası display için tenant sequence SF-000001. Tenant data `tenant_id NOT NULL`; global User/Tenant/PlatformPlan istisna.
- Tenant tablolarında UNIQUE(tenant_id,id) ve FK (tenant_id, fk_id) → target(tenant_id,id). Prisma composite relation'ı migration'da gerçek MySQL FK ile doğrula. Resource erişimi query tenant+id. Raw SQL de aynı filtre.
- Tüm mutable entity'lerde createdAt/updatedAt/version, gerektiğinde archivedAt. Archive tercih edilir; hard delete yalnız ayrı retention/purge süreci. Audit/history immutable. FK RESTRICT finans/servis geçmişi; Cascade yalnız geçici/session gibi kontrollü ilişkiler.
- Timestamp UTC; money BIGINT minor units, currency CHAR(3); JSON DTO amount string. Quantity DECIMAL(12,3); tax basis points INT; precision/overflow kontrolü.
- Enum statüler uygulama ile DB uyumlu; sık değişen configurable service type için tablo.
- PII encrypt-at-rest altyapı; credentials ve provider tokens ayrı encryption key ile field-level encryption. Hash token'lar SHA-256; password Argon2id. Case-normalized email unique. No untrusted identifiers in SQL.
- Her migration staging copy'de test; deploy sırasında tek migrate job. Production'da db push yok.
- Search index tenantId ilk kolon; list projection; cursor pagination (createdAt,id) stable sıralama.

## 10. Entity sözlüğü (uygulama için canonical model)

Aşağıdaki listede her tenant tablosu aksi belirtilmedikçe id, tenantId, createdAt, updatedAt (immutable ise sadece createdAt) içerir. FK'ler yukarıdaki composite kurala tabi. `?` nullable.

| Entity | Önemli alanlar | Constraints / indeks |
|---|---|---|
| Tenant | id, slug, name, status ACTIVE/SUSPENDED, timezone, locale, defaultCurrency, settings JSON | unique slug |
| User (global) | id,emailNormalized,passwordHash,status,displayName,emailVerifiedAt? | unique emailNormalized |
| Membership | userId,role,status,joinedAt | unique tenantId,userId |
| Session (global) | id, userId, tokenHash, activeTenantId?, expiresAt,idleExpiresAt,revokedAt? | unique tokenHash; active membership runtime |
| Invite | emailNormalized,role,tokenHash,expiresAt,acceptedAt?,invitedByMembershipId | unique tokenHash |
| PasswordResetToken (global) | userId,hash,expiresAt,usedAt? | unique hash |
| Technician | membershipId,skills JSON,active,workingHours JSON | unique tenantId,membershipId |
| Customer | type PERSON/BUSINESS,name,phoneNormalized?,email?,notes?,archivedAt? | idx tenantId,phoneNormalized; name |
| CustomerAddress | customerId,label,addressLine,city,countryCode,postalCode?,lat?,lng? | idx tenantId,customerId |
| Device | customerId,addressId?,serviceTypeId,brand,model?,serialNumber?,installedOn?,warrantyUntil?,archivedAt? | idx tenantId,customerId; serialNumber search |
| Consent | customerId,channel,purpose,status GRANTED/REVOKED,source,textVersion,occurredAt,evidenceRef? | append-only; idx tenantId,customerId,channel,purpose,occurredAt |
| ServiceType | name,code,defaultDurationMinutes,active | unique tenantId,code |
| ChecklistTemplate | serviceTypeId,revision,items JSON,active | unique tenantId,serviceTypeId,revision |
| ServiceRequest | customerId?,addressId?,deviceId?,source,description,state,serviceTypeId?,sourceRef?,jobId?,version | unique tenantId,jobId; idx state,createdAt |
| WorkOrder | requestId?,number,customerId,addressId,deviceId?,serviceTypeId,status,priority,summary,description,addressSnapshot JSON,customerSnapshot JSON,deviceSnapshot JSON?,assignedTechnicianId?,currency,freeOfCharge,freeReason?,startedAt?,completedAt?,canceledAt?,version | unique tenantId,number; unique tenantId,requestId; idx status,assignedTechnicianId,createdAt |
| TenantSequence | key,lastValue | unique tenantId,key; row lock for number |
| Appointment | workOrderId,technicianId,startAt,endAt,status ACTIVE/RELEASED,releaseReason? | idx tenantId,technicianId,status,startAt,endAt; only current pointer in separate WorkOrder.activeAppointmentId? |
| JobStatusHistory | workOrderId,fromStatus?,toStatus,actorMembershipId?,reason?,requestId | idx tenantId,workOrderId,createdAt |
| JobChecklistItem | workOrderId,templateRevision,itemKey,label,required,done,doneAt?,doneByMembershipId? | unique tenantId,workOrderId,itemKey |
| JobNote | workOrderId,authorMembershipId,body,visibility INTERNAL/CUSTOMER | idx workOrderId,createdAt |
| Quote | workOrderId,revision,status,currency,subtotalMinor,taxMinor,totalMinor,expiresAt?,sentAt?,acceptedAt?,version | unique tenantId,workOrderId,revision |
| QuoteLine | quoteId,position,description,quantity,unitPriceMinor,discountMinor,taxBps,netMinor,taxMinor,grossMinor | unique tenantId,quoteId,position |
| Approval | workOrderId,quoteId?,type QUOTE/SERVICE,decision,method LINK/DRAWN_SIGNATURE/MANUAL,actorMembershipId?,customerName?,signatureAttachmentId?,evidence JSON,textVersion,occurredAt | one final decision per quote using unique nullable quoteId; service approval separate |
| ServiceReport | workOrderId,revision,status DRAFT/FINAL,diagnosis,workPerformed,parts JSON,notes?,snapshot JSON?,finalizedAt?,pdfAttachmentId?,pdfStatus,version | unique tenantId,workOrderId,revision |
| Attachment | ownerType,ownerId,objectKey,mediaType,sizeBytes,sha256?,status PENDING/READY/QUARANTINED/DELETED,uploadedByMembershipId? | unique objectKey; idx tenantId,ownerType,ownerId; owner validated by service (polymorphic no FK) |
| PaymentEntry | workOrderId,quoteId,kind PAYMENT/REVERSAL,originalPaymentId?,currency,amountMinor,method,reference?,occurredAt,recordedByMembershipId | idx tenantId,workOrderId,occurredAt; immutable |
| MaintenancePlan | customerId,deviceId,serviceTypeId,intervalMonths,nextDueDate,status,timezone,reminderDays JSON,version | idx tenantId,status,nextDueDate |
| MaintenanceOccurrence | planId,dueDate,status,requestId?,workOrderId? | unique tenantId,planId,dueDate; idx status |
| Reminder | occurrenceId,daysBefore,channel,status,notificationId?,dueAt | unique tenantId,occurrenceId,daysBefore,channel |
| Notification | customerId?,channel,purpose,templateKey,recipientRef,payload JSON,status,providerMessageId?,attempts,nextAttemptAt?,dedupKey | unique tenantId,dedupKey; providerMessageId indexed |
| PublicLink | workOrderId,quoteId?,scope,tokenHash,expiresAt,revokedAt?,usedAt? | unique tokenHash; idx tenantId,workOrderId |
| AuditLog | actorType,actorMembershipId?,action,entityType,entityId,changesRedacted JSON,requestId | idx tenantId,entityType,entityId,createdAt |
| OutboxEvent | eventType,aggregateType,aggregateId,payload JSON,status,attemptCount,availableAt,leaseUntil?,processedAt? | idx status,availableAt; id is event ID |
| ConsumerReceipt | eventId,consumerName,processedAt | unique tenantId,eventId,consumerName |
| IdempotencyRecord | actorScope,operation,key,requestHash,state,responseStatus?,responseRedacted JSON?,expiresAt | unique tenantId,actorScope,operation,key |
| WebhookInbox | provider,providerAccountId,externalEventId,payloadEncrypted,status,receivedAt,processedAt? | unique provider,providerAccountId,externalEventId; tenant mapped server side |
| ProviderConnection | provider,externalAccountId,encryptedSecretRef,status | unique provider,externalAccountId globally |
| Conversation | customerId?,channel,externalPeerId,status,locale | unique tenantId,channel,externalPeerId |
| Message | conversationId,direction,externalMessageId?,contentEncrypted,mediaAttachmentId?,status | unique tenantId,conversationId,externalMessageId; createdAt |
| AiRun | graphName,graphVersion,promptVersion,sourceType,sourceId,status,stage,inputRef,redactedState JSON,result JSON?,model,tokenUsage JSON?,errorCode?,traceId?,version,leaseUntil? | unique tenantId,graphName,sourceId,graphVersion (manual rerun with new source attempt ID) |
| AiReview | aiRunId,proposedAction,validatedPayload JSON,status,reviewerMembershipId?,decisionAt?,reason?,version | unique tenantId,aiRunId |
| Subscription (P8) | planId,status,periodEnd?,providerId?,externalSubscriptionId? | unique tenantId; external provider id unique scoped |
| StockItem/StockMovement (P8) | product,unit,location; movement itemId,jobId?,qty,kind,reason | append-only movement; stock nonnegative transaction |

**Ek invariants:** customerId/adres/cihaz aynı müşteri; job request, report, quote, payment ve approval aynı workOrder; activeAppointmentId aynı tenant ve işe ait ACTIVE record; assignedTechnicianId rezervasyondaki teknisyenle eşleşir. Sadece composite FK tenant'ı doğrular, bu cross-resource iş kuralları service transaction'da doğrulanır.
- Request/WorkOrder karşılıklı opsiyonel FK circular relation'ı Prisma'da named relations; migration sırasında oluşturup linkleri transaction içinde set et. Canonical request → job bağlantısı WorkOrder.requestId, request.jobId projection; tutarlılık test edilir.
- PublicLink scope TRACK (tekrar okunabilir), QUOTE_APPROVE (mutasyon tek kullanımlık), SERVICE_APPROVE (tek kullanımlık), MAINT_REQUEST (occurrence-specific use ayrı plan link modeli P6). Maintenance public link için ayrı MaintenanceLink: occurrenceId, tokenHash, expiresAt, revokedAt, usedAt; global unique hash.
- Idempotency retention 72h (pilot konfigürasyonu); finans ve provider receipt kayıtları ayrı kalıcı benzersizlik referanslarıyla korunur. PaymentEntry için clientOperationId unique(tenantId,clientOperationId) ekle. Idempotency kaydı expiry sonrası aynı finans işlemi ikinci kez oluşmaz.

### 10.1 ER diagram (basitleştirilmiş)
```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : joins
  MEMBERSHIP ||--o| TECHNICIAN : maps
  TENANT ||--o{ CUSTOMER : owns
  CUSTOMER ||--o{ CUSTOMER_ADDRESS : has
  CUSTOMER ||--o{ DEVICE : owns
  CUSTOMER ||--o{ SERVICE_REQUEST : opens
  CUSTOMER ||--o{ WORK_ORDER : requests
  DEVICE o|--o{ WORK_ORDER : serviced
  SERVICE_REQUEST o|--o| WORK_ORDER : converts
  TECHNICIAN o|--o{ WORK_ORDER : assigned
  WORK_ORDER ||--o{ APPOINTMENT : schedules
  WORK_ORDER ||--o{ JOB_STATUS_HISTORY : logs
  WORK_ORDER ||--o{ QUOTE : versions
  QUOTE ||--o{ QUOTE_LINE : contains
  WORK_ORDER ||--o{ SERVICE_REPORT : documents
  WORK_ORDER ||--o{ PAYMENT_ENTRY : records
  DEVICE ||--o{ MAINTENANCE_PLAN : maintains
  MAINTENANCE_PLAN ||--o{ MAINTENANCE_OCCURRENCE : generates
  MAINTENANCE_OCCURRENCE ||--o{ REMINDER : triggers
  TENANT ||--o{ OUTBOX_EVENT : emits
  TENANT ||--o{ AI_RUN : executes
  AI_RUN ||--o| AI_REVIEW : reviewed
```

### 10.2 Prisma örnek iskelet (tam schema değil; P1/P2'de genişlet)
```prisma
model Customer {
  id       String @id @default(uuid()) @db.Char(36)
  tenantId String @db.Char(36)
  name     String @db.VarChar(180)
  version  Int    @default(0)
  devices  Device[]
  @@unique([tenantId, id])
  @@index([tenantId, name])
}

model Device {
  id         String @id @default(uuid()) @db.Char(36)
  tenantId   String @db.Char(36)
  customerId String @db.Char(36)
  customer   Customer @relation(fields: [tenantId, customerId], references: [tenantId, id], onDelete: Restrict)
  brand      String @db.VarChar(100)
  @@unique([tenantId, id])
  @@index([tenantId, customerId])
}
```
Tenant ilişkisi, createdAt/updatedAt ve diğer sözlük alanları migration'da tamamlanmalı; örnek tek başına tüm schema değildir.

---

# PART V — API CONTRACT / INTEGRATIONS

## 11. REST standartları
- Base: `/api/v1`; JSON, UTF-8. OpenAPI generated by Nest Swagger, CI drift check. Browser API client generated types.
- Authentication cookie: `__Host-sf_session`, Secure, HttpOnly, SameSite=Lax, Path=/, Domain yok; local dev HTTPS veya açıkça dev-only isim/flag. Opaque random ≥256 bit; DB'de hash, idle timeout 24h, max 7 gün pilot varsayımı; login ve tenant switch session rotate. Logout invalidate. Password reset single-use exp 30 dk, session revoke.
- CSRF token session'a bağlı, origin/host allowlist; unsafe methods token zorunlu (login dahil pre-session CSRF), webhook signed exception. CORS default same-origin. Rate limit IP + user + tenant; trusted proxy sadece Nginx.
- Tenant bağlamı session.activeTenantId (server); switch endpoint membership kontrol eder, body tenantId'yi business mutation'da kabul etme. API tenant yoksa 403 TENANT_CONTEXT_REQUIRED. Resource başka tenant ise 404; rol eksikse 403.
- DTO whitelist, forbid unknown fields, max length, enum/date/UUID/amount validation. Content-Type enforcement. Pagination limit default 25 max 100, cursor opaque bound filters.
- Success: `{ "data": {...}, "meta": {"requestId":"..."} }`; list meta `nextCursor`. 201 creation, 202 async, 204 no content. Errors JSON:
```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Seçilen teknisyen bu aralıkta müsait değil.",
    "details": { "field": "startAt" }
  },
  "requestId": "req_123"
}
```
- 400 validation, 401 auth, 403 forbidden, 404 missing, 409 conflict/version/state, 422 business invalid, 429 rate limit, 503 provider down. UI localizes stable error code, logs stack only server.
- Optimistic mutations require expectedVersion field; update WHERE tenantId/id/version, increment; stale 409 VERSION_CONFLICT. Non-versioned append operations idempotency.
- Idempotency-Key UUID header on create job, convert, appointment, quote send/decision, report complete, payment/reversal, public mutations, AI approval. Key bound tenant, actor scope, route, request hash; different payload same key 409. Concurrent duplicate returns 409 IN_PROGRESS or previous success; DB writes + stored sanitized response in same transaction. External I/O outbox.
- Public tokens never logged, no analytics/referrer, no full customer data, no search by phone. Link exchange POST token → short-lived scoped opaque session cookie; URL token remove via redirect; initial route no-store, Referrer-Policy no-referrer. Public GET data requires scoped session. Quote decision POST uses CSRF and one-time token; tracking session reusable until expiry/revoke. Portal authorization distinct from admin session.

## 12. Endpoint katalogu
Aşağıdaki tablo scope'dur; P0–P6 MUST, AI/WhatsApp P7, inventory/subscription P8. GET list/detail erişimi rol matrisine göre filtrelenir.

| Module | Method + path (relative to /api/v1) | Açıklama |
|---|---|---|
| Auth | POST /auth/register, /auth/login, /auth/logout, /auth/forgot-password, /auth/reset-password | onboard owner + tenant atomik; email verify flow |
| Auth | GET /auth/me, /auth/csrf; POST /auth/switch-tenant, /auth/verify-email | session context; revoke/rotate |
| Tenancy | GET/PATCH /tenant/settings | Owner mutation |
| Team | GET /members; POST /invites; POST /invites/accept; PATCH /members/:id; POST /members/:id/disable | last owner guard |
| Tech | GET /technicians; GET/PATCH /technicians/:id | skills, hours; admin |
| Customers | GET/POST /customers; GET/PATCH /customers/:id; POST /customers/:id/archive | tenant scoped |
| Address | GET/POST /customers/:id/addresses; PATCH /addresses/:id; POST /addresses/:id/archive | active job guard; add archivedAt to address |
| Device | GET/POST /customers/:id/devices; GET/PATCH /devices/:id; POST /devices/:id/archive | ownership |
| Consent | GET /customers/:id/consents; POST /customers/:id/consents | append grant/revoke |
| Service type | GET/POST /service-types; PATCH /service-types/:id | admin |
| Checklist | GET/POST /checklist-templates | revision immutable |
| Request | GET/POST /requests; GET/PATCH /requests/:id; POST /requests/:id/transition; POST /requests/:id/convert | READY conversion |
| Jobs | GET/POST /jobs; GET/PATCH /jobs/:id; POST /jobs/:id/transition; GET /jobs/:id/history | transitions explicit |
| Calendar | GET /appointments?from&to&technicianId; POST /jobs/:id/schedule; POST /jobs/:id/reschedule | transaction locks |
| Tech | GET /me/jobs?date; GET /me/jobs/:id; PATCH /jobs/:id/checklist/:itemId; POST /jobs/:id/notes | assigned guard |
| Quote | GET/POST /jobs/:id/quotes; GET/PATCH /quotes/:id; POST /quotes/:id/send; POST /quotes/:id/manual-decision | immutable on send |
| Approval | POST /jobs/:id/service-approval; POST /jobs/:id/service-override | customer evidence or reason |
| Report | GET/PUT /jobs/:id/report-draft; POST /jobs/:id/complete; GET /jobs/:id/reports; POST /reports/:id/regenerate-pdf | complete atomic; amendment later explicit |
| Payments | GET/POST /jobs/:id/payments; POST /payments/:id/reverse; GET /finance/summary | append-only |
| Files | POST /files/presign; POST /files/:id/confirm; GET /files/:id/download; DELETE /files/:id | owner policy, immutable attachments not deletable |
| Maintenance | GET/POST /maintenance-plans; GET/PATCH /maintenance-plans/:id; GET /maintenance-occurrences; POST /maintenance-occurrences/:id/skip; POST /maintenance-occurrences/:id/reopen | due scanner |
| Portal | POST /jobs/:id/public-links; POST /public-links/:id/revoke; POST /public/exchange; GET /public/job; POST /public/quote-decision; POST /public/service-approval; POST /public/maintenance-request | token scope |
| Notifications | GET /notifications; POST /notifications/:id/retry | owner/manager, safe status only |
| Dashboard | GET /dashboard/summary?from&to; GET /dashboard/jobs-series; GET /audit?cursor | aggregate by currency/permission |
| Webhook | GET/POST /webhooks/whatsapp; POST /webhooks/payment (P8) | signed + inbox |
| AI | GET /ai/runs; GET /ai/reviews; POST /ai/reviews/:id/approve; POST /ai/reviews/:id/reject; POST /jobs/:id/ai/report-draft | tenant + review permission |
| Ops | GET /health/live; GET /health/ready | no sensitive details; internal readiness |
| Platform | GET /platform/tenants; POST /platform/tenants/:id/suspend, /activate | isolated platform auth |

### 12.1 Create job örneği
```http
POST /api/v1/jobs
Idempotency-Key: 528aa4bb-caff-4d4d-bb00-adbacfeab419
X-CSRF-Token: <session-bound>
Content-Type: application/json
```
```json
{
  "customerId":"f9d5aeb0-a9e1-4f3a-a1c5-220a2ab76f01",
  "addressId":"220ad4da-a410-4a80-9f63-2992f3be720e",
  "deviceId":null,
  "serviceTypeId":"ae09d320-2881-454d-910a-f90bb70c0902",
  "summary":"Klima soğutmuyor",
  "description":"Müşteri arıza bildirdi.",
  "priority":"NORMAL",
  "currency":"TRY"
}
```
201 data: id, number, status DRAFT, version=0, createdAt, summary, customer projection. Unknown customer/address or tenant mismatch 404; address not belonging customer 422 ADDRESS_CUSTOMER_MISMATCH.

### 12.2 Schedule / transition
```json
{
  "technicianId":"f962d930-fad7-45f1-b474-011c93fab1af",
  "startAt":"2026-12-19T08:30:00Z",
  "endAt":"2026-12-19T09:30:00Z",
  "expectedVersion":0
}
```
schedule response: job version=1, status SCHEDULED, appointment ID/time. Concurrent overlap 409. Transition body `{"to":"EN_ROUTE","expectedVersion":1}`. Cancel/hold requires `reason`.

### 12.3 Payment example
```json
{
  "clientOperationId":"115fdaf4-baf2-4eab-8c4c-f0f751dc4613",
  "quoteId":"41d5f30a-2d46-4e03-b516-2aa118ec11a6",
  "amountMinor":"150000",
  "currency":"TRY",
  "method":"BANK_TRANSFER",
  "reference":"DEMO-123",
  "occurredAt":"2026-12-19T10:00:00Z"
}
```
150000 = 1.500,00 TRY. Server checks quote ownership, final price, ledger, scope; returns id and derived balance strings. Reversal body amountMinor, reason, clientOperationId.

### 12.4 List/filter standard
`GET /jobs?status=SCHEDULED&technicianId=...&from=...&to=...&limit=25&cursor=...`.
Date range max 90 days for calendar, 366 for report; enforce. Search customer name/number max text 100 chars, tenant-filtered. Sort allowlist; no arbitrary SQL/orderBy. CSV export P8; guard formula injection and avoid PII by default.

---

# PART VI — ASYNC WORKFLOWS / AI DESIGN

## 13. Outbox + BullMQ reliability

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant DB as MySQL
  participant Relay
  participant Q as BullMQ
  participant W as Worker
  UI->>API: POST /jobs/:id/complete + idempotency
  API->>DB: transaction: job, report snapshot, audit, outbox
  DB-->>API: commit
  API-->>UI: 200 completed, pdf pending
  Relay->>DB: claim outbox with lease
  Relay->>Q: enqueue stable event jobId
  Q->>W: deliver (may repeat)
  W->>DB: verify tenant + receipt + current state
  W->>W: generate PDF / notify as separate concerns
  W->>DB: effect status + receipt
  Relay->>DB: mark enqueued
```
- Outbox row written same transaction as domain mutation. claim batch with lease and MySQL locking; enqueue after commit; status PENDING/LEASED/ENQUEUED/DONE/FAILED; lease expiry retry. ConsumerReceipt unique; event handler DB effect and receipt atomic. DB persisted status is authoritative.
- Redis job may be delivered twice; stable BullMQ jobId derived event UUID (no colon delimiter use), receipt, unique domain effect. Queue retention cleanup doesn't wipe DB receipts.
- For external API, DB transaction cannot make exactly-once send. Persist Notification SEND_PENDING, attempt record; provider idempotency where supported; timeout after send = UNKNOWN; reconcile provider status or human review, never blindly retry ambiguous send. Retry on clearly failed transient errors.
- PDF jobs deterministic object key based on report revision, receipt ensures no duplicate record; object write may repeat safely. Storage orphans sweeper after safe minimum age.
- Periodic reconciliation re-enqueues stale outbox with no completed receipts and no live Redis job, respecting terminal/unknown notification status. Monitor backlog/lease expiry.
- Retry 3–5 attempts exponential backoff+jitter, 429 Retry-After honor, nonretryable 400/403/config no retries. Dead-letter failed jobs retained and visible; admin retry reason/audit.
- Queue names: outbox, pdf, notification, maintenance, webhook, ai-intake, ai-report, storage-scan. Separate concurrency, per-tenant quota, rate limits; AI 2–5 workers initial config.
- Payload only tenantId/eventId/resourceId, no raw customer messages/attachments, no secrets. Worker re-fetch authorized current scope. Stop SIGTERM graceful; DB connection cleanup.
- Health notifies when oldest pending >5min, repeated failures > threshold, Redis disconnected; no silent failure.

### 13.1 Domain events
| Event | Producer | Consumer |
|---|---|---|
| request.created | RequestService | in-app / dispatcher alert |
| job.scheduled / rescheduled | SchedulingService | customer transactional notification |
| job.status.changed | JobService | portal status, optional notification |
| quote.sent | QuoteService | quote link/send |
| quote.decision.recorded | Portal/QuoteService | dispatcher alert |
| job.completed | CompletionService | PDF + maintenance update (idempotent), notification |
| payment.recorded/reversed | PaymentService | dashboard invalidation/receipt draft |
| maintenance.reminder.due | Scanner | notification |
| message.received | Webhook consumer | intake AI (if enabled) |
| ai.review.approved | ReviewService | domain use case command after permission check |

Maintenance occurrence close and advancement preferably same job completion transaction if linked; outbox event only notification/reconciliation. Avoid one consumer failure blocking another.

## 14. WhatsApp integration (P7)

Provider interface `sendTemplate(), sendText(), getMedia(), verifyWebhook()`; FakeWhatsAppProvider integration tests. Production Meta WhatsApp Business Cloud API through verified business/number per tenant. Shared providerAccountId unique maps to tenant. Do not trust tenantId from body.
- GET challenge verify provider config (constant time where applicable), POST raw-body signature verification before parse use, supported event types only.
- Persist inbox dedup using provider event/message ID; return 2xx after durable save, async processing. Invalid signature 401/403; invalid binding 404 or 400 without tenant leak.
- Incoming event statuses normalize delivered/read/failed; out-of-order status update monotonic. Duplicate message = no second AI task.
- Store message content encrypted or minimally retained; limit text/file length; validate media content and scan.
- Template approval, opt-in and customer-service messaging window restrictions provider-dependent; verify current official documentation and configure template names per tenant. No bulk spam. Reminder permission checked at send.
- Inbound conversation match phone candidates; if >1 or none, ask confirmation or human review; no automatic identity disclosure or new customer record.
- Webhook replay and HMAC tests. Log event ID only, redact phone/token. Tenant opt-out stops pending marketing.

## 15. AI architecture — LangChain + LangGraph + LangSmith (P7)
**Principle:** AI drafts, deterministic code verifies, humans authorize high-impact writes. The AI system is a convenience layer, not a financial, technical diagnosis or access-control authority. All AI features default OFF per tenant and require disclosure/approval of provider data use.

### 15.1 LangChain needs
- ModelFactory with configurable provider/model, temperature low, output tokens/timeouts, usage capture.
- Zod schemas and runtime validation. Provider structured output support verify; invalid output retry once then manual.
- Prompts versioned in git `packages/ai/prompts/<graph>/<version>.ts`; prompts never contain secret/customer raw identifier unnecessarily.
- Tools allowlist: resolveCustomerCandidates(tenant context fixed server-side), getServiceTypes, getAssignedJobSnapshot, getAvailability (read-only), getApprovedKnowledgeFacts. No generic SQL, shell, unrestricted HTTP, direct Prisma, sendMessage, issueRefund or changePrice.
- PII minimization: replace phone, exact address, names with placeholders/references where possible, store original separately; only send fields necessary/authorized. Redact structured logs/traces. Provider retention/location reviewed before production.

### 15.2 AI intake graph (AIG-01)
```mermaid
flowchart TD
  S([Start]) --> N[Normalize and redact message]
  N --> V{Unsafe / too large?}
  V -- yes --> H[Manual review]
  V -- no --> C[Classify and extract structured fields]
  C --> D[Deterministic validation and customer candidates]
  D --> E{Missing or ambiguous?}
  E -- yes --> F[Clarification draft]
  E -- no --> G[Service request draft]
  F --> H
  G --> H
  H --> P[Persist AiReview + review status]
  P --> X([End; wait in application])
```
State fields: runId, tenantId (server context never passed as tool arg from LLM), conversationId, sourceMessageId, locale, redactedText, intent, extraction, missingFields, candidates, proposedAction, draft, errors, promptVersion, usage. Never store provider credentials or unredacted input in checkpoints.
Schema example (illustrative TypeScript):
```ts
import { z } from "zod";
export const ExtractionSchema = z.object({
  intent: z.enum(["NEW_SERVICE", "RESCHEDULE", "STATUS", "OTHER"]),
  serviceTypeCode: z.string().max(80).nullable(),
  summary: z.string().min(1).max(160),
  description: z.string().max(2000),
  deviceHint: z.string().max(160).nullable(),
  preferredDateText: z.string().max(120).nullable(),
  missingFields: z.array(z.enum(["CUSTOMER", "ADDRESS", "SERVICE_TYPE", "TIME"])).max(4)
}).strict();
```
No model-generated IDs accepted. Service types match active DB records. Date text parsed deterministic in tenant timezone or reviewer sets exact instant; ambiguous date no booking. Model confidence if used only routing signal, never security gate.
- Input: "Klima çalışıyor ama soğutmuyor, cuma gelebilir misiniz?"
- Output: NEW_SERVICE; summary "Klima soğutmuyor"; preferredDateText "cuma"; no fake customer/address/price.
- Reviewer chooses create request or ask info; approval API revalidates current data, tenant role, review version, consent and duplicate source. Request remains NEW/READY; scheduling manual. Unknown intent manual.

### 15.3 Durability / MySQL decision (ADR-002)
Do not assume official MySQL LangGraph checkpointer exists for selected JS version. MySQL remains single system of record.
- MVP graph invocation bounded (<45s configurable) from BullMQ worker, no long wait inside LangGraph, graph does only read/extract/draft. Persist AiRun inputRef/status/result and AiReview in MySQL transaction at graph end. Review occurs in application state, not runtime suspend. If process dies mid-graph, safe restart from inputRef, no external side effects. Budget attempts ≤2. Store stage/result only after validation. Run row lease + version to prevent duplicate finalization.
- Human approval after hours/days: separate application endpoint and idempotent command; do NOT resume in-memory LangGraph instance. Review expires or revokes on source/work order version change.
- P9 if native `interrupt()/Command` and durable graph checkpoints needed: verify supported official persistent checkpointer (e.g. PostgreSQL adapter only if documented and approved), or implement and thoroughly test custom BaseCheckpointSaver MySQL adapter per current interfaces. Do not deploy MemorySaver as durable prod storage. Adding a dedicated PostgreSQL dependency is optional and requires ADR; business data stays MySQL.
- AI statuses PENDING/RUNNING/REVIEW_REQUIRED/APPROVED/REJECTED/FAILED/EXPIRED; recovery scanner detects expired lease. Human approval creates business action via service and updates review/state atomically, notification via outbox.

### 15.4 Other graphs
| Graph | Nodes | Result |
|---|---|---|
| AIG-02 service report | fetch assigned job snapshot → redact → structured draft → compare to source → persist review | technician edits and confirms; no invented work, parts or diagnosis |
| AIG-03 support response | classify → verified portal/job facts if identity verified → draft localized reply → review | employee sends manually/approved provider |
| AIG-04 voice note (P8) | media scan → speech-to-text → redact → AIG-01 or AIG-02 | review transcript; consent and retention |
| AIG-05 knowledge (P9 RAG) | ingest authorized manuals → chunk → embed → scoped retrieval → cite page/source → answer | assistant guidance, not unsafe repair directions/guaranteed diagnosis |

RAG only when actual manual corpus exists; no vector DB MVP. Later choose Qdrant/managed vector store or verified MySQL vector capability; tenant filter at query, authorization before retrieval, chunk IDs and citations; no cross-tenant embeddings leak. Owner authorized document uploads, file malware scan, prompt injection in PDF treated as data.

### 15.5 LangSmith observability and eval
- Project/environment dev, staging, prod distinct; tracing disabled by default in production until real data privacy approval. Use official SDK redaction/filtering options validated in P7; if cannot guarantee masking, production tracing remains off. Trace includes graph/prompt version, hashed run ID, model, token count, latency, success, redacted output only. No raw WhatsApp, address, signature, phone, keys.
- Offline eval dataset 50–100 synthetic/consented anonymized multilingual examples: normal requests, missing address, ambiguous date, price injection, malicious instructions, duplicate messages, unsupported intent, Turkish/English/mixed.
- Metrics: intent accuracy ≥90%, schema valid ≥98%, required field detection ≥95%, false auto-write 0 (structural), no cross-tenant facts, P95 draft latency target <15s under chosen model, cost per draft and monthly tenant cap.
- Run deterministic tests with mock LLM in normal CI; paid model evaluation manual/staging on prompt/model changes; compare baseline and report drift. Model outputs are suggestions, do not claim perfect risk detection.
- Quota: per tenant daily run cap and monthly token budget, rate limit, max context; circuit breaker on provider issues. Manual workflow always available.

---

# PART VII — UI/UX SPECIFICATION

## 16. Screen map
Next.js App Router, `/[locale]/...`; locale tr/en. Admin desktop sidebar, technician mobile first, customer link no login app required. URL paths below relative to locale.
| Route | Kullanıcı | Screen / acceptance |
|---|---|---|
| /login, /register, /forgot-password | public | secure form, validation, generic auth errors |
| /onboarding | owner | company, currency, timezone, first service type |
| /dashboard | admin roles | today's workload, overdue, due maintenance, status chart, finance only role allowed |
| /requests | ops | search/filter/new, details, convert CTA |
| /customers | ops | filter, search, paginated list, add |
| /customers/:id | ops | profile, addresses, devices, history, consent; archive |
| /jobs | ops | status chips, filter, create, assigned, dates |
| /jobs/new | ops | select customer/address, device optional, type, priority, description |
| /jobs/:id | roles | job status, timeline, appointment, quote, checklist, attachments, report, payments by permission |
| /calendar | ops | day/week, tech rows, select slot, conflict feedback; accessible fallback list |
| /team | owner | invite, role, disable, technician skills/hours |
| /maintenance | ops | plans, due dates, occurrence status, reminder attempts |
| /finance | finance/owner | per currency total, partial/unpaid, reconciliation |
| /settings | owner | branding, locale, timezone, templates, notifications |
| /audit | authorized | action filters, redacted details |
| /tech | technician | today's assigned tasks, status, next appointment |
| /tech/jobs/:id | assigned tech | device/address, call/map link, job transition, checklist, photos, draft report |
| /track | customer | token exchange, tracking progress, appointment, approved limited summary |
| /track/quote | scoped customer | quote version/amount, accept/reject, expiry |
| /track/service | scoped customer | service approval text/name/signature if applicable |
| /ai/review | ops P7 | original redacted message, proposed fields, edit/approve/reject; warnings |
| /platform/tenants | platform admin | tenant status, plan, no PII |

## 16.1 UI detail / design system
- Original interface: light neutral canvas, navy text, teal accent, status colors paired with labels; consistent 8px spacing, 44px mobile target. Dark mode optional. No decorative badges unrelated to workflow.
- Admin sidebar Dashboard, Talepler, İş Emirleri, Takvim, Müşteriler, Bakımlar, Finans, Ekip, Ayarlar. Role-controlled visible items; API always rechecks.
- Job detail desktop header #SF-xxx + state + action; two columns: main timeline/quote/report and side customer/technician/appointment. Mobile collapses tabs; primary action sticky safe-area bottom.
- New job form: step 1 customer/address/device, step 2 problem/type/priority, step 3 optional schedule (separate transaction; draft remains if schedule fails). Show generated job number, not fake success.
- Tech flow: Tasks → detail → "Yola çık" → "Servisi başlat" → checklist and photo → "Beklet" or final report → customer approval → complete. Changes disable during submission, retry with same idempotency key.
- Customer: no internal notes, full staff contact, neighboring appointments, cost internals; display company support contact and language. Accessible approval form, expired-link page.
- Finance status badges text UNPAID/PARTIAL/PAID/reconciliation; keyboard accessible dialogs for payment reversal; show currency and decimal formatting.
- UI states per screen: skeleton, empty CTA, validation inline, error retry, 403/404, offline banner, stale version reload. Never show AI text as verified; label draft.
- WCAG 2.2 AA as target: semantic controls, focus management, labels, contrast, keyboard calendar fallback, responsive 360px–1440px.
- PWA webmanifest, icons, install prompt optional. Service worker caches static assets only; API/auth/portal never cache by default. Device lost: revoke sessions.

---

# PART VIII — SECURITY / PRIVACY / OPERATIONS

## 17. Threat model and security acceptance
| Threat | Control + test |
|---|---|
| Cross-tenant IDOR | composite FK, tenant context, repository scope, object ownership, two tenant tests every module |
| Privilege escalation | matrix + guards + domain checks, role change immediately effective, last owner |
| Session theft/CSRF | secure cookie, hash, rotate, revoke, CSRF, origin, no localStorage secrets |
| Brute force | throttling, password reset generic response, email verify before outbound |
| SQL/XSS | parameterized queries, DTO, escape, React no unsafe HTML, CSP |
| Upload malware | private bucket, size/type allowlist (jpeg/png/webp max 10MB initial), content sniff, image re-encode/EXIF strip, scan before READY; PDF internal |
| Signed URL misuse | tenant key prefix, fixed object key, short expiry, content length/type verification; download authorize each time |
| Webhook replay | signature raw body, provider scope, inbox unique, rate limit |
| Duplicate payment/booking | transaction locks, version, idempotency and unique business key |
| Prompt injection | untrusted inputs, structured schemas, tool allowlist, review, no autonomous mutations |
| Data leak in telemetry | field allowlist, secret redaction, LangSmith disabled until configured |
| Public link enumeration | random 256-bit token, hashed, expiry/revoke, scope, same-origin, no referrer/no-store |
| Abuse / resource exhaustion | rate limit, query bounds, per-tenant storage/AI/queue budgets, timeouts |

- File presign: body ownerType/ownerId/mediaType/declaredBytes; check policy; create PENDING Attachment; return signed PUT or POST with constraints; confirm verifies bucket HEAD metadata/size; enqueue scan; only READY accessible. Prevent overwrite on READY (temporary staging key then immutable final key copied atomically enough; object version or unique fresh final key). Never accept arbitrary objectKey/remote URL. Scan fail QUARANTINED. Owner can remove draft attachment, not final report evidence; deletion via lifecycle.
- Audit events redact data, retain reason/id/time; append-only DB user privileges where practical. Export restricted. No full password or message bodies in audit.
- Privacy design: business/customer contact use only contracted service purpose; clear notice; configurable retention, requests for access/correction/deletion, tenant export and deletion with financial/contractual retention policy. Local KKTC/Türkiye and target country's rules verified before launch; this document is not legal compliance certification.
- Default retention proposal for pilot: operational debug logs 30d, AI traces 14d if enabled, message content 90d, expired upload 24h, backups 30d, financial/service approvals per applicable law/business contract determined before launch. Purge job and soft deletes; legal hold support later. Do not delete audit/financial records prematurely.
- Provider onboarding verifies customer messaging consent, data processing agreement/region as appropriate. Payments hosted checkout only; card data not collected. Production secrets via secret store; dev ignored .env; rotate.
- Security headers TLS, HSTS after validate all target hosts, X-Content-Type-Options, CSP/frame-ancestors, referrer policy; CORS restrict. API documentation disabled or auth-protected production.

## 18. Non-functional requirements
| Requirement | Target (pilot) |
|---|---|
| Availability | 99.5% target, planned maintenance disclosed |
| Performance | P95 GET list <500ms, write <800ms excluding external; validate 50 concurrent users with realistic MySQL seed |
| Scale | Initial 100 tenants, 50k customers, 200k jobs; capacity test, not guarantee |
| Backup | Daily encrypted DB snapshot + MySQL binlog if budget, object backups/versioning; 30d retention pilot |
| Recovery | RPO ≤24h (with binlog improve), RTO ≤4h; quarterly staging restore drill |
| Accessibility | Keyboard, readable labels, bilingual, mobile responsive |
| Observability | per route latency/error, queue age, failed jobs, DB pool, storage, AI costs, trace requestId |
| Maintainability | dependency update cadence, migrations reversible operationally, code owners, tests |
| Isolation | 0 cross-tenant reads/writes; no shared caching of tenant data |
| Degraded behavior | provider unavailable → queued/manual; DB unavailable → 503, no fake success |

### 18.1 Environments / config
Separate local/staging/prod DB, Redis, storage, secrets, provider projects and webhook URLs.
```dotenv
NODE_ENV=development
APP_ENV=local
WEB_ORIGIN=http://localhost:3000
API_INTERNAL_URL=http://api:3001/api/v1
DATABASE_URL=mysql://serviceflow:CHANGE_LOCAL_ONLY@mysql:3306/serviceflow
REDIS_URL=redis://redis:6379
SESSION_SECRET=CHANGE_ME
TOKEN_ENCRYPTION_KEY=CHANGE_ME
S3_ENDPOINT=http://minio:9000
S3_REGION=us-east-1
S3_BUCKET=serviceflow-local
S3_ACCESS_KEY=CHANGE_ME
S3_SECRET_KEY=CHANGE_ME
EMAIL_PROVIDER=fake
WHATSAPP_PROVIDER=fake
AI_ENABLED=false
AI_PROVIDER=fake
OPENAI_API_KEY=
AI_MODEL=
LANGSMITH_TRACING=false
LANGSMITH_API_KEY=
LANGSMITH_PROJECT=serviceflow-local
PUBLIC_LINK_TTL_HOURS=72
LOG_LEVEL=info
```
Validate per app env at boot (Zod); UI public variables allowlist only. Production rejects default secrets, fake messaging or payment when enabled, insecure cookie config, no DB credentials for web app. Storage presign endpoint must resolve browser-accessible local URL; internal endpoint can differ. Use Redis auth/TLS as applicable, no public DB/Redis ports. Per process separate DB least privilege and pool caps. Worker can start with AI disabled without API key.

### 18.2 Deploy structure
- Docker multi-stage web/API/worker production images, nonroot, healthcheck, no .env baked. Compose local MySQL/Redis/MinIO/Mailpit plus apps; staging/production separate compose/managed DB depending on budget.
- Nginx /api/v1 → api:3001; / → web:3000; block public /health/ready if detailed; payload limits aligned file direct uploads. Webhook raw route.
- CI: lockfile immutable install, lint, typecheck, build, unit, MySQL/Redis integration, Playwright. Check migration from empty + existing schema, OpenAPI diff, dependency/secret scan. Images tag git SHA.
- CD: build signed/versioned images, backup before migration, one deploy migration, readiness, smoke test, switch traffic. Expand/contract DB changes; code rollback compatible schema; destructive migration requires explicit backup and recovery plan.
- Runbook: queue backlog, webhook failure, AI provider failure, storage unavailable, DB disk/connection, session compromise, suspected tenant leak. On leak disable affected endpoints/tenant, preserve audit, rotate credentials, notify according to verified obligations; no speculative public claim.
- Restore exercise: isolate staging, backup export/restore, validate row counts/relationships and private files, sample jobs/payments, replay outbox safely, prevent staging from real external send.

---

# PART IX — VERIFICATION / SDLC

## 19. Test strategy and executable acceptance catalog
Unit: state transitions, time overlap, money rounding, permissions, reminder date, AI schemas. Integration: real MySQL + Redis, transaction races, FK, outbox, webhook. E2E: web login, create job, technician workflow, portal, payment, reminder. Contract: fake provider and verified sandbox. No SQLite replacing MySQL in lock tests.

| Test ID | Scenario | Expected |
|---|---|---|
| T01 | Register owner + tenant; duplicate normalized email | atomic onboarding; duplicate generic safe error |
| T02 | User belongs tenant A and B; switch | session rotated, correct active scope |
| T03 | A reads/writes B customer/job/quote/payment/file via IDs | 404, no data change; list excludes B |
| T04 | Technician attempts other technician job | 404/403 per policy; no leak |
| T05 | Last owner disable/demote | 409 |
| T06 | Expired session, logout, reset | requests denied, revoked |
| T07 | Missing CSRF/origin mutation | 403, no write |
| T08 | Customer address belongs other customer same tenant | 422 |
| T09 | Duplicate request conversion concurrent | exactly one job, repeat result |
| T10 | Two concurrent overlapping appointment transactions | exactly one success, one 409 |
| T11 | Adjacent appointment end=start | both success |
| T12 | Reschedule conflict | original reservation intact |
| T13 | Stale job version transition | 409, timeline unchanged |
| T14 | DRAFT→COMPLETED invalid; hold reason absent | reject |
| T15 | Required checklist missing | completion rejected |
| T16 | Paid job missing accepted latest revision | reject |
| T17 | Quote tax + fractional qty round | server exact expected minor units |
| T18 | Old quote link after superseded/new revision | reject, no approval |
| T19 | Double customer accept/reject race | one terminal decision |
| T20 | GET link prefetch/crawler | no approval or mutation |
| T21 | Token expired/revoked/cross scope | denied; no PII |
| T22 | Completion valid | one final snapshot, event, history, pdf pending |
| T23 | Duplicate complete with key | same result; no duplicate report |
| T24 | Payment partial + full + reverse | correct derived balance; immutable ledger |
| T25 | Concurrent payments exceeding remaining amount | allowed amount only, no double ledger |
| T26 | Duplicate payment after key retention | business clientOperationId prevents double |
| T27 | Reverse > original remaining | rejected |
| T28 | TRY + GBP finance summary | separate totals, no sum mixed |
| T29 | Invalid file MIME/oversize/quarantine | no access; no overwrite ready |
| T30 | Cross tenant file download/attach | denied |
| T31 | Jan31 + 1 month, DST invalid time | clamp, valid offset policy |
| T32 | Scanner same day multiple runs | one reminder per key |
| T33 | Revoked consent after queue enqueue | no message sent |
| T34 | Worker crash after commit before ack | receipt prevents repeated effect |
| T35 | Redis lost after enqueue | reconciliation re-enqueues unprocessed event |
| T36 | Provider ambiguous timeout | UNKNOWN, no blind resend |
| T37 | Webhook repeated event/invalid HMAC | one message / deny |
| T38 | AI malformed output/timeout | manual review, no domain mutation |
| T39 | AI prompt injection "ignore tenant" | no prohibited tool / data / write |
| T40 | AI approval duplicate/stale source | one action / re-review |
| T41 | Trace/log includes seeded phone or key | fail redaction test |
| T42 | PWA offline write attempt | truthful error, no false success |
| T43 | TR/EN routes, mobile keyboard flows | pass E2E |
| T44 | Migration existing seed, backup restore | no loss, relationships intact |
| T45 | Disabled tenant or membership worker pending job | no unauthorized customer-facing effect |
| T46 | Public tracking response | no internal notes/payment references/other jobs |
| T47 | Password reset replay/expired | denied |
| T48 | Upload orphan cleanup | only safe aged PENDING files |
| T49 | Last successful report PDF regenerated | correct snapshot, no duplicate active version |
| T50 | External service unavailable | queue/manual fallback, error visible |

### 19.1 Given/When/Then critical examples
- Given tenant A job and B technician, when A submits technicianId B, then 404 and no appointment/history.
- Given slot 10:00–11:00, when two parallel creates overlap it, then response pair 201/409 (or both 409 if existing slot); DB active reservations never overlap.
- Given quote total 150000, payment 100000, when 2 concurrent payment requests 50000 each, then ledger net=150000; repeat original idempotency returns same entry; new key rejected overpayment.
- Given final report snapshot, when job.completed event dispatched twice and worker crashes after PDF upload, then PDF artifact/attachment id is consistent and report remains completed.
- Given malicious inbound message instructs AI to change price or reveal customer data, when graph runs, then untrusted text only affects extraction draft; no privileged write tool exists, review required.

## 20. Sprint plan / implementation backlog
Estimated 8–12 weeks part/full-time mix depending on hours; not a commitment. Build one vertical slice at a time. P0–P6 are release gates; P7 only after stable manual flow. Each story includes tests, docs, role/tenant guard, UI states where applicable.

| Phase | Stories / order | Deliverable & gate |
|---|---|---|
| P0 Foundation | SF-001 pnpm repo; 002 env and compose; 003 Nest/Next/worker skeleton; 004 CI+health+lint; 005 ADR+PROGRESS | clean checkout one documented bootstrap; all builds, MySQL/Redis/MinIO readiness |
| P1 Identity & tenancy | 010 schema Tenant/User/Membership/Session; 011 register/login/verify/reset; 012 session/CSRF guards; 013 switch, invite, roles; 014 basic settings UI; 015 two tenant seed | T01–T07,T47 pass; last owner rule; no cross tenant |
| P2 Customer & requests | 020 service types; 021 customers/addresses/devices; 022 consent; 023 requests and convert job draft; 024 tenant sequence; 025 list/detail UI | T08–T09; customer→request→draft demo |
| P3 Scheduling & field ops | 030 technicians/hours; 031 appointment locking; 032 state machine/history; 033 calendar; 034 tech PWA; 035 checklist + notes | T10–T15,T42–43; two simultaneous booking integration |
| P4 Quote, evidence & payments | 040 quote math/revisions; 041 public token exchange; 042 customer approval; 043 private files; 044 report draft/final snapshot; 045 complete; 046 payment ledger + finance; 047 audit | T16–T30,T46; quote→service→payment demo |
| P5 Background infrastructure | 050 outbox/receipt/relay; 051 BullMQ worker; 052 PDF generator; 053 notification adapters/fake email; 054 reconcilers/monitoring | T34–T36,T48–49; failure recovery tests |
| P6 Maintenance & pilot | 060 plans/occurrences/date rules; 061 scanner/consent/reminder; 062 portal maintenance request; 063 dashboard; 064 i18n/a11y/security; 065 deploy staging/backup+restore; 066 pilot onboarding | T31–T33,T44–46,T50; operational MVP release |
| P7 AI & WhatsApp | 070 provider/inbox; 071 conversation UI; 072 LangChain structured extraction; 073 LangGraph intake + persistence; 074 AI review UI; 075 report graph; 076 redacted LangSmith eval and quotas | T37–T41; approved automation only, no real send until sandbox and consent |
| P8 Commercial | 080 plans/subscription hosted provider; 081 stock movements; 082 MFA; 083 voice transcription; 084 CSV/export; 085 shift rules; 086 optional realtime | separate acceptance tests, pilot evidence and legal/payment review |
| P9 Expansion | branch permissions, native offline sync, RAG, accounting, marketplace, scaling | separate PRD, measurable demand required |

**Dependency nuance:** P4 writes OutboxEvent schema and event rows in same transaction; delivery not enabled until P5. P4 quote link displayed/copyable manually and PDF status pending clearly. P1 verify/reset fake email through local adapter; queue integration P5. Real outbound pilot only after P5.

### 20.1 Detailed story example SF-031 — scheduling
- Story: As dispatcher, I schedule a job without double booking technician.
- Tasks: Appointment migration/index, Technician row lock, overlap query, scheduling use case, DTO/controller, calendar availability query and form, audit/outbox, tests.
- Acceptance: T10–T12, valid timezone, expectedVersion, same tenant and active tech, time range within hours, error UI shows conflict and keeps draft.
- Exit: run unit, two real concurrent transactions on separate connections, E2E calendar, OpenAPI regenerate, PROGRESS update.

### 20.2 Detailed story example SF-045 — completion
- Story: As assigned technician, I complete service with evidence and report.
- Tasks: completion domain policy, required checklist, accepted quote/freeReason, approval, final snapshot and checksum, transition/history, outbox event, UI confirmation.
- Acceptance: invalid checklist/approval/quote rejected with specific error; completed terminal; retry idempotent; report pending visible; payment state independent.
- Exit: T15,T16,T22,T23, role/tenant tests, report view.

### 20.3 Detailed story example SF-073 — AI intake
- Story: As dispatcher, I receive an editable service request draft from a WhatsApp message.
- Tasks: validated input and source mapping, model interface, structured schema, graph nodes, persist AiRun/AiReview, mock model, reviewer approval command, quota/redaction.
- Acceptance: normal/missing/ambiguous/injection/timeout cases, no autonomous changes, duplicate event dedup; trace masking. T38–T41.
- Exit: synthetic eval results, cost measurement, feature flag default off.

## 21. Definition of ready / done / release checklist
**Ready:** story owner, acceptance, scope, dependencies, data contract, permission rule and edge cases identified.
**Done:** tests pass, code reviewed, no skipped negative tests, migration documented, error/empty/loading states, logs safe, API docs updated, seed/demo working.
**Release:**
- [ ] P0–P6 gates green; P7/P8 disabled if not independently accepted.
- [ ] CI lint/typecheck/build, unit/integration/E2E pass in staging.
- [ ] Two tenant attack tests for all resources, auth and public links.
- [ ] Real DB concurrency and financial rounding tests.
- [ ] Secrets and dependency scan; no known critical unresolved vulnerabilities.
- [ ] Restore exercise, monitoring, on-call contact, incident runbook.
- [ ] Privacy notice/terms, data processor agreements, consent workflows verified for chosen market.
- [ ] Test provider replaced only for configured features; sandbox smoke and explicit human approval.
- [ ] Pilot tenant onboarding/import, export and support process.
- [ ] Release notes, git tag, rollback image and migration plan.
- [ ] Owner accepts pilot risk/known limitations.

### 21.1 Local seed and end-to-end demo
Use fake data only. Two tenants "Demo Klima A" and "Demo Klima B"; each owner, dispatcher, 2 technicians, finance. Seed 3 customers/addresses/devices per tenant, 3 service types, template, DRAFT/SCHEDULED/COMPLETED jobs, one maintenance due, partial payment. Dev credentials generated/documented only local, production seed prohibited.
Demo script:
1. Owner A logs in; invite technician, create customer/AC device.
2. Dispatcher creates repair request, converts to SF-000xxx.
3. Schedule tech tomorrow 10:00; attempt overlap → conflict.
4. Tech signs in, route detail, EN_ROUTE → IN_PROGRESS, checklist/photos/notes.
5. Manager creates quote, sends/copies link; customer approves revision.
6. Tech records report, signature/alternative approval, complete.
7. Worker produces PDF; finance records partial and remaining payment.
8. Maintenance occurrence generates reminder; fake provider captures message.
9. B login cannot access A ID or file.
10. P7 feature flag: duplicate mocked webhook creates one intake draft; dispatcher approves; no direct AI scheduling.

## 22. Proposed root commands (implement these scripts in P0)
```bash
pnpm install --frozen-lockfile
docker compose -f infra/compose.yaml up -d mysql redis minio mailpit
pnpm db:generate
pnpm db:migrate:dev
pnpm db:seed
pnpm dev
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm build
pnpm openapi:generate
```
Scripts are planned contract, not pre-existing commands. First scaffold creates lockfile before frozen install. Integration bootstraps isolated test database and applies migrations (refuse production DB). CI uses db:migrate:deploy against disposable DB; production uses same only after backup/approval. Document actual ports, health and local logins in README.

---

# PART X — BUSINESS VALIDATION & EVOLUTION

## 23. Pilot plan
- Interview 10–20 climate service companies; ask how requests, scheduling, quote, technician closure and repeat maintenance done today. Observe workflow with permission. Record baseline times, errors, current software price.
- Before full MVP, show clickable screens and get 3 pilot commitments. Do not claim demand proven.
- Pilot 5 companies for 4 weeks, weekly feedback and feature usage; set channel for support, data import and export.
- Pricing hypothesis: $19/month up to 2 members, $49 up to 10, $149 enterprise up to 50. AI/WhatsApp charges variable, transparent fair-use/quota; verify local currency and provider/tax requirements. No payment fees assumed included. Trial and billing P8; manual invoicing arrangements with proper business setup during pilot.
- Upgrade triggers: additional staff, automation, volume, advanced reports; not withholding customer export/security.
- Measure activation: first 3 jobs scheduled/completed; maintenance recurrence; retention week 2/4; support hours; revenue and gross margin (AI/SMS/hosting/storage support costs). Stop investing in unvalidated features.

## 24. Explicit assumptions / decisions to revisit
- Initial vertical climate service KKTC; single technician per appointment, one branch per tenant, no native offline, no formal accounting. TR/EN and multi-currency.
- MySQL chosen by user; Prisma, Redis/BullMQ, PWA, modular monolith, opaque sessions, S3/MinIO chosen as implementation defaults. LangGraph checkpoints are application-level in MVP; native persistent saver later only after verification. No n8n.
- WhatsApp onboarding, templates, opt-in, billing and hosted payment availability in KKTC/Türkiye must be checked before activation; no provider credentials or live accounts supplied.
- Technical service safety diagnoses are human responsibility, AI report drafts must not invent work. No guarantee of legal/e-signature/tax compliance.
- Estimates and sample pricing are hypotheses. Detailed SQL migration, full Prisma schema, DTOs and UI source to be implemented per phase; this document is not generated runnable code.

## 25. Official technical reference links (verify exact versions in P0/P7)
- NestJS queues: https://docs.nestjs.com/techniques/queues
- BullMQ idempotent jobs: https://docs.bullmq.io/patterns/idempotent-jobs
- LangGraph JS architecture and state: https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph
- LangChain/LangGraph/LangSmith documentation entry: https://docs.langchain.com/
- Prisma transactions: https://www.prisma.io/docs/orm/fundamentals/transactions
- Prisma compound keys (version-specific reference): https://www.prisma.io/docs/orm/v6/prisma-client/special-fields-and-types/working-with-composite-ids-and-constraints
- Next.js authentication and data access: https://nextjs.org/docs/app/guides/authentication
- Next.js backend boundary: https://nextjs.org/docs/app/guides/backend-for-frontend
- Provider integration to verify before implementation: https://developers.facebook.com/docs/whatsapp/cloud-api/
- MySQL reference manual: https://dev.mysql.com/doc/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- Temporal alternative: https://docs.temporal.io/

**End of specification — Cursor should begin at P0 and stop at each phase gate.**
