# Tehdit modeli — faz eşlemesi

Ayrıntı spesifikasyon bölüm 17'dedir. Bu dosya kontrolün hangi fazda zorunlu olduğunu söyler. P0'da henüz uygulanmayan kontrol "tamam" sayılmaz.

| Tehdit | P0'da olan | Sonraki faz |
| --- | --- | --- |
| Kiracılar arası IDOR | Veri modeli yok. Sorgu yardımcısı tenant filtresini P1'de zorunlu kılar. | P1'den itibaren her modülde iki tenant testi |
| Oturum ve CSRF | Oturum yok. Çerez ve CSRF P1. | P1 |
| SQL | Sağlık yoklaması etiketli `SELECT 1` kullanır. Kullanıcı girdisi SQL'e eklenmez. | Tüm fazlar |
| Üretim sırları | Yer tutucu ve sahte sağlayıcı reddi | Yayın kapısı |
| Web'in veritabanına erişmesi | Web ortam şeması reddeder | Kalıcı kural |
| Günlük sızıntısı | Pino redact yolları ve birim test | T41 P7'de genişler |
| Dosya, webhook, ödeme, prompt injection | Yok | P4, P5, P7 |

Kaynak kimliğini bilmek erişim hakkı değildir. Bu kural P1'den itibaren sunucuda uygulanır; arayüz kontrolü yetmez.
