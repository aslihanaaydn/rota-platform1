# Emir Setup Handoff

## Aktif v0.2 durumu - 11 Ağustos 2026

Saha operasyon paketi `emir/v0.2` dalında tamamlandı, doğrulandı ve origin'e
gönderilmek üzere kaydedildi.
Paket; yeterlilik/sertifika kontrolü, güvenlik checklist aşaması, malzeme kullanımı,
iş dosyaları/hasar/müşteri onayı, iş devri, bağımlılık, erteleme-gecikme, escalation,
iş şablonları, çevrimdışı yeni iş kuyruğu, CSV ve yazdır/PDF çıktısını içerir.
İptaller artık kategori ve açıklama ister. Müşteri onayı zorunlu iş, imza veya teslim
fotoğrafı yüklenmeden kapatılamaz.

`20260811234500_field_operations_pack` Docker PostgreSQL'e uygulandı. RotaTakip API
`76/76`, web `29/29`, API/web production buildleri, 31 migration ve `55 indeks / 27 FK`
audit temizdir. Docker servisleri sağlıklıdır; superadmin ile export, şablon ve
yeterlilik endpointleri smoke test edildi. RotaTakip `http://localhost:5174` adresinde
çalışmaktadır.

Opsiyonel AI, bildirim/escalation ve harici takvim entegrasyonları dışındaki kararlaştırılmış
v0.2 işleri çalışma ağacında tamamlandı: bitirme bildirimi sonrası sohbet üyeliği korunuyor,
mesaj menüsünden kaynak bağlantılı iş taslağı açılıyor, RotaTakip operasyon ajandası hazır,
iş önceliği kalıcı ve checklist maddeleri korumalı gerçek dosya kanıtı kabul ediyor.

`20260811233000_checklist_evidence_files` migration'ı Docker PostgreSQL'e uygulandı.
RotaTakip API `76/76`, web `29/29`, kalıcılık `6/6`, RotaChat API `89/89` ve web
`70/70` testleri geçti. Dört production build, Docker image buildleri,
`55 indeks / 27 FK` veritabanı denetimi ve platform readiness temizdir. Ajanda
1280 px ve 390 px görünümde taşmasız doğrulandı ve `emir/v0.2` geçmişine kaydedildi.

RotaChat slash komut katmanı çalışma ağacında geliştirilmektedir. Rol duyarlı komut
kataloğu, RotaTakip operasyon yürütücüsü, sohbet/arama/özet/bilgi komutları ve özel
sonuç paneli tamamlandı. Komutlar sohbet mesajı üretmez; RotaTakip son yetki kararını
mevcut rol ve coğrafi kapsam guard'larıyla verir. RotaChat API `89/89`, web `70/70`,
iki production build, Docker image/readiness, rol bazlı gerçek API smoke testi ve
masaüstü/390 px tarayıcı kontrolü temizdir ve bu dilim dal geçmişine kaydedildi.

Komut önerisine tıklama veya `Tab`, balondaki tam kullanım örneğini doldurur. Yeni
komut katmanının kullanıcı metinleri Türkçeleştirildi. RotaChat İşler ekranında kişisel
ve ekip ilerleme tekrarları kaldırıldı; ortak durum çubuğu ile son güncelleyen kişi ve
zamanı korunuyor. Bu düzenlemeler de `emir/v0.2` dalında kayıtlıdır.

`emir/v0.2` üzerindeki checklist dilimi `7e59411` commit'iyle kaydedildi. Sonraki
commit deadline/SLA sistemini uçtan uca; demo seed'i ise admin dışındaki her rolün
normal ve global `Süper` karşılığıyla birlikte ekler. Branch origin'in iki commit
ilerisindedir; slash komut ve ortak ilerleme arayüzü değişiklikleri ayrıca commitlenmemiştir.

Tamamlanan kontroller: RotaTakip API unit testleri `75/75`, production build,
gerçek PostgreSQL migration, 27/27 demo hesap testi ve tam platform readiness.

Sıradaki işler:

1. Personel ve yöneticiyle yeterlilik engeli, iş güvenliği kapısı, malzeme kullanımı,
   devir onayı ve müşteri kanıtlı kapanışı kısa manuel kabul turundan geçir.
2. Kullanıcı onayladığında saha operasyon paketini anlamlı tek commit halinde kaydet ve
   `emir/v0.2` dalına pushla; doğrudan `main`e merge etme.
3. Harici takvim ve AI ayrı ürün kararı olmadan eklenmesin.

Son güncelleme: 11 Ağustos 2026

