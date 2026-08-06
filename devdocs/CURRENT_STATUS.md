# Rota Platform Güncel Geliştirme Durumu

Son güncelleme: 6 Ağustos 2026

## 1. Repo Bilgisi

- GitHub: <https://github.com/Emoviro/rota-platform>
- Görünürlük: Private
- Emir laptop yerel konumu:
  `C:\Users\emovi\OneDrive\Documents\GitHub\rota-platform`
- Ana dal: `main`
- Paylaşılan güncel dal: `main`
- Güncel çalışma dalı: `codex/mvp-completion`
- Dal tabanı: `main` commit `8073813`; tam entegrasyon PR #17 ile merge edildi.
  Bu dal rol bazlı web izinleri ve araç bırakma audit dilimini içerir.
- Full-stack doğrulama merge commit'i: `a45a6c2`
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

### 6 Ağustos tam platform bağlantısı

`codex/rotachat-integration-validation` dalında iki uygulama aynı PostgreSQL
kayıtları üzerinden uçtan uca bağlandı:

- RotaChat `GET /api/operations/context` ile oturum kullanıcısını ortak
  kullanıcı/personel profiline, RotaTakip rolüne ve coğrafi kapsamına eşler.
  Personel gerçek iş/araç havuzundan kabul yapar; yöneticiler salt-okunurdur.
- RotaTakip iş akışı `accepted -> en_route -> on_site ->
  completed_pending_approval -> completed` olarak kalıcı çalışır. Personel işi
  kapatamaz; kapatan yönetici aktif RotaChat grup katılımcısı olmak zorundadır.
- İş düzenleme yalnız oluşturan veya daha üst roldedir ve kabul edilmiş işte
  yeniden onay üretir. Manuel manager atama endpoint'i kaldırıldı.
- Araç iş durduğunda/kapandığında personelde kalır; sonraki işte yeniden
  kullanılabilir ve yalnız açık bırakma işlemiyle serbest kalır.
- Eski, bağlı olmayan MSSQL `DatabaseService` kaldırıldı. Saha listesi ve
  superadmin create/update işlemleri ortak Prisma `RotaSite/Province/Region`
  kayıtlarını kullanır. Personel ve araç listeleri de gerçek profile/saha
  verisidir.
- RotaTakip web iş detayı, açıklama, konum, araç, personel, düzenleme ve ters
  kronolojik audit geçmişini gösterir. Yetkili kullanıcılar personel, araç ve
  saha kayıtlarını gerçek API formlarından oluşturabilir.
- Mobil personel kartı taşması ve RotaChat mobil iş kabul butonu kontrastı
  düzeltildi. RotaTakip masaüstü iş detayı/audit ile iki uygulamanın İşler
  ekranları gerçek tarayıcıda kontrol edildi.
- `docker:dev:shared` her makinede repodaki açık geliştirme env'ini ve ortak dev
  volume'u seçer. `test:rotatakip:persistence`, çalışan API'yi kontrollü
  durdurup testi çalıştırır, geçici fixture'ları temizler ve servisi geri açar.

Son doğrulama: RotaChat lifecycle `9/9`, RotaTakip istemci `3` + API `49`,
RotaChat API `75` + web `53`, gerçek PostgreSQL persistence `4/4`; iki ürünün
production build'i ve Prisma schema doğrulaması geçti. Compose içindeki iki web,
iki API, PostgreSQL ve Java webhook servisleri sağlıklıdır.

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
- CI workflow'ları feature branch push'u ile PR açılışında aynı testi iki kez
  çalıştırmayacak şekilde düzenlendi. Push kontrolleri yalnız `main`, PR
  kontrolleri yalnız `main` hedefi için çalışır; aynı PR/ref'in eski koşusu
  `concurrency` ile iptal edilir. Resmi action runtime'ları
  `actions/checkout@v6`, `actions/setup-node@v6` ve `actions/setup-java@v5`
  sürümlerine yükseltilerek Node 24 uyumluluğu sağlandı.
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
şeması ile migration zinciri bu pakette tutulur. RotaTakip persistence ve
RotaChat outbox, araç saha kapsamı ve genişletilmiş entegrasyon olaylarıyla zincir 20 migration'a
ulaşmıştır.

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
- RotaChat API unit testleri: 15 suite, 70 test geçti
- RotaChat API E2E testleri: 1 suite, 17 test geçti
- RotaChat web testleri: 17 suite, 53 test geçti
- Java webhook: 20 test geçti; canlı health servisi `rotachat-java-webhook`
- Prisma generate ve schema validate: geçti
- Veritabanı audit: 55 indeks ve 27 foreign key geçti
- OpenAPI snapshot: canlı `RotaChat API v0.1.0` kaynağından 56 path, 70 operasyon
  ve 70 şemayla yenilendi
