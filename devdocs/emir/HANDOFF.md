# Emir Setup Handoff

## Güncel Durum - 12 Ağustos 2026

- Repo: <https://github.com/Emoviro/rota-platform>
- Aktif geliştirme dalı: `emir/v0.2`
- Dalın son pushlanmış commit'i: `5136875 feat(rotatakip): add field operations toolkit`
- Sabit v0.1 dalı: `main` (`3161540`), etiket: `v0.1.1`
- `emir/v0.2` doğrudan `main`e merge edilmemelidir; kullanıcı onayı beklenmelidir.

Saha operasyon paketi `emir/v0.2` dalında tamamlandı ve origin'e pushlandı. Paket:

- personel yetkinlik ve sertifika kontrolü,
- işe giriş öncesi güvenlik kontrol kapısı,
- ortak kontrol listesi ve korumalı kanıt dosyaları,
- malzeme planı ve gerçekleşen kullanım,
- hasar, doküman, müşteri imzası ve teslim fotoğrafı,
- personel devir talebi ve yönetici onayı,
- iş bağımlılıkları, erteleme, gecikme ve escalation,
- iş şablonları, çevrimdışı yeni iş kuyruğu,
- CSV dışa aktarma ve yazdır/PDF çıktısı,
- kategori ve açıklama zorunlu iptal akışı

özelliklerini içerir. Müşteri onayı zorunlu bir iş, imza veya teslim fotoğrafı olmadan
yönetim tarafından kapatılamaz.

`20260811234500_field_operations_pack` ve önceki v0.2 migration'ları Docker
PostgreSQL'e uygulandı. 11 Ağustos kabul turunda 31 migration, `55 indeks / 27 FK`,
kalıcılık, Docker readiness ve gerçek endpoint smoke kontrolleri temizdi.

12 Ağustos'ta saha operasyon kurallarına otomatik regresyon testleri eklendi. Yeni
testler şunları kapsar:

- zorunlu güvenlik maddesi tamamlanmadan sahaya geçememe,
- müşteri kanıtı olmadan yönetim kapanışı yapamama,
- yetkinliğin normalize edilerek doğrulanması,
- eksik yetkinlikte personel devrinin reddedilmesi,
- uygun personele izlenebilir devir talebi,
- bağımlılıkların tekilleştirilmesi ve audit kaydı.

Doğrulama sonucu:

- RotaChat istemcisi: `3/3`
- RotaTakip API: `82/82` başarılı, veritabanı isteyen `6` test ayrı koşulda atlandı
- RotaTakip web: `29/29`
- RotaTakip production build: başarılı

Bu test değişiklikleri henüz commitlenmedi veya pushlanmadı. Çalışma ağacında yalnızca:

- `apps/rotatakip-api/src/work-orders/work-orders.service.spec.ts`
- `apps/rotatakip-api/src/work-orders/work-order-operations.service.spec.ts`
- `devdocs/emir/HANDOFF.md`

değişiklikleri bulunmalıdır.

## Next Work

1. Kullanıcı isterse bugünkü regresyon testlerini `emir/v0.2` dalında commit edip pushla.
2. Farklı yönetici/personel hesaplarıyla kısa manuel kabul turu yap: yetkinlik engeli,
   güvenlik kapısı, malzeme kullanımı, devir onayı ve müşteri kanıtlı kapanış.
3. Harici takvim, ücret/ödeme ve AI özelliklerini yeni ürün kararı olmadan ekleme.
4. Kullanıcı açıkça istemeden `main`e merge etme.

## Setup Değişiminde Codex'e Verilecek Mesaj

`SETUP` değerini `laptop` veya `desktop` olarak değiştir:

```text
SETUP: laptop
RotaPlatform reposunda origin'i fetch/prune et ve emir/v0.2 dalına geçip
ff-only pull yap. devdocs/emir/HANDOFF.md dosyasını tamamen; ardından
devdocs/PRODUCT_DECISIONS.md, devdocs/CURRENT_STATUS.md,
devdocs/V0.2_BACKLOG.md ve devdocs/BUILT_IN_DEMO_DATA.md dosyalarının
güncel bölümlerini oku. Git, Node/npm ve Docker durumunu doğrula; .env
değerlerini gösterme. Mevcut PostgreSQL verisini veya Docker volume'lerini
silme. ello:* uyumluluk anahtarlarını topluca yeniden adlandırma. Handoff'taki
Next Work bölümünden devam et.
```

## Yeni Makinede Başlangıç

Repo mevcutsa:

```powershell
git fetch origin --prune
git switch emir/v0.2
git pull --ff-only origin emir/v0.2
git status --short --branch
```

Temiz clone içinde yerel dal yoksa:

```powershell
git fetch origin --prune
git switch --track -c emir/v0.2 origin/emir/v0.2
git status --short --branch
```

Farklı yerel değişiklik görülürse kullanıcıya ait kabul edilmeli; otomatik olarak
silinmemeli veya geri alınmamalıdır.

## Çalıştırma

Gereksinimler: Node.js, `npm.cmd` ve Docker Desktop.

```powershell
npm.cmd run platform:start
npm.cmd run platform:check
```

Image'lar güncelse hızlı başlangıç:

```powershell
npm.cmd run platform:start:fast
```

Varsayılan adresler:

- RotaChat: <http://localhost:5173>
- RotaChat Swagger: <http://localhost:3000/api/docs>
- RotaTakip: <http://localhost:5174>
- RotaTakip Swagger: <http://localhost:3100/api/docs>

Geçici Cloudflare yayını:

```powershell
npm.cmd run platform:publish
npm.cmd run platform:publish:status
npm.cmd run platform:unpublish
```

## Korunacak Temel Kurallar

- İşler 1-20 personel isteyebilir; ekip dolmadan saha süreci başlamaz.
- Ekip lideri yoktur; aktif ekipten herhangi biri ortak iş durumunu güncelleyebilir.
- Personel yalnız kişisel aday listesindeki ve coğrafi kapsamındaki işi kabul eder.
- Personel aynı anda yalnız bir aktif işte çalışır.
- İşte en fazla bir aktif araç bulunur; araç personelin değil iş emrinin kaynağıdır.
- Bitirme bildiriminden sonra ekip yeni iş alabilir; işi yalnız yetkili yönetim kapatır.
- RotaChat iş grubu yönetim kapatmadan arşivlenmez.
- Vardiya, izin, bordro, ücret, hakediş ve ödeme platform kapsamı dışındadır.
- Mevcut PostgreSQL verileri, kimlikler ve migration geçmişi korunmalıdır.
- `ello:*` ve `@ello.com` uyumluluk anahtarları topluca yeniden adlandırılmamalıdır.

Ürün kararlarının tam kaynağı `devdocs/PRODUCT_DECISIONS.md`; ayrıntılı tarihçe
`devdocs/CURRENT_STATUS.md`; demo hesapları `devdocs/BUILT_IN_DEMO_DATA.md`; v0.2
öncelikleri `devdocs/V0.2_BACKLOG.md` dosyasındadır.
