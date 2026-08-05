# Rota Platform Güncel Geliştirme Durumu

Son güncelleme: 5 Ağustos 2026

## 1. Repo Bilgisi

- GitHub: <https://github.com/Emoviro/rota-platform>
- Görünürlük: Private
- Emir laptop yerel konumu:
  `C:\Users\emovi\OneDrive\Documents\GitHub\rota-platform`
- Ana dal: `main`
- Paylaşılan güncel dal: `main`
- Güncel çalışma dalı: `codex/emir-rotachat-maintenance`
- Güncel `main` merge commit'i: `e3c9f64` (PR #5)
- ellO v0.1 kaynak repo son commit'i: `c219bad`
- Yeni repodaki ellO baseline commit'i: `2f951e1`
- Rota Platform foundation commit'i: `6e750c3`
- Davet edilen ekip üyeleri: `glsimayy`, `aslihanaaydn`
- Her iki collaborator daveti de gönderildi; kabul durumları GitHub üzerinden
  takip edilmelidir.

## 2. Mevcut Ürünler

Rota Platform aynı repoda dört uygulamadan oluşur:

- `apps/rotatakip-api`: JWT, bölgesel rol, personel, araç ve iş emri akışlarını
  içeren NestJS API
- `apps/rotatakip-web`: RotaTakip API'ye bağlı React/Vite operasyon paneli
- `apps/rotachat-api`: ellO v0.1'den aktarılan NestJS sohbet API'si
- `apps/rotachat-web`: ellO v0.1'den aktarılan React sohbet arayüzü

RotaChat aktarımı mevcut endpoint sözleşmelerini, Prisma şemasını, migration
geçmişini, Socket.IO mesajlaşmayı, bot API'lerini, WebRTC sesli aramayı ve demo
verilerini bozmayacak şekilde yapılmıştır.

RotaChat artık grup ağırlıklı Rota Platform kullanımına hazırdır: normal
kullanıcılar grup açamaz; otomasyon gruplarının üyelik, rol ve yaşam döngüsü bot
API'sine aittir. Kısa ömürlü token kullanan read-only iframe görünümü ve
RotaTakip'in grup ayrıntısı/üye/mesaj/durum işlemlerinde kullanacağı bot
endpointleri tamamlanmıştır.

Global adminler bütün otomasyon gruplarına otomatik `manager` eklenir. Bu kural
grup oluşturma ve bot senkronizasyonuna ek olarak yeni admin oluşturulduğunda ve
API yeniden başladığında eski gruplara da uygulanır. Global adminler otomasyon
grubundan çıkarılamaz, rolleri düşürülemez ve gruptan ayrılamaz. Bu grupların
bildirimleri adminler için varsayılan sessizdir; `@username` etiketleri bildirim
üretmeye devam eder ve kullanıcının manuel tercihi retry sırasında korunur.

`glsimayy-rotatakip` dalındaki RotaTakip uygulaması PR #5 ile `main`e alındı.
Önceki küçük RotaTakip iskeleti; JWT auth, coğrafi rol kontrolü, personel, araç,
iş emri, audit akışları ve API'ye bağlı operasyon paneliyle değiştirildi. Ortak
`@rota/rotachat-client` paketi ile merkezi Prisma sahipliği korunmuştur.

Geçiş `e4a2908` commit'iyle `main` dalına fast-forward merge edilmiş ve GitHub'a
pushlanmıştır.

## 3. Tamamlanan RotaChat Geçişi

### Dizin ve workspace

- Eski `backend` klasörü Git geçmişiyle `apps/rotachat-api` altına taşındı.
- Eski `frontend` klasörü Git geçmişiyle `apps/rotachat-web` altına taşındı.
- Paket adları `rotachat-api` ve `rotachat-web` olarak güncellendi.
- Kök `dev:rotachat`, `build:rotachat` ve `test:rotachat` komutları yeni npm
  workspace'lerini kullanıyor.
- RotaTakip ve RotaChat web uygulamaları monorepo içinde ortak ve tutarlı React
  18 tip zincirini kullanıyor.

### Altyapı

- Docker Compose build context'leri ve servis bağlantıları yeni RotaChat
  dizinlerine geçirildi.
- Compose servis adları `rotachat-api` ve `rotachat-web` oldu.
- Compose uygulama adı `rotachat` olarak sabitlendi; Docker Desktop bütün
  RotaChat servislerini tek grup altında gösteriyor.