- Veri modeli: 13 model, 14 enum ve 27 ilişkiyle yeniden üretildi
- RotaTakip API/web build: geçti
- RotaTakip API testleri: 6 suite, 20 test geçti (3 gerçek PostgreSQL testi)
- RotaChat entegrasyon istemcisi: 2 birim testi ve gerçek API'ye karşı 1 tam
  iş emri sohbet yaşam döngüsü testi geçti
- RotaTakip superadmin girişi ve operasyon paneli: tarayıcıda doğrulandı
- GitHub PR #5: 7/7 CI kontrolü geçti
- Docker Compose config doğrulaması: geçti
- Canlı API health: `success: true`, servis `rotachat-api`
- RotaChat giriş ekranı ve Türkçe görünen marka: tarayıcıda doğrulandı

5 Ağustos platform persistence çalışmasında:

- RotaTakip auth, personel, araç, iş emri, assignment, decline ve audit kayıtları
  merkezi PostgreSQL/Prisma şemasına taşındı. `DATABASE_URL` yoksa yalnız unit
  testler için bellek modu korunur; Docker/runtime kalıcı veritabanını kullanır.
- Coğrafi bölge, il ve saha tabloları; araç ve iş atama geçmişleri ile aktif
  personel/araç yarışlarını engelleyen partial unique indexler eklendi.
- Beş hedef rolü, bir demo sahayı, iki aracı ve bir bekleyen işi idempotent
  oluşturan `npm run database:seed:demo` komutu eklendi. Production ortamında
  ayrıca `ALLOW_DEMO_SEED=true` verilmeden çalışmaz.
- RotaChat `superadmin` rolünü global admin, diğer operasyon yöneticilerini
  normal sohbet kullanıcısı olarak yorumlar. İş claim yetkisi token rolünden
  değil kalıcı `users.role = user` kaydından doğrulanır.
- İş oluşturma, claim ve durum olayları transactional outbox'a yazılır. Worker
  RotaChat grubunu açar, personeli ekler, idempotent bot mesajlarını yollar ve
  tamamlanan/iptal edilen iş grubunu arşivler; geçici hatalar retry edilir.
- `GET /api/work-orders/:id/chat/embed` ilgili kullanıcı için kısa ömürlü,
  read-only RotaChat iframe URL'si üretir.
- RotaTakip genel bakış, aktif işler ve arşiv ekranları bu URL'yi salt okunur iş
  sohbeti penceresinde açar. Ayrı RotaChat girişi gerekmez; yükleme, grup
  hazırlanıyor, yetki hatası, yenileme ve responsive pencere durumları vardır.
- Gerçek Compose ortamında arşivlenmiş işin 9 mesajlık sohbet geçmişi iframe
  içinde masaüstü ve mobil görünümde doğrulandı.
- Superadmin için outbox durum sayaçları, filtrelenebilir event geçmişi ve
  yalnız başarısız eventlerde görünen manuel retry işlemi RotaTakip yönetim
  ekranına eklendi. Personel endpoint'ten `403`; başarısız dışındaki retry
  isteği `409` alır.
- Canlı Compose verisindeki 11 eventin tamamı `completed` olarak görüntülendi;
  başarısız, kuyrukta ve işleniyor sayaçları sıfırdı.
- RotaTakip web production Docker/Nginx servisi Compose'a eklendi. RotaChat
  `5173`, RotaTakip `5174` portunda birlikte çalışır.
- Geçici PostgreSQL'de 18 migration sıfırdan deploy edildi; seed iki kez
  çalıştırıldı, custom dump ayrı recovery veritabanına restore edildi ve API
  container restartından sonra iş/araç claim kaydı korundu.