Bu dosya setup değişiminde ilk okunacak kısa ve güncel kaynaktır. Tarihsel geliştirme
ayrıntıları `devdocs/CURRENT_STATUS.md` içinde tutulur; branch ve çalışma ağacı
durumunda bu dosyanın **Güncel Git Durumu** bölümü esas alınır.

## Hızlı Durum

- Repo: <https://github.com/Emoviro/rota-platform>
- Sabit v0.1 sürümü: `v0.1.1`
- Güncel `main`: `3161540`
- Aktif geliştirme dalı: `emir/v0.2`
- `main` Cloudflare DNS doğrulama yaması `emir/v0.2` dalına da alınmıştır.
- v0.2 temel operasyon modeli `5ab3956` commit'iyle pushlandı. Kontrol listesi
  `7e59411` commit'iyle; SLA ve global demo rollerinin devam dilimi ise son yerel
  commit'le kaydedildi. Güncel v0.2 commit zinciri origin'e gönderilmiştir.
- Beş yeni migration Docker PostgreSQL'e uygulandı. Demo seed 27 Rota hesabı,
  84 global adaylık, 3 saha kapsamlı yerel adaylık ve 56 uygun araç bağlantısı
  üretiyor. Admin zaten globaldir; diğer roller `normal` ve `Süper` çiftidir.
- Eski global `*.personel@rota.demo` UUID'leri `*.superpersonel@rota.demo` kimliğine
  taşınır; yeni `*.personel@rota.demo` hesapları saha kapsamlıdır. Seed bu dönüşümde
  kullanıcı ilişkilerini korur ve tekrar çalıştırılabilir.
- Local Docker stack çalışır durumdadır: RotaChat `5173`, RotaTakip `5174`.

Script Docker Engine kapalıysa Docker Desktop'ı başlatmayı dener, izlenen
`.env.docker.dev` ayarlarıyla stack'i kurar, local kontrolleri çalıştırır ve
RotaChat/RotaTakip için doğrulanmış iki geçici Cloudflare adresi üretir. Normal
Windows DNS'inde çözülemeyen bir Quick Tunnel otomatik silinip yeniden oluşturulur.
Linkleri paylaşmadan önce `npm.cmd run platform:publish:status`, kapatmak için
`npm.cmd run platform:unpublish` kullanılır. Yama doğrulama kaydı
[`../STABLE_RELEASE_V0.1.1.md`](../STABLE_RELEASE_V0.1.1.md) içindedir. Yeni özellik
çalışmaları `emir/v0.2` dalında devam eder.

## Setup Değişiminde Codex'e Verilecek Mesaj

`SETUP` değerini yeni makineye göre `laptop` veya `desktop` yaz:

```text
SETUP: laptop
RotaPlatform reposunda origin'i fetch/prune et ve emir/v0.2 dalına geçip
ff-only pull yap. devdocs/emir/HANDOFF.md dosyasını tamamen; ardından
devdocs/PRODUCT_DECISIONS.md, devdocs/CURRENT_STATUS.md ve
devdocs/BUILT_IN_DEMO_DATA.md dosyalarının güncel bölümlerini oku.
Git, Node/npm ve Docker durumunu doğrula; .env değerlerini gösterme.
Mevcut PostgreSQL verisini veya Docker volume'lerini silme. ello:* uyumluluk
anahtarlarını topluca yeniden adlandırma. Handoff'taki Next Work bölümünden devam et.
```

## Yeni Makinede Git Başlangıcı

Repo mevcutsa:

```powershell
git fetch origin --prune
git switch emir/v0.2
git pull --ff-only origin emir/v0.2
git status --short --branch
```

Temiz clone içinde yerel `emir/v0.2` henüz yoksa:

```powershell
git fetch origin --prune
git switch --track -c emir/v0.2 origin/emir/v0.2
git status --short --branch
```

Beklenen durum:

```text
## emir/v0.2...origin/emir/v0.2
```

İlk kontrolde farklı yerel değişiklikler görülürse bunlar kullanıcıya ait kabul
edilmeli; silinmemeli veya geri alınmamalıdır.

## Güncel Git Durumu

10 Ağustos 2026 setup kapanışında GitHub branch'leri:

- `main`: sabit v0.1.1
- `emir/v0.2`: aktif ve pushlanmış geliştirme dalı
- `glsimayyeni`: `main`de olmayan iki eski commit taşır; boş olmadığı için
  otomatik silinmedi. İncelenmeden merge edilmemeli veya silinmemelidir.

