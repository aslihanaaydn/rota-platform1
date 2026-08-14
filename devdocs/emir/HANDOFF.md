# Emir Setup Handoff

## Güncel Durum - 14 Ağustos 2026

- Repo: <https://github.com/Emoviro/rota-platform>
- Aktif dal: `main`
- Çalışmanın taban commit'i: `7bc625f`
- RotaChat ve RotaTakip v0.2 operasyon paketi `main` içinde birleşmiştir.
- PostgreSQL verisi external `rota-platform-dev-postgres-data` volume'unda
  kalıcıdır. Açık talep olmadan volume silinmez veya `down -v` çalıştırılmaz.

Bu turda GitHub Actions tekrar incelendi. `619db69` için Secret Scan, Java
Webhook, RotaChat API ve RotaTakip yeşildi; RotaChat Web CI'ın tek hatası eski
konum paylaşımı Playwright beklentisiydi. Yerelde şu düzeltmeler hazırlandı:

- konum paylaşımı E2E testi güncel modal ve harita mesajı akışına geçirildi,
- admin denetim testi belirli mesaj satırını kimliğiyle hedefliyor,
- iş kabul fixture'ı güncel `eligibleVehicleIds` sözleşmesini taşıyor,
- lifecycle smoke testi manuel aktif işi bozmadan boş personel seçiyor,
- lifecycle ve v0.2 smoke scriptleri platformla aynı environment önceliğini
  kullanıyor,
- README sıfırdan kurulum ve kullanımla yenilendi,
- Docker ve test belgeleri güncellendi.

## Son Doğrulama

- RotaChat API unit: `90/90`
- RotaChat API e2e: `18/18`
- RotaChat web Playwright: `41/41`
- RotaChat web unit: `86/86`
- RotaTakip API: `91` başarılı, `6` ayrı veritabanı koşulu için atlandı
- RotaTakip web: `31/31`
- Ortak RotaChat istemcisi: `3/3` unit ve `1/1` gerçek API entegrasyonu
- Java webhook: `20/20`
- npm audit: kök ve standalone RotaChat web `0` açık
- Demo hesapları: `27/27`
- RotaChat yaşam döngüsü: `9/9`
- v0.2 operasyon kabulü: `10/10`
- Docker readiness: iki web, iki API, Socket.IO, PostgreSQL ve Java webhook temiz

Bootstrap 5/Doot legacy Sass sınırı Vite yapılandırmasında izole edildi ve build
deprecation çıktısı temizlendi. ExcelJS yalnız export sırasında yüklenen ayrı
chunk'tır; RotaTakip başlangıç entry JS'i `303.91 KB` ve zorunlu bütçesi `500 KB`dır.

## Next Work

1. Değişiklikleri gözden geçirip tek commit halinde pushla; yeni GitHub Actions
   çalışmasının beş iş akışını da yeşile çevirdiğini doğrula.
2. Release adayı öncesinde kısa manuel masaüstü/mobil kabul turu yap.

## Setup Değişiminde Codex'e Verilecek Mesaj

```text
SETUP: laptop
Rota Platform reposunda origin'i fetch/prune et, main dalına geç ve ff-only pull
yap. README.md, devdocs/emir/HANDOFF.md, devdocs/CURRENT_STATUS.md ve
docs/testing.md dosyalarını oku. Git, Node/npm ve Docker durumunu doğrula; secret
değerlerini gösterme. PostgreSQL volume'unu silme. Handoff'taki Next Work'ten
devam et.
```

## Sıfırdan Çalıştırma

```powershell
git clone https://github.com/Emoviro/rota-platform.git
cd rota-platform
npm.cmd run platform:start
```

Adresler:

- RotaChat: <http://localhost:5173>
- RotaTakip: <http://localhost:5174>
- RotaChat Swagger: <http://localhost:3000/api/docs>
- RotaTakip Swagger: <http://localhost:3100/api/docs>

Ayrıntılı kurulum ve test komutları için kök `README.md` ile
`docs/testing.md` kullanılmalıdır.

## Korunacak Ürün Kuralları

- İşler genel havuza düşmez; yönetici bir veya daha fazla uygun personelin kişisel
  aday listesine atar.
- Personel yalnız aday olduğu ve coğrafi/yetkinlik kapsamına uyan işi kabul eder;
  aynı anda en fazla bir aktif işi olur.
- Aktif ekipten herhangi biri ortak iş durumunu güncelleyebilir.
- İşte en fazla bir aktif araç bulunur. Araç personelin değil iş emrinin kaynağıdır
  ve yönetimin belirlediği uygun araçlar arasından seçilir.
- Temel İSG şartını her ekip üyesi sağlamalıdır. Ekip kapsamlı şartlarda en az bir
  uygun personel yeterlidir; araç zorunlu çok kişili işte tek ehliyetli üye yeterli
  olabilir.
- Personel zorunlu checklist ve kanıtları tamamlamadan bitirme onayı isteyemez.
  İşi yalnız yetkili yönetim kapatır.
- RotaChat iş grubu yönetim işi tamamlamadan arşivlenmez.
- Ödeme/hakediş ve harici AI mevcut ürün kapsamına dahil değildir.