- RotaTakip API imajı temiz Docker build context'inde merkezi contracts ve
  RotaChat client workspace'lerini de derleyecek şekilde doğrulandı. İmaj gerçek
  PostgreSQL bağlantısıyla açıldı ve `/api/health` başarılı döndü.
- Beş rolün hiyerarşi ve HTTP endpoint matrisi otomatik testlerle sabitlendi.
  Personel ve araç liste/detay uçları artık çağıran kullanıcının bölge/il
  kapsamını uygular; personel başka kullanıcının aracını bırakamaz ve iş claim
  sırasında kapsam dışı araç seçilemez.
- `field_manager` JWT içindeki tek `siteId` kapsamında iş, araç ve personeli
  okuyabilir. İş durumu, personel uygunluğu ve araç bırakma dahil yazma yolları
  `403` döndürür; claim, yeniden onay ve iş düzenleme servis katmanında da
  engellenir. Saha ataması zorunludur ve personelin bölge/il kapsamıyla
  doğrulanır. İlgili saha işinin RotaChat grubuna manager eklenir.
- Araçlara nullable `siteId` ilişkisi ileri yönlü 19. migration ile eklendi.
  Eski saha atanmamış araçlar üst roller için çalışmaya devam eder.
- Bölge sorumlusu iş açtığında ilgili il sorumlusu da RotaChat grubuna manager
  eklenir. İl sorumlusunun açtığı işte bölge sorumlusu otomatik eklenmez;
  superadmin global manager senkronizasyonu korunur.
- Bu üyelikler ana veriden bağımsız geçici PostgreSQL ve iki API containerında
  gerçek bot/outbox akışıyla doğrulandı; geçici ortam test sonunda kaldırıldı.
- RotaTakip API birim testleri 7 suite/42 test, HTTP E2E testleri 1 suite/32 test
  ve RotaTakip production build'i geçti. Desktop veritabanında beş demo rolün
  tamamı bulunmadığı için veri değiştiren seed uygulanmadı.

5 Ağustos RotaChat İşler entegrasyonunda:

Bu alt bölüm persistence geçişinden önceki ara aşamanın tarihsel kaydıdır.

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
- Compose'a RotaTakip API servisi ve üretim Dockerfile'ı eklendi. Bu ara aşamada
  iş ve araç depoları bellek içindeydi; sonraki persistence çalışmasıyla merkezi
  PostgreSQL'e taşındı.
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

6 Ağustos'ta güvenli Sass modernizasyon dilimi uygulandı. Bağımsız ikon zinciri
`@use` modüllerine, projeye ait `mix`, `quote` ve `darken` çağrıları resmi Sass
modüllerine taşındı. Eski/yeni expanded CSS çıktıları seçici ve değer düzeyinde
eşdeğer doğrulandı; production CSS boyutu değişmedi. Tam giriş zincirini `@use`
yapmak Bootstrap 5.3'ün aşağı yönlü `.small` benzeri `@extend` davranışını
değiştirdiği için uygulanmadı. Kalan uyarılar susturulmadı; Bootstrap'ın modül
uyumlu sürümü veya kontrollü tema ayrıştırması bekleniyor. Typecheck, 17 suite/53
unit test, production build ve 40/40 Playwright senaryosu geçti.

## 7. Son Entegrasyon ve Açık İşler

6 Ağustos'ta geliştirme ortamı tek komutluk Docker akışına alındı. Commitlenen
`.env.docker.dev` yalnızca sahte geliştirme secret'ları içerir; makinede kök
`.env` varsa mevcut volume parolasıyla uyumluluk için o tercih edilir.
`npm.cmd run docker:dev` volume oluşturma, build, migration, bootstrap, demo seed
ve health bekleme işlemlerini birlikte yürütür. Paylaşılan dev akışı
`rota-platform-dev-postgres-data`, eski `.env` akışı varsayılan
`chat-app-demo_postgres_data` volume'unu kullanır. Veri otomatik temizlenmez.

Demo seed, Emir, Gülsima ve Aslı için `superadmin`, `region_manager`,
`province_manager`, `field_manager` ve `user` rollerinin tamamını kapsayan 15
hesap oluşturacak şekilde genişletildi. Hesaplar, personel profilleri, demo saha,
iki araç ve bekleyen iş upsert ile tekrar çalıştırılabilir. Gerçek Docker
doğrulamasında seed iki kez çalıştırıldı; hesap sayısı 15 kaldı. RotaChat API,
RotaTakip API ve iki web uygulaması health/HTTP 200 kontrolünden geçti.