- Migration ve yerleşik kullanıcı bootstrap işleri aynı
  `rotachat-tools:local` image'ını farklı komutlarla kullanıyor.
- API, web ve Java webhook image'ları sırasıyla `rotachat-api:local`,
  `rotachat-web:local` ve `rotachat-java-webhook:local` adlarıyla build ediliyor.
- Varsayılan Compose ağı `rotachat_network` adıyla sabitlendi. Başka containerlar
  bu ağa katılarak RotaChat API'ye `http://rotachat-api:3000` üzerinden erişebilir.
- Nginx, Java webhook, Playwright ve geçici Cloudflare script yolları
  güncellendi.
- Backend ve frontend CI iş akışları RotaChat adı ve yeni çalışma dizinleriyle
  yenilendi.
- Teknik dokümanlardaki çalıştırılabilir eski `backend`/`frontend` yolları
  güncellendi.

Mevcut PostgreSQL verisini korumak için veritabanı ve
`chat-app-demo_postgres_data` volume adı değiştirilmedi. Volume Compose'a
`external` olarak bağlanır; containerlar ise `rotachat` uygulama grubu altında
yeniden oluşturulur.

### Marka ve uyumluluk

- Web arayüzü, sayfa başlığı, giriş ekranı ve çevirilerde görünen ürün adı
  RotaChat oldu.
- API health çıktısı `rotachat-api`, Swagger başlığı `RotaChat API` olarak
  güncellendi.
- Java webhook package kökü `com.rotaplatform.rotachat.webhook`, Maven artifact'ı
  ve uygulama adı `rotachat-java-webhook`, dahili property namespace'i ise
  `rotachat.*` olarak güncellendi.
- Otomasyon botunun görünen adı `RotaChat Automation Bot` oldu. Mevcut bot
  kaydı bulunduğunda kimliği ve mesaj geçmişi korunarak adı güncellenir.
- Mevcut demo kullanıcı e-postaları (`@ello.com`), otomasyon botu e-postası ve
  `ello:*` tarayıcı anahtarları veri/oturum uyumluluğu için bilerek korundu.
  Bunlar daha sonra ayrı ve kontrollü bir veri migration'ıyla değiştirilebilir.

## 4. Güncel Dizin Yapısı

```text
RotaPlatform/
  apps/
    rotatakip-api/
    rotatakip-web/
    rotachat-api/
    rotachat-web/
  java-webhook/
  packages/
    contracts/
    database/
    shared-config/
  infra/
  devdocs/
    emir/HANDOFF.md
  docs/
```

`packages/database` tek Prisma schema ve migration sahibidir. Mevcut RotaChat
şeması ile 16 migration SQL içeriği değiştirilmeden bu pakete taşınmıştır.

## 5. Çalıştırma

Repo kökünde bağımlılıkları kurup iki RotaChat uygulamasını açmak için:

```powershell
npm install
npm run dev:rotachat
```

PostgreSQL, migration, bootstrap, RotaChat API/web ve Java webhook servislerini
tek Docker uygulaması olarak açmak için gerçek secret'ları içeren ve Git'e
eklenmeyen kök `.env` hazırlandıktan sonra:

```powershell
docker volume create chat-app-demo_postgres_data
docker compose up -d --build
docker compose down
```

`docker volume create` mevcut volume varsa veriyi değiştirmez. `docker compose
down` external volume'u silmez; yine de veri komutlarında `-v` kullanılmamalıdır.

Adresler:

- RotaChat web: `http://127.0.0.1:5173`
- RotaChat API: `http://localhost:3000/api`
- RotaChat Swagger: `http://localhost:3000/api/docs`
- RotaChat health: `http://localhost:3000/api/health`
- RotaTakip web: `http://localhost:5174`
- RotaTakip API: `http://localhost:3100/api`

Bu desktop ortamında `localhost:5173` adresinin IPv6 tarafında başka bir süreç
dinlediği görüldü. Güncel RotaChat geliştirme sunucusuna kesin olarak ulaşmak
için `http://127.0.0.1:5173` kullanılmalıdır.

## 6. Son Doğrulama Sonuçları

RotaChat geçişinden sonra:

