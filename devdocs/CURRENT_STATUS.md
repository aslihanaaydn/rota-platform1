# Rota Platform Güncel Geliştirme Durumu

Son güncelleme: 5 Ağustos 2026

## 1. Repo Bilgisi

- GitHub: <https://github.com/Emoviro/rota-platform>
- Görünürlük: Private
- Emir laptop yerel konumu:
  `C:\Users\emovi\OneDrive\Documents\GitHub\rota-platform`
- Ana dal: `main`
- Paylaşılan güncel dal: `main`
- Güncel çalışma dalı: `main`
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
- RotaChat API unit testleri: 13 suite, 60 test geçti
- RotaChat API E2E testleri: 1 suite, 17 test geçti
- RotaChat web testleri: 16 suite, 52 test geçti
- Java webhook: 20 test geçti; canlı health servisi `rotachat-java-webhook`
- Prisma generate ve schema validate: geçti
- Veritabanı audit: 55 indeks ve 27 foreign key geçti
- OpenAPI snapshot: canlı `RotaChat API v0.1.0` kaynağından 56 path, 70 operasyon
  ve 70 şemayla yenilendi
- Veri modeli: 13 model, 14 enum ve 27 ilişkiyle yeniden üretildi
- RotaTakip API/web build: geçti
- RotaTakip API testleri: 5 suite, 14 test geçti
- RotaChat entegrasyon istemcisi: 2 test geçti
- RotaTakip superadmin girişi ve operasyon paneli: tarayıcıda doğrulandı
- GitHub PR #5: 7/7 CI kontrolü geçti
- Docker Compose config doğrulaması: geçti
- Canlı API health: `success: true`, servis `rotachat-api`
- RotaChat giriş ekranı ve Türkçe görünen marka: tarayıcıda doğrulandı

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
Vitest 4'e taşındı. Typecheck, 52 birim testi, production build, 38 Playwright
E2E senaryosu ve nginx production Docker image build'i başarılıdır. Eski CRA
bağımlılık zinciri kaldırıldı.

Kök production npm audit sonucu `0 critical`, `2 high`, `0 moderate`, `0 low`dur.
İki kayıt aynı React Router RSC-mode CSRF advisory'sinden gelir. RotaChat
BrowserRouter kullanır ve RSC mode kullanmaz. Yayımlanmış güvenli bir 7.x kesişimi
henüz yoktur: 7.12+ bu advisory'de, 7.17 ve öncesi ise ayrı open-redirect/XSS
advisory'sinde yer alır. Bu nedenle `react-router-dom` 7.18.2'ye exact pinlidir;
`npm audit fix --force` uygulanmamalı ve yamalı sürüm yayımlandığında pin
güncellenmelidir.

## 7. Henüz Yapılmayanlar

- Bölgesel rol, bölge, il, saha ve iş kodu tabloları
- RotaTakip'in bellekte çalışan auth, personel, araç, iş emri ve audit
  depolarının PostgreSQL/Prisma repository'lerine taşınması
- Çok personelli iş emri ve kalıcı araç/konum/atama geçmişi
- RotaTakip'in gerçek iş emri olaylarının hazır `@rota/rotachat-client` paketine
  bağlanması
- RotaTakip iş detayında istemcinin ürettiği read-only RotaChat iframe URL'sinin
  gösterilmesi
- RotaChat'te Rota Platform için gereksiz özelliklerin ürün kararıyla azaltılması
- Eski Bootstrap SCSS `@import` zincirinin modern Sass modüllerine taşınması
- Büyük frontend JS/CSS bundle'ının route-level code splitting ile küçültülmesi

## 8. Önerilen Sıradaki İş

Bu bölüm platformun genel geliştirme planını gösterir. Emir'in mevcut önceliği
RotaTakip'in bellek depolarını merkezi PostgreSQL/Prisma katmanına taşımak ve
iş emri olaylarını RotaChat istemcisine bağlamaktır. Güncel sıra için
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içindeki çalışma önceliği ile
`Next Work` listesi izlenir.

ellO -> RotaChat dönüşümü, tipli entegrasyon istemcisi, canlı API sözleşme testi
ve merkezi Prisma sahipliği `main`e alındı. `glsimayy-rotatakip` dalındaki JWT,
personel, araç, iş emri API'leri ve operasyon paneli PR #5 ile `main`e alındı.
Sıradaki işlem RotaTakip'in bellek depolarını merkezi PostgreSQL şemasına taşımak
ve gerçek iş emri olaylarını `@rota/rotachat-client` istemcisine bağlamaktır.

Laptop devam talimatları ve doğrulama komutları
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içinde tutulur.