Kişi 1 entegrasyon doğrulamasında `npm.cmd run test:rotachat-lifecycle` komutu
eklendi. Script gerçek Docker servisleri üzerinde benzersiz bir iş oluşturur ve
create, bot grubu/embed, araçlı claim, düzenleme, zorunlu yeniden onay, personel
durum geçişleri, yönetici tamamlaması, sekiz sıralı outbox olayı, RotaChat
manager/member rolleri, sistem mesajları ve arşivli embed sonucunu birlikte
doğrular. İlk canlı koşu, tamamlanan veya iptal edilen işte araç atamasının açık
kaldığını buldu. PostgreSQL ve in-memory yolları araç atamasını kapatıp aracı
yeniden `available` yapacak şekilde düzeltildi. Sonuç: canlı lifecycle `8/8`,
RotaTakip API `47` unit test, istemci `3` test ve gerçek PostgreSQL persistence
`3/3` geçti.

Outbox hata/retry testi ilk mesaj teslimatında bağlantı kaybını simüle eder;
eventin `failed` olması, manuel retry ile `completed` durumuna gelmesi ve iki
denemede de aynı event UUID/client message kimliğinin kullanılması doğrulandı.
Embed güvenlik testleri aktif katılımcıya token verildiğini, arşivli otomasyon
grubunun `readOnly` kaldığını ve gruptan çıkarılan kullanıcının mevcut tokenının
mesajlar okunmadan reddedildiğini kilitler. Güncel tam sonuç RotaChat API `73`,
RotaChat web `53`, RotaTakip API `47` ve istemci `3` testtir.

Tarayıcı doğrulamasında RotaTakip arşivi, arşivlenmiş RotaChat iframe'i,
`Salt okunur` durumu, katılımcılar ve sekiz entegrasyon mesajı doğru görüntülendi.
RotaTakip web sahibi için iki sunum düzeltmesi bırakıldı: genel iş tablosundaki
`completed` kayıtlar yanlışlıkla `Ara verildi` etiketiyle eşleniyor ve arşiv
kartında personel adı yerine profil UUID'si gösteriliyor. API ve PostgreSQL
durumları doğrudur; bu iki bulgu `apps/rotatakip-web` kapsamındadır.

6 Ağustos'ta RotaChat bot API'ye `PUT /api/bot/groups/sync` eklendi. Endpoint
kalıcı `externalRef` üzerinden grubu oluşturur veya ad, politika, durum, aktif
katılımcı ve manager rollerini istenen son duruma getirir. Bot ve global adminler
korunur; aynı `externalRef` işlemleri uygulama içinde sıraya alınır. Tipli
istemcide `syncGroup` ve RotaTakip'e özel `syncWorkOrderGroup` bulunur. Typecheck,
70 API unit testi, 18 HTTP E2E testi ve 3 istemci testi geçti. Bu altyapı PR #15
ile `main`e alınmıştır.

RotaTakip bağlantısı desired-state endpoint'ine taşındı. Create, claim, iş
düzenleme, yeniden onay ve bütün durum olayları kalıcı
outbox kapsamındadır. Geçmiş personel atamaları sohbet üyeliğinde korunur;
managerlar güncel il/saha kapsamından üretilir; tamamlanma mesajı arşivden önce
gönderilir. Aynı işe ait olaylar önceki tamamlanmadan ilerlemez. 20 migration
boş geçici PostgreSQL'e uygulandı; 44 unit test, 3 persistence testi, API/web
build ve gerçek RotaChat API istemci yaşam döngüsü geçti.

Bu çalışma PR #16 ile `main`e alındı; merge commit'i `02d88ce`dir. Event UUID'si
mesaj idempotency anahtarıdır, aynı işin outbox eventleri kesin sırayla işlenir ve
arşivlenmiş gruplar gecikmiş eventlerle yeniden açılamaz. RotaChat grup kimliği
RotaTakip iş kaydına geri yazılır. Merge sonrası RotaTakip, RotaChat API,
RotaChat Web ve Secret Scan GitHub kontrollerinin tamamı geçti.