`main`e tamamen dahil olmuş dokuz eski `codex/*`, `emir/ui-theme-refinement` ve
`glsimayy-rotatakip` remote branch'i temizlendi. Yerelde yalnızca `main` ve
`emir/v0.2` bırakıldı.

Sabit etiketler:

- `v0.1.0`: ilk tam sabit teslim
- `v0.1.1`: temiz pull/clone yayın kurulum yaması

`v0.1.0` etiketi değiştirilmedi. Yeni özellikler `main` üzerinde değil,
`emir/v0.2` üzerinde geliştirilmelidir.

## Çalıştırma

Gereksinimler:

- Node.js ve `npm.cmd`
- Docker Desktop

Host makinede `npm install` veya `cloudflared` kurulumu gerekmez. Tam platformu
yerelde build edip başlatmak için:

```powershell
npm.cmd run platform:start
```

Image'lar güncelse hızlı başlangıç:

```powershell
npm.cmd run platform:start:fast
```

Local platform kontrolü:

```powershell
npm.cmd run platform:check
```

Local platformu başlatıp iki Cloudflare Quick Tunnel ile geçici yayınlamak için:

```powershell
npm.cmd run platform:publish
```

Yayın scripti Windows'ta Docker Engine kapalıysa Docker Desktop'ı başlatmayı dener,
izlenen `.env.docker.dev` dosyasını kullanır ve public RotaChat/RotaTakip adreslerini
gerçek HTTP/Socket.IO kontrollerinden sonra gösterir.

Yalnızca public tünelleri kapatıp local servisleri açık bırakmak için:

```powershell
npm.cmd run platform:unpublish
```

Tünelleri ve local stack'i birlikte kapatmak için:

```powershell
npm.cmd run platform:stop
```

Varsayılan local adresler:

- RotaChat: <http://localhost:5173>
- RotaChat API: <http://localhost:3000>
- RotaChat Swagger: <http://localhost:3000/api/docs>
- RotaTakip: <http://localhost:5174>
- RotaTakip API: <http://localhost:3100>
- RotaTakip Swagger: <http://localhost:3100/api/docs>

Built-in kullanıcılar, roller, araçlar, sahalar ve iş emirleri
`devdocs/BUILT_IN_DEMO_DATA.md` içinde belgelenmiştir. Şifre veya environment
değerleri bu handoff'a tekrar yazılmamalıdır.

## v0.1.1 Doğrulaması

`v0.1.1` için şu senaryo gerçekten çalıştırıldı:

- Ayrı ve temiz Git worktree oluşturuldu.
- Kök `node_modules` yoktu.
- Kök `.env` yoktu.
- İzlenen `.env.docker.dev` mevcuttu.
- `npm.cmd run platform:publish` ek hazırlık olmadan çalıştı.
- RotaChat frontend/API/Socket.IO kontrolleri geçti.
- RotaTakip frontend/API kontrolleri geçti.
- İki public Cloudflare tüneli doğrulandı.
- `npm.cmd run platform:unpublish` tünelleri kaldırdı ve local servisleri sağlıklı
  bıraktı.

Ayrıntılı kayıtlar:

- `devdocs/STABLE_RELEASE_V0.1.md`
- `devdocs/STABLE_RELEASE_V0.1.1.md`

## Güncel Mimari

Monorepo dört ana uygulama ve ortak paketlerden oluşur:

```text
apps/
  rotachat-api/       # NestJS sohbet ve operasyon köprüsü, port 3000
  rotachat-web/       # React/Vite sohbet arayüzü, port 5173
  rotatakip-api/      # NestJS iş/personel/araç/saha API'si, port 3100
  rotatakip-web/      # React/Vite operasyon arayüzü, port 5174
packages/
  contracts/          # Ortak TypeScript sözleşmeleri
  database/           # Tek Prisma schema ve migration sahibi
  rotachat-client/    # RotaTakip -> RotaChat istemcisi
```

- RotaChat ve RotaTakip aynı PostgreSQL veritabanı ve merkezi Prisma modelini
  kullanır.
- RotaTakip'in ayrı backendi vardır: `apps/rotatakip-api`.
- İş yaşam döngüsü transactional outbox üzerinden RotaChat grup yaşam döngüsüne
  bağlanır.
- RotaTakip iş detayındaki sohbet, kısa ömürlü embed token ile read-only RotaChat
  iframe'i açar.
- RotaChat kendi sohbet akışında Socket.IO kullanır. İş havuzu ve bazı operasyon
  ekranlarında kontrollü polling davranışı da vardır.
- Docker Compose PostgreSQL, iki API, iki web uygulaması ve Java webhook servisini
  birlikte çalıştırır.