- RotaChat API production build: geçti
- RotaChat web production build: geçti
- RotaChat API typecheck ve test typecheck: geçti
- RotaChat API unit testleri: 14 suite, 64 test geçti
- RotaChat API E2E testleri: 1 suite, 17 test geçti
- RotaChat web testleri: 17 suite, 53 test geçti
- Java webhook: 20 test geçti; canlı health servisi `rotachat-java-webhook`
- Prisma generate ve schema validate: geçti
- Veritabanı audit: 55 indeks ve 27 foreign key geçti
- OpenAPI snapshot: canlı `RotaChat API v0.1.0` kaynağından 56 path, 70 operasyon
  ve 70 şemayla yenilendi
- Veri modeli: 13 model, 14 enum ve 27 ilişkiyle yeniden üretildi
- RotaTakip API/web build: geçti
- RotaTakip API testleri: 5 suite, 16 test geçti
- RotaChat entegrasyon istemcisi: 2 test geçti
- RotaTakip superadmin girişi ve operasyon paneli: tarayıcıda doğrulandı
- GitHub PR #5: 7/7 CI kontrolü geçti
- Docker Compose config doğrulaması: geçti
- Canlı API health: `success: true`, servis `rotachat-api`
- RotaChat giriş ekranı ve Türkçe görünen marka: tarayıcıda doğrulandı

5 Ağustos RotaChat İşler entegrasyonunda:

- Ana menüdeki Aramalar sekmesi İşler ile değiştirildi; sesli arama sohbet
  eylemlerinde korunuyor.
- İşler ekranında kabul bekleyen işler solda, seçili işin bölge/iline uyan müsait
  araçlar sağda gösteriliyor. Ayrı araç sekmesi eklenmedi.
- RotaChat API'ye kimlik doğrulamalı bir operasyon köprüsü eklendi. Köprü, kısa
  ömürlü JWT ile RotaTakip API'den iş/araç okuyor ve iş + araç kabulünü tek
  mantıksal işlem olarak iletiyor.
- Araç zorunlu işlerde araç seçimi hem arayüzde hem RotaTakip API'de doğrulanıyor.
  RotaChat yöneticileri salt-okunur, normal kullanıcılar personel olarak kabul
  işlemi yapabiliyor.
- Kaydedilen Mesajlar, arşivlenmiş sohbetlerdeki kayıtları arşiv etiketiyle
  göstermeye devam ediyor; sol menü profil baş harfleri ortalandı.
- Compose'a RotaTakip API servisi ve üretim Dockerfile'ı eklendi. RotaTakip'in iş
  ve araç depoları hâlâ bellek içidir; servis yeniden başlayınca bu kayıtlar
  sıfırlanır.
- RotaChat web birim testleri 17 suite/53 test, Playwright paketi 40/40 senaryo,
  RotaTakip API testleri 5 suite/16 test ve yeni RotaTakip API Docker image build'i
  geçti.

5 Ağustos RotaTakip içerik entegrasyonunda:

- Ürün sahipliği gereği RotaChat için güncel `main`, RotaTakip için
  `glsimayyeni` dalındaki içerik esas alındı.
- RotaTakip iş emri formundaki serbest konum alanı demo saha seçicisine
  dönüştürüldü.
- Daldaki MSSQL ve `Sites` servis iskeleti alındı. Kaynak koda yazılmış bağlantı
  bilgileri kaldırıldı; tüm MSSQL ayarları `apps/rotatakip-api/.env.example`
  içindeki ortam değişkenlerine taşındı ve bağımlılıklar yalnız RotaTakip API
  workspace'ine yerleştirildi.
- MSSQL/Sites iskeleti henüz Nest modülüne ve frontend saha seçicisine bağlı
  değildir. Merkezi PostgreSQL kararıyla ilişkisi netleştirilmeden aktif veri
  kaynağı olarak kabul edilmemelidir.
- RotaTakip API/web production build, 16/16 API testi, iki istemci sözleşme testi
  ve RotaChat production build geçti.

4 Ağustos laptop Docker geçişinde:

- Docker Engine `29.6.1` çalışır durumda doğrulandı ve yaklaşık `18.54 GB`
  kullanılmayan build cache temizlendi.
- RotaChat API, web, Java webhook ve ortak tools image'ları bu repodan başarıyla
  build edildi; Java image build'i içinde 20 test geçti.
