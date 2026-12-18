# ADR-001 — İş akışı motoru

**Durum:** Kabul edildi (spesifikasyon 8.1). P0'da kodlanmaz; P5'te BullMQ bağlanır.

## Karar

MVP'de NestJS + MySQL transaction/outbox + BullMQ kullanılır. LangGraph yalnızca P7 AI adımları içindir. n8n, Temporal, Trigger.dev ve Inngest MVP'de yoktur.

## Sonuç

P0 worker süreci ayağa kalkar ve sağlık ucu sunar. Kuyruk işlemcileri yüklenmez. Outbox teslimi P5'e kalır.