## Korunacak Ürün Kuralları

Kesin kararların tam kaynağı `devdocs/PRODUCT_DECISIONS.md` dosyasıdır. Özet:

- İş grupları yalnızca RotaTakip/bot otomasyonu tarafından açılır; kullanıcılar ve
  superadminler manuel grup oluşturamaz.
- Superadmin bütün iş gruplarını görebilir ve mesaj gönderebilir.
- İş 1-20 personel isteyebilir. Personel aynı anda tek aktif işte çalışır;
  eksik ekip `staffing` durumunda bekler ve süreç ekip dolmadan ilerlemez.
- Ekip lideri yoktur; işi kabul eden personellerden herhangi biri işin tek ortak
  ilerleme durumunu güncelleyebilir.
- Yetkili yönetici iş için aday araçları belirler; personel bu listeden en fazla
  bir araç seçer. Araçsız iş desteklenir.
- Personel sabit mesaili veya vardiyalı değildir. Yönetici işi birden fazla coğrafi
  uygun personelin kişisel aday listesine yollar; personel yalnız kendi listesinden
  kabul eder. Platform yol ve saha sürelerini operasyonel amaçla kaydeder.
- Vardiya, izin, klasik fazla mesai, ücret, hakediş ve ödeme kapsam dışıdır. Öncelik listesi
  `devdocs/V0.2_BACKLOG.md` içindedir.
- Personel kendisine aday gösterilen işi kabul eder. Ekipten herhangi biri bitirme
  onayı isteyince bütün ekip yeni iş kabul edebilir; yetkili yönetici işi kapatır.
- Araç personelin zimmeti değildir; aktif iş emrine bağlıdır ve işte en fazla bir
  aktif araç bulunur. Seçen personel yalnız audit kaydıdır.
- Ortak saha süresi işin `on_site` ile `completed_pending_approval` zamanları
  arasında saniye olarak kaydedilir; para hesabı üretilmez.
- Eski personel iş grubunda kalabilir; güncel tamamlama hesabına dahil edilmez.
- İş kapatıldığında RotaChat grubu arşivlenir ve arşiv geçmişi korunur.
- Mevcut PostgreSQL verileri, kullanıcı kimlikleri ve migration geçmişi korunmalıdır.
- `ello:*`, `@ello.com` ve benzeri geriye uyumluluk anahtarları kontrollü migration
  kararı olmadan topluca değiştirilmemelidir.

## Bilinen Teknik Borç

- RotaChat'in eski Bootstrap/Sass zinciri production build'i geçirir fakat Dart Sass
  `@import` ve eski global fonksiyon deprecation uyarıları üretir.
- Cloudflare Quick Tunnel adresleri geçicidir ve her yayında değişir.
- Gerçek production dağıtımında kalıcı domain, TLS, secret yönetimi ve gerekirse TURN
  altyapısı ayrıca tasarlanmalıdır.
- `glsimayyeni` branch'indeki iki eski commit güncel mimariyle karşılaştırılmadan
  silinmemeli veya merge edilmemelidir.

## Next Work

Ortak çok personelli iş modeli, kontrol listesi ve deadline/SLA temel dilimi gerçek
PostgreSQL/Docker üzerinde doğrulandı. Sıradaki tur:

1. Farklı yönetici/personel hesaplarıyla planlı iş ve SLA filtre kabul testini yap.
2. Yaklaşan/ihlal olan işler için bildirim ve escalation genişlemesini değerlendir.
3. Kullanıcı onayıyla `emir/v0.2` dalında commit/push yap. Doğrudan `main`e merge etme.

Uygulanan migration:
`packages/database/prisma/migrations/20260810150000_add_multi_person_work_orders`.
Araç-sahipliği ve süre migration'ı:
`packages/database/prisma/migrations/20260811143000_work_vehicle_and_billable_time`.
Eski assignment uyumluluk alanlarını sağlayan ilerleme migration'ı:
`packages/database/prisma/migrations/20260811100000_add_assignment_progress`.
Yeni RotaTakip endpoint'i `POST /api/work-orders/:id/withdraw`, RotaChat köprüsü
`POST /api/operations/work-orders/:workOrderId/withdraw` yoludur. Kalıcı test
`npm.cmd run test:rotatakip:persistence` ile `6/6` geçti.

Kontrol listesi migration'ı:
`packages/database/prisma/migrations/20260811213000_work_order_checklists`.

Deadline/SLA migration'ı:
`packages/database/prisma/migrations/20260811223000_work_order_sla`.