- Geçiş öncesinde PostgreSQL custom-format yedeği alındı.
- Eski `chat-app-demo` containerları volume silinmeden kapatıldı ve yeni
  `rotachat` Compose uygulaması aynı volume üzerinde başlatıldı.
- Migration ve bootstrap containerları `Exited (0)`; PostgreSQL, API, Java
  webhook ve web servisleri healthy durumda doğrulandı.
- Web yanıtı `200`, sayfa başlığı `RotaChat`, API health servisi `rotachat-api`
  olarak doğrulandı.
- Geçiş öncesi ve sonrası veri sayıları aynı kaldı: 7 kullanıcı, 18 sohbet,
  67 mesaj ve 3 ek.
- Tam `docker compose down` / `up -d` döngüsünden sonra volume ve veri kalıcılığı
  yeniden doğrulandı.
- Ayrı bir geçici container `rotachat_network` üzerinden RotaChat API health
  endpoint'ine başarıyla ulaştı.
- Cutover ve yeniden başlatma doğrulamasından sonra kullanılmayan eski
  `chat-app-demo-*` ve `ello-java-webhook:0.1-test` image etiketleri kaldırıldı.
  Docker'da RotaChat için yalnızca API, web, Java webhook ve ortak tools
  image'ları tutuluyor.

RotaChat web toolchain'i Create React App/`react-scripts` yerine Vite 8 ve
Vitest 4'e taşındı. Typecheck, 52 birim testi, production build, 39 Playwright
E2E senaryosu ve nginx production Docker image build'i başarılıdır. Eski CRA
bağımlılık zinciri kaldırıldı.

5 Ağustos RotaChat kapsam audit'inde API typecheck/build, 60 unit ve 17 E2E;
web typecheck/build, 52 unit ve 39 Playwright E2E; canlı RotaChat istemci
sözleşmesi, production güvenlik, smoke ve mini load kontrolleri geçti. İzole
testler volumesüz geçici PostgreSQL üzerinde çalıştırılıp tamamen kaldırıldı;
mevcut veriye dokunulmadı. API Docker lockfile'ındaki etkilenmiş
`socket.io-parser 4.2.6`, `4.2.7`ye yükseltildi ve runtime production audit
sonucu `0 vulnerability` oldu. Canlı Compose API/web/Java servisleri de sağlıklı
olarak doğrulandı.

Aynı audit devamında Reactstrap Alert geçişleri sabitlendi ve tooltip katmanı
doğrudan `@popperjs/core` kullanan ortak bir bileşene taşındı. Playwright'taki
`Failed prop type` uyarısı `4`ten `0`a indi. Audit sırasında bulunan yönetici
sohbeti geçiş yarışı da giderildi: özel kanal kimliği yüklenirken gönderim alanı
kilitleniyor, böylece hızlı gönderilen mesaj artık ana gruba yönlenmiyor. Web
typecheck, 52 birim testi, production build ve 39 Playwright E2E yeniden geçti.

RotaChat route, layout, dashboard sekmeleri, admin paneli ve konuşma ayrıntıları
lazy yüklenecek şekilde bölündü. İlk yüklenen JS `1243.87 KB`den `440.08 KB`ye
indi; yaklaşık `%64.6` küçüldü. Dashboard giriş chunk'ı `608.81 KB`den
`35.98 KB`ye inerken konuşma ayrıntısı ayrı `376.29 KB` chunk oldu. 500 KB'yi
aşan JS chunk ve Vite build uyarısı kalmadı. Typecheck, 52 birim testi,
production build ve 39 Playwright E2E bu yapıyla tekrar geçti.

Kök production npm audit sonucu `0 critical`, `2 high`, `0 moderate`, `0 low`dur.
İki kayıt aynı React Router RSC-mode CSRF advisory'sinden gelir. RotaChat
BrowserRouter kullanır ve RSC mode kullanmaz. Yayımlanmış güvenli bir 7.x kesişimi
henüz yoktur: 7.12+ bu advisory'de, 7.17 ve öncesi ise ayrı open-redirect/XSS
advisory'sinde yer alır. Bu nedenle `react-router-dom` 7.18.2'ye exact pinlidir;
`npm audit fix --force` uygulanmamalı ve yamalı sürüm yayımlandığında pin
güncellenmelidir.

