# ADR-002 — LangGraph kalıcılığı

**Durum:** Kabul edildi (spesifikasyon 15.3). P7'ye kadar uygulanmaz.

## Karar

MySQL tek iş kaydıdır. LangGraph kontrol noktası için resmi bir MySQL kaydedici varsayılmaz. Graf çağrısı sınırlıdır; sonuç `AiRun` / `AiReview` satırlarına yazılır. İnsan onayı bellek içi grafı sürdürmez. `MemorySaver` üretim kalıcılığı olarak kullanılmaz.

## Sonuç

P0'da `packages/ai` oluşturulmaz. `AI_ENABLED` varsayılanı kapalıdır. Üretimde LangSmith izi kapalı kalır.
