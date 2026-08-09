# Rota Platform v0.1.0 Sabit Sürüm

Doğrulama tarihi: 10 Ağustos 2026

Bu belge `main` dalında etiketlenecek ilk Rota Platform sabit sürümünün
kalite kapılarını kaydeder. Yeni geliştirmeler `emir/v0.2` dalında yapılır;
`main` ve `v0.1.0` etiketi bu teslimin geri dönülebilir referansıdır.

## Teslim Kapsamı

- RotaChat sohbet, grup otomasyonu, Socket.IO, arşiv, bookmark, destek ticket'ı
  ve sesli arama altyapısı
- RotaTakip rol/coğrafya, saha, personel, araç, iş emri ve audit akışları
- Ortak PostgreSQL/Prisma veri modeli ve transactional outbox entegrasyonu
- RotaTakip iş detayındaki read-only RotaChat iframe'i
- TR/EN dil seçimi, açık/koyu tema ve built-in demo verileri
- Docker Compose ile tek komutlu yerel kurulum ve iki Cloudflare Quick Tunnel ile
  geçici yayın
- RotaChat ve RotaTakip Swagger arayüzleri; RotaTakip Swagger varsayılan açık

## Doğrulama Sonuçları

- RotaChat API: `81/81` unit, `18/18` E2E
- RotaChat web: `67/67`
- RotaTakip istemcisi: `3/3`
- RotaTakip API: `59/59` unit, `5` ortam koşullu skip, `37/37` E2E
- RotaTakip web: `26/26`
- Gerçek PostgreSQL persistence: `5/5`
- RotaTakip-RotaChat iş emri/grup lifecycle: `9/9`
- Built-in hesaplar: iki uygulamada `15/15`
- Ticket Socket.IO realtime kontrolü: geçti
- Prisma schema/sahiplik, TypeScript typecheck, iki lint ve lisans kontrolü: geçti
- Dört production build ve Docker Compose image build: geçti
- RotaChat web/API/Socket.IO ile RotaTakip web/API readiness: `5/5`
- Kök ve bağımsız RotaChat lockfile production audit: `0` bilinen açık
- PostgreSQL, iki API, iki web ve Java webhook: `healthy`

## Bu Turda Düzeltilenler

- RotaTakip Swagger varsayılan açık hale getirildi ve E2E kapsamı eklendi.
- Nest Swagger `11.4.6` ve güvenli `js-yaml 5.2.3` override'ı iki lockfile'da
  eşitlendi; temiz Docker `npm ci` yeniden doğrulandı.
- RotaTakip API lint borcu kapatıldı; test mock kuralları yalnız test dosyalarıyla
  sınırlandırıldı.
- Prisma hata kodu okuma ve audit JSON tipi güvenli hale getirildi.
- RotaTakip UI preference context/hook ayrımıyla Fast Refresh lint uyarısı
  kaldırıldı.

## Bilinen Teknik Borç

- RotaChat'in Bootstrap tabanlı eski Sass zinciri production build'i geçirir,
  ancak Dart Sass `@import` ve eski global fonksiyonlar için deprecation uyarıları
  verir. Davranışı etkilemediği için modernizasyon `v0.2` kapsamına bırakıldı.
- Cloudflare Quick Tunnel adresleri her yayında değişir ve kalıcı production
  hosting yerine demo/paylaşım içindir.