RotaChat tema çıktısında kullanılmayan Material Design Icons ve Remix Icon font
aileleri kaldırıldı; mevcut kullanımlar Boxicons karşılıklarına taşındı. Bootstrap
`5.3.2`den `5.3.8`e exact pin ile güncellendi. Global CSS `662.88 KB`den
`379.98 KB`ye, üretilen font dosyaları toplamı `2534.10 KB`den `572.49 KB`ye
indi. Eski EOT/TTF/SVG font formatları kaldırılırken modern tarayıcılar için
WOFF2/WOFF korundu. Typecheck, 52 birim testi, production build ve 39 Playwright
E2E senaryosu bu çıktıyla geçti. Bootstrap ve yerel tema zincirindeki eski Sass
`@import`/fonksiyon uyarıları devam ediyor; yalnızca susturulmadı ve ayrı bir
modül geçişi olarak izleniyor.

## 7. Henüz Yapılmayanlar

- Bölgesel rol, bölge, il, saha ve iş kodu tabloları
- RotaChat web adresinin `http://localhost:5173`, RotaTakip web adresinin
  `http://localhost:5174` olarak geliştirme, Docker ve dokümantasyon genelinde
  tek biçimde sabitlenmesi
- Kullanıcı onayı sonrasında mevcut geliştirme verilerinin kontrollü olarak
  temizlenmesi; korunması gereken sistem kayıtları belirlenerek geri dönüş
  yedeği alınması
- Merkezi Prisma şemasının RotaChat ve RotaTakip'in kalıcı ihtiyaçlarını birlikte
  karşılayacak biçimde ileri yönlü migrationlarla genişletilmesi
- Demo hesapların `superadmin`, `region_manager`, `province_manager`,
  `field_manager` ve `user` rollerini temsil edecek şekilde yeniden oluşturulması
- `field_manager` rolünün kesin yetki matrisinin ürün kararı olarak
  netleştirilmesi ve bütün roller için API + arayüz yetki testlerinin eklenmesi
- RotaTakip'in bellekte çalışan auth, personel, araç, iş emri ve audit
  depolarının PostgreSQL/Prisma repository'lerine taşınması
- Çok personelli iş emri ve kalıcı araç/konum/atama geçmişi
- RotaTakip'in gerçek iş emri olaylarının hazır `@rota/rotachat-client` paketine
  bağlanması
- RotaTakip iş detayında istemcinin ürettiği read-only RotaChat iframe URL'sinin
  gösterilmesi
- RotaChat'te Rota Platform için gereksiz özelliklerin ürün kararıyla azaltılması
- Eski Bootstrap SCSS `@import` zincirinin modern Sass modüllerine taşınması

## 8. Önerilen Sıradaki İş

Bir sonraki çalışma, kullanıcı ayrıca başlatma onayı verene kadar yalnızca plan
olarak bekletilir. Bu çalışmada önce veri yedeği ve migration/seed tasarımı
hazırlanacak; ardından ortak veritabanı şeması güncellenecek, geliştirme verileri
temizlenecek ve beş rolü temsil eden hesaplar oluşturulacaktır. Son aşamada
RotaChat `5173`, RotaTakip `5174` üzerinde birlikte çalıştırılıp rol bazlı erişim,
iş akışı ve RotaChat entegrasyonu uçtan uca doğrulanacaktır.

Bu bölüm platformun genel geliştirme planını gösterir. Emir'in mevcut çalışma
kapsamı yalnızca RotaChat'tir. RotaChat API, web, bot API, realtime iletişim,
embed, CI, Docker ve teknik borç çalışmaları önceliklidir. Güncel sıra için
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içindeki çalışma önceliği ile
`Next Work` listesi izlenir.

ellO -> RotaChat dönüşümü, tipli entegrasyon istemcisi, canlı API sözleşme testi
ve merkezi Prisma sahipliği `main`e alındı. `glsimayy-rotatakip` dalındaki JWT,
personel, araç, iş emri API'leri ve operasyon paneli PR #5 ile `main`e alındı.
Platform planında sıradaki RotaTakip işi bellek depolarını merkezi PostgreSQL
şemasına taşımak ve gerçek iş emri olaylarını `@rota/rotachat-client`
istemcisine bağlamaktır. Bu maddeler Emir'in RotaChat kapsamına dahil değildir;
ilgili ekip veya ayrı görev tarafından yürütülmelidir.

Laptop devam talimatları ve doğrulama komutları
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içinde tutulur.