- `field_manager` için ileride çoklu saha atama modelinin gerekip gerekmediği
- Çok personelli iş emri kabul/tamamlama modelinin ürün kararıyla tasarlanması
- Çok personelli iş emri ve gerçek GPS tracker/konum sağlayıcısı entegrasyonu
- Bootstrap tema zincirinin modül uyumlu upstream sürüme geçirilmesi veya özel
  tema katmanının kontrollü biçimde ayrıştırılması

## 8. Önerilen Sıradaki İş

Merkezi persistence, rol seed'i, `5173`/`5174` Docker düzeni ve transactional
RotaChat outbox tamamlandı. Güncel migration zinciri araç bırakma audit alanlarıyla
21'e ulaştı. Full-stack iş emri yaşam döngüsü doğrulandı. Desktop veritabanı 21.
migration öncesinde repo dışına yedeklendi ve mevcut veri korunarak güncellendi.

Tam yaşam döngüsünün API, persistence ve altı servisli Docker tarafı otomatik
`9/9` smoke testiyle doğrulandı. Sıradaki ürün dilimi çok personelli iş modelidir;
gerçek GPS/tracker entegrasyonu sağlayıcı sözleşmesi belli olana kadar bekler.

6 Ağustos MVP tamamlama diliminde RotaTakip web için beş rollü capability matrisi
ve 7 birim testi eklendi. Yetkilinin aracı zorla bırakması gerekçe ister; bırakan
kullanıcı/rol ve gerekçe araç atama geçmişinde saklanır ve kapsam denetimli geçmiş
endpoint'inden okunur. Personelin kendi aracını bırakma davranışı değişmedi. Demo
seed mevcut kullanıcı parola hash'lerini update sırasında değiştirmeyecek biçimde
idempotent hale getirildi. Son doğrulama RotaTakip istemci `3`, API `50`, web `7`,
HTTP E2E `34`, persistence `4/4`; RotaChat API `75`, web `53`; production buildler,
Prisma kontrolleri, temiz PostgreSQL'de 21 migration ve canlı lifecycle `9/9`dur.

Canlı testte iki entegrasyon kusuru bulundu ve PR #7 ile `main`e alındı: il
upsert'i normalize `(regionId, code)` anahtarını kullanır;
RotaChat grubu işi açan yetkiliyi ilk manager/participant olarak yollar. Personel
artık doğrudan `completed` veya `cancelled` yapamaz; `completed_pending_approval`
sonrasında yetkili kapatır. Canlı sonuç: `6/6` outbox tamamlandı, sohbet `9`
mesajla arşivlendi ve arşivli embed URL'si üretildi.

Bu bölüm platformun genel geliştirme planını gösterir. RotaTakip uygulamasının
ürün geliştirmesi ekip arkadaşında olsa da iki uygulama arasındaki bot API,
outbox, embed, CI ve Docker sözleşmelerinin korunması Emir kapsamındadır. Güncel
sıra için
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içindeki çalışma önceliği ile
`Next Work` listesi izlenir.

ellO -> RotaChat dönüşümü, tipli entegrasyon istemcisi, canlı API sözleşme testi
ve merkezi Prisma sahipliği `main`e alındı. `glsimayy-rotatakip` dalındaki JWT,
personel, araç, iş emri API'leri ve operasyon paneli PR #5 ile `main`e alındı.
Read-only RotaChat iframe'i ile outbox operasyon ekranı RotaTakip'e bağlandı ve
canlı Compose ortamında doğrulandı. Beş rolün API hiyerarşisi ve coğrafi kapsamı
otomatik testlerle, grup yöneticiliği ise izole gerçek bot/outbox akışıyla
doğrulandı; ayrıntılar
[`AUTHORIZATION_MATRIX.md`](./AUTHORIZATION_MATRIX.md) dosyasındadır. Sıradaki
ürün işi MSSQL `Sites` iskeletinin kaynak sistem olup olmayacağını netleştirmektir.
MSSQL `Sites` iskeletinin kaynak sistem olup olmayacağı netleşene kadar merkezi
PostgreSQL ana kayıt sistemi olarak kalır.

Laptop devam talimatları ve doğrulama komutları
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içinde tutulur.
