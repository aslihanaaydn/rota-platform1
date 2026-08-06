# Emir Laptop Handoff

Son güncelleme: 6 Ağustos 2026

Bu belge desktop'tan laptop'a geçerken Rota Platform çalışmasını kaldığı yerden
devam ettirmek içindir. Önce bu dosya, ardından
[`../PRODUCT_DECISIONS.md`](../PRODUCT_DECISIONS.md) okunmalıdır.

## Codex'e Verilecek Başlangıç Mesajı

```text
SETUP: laptop
RotaPlatform reposunda main dalını pull et.
devdocs/emir/HANDOFF.md, devdocs/PRODUCT_DECISIONS.md ve
devdocs/CURRENT_STATUS.md dosyalarını oku.
Git, Node/npm ve Docker durumunu doğrula; .env değerlerini gösterme.
Mevcut PostgreSQL verisini silme ve ello:* uyumluluk anahtarlarını topluca
yeniden adlandırma. Emir Çalışma Kapsamı bölümünü esas al ve Next Work
bölümünden devam et.
```

## 1. Repo ve Git Durumu

- Repo: <https://github.com/Emoviro/rota-platform>
- Ana dal: `main`
- RotaChat temelinin `main` merge commit'i: `f145725`
- Güncel çalışma dalı: `codex/mvp-completion`
- Dal tabanı: `main` commit `8073813`; PR #17 ile tam platform bağlantısı
  `main`e alındı. Bu dal rol bazlı web izinleri ve araç bırakma audit dilimidir.
- Full-stack doğrulama merge commit'i: `a45a6c2`
- Güncel RotaTakip -> RotaChat lifecycle merge commit'i: `02d88ce`
- RotaChat kapsam dalı PR #1 ile `main`e birleştirildi.
- RotaTakip entegrasyon istemcisi PR #2 ile `main`e birleştirildi.
- Canlı RotaChat sözleşme testi PR #3 ile `main`e birleştirildi.
- Merkezi Prisma sahipliği PR #4 ile `main`e birleştirildi.
- `glsimayy-rotatakip` entegrasyonu PR #5 ile `main`e birleştirildi.
- Platform persistence ve RotaChat outbox PR #6 ile `main`e birleştirildi.
- Canlı full-stack iş emri/grup yaşam döngüsü düzeltmeleri PR #7 ile
  `main`e birleştirildi.
- Full-stack doküman finalizasyonu PR #8 ile `main`e birleştirildi.
- RotaTakip read-only iş sohbeti PR #9 ile `main`e birleştirildi.
- RotaTakip outbox operasyon ekranı PR #10 ile `main`e birleştirildi.
- Beş rol yetki matrisi ve coğrafi kapsam düzeltmeleri PR #11 ile `main`e
  birleştirildi.
- Saha sorumlusu kapsamı PR #12, güvenli Sass modernizasyonu PR #13 ve CI
  sadeleştirmesi PR #14 ile `main`e birleştirildi.
- Desired-state RotaChat grup API'si PR #15, RotaTakip lifecycle outbox bağlantısı
  PR #16 ile `main`e birleştirildi.
- Tam RotaChat/RotaTakip entegrasyon doğrulaması PR #17 ile `main`e
  birleştirildi; merge commit'i `8073813`dür.
- Eski remote `codex/` dalları 4 Ağustos'ta temizlendi.
- Ekip hesapları: `Emoviro`, `glsimayy`, `aslihanaaydn`
- `glsimayy` ve `aslihanaaydn` için GitHub davetleri gönderildi; kabul durumları
  GitHub repo ayarlarından kontrol edilmelidir.

Laptopta ilk Git işlemleri:

```powershell
git switch main
git pull --ff-only origin main
git status --short --branch
```

Yeni çalışma için doğrudan `main` üzerinde değişiklik yapılmamalıdır:

```powershell
git switch -c codex/<kisa-is-adi>
```

## 2. Emir Çalışma Kapsamı

ellO -> RotaChat dönüşümü ve ilk RotaTakip uygulaması `main`e alınmıştır. Güncel
çalışma kapsamı iki uygulamanın ortak PostgreSQL modeli, rol adaptasyonu ve
RotaTakip -> RotaChat iş yaşam döngüsü entegrasyonudur.

Kapsama dahil işler:

- RotaChat API, web arayüzü, Socket.IO, WebRTC, bot API ve read-only embed
  davranışlarını geliştirmek ve regresyonlardan korumak.
- RotaChat'in mevcut PostgreSQL verisini, kullanıcı kimliklerini, migration
  geçmişini ve geriye uyumluluk değerlerini korumak.
- RotaChat'e ait hata düzeltmeleri, erişilebilirlik, güvenlik, performans,
  frontend teknik borcu ve kullanıcı deneyimi iyileştirmelerini yürütmek.
- RotaChat build, test, typecheck, Prisma doğrulama, Docker, CI ve tarayıcı
  kontrollerini çalıştırmak.
- Bot API ve `@rota/rotachat-client` sözleşmesinin RotaChat tarafındaki
  uyumluluğunu korumak; gerekli RotaChat endpoint değişikliklerini belgelemek.
- RotaTakip'in merkezi Prisma persistence, rol/bootstrap, outbox ve read-only
  embed sınırını geliştirmek ve doğrulamak.
- RotaChat ile ilgili teknik belgeleri ve bu handoff dosyasını güncel tutmak.

Şimdilik öncelikli olmayan işler:

- RotaTakip arayüzünü ürün kararı olmadan baştan tasarlamak.
- Netleşmemiş çok personelli iş ve gerçek GPS tracker kurallarını eklemek.
- Netleştirilmemiş çok personelli iş ve gelişmiş GPS/filo kurallarını eklemek.
- `@ello.com`, `ello:*` ve `ello://contact` uyumluluk değerlerini kontrollü veri
  migration kararı olmadan topluca yeniden adlandırmak.

## 3. Tamamlanan İşler

- ellO v0.1'in çalışan sohbet altyapısı yeni Rota Platform reposuna aktarıldı.
- RotaTakip için ayrı NestJS API ve React/Vite web temeli oluşturuldu.
- Sohbet API'si `apps/rotachat-api` altına taşındı.
- Sohbet web uygulaması `apps/rotachat-web` altına taşındı.
- Workspace, Docker Compose, CI, Nginx, Playwright, Java webhook ve geçici
  Cloudflare script yolları yeni dizinlere geçirildi.
- Web, Swagger, health çıktısı ve kullanıcıya görünen metinler RotaChat olarak
  güncellendi.
- Mevcut PostgreSQL şeması, migration geçmişi, endpoint sözleşmeleri, mesajlar,
  kullanıcı kimlikleri, bot API'leri, Socket.IO ve WebRTC davranışı korundu.
- RotaChat geçişi test edildi, commitlendi, remote'a pushlandı ve `main`e
  fast-forward merge edildi.
- Docker Compose uygulaması `rotachat` adı altında tek grupta toplandı.
- Migration ve yerleşik kullanıcı bootstrap servisleri aynı
  `rotachat-tools:local` image'ını kullanacak şekilde birleştirildi.
- `chat-app-demo_postgres_data` external volume olarak bağlandı; mevcut veriler
  korunarak eski ellO containerlarından yeni RotaChat containerlarına geçildi.
- `rotachat_network` sabit ağı eklendi ve başka bir containerın RotaChat API'ye
  bu ağ üzerinden erişebildiği doğrulandı.
- Java webhook package, Maven artifact, container kullanıcısı ve property
  namespace'i RotaChat teknik kimliğine geçirildi.
- Aktif API/Java dokümanı, OpenAPI snapshot ve veri modeli raporu güncel RotaChat
  kaynaklarından yeniden üretildi.
- Normal kullanıcı ve superadminlerin manuel grup oluşturması kapatıldı; bütün
  iş grupları yalnızca RotaTakip/bot API üzerinden açılır.
- Bot gruplarının üyelik, rol, mesaj ve `active`/`closed`/`archived` yaşam
  döngüsü bot API'sine bağlandı ve JWT ile müdahale engellendi.
- RotaTakip için kısa ömürlü embed token ve read-only grup sohbeti iframe'i
  eklendi.
- Global adminler yeni ve eski bütün bot gruplarına otomatik `manager` eklenir;
  yeni admin oluşturma ve API açılış backfill akışları bu kuralı tamamlar.
- Global adminler bot grubundan çıkarılamaz, rolleri düşürülemez veya gruptan
  ayrılamaz. Bildirimleri varsayılan sessizdir; etiketler bildirim üretir ve
  manuel bildirim tercihi otomasyon retry'larında korunur.
- `glsimayy-rotatakip` dalındaki JWT auth, bölgesel roller, personel, araç, iş
  emri ve audit akışları ile operasyon paneli güncel platforma birleştirildi.
- RotaTakip API'nin 14 testi, RotaChat istemcisinin 2 testi, API/web build ve
  superadmin girişinden sonraki dashboard render'ı doğrulandı.
- Entegrasyon sırasında bootstrap rolü `superadmin` yapıldı; pause personeli
  serbest bırakıp işi yeniden claim edilebilir bırakacak şekilde düzeltildi.
- RotaTakip React/ReactDOM `18.3.1` sürümüne sabitlendi ve giriş sonrası boş
  ekran oluşturan eski React 19 nested lock kaydı kaldırıldı.
- RotaTakip auth, coğrafya, personel, araç, iş emri, assignment ve audit
  depoları merkezi Prisma şemasına taşındı; migration zinciri 18'e çıktı.
- Beş rol, demo saha, iki araç ve bekleyen iş için idempotent/production kilitli
  demo seed eklendi.
- Transactional outbox ile iş oluşturma, claim ve durum olayları RotaChat grup,
  üyelik, bot mesajı ve arşiv yaşam döngüsüne bağlandı.
- Outbox kapsamı iş düzenleme ve yeniden onay cevaplarını da içerecek şekilde
  tamamlandı. Aynı işe ait eventler sırayla işlenir; retry'lar event UUID'sini
  idempotency anahtarı olarak kullanır ve arşivlenmiş grup eski eventlerle yeniden
  açılamaz.
- RotaChat katılımcıları desired-state olarak eşitlenir: geçmiş atamalar sohbette
  kalır, güncel managerlar coğrafi hiyerarşiden hesaplanır, tamamlama/iptal mesajı
  arşivleme işleminden önce gönderilir ve grup kimliği RotaTakip kaydına geri
  yazılır.
- RotaTakip read-only embed endpoint'i ve `5174` production web container'ı
  eklendi; RotaChat `5173`te kalır.

## 4. Güncel Uygulama Yapısı

```text
apps/
  rotatakip-api/       # Bellek depolu iş emri/personel/araç API'si, port 3100
  rotatakip-web/       # API'ye bağlı operasyon dashboard'u, port 5174
  rotachat-api/        # Çalışan sohbet API'si, port 3000
  rotachat-web/        # Çalışan sohbet arayüzü, port 5173
packages/
  contracts/           # Ortak TypeScript kontratları
  database/            # Tek Prisma schema ve migration sahibi
  shared-config/
```

RotaTakip frontend'i gerçek API'ye bağlıdır. Docker/runtime depoları merkezi
PostgreSQL'de kalıcıdır; yalnız `DATABASE_URL` bulunmayan unit testlerde bellek
modu kullanılır. RotaChat ellO'nun çalışan özelliklerini koruyan sohbet
uygulamasıdır.

## 5. Laptop Kurulumu ve Çalıştırma

Gereken temel sürümler:

- Node.js `>=20.11`
- npm `>=10`
- Git
- Docker Desktop ve çalışan Linux container motoru

Yeni clone veya güncel pull sonrasında bütün platform için tercih edilen komut:

```powershell
npm.cmd run docker:dev
```

Bu komut `.env` mevcutsa eski volume uyumluluğu için onu, yoksa repodaki sahte
secret'lı `.env.docker.dev` dosyasını kullanır. Volume, migration, bootstrap,
15 ekip/rol demo hesabı ve health bekleme otomatik tamamlanır. Kapatmak için
`npm.cmd run docker:dev:stop`, loglar için `npm.cmd run docker:dev:logs`
kullanılır. Paylaşılan dev dosyası `rota-platform-dev-postgres-data`, eski kök
`.env` ise varsayılan `chat-app-demo_postgres_data` volume'unu kullanır. Bu
komutlar veriyi silmez; `down -v` kullanılmamalıdır.

Demo şifresi `RotaDemo123!` değeridir. E-postalar her kişi için
`<emir|gulsima|asli>.<superadmin|region_manager|province_manager|field_manager|user>@rota.demo`
kalıbındadır.

Repo kökünde:

```powershell
npm install
npm run dev:rotachat
```

RotaChat adresleri:

- Web: `http://localhost:5173`
- Alternatif web adresi: `http://127.0.0.1:5173`
- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

RotaTakip'i ayrı çalıştırmak için:

```powershell
npm run dev:rotatakip
```

Ortam dosyaları repoya commitlenmemelidir. `.env.example` ve
`.env.compose.example` kaynak alınmalı, gerçek secret değerleri terminal veya
Codex çıktısında gösterilmemelidir.

Production benzeri bütün RotaChat altyapısını tek Docker grubu olarak açıp
kapatmak için:

```powershell
docker volume create chat-app-demo_postgres_data
docker compose up -d --build
docker compose down
```

İlk komut mevcut volume varsa içeriğini değiştirmez. Volume external olduğu için
`docker compose down` ile silinmez; veri işlemlerinde yine de `-v`
kullanılmamalıdır.

## 6. Son Doğrulama

RotaChat geçişinde geçen kontroller:

- API unit: 13 suite, 60 test
- API E2E: 1 suite, 17 test
- Web: 16 suite, 52 test
- API/web production build
- API ve test typecheck
- Prisma generate ve schema validate
- RotaTakip build ve test
- Docker Compose config doğrulaması
- Canlı RotaChat health ve Türkçe giriş ekranı

4 Ağustos laptop ortamında Docker Engine `29.6.1` çalışır durumda doğrulandı ve
yaklaşık `18.54 GB` kullanılmayan build cache temizlendi. RotaChat image'ları bu
repodan build edildi, Java build'i içindeki 20 test geçti ve eski ellO
containerlarından yeni `rotachat` Compose grubuna geçiş tamamlandı. API health,
web `200`/`RotaChat` başlığı, bütün uzun ömürlü servislerin health durumu,
ortak tools image'ı, dış container ağ erişimi ve tam down/up sonrası veri
kalıcılığı doğrulandı. Veri sayıları geçişten önce ve sonra 7 kullanıcı,
18 sohbet, 67 mesaj ve 3 ek olarak aynı kaldı.
Doğrulama sonrasında kullanılmayan eski `chat-app-demo-*` ve
`ello-java-webhook:0.1-test` image etiketleri kaldırıldı.

5 Ağustos RotaChat kapsam audit'inde:

- Temiz kök `npm ci` kurulumu tamamlandı.
- Merkezi Prisma sahipliği, 16 migration, schema generate ve validate geçti.
- RotaChat API uygulama/test typecheck, production build, 60 unit ve 17 E2E
  testi geçti.
- RotaChat web typecheck, production build, 52 unit ve 39 Playwright E2E testi
  geçti.
- Canlı `@rota/rotachat-client` iş emri yaşam döngüsü sözleşme testi geçti.
- Geçici ve volumesüz PostgreSQL üzerinde 16 migration, production güvenlik,
  smoke ve mini load testleri geçti. Test containerları, ağı ve audit image'ı
  işlem sonunda kaldırıldı; mevcut PostgreSQL verisine dokunulmadı.
- Smoke testi auth, bot-only ve ownerless grup kuralları, mesaj CRUD/realtime,
  idempotency, reconnect, presence ve üyelik olaylarını doğruladı.
- Mini load testinde 2 istemciden 6/6 realtime mesaj alındı, duplicate oluşmadı
  ve p95 ACK süresi `15.5 ms` ölçüldü.
- Çalışan Compose servislerinde API health, web `200/RotaChat`, Java liveness ve
  backend readiness ile Compose config doğrulandı.
- API'nin bağımsız Docker lockfile'ında kalan yüksek önem dereceli
  `socket.io-parser 4.2.6` kaydı `4.2.7`ye yükseltildi. Docker runtime production
  audit sonucu `0 vulnerability` olarak doğrulandı.
- Reactstrap Alert geçişleri ortak bir wrapper ile sabitlendi; tooltip'ler
  `@popperjs/core` tabanlı ortak bileşene taşındı. Hedefli ve tam Playwright
  koşularında `Failed prop type` uyarısı `4`ten `0`a indi.
- Yönetici sohbetine geçerken özel kanal kimliği yüklenmeden mesaj
  gönderilebilmesine yol açan yarış durumu giderildi. Geçiş boyunca composer
  kilitleniyor; hedefli test ve ardından 39/39 Playwright E2E geçti.
- Route'lar, layout'lar, dashboard sekmeleri, admin paneli ve konuşma ayrıntıları
  lazy yüklenecek şekilde ayrıldı. İlk JS `1243.87 KB`den `440.08 KB`ye
  (`%64.6`) indi; dashboard chunk'ı `608.81 KB`den `35.98 KB`ye düştü ve konuşma
  ayrıntısı ayrı `376.29 KB` chunk oldu. Vite'ın 500 KB chunk uyarısı kalktı;
  typecheck, 52 unit, production build ve 39/39 Playwright E2E geçti.
- GitHub'daki son RotaChat API/Web ve Java CI çalışmaları başarılıdır.

Geçiş öncesi geri dönüş yedeği:
`C:\Users\emovi\OneDrive\Masaüstü\rotachat-pre-cutover-20260804-145448.dump`

5 Ağustos desktop platform persistence doğrulaması:

- Merkezi Prisma ownership ve schema validate geçti; zincir 18 migration.
- Temiz geçici PostgreSQL'de 18 migration deploy ve status geçti.
- Demo seed iki kez çalıştırıldı: 5 rol, 4 personel profili, 1 saha, 2 araç,
  1 bekleyen iş; ikinci çalışma duplicate üretmedi.
- Custom-format dump ayrı `rota_recovery` veritabanına restore edildi; 18
  migration ve 3 aktif-atama partial unique index'i doğrulandı.
- RotaTakip API 6 suite/20 test; RotaChat client 2 test; RotaChat API 15
  suite/70 test; RotaChat web 17 suite/53 test geçti.
- RotaTakip API ve web production Docker image'ları build edildi. Web `5174`
  üzerinden `200`, Nginx `/api/health` proxy'si başarılı döndü.
- API imajı, `@rota/contracts` ve `@rota/rotachat-client` workspace'lerini temiz
  Docker context'inde derleyip runtime'a taşıyacak şekilde güncellendi; yeni imaj
  PostgreSQL'e bağlı container'da `/api/health` kontrolünü geçti.
- Gerçek HTTP claim işleminden sonra API container restart edildi; iş durumu
  `accepted`, assignment sayısı `1` olarak kalmaya devam etti.
- Outbox testi `created -> claimed -> en_route -> on_site ->
completed_pending_approval -> completed` eventlerini bot HTTP sözleşmesine
  iletti ve arşiv çağrısını doğruladı.
- RotaChat client entegrasyon testi gerçek RotaChat API'ye karşı tam iş emri
  sohbet yaşam döngüsünü geçti.
- Desktopta yeni `chat-app-demo_postgres_data` volume'u oluşturuldu; eski volume
  olmadığı için yedeklenecek kullanıcı verisi yoktu. Sekiz Compose servisi
  sağlıklı açıldı ve 18 migration uygulandı.
- Canlı API akışında iş oluşturma, otomatik grup, claim, read-only embed,
  `completed_pending_approval`, personel kapatma reddi, superadmin kapatma ve
  arşivleme geçti. Sonuç `6/6` outbox, arşivli sohbet ve `9` mesajdı.
- Bu testte il adı yazım varyantının unique çakışması ve boş ilk grup
  katılımcısı kusurları bulundu; normalize il kodu ile upsert ve creator'ı ilk
  manager/participant yapma düzeltmeleri eklendi.

Laptopta hızlı doğrulama:

```powershell
npm run build:rotachat
npm run test:rotachat
npm run build:rotatakip
npm run test:rotatakip
docker compose --env-file .env.compose.example config --quiet
```

Docker motoru çalışıyorsa daha önce desktopta tamamlanamayan imaj kontrolü:

```powershell
docker compose --env-file .env.compose.example build rotachat-api rotachat-web
```

## 7. Korunacak Uyumluluk Kararları

- Mevcut PostgreSQL verileri silinmemelidir.
- Compose içindeki mevcut database ve `chat-app-demo_postgres_data` volume adı
  veri sürekliliği için şimdilik değiştirilmemelidir. Container adları RotaChat
  grubuna geçirilmiştir.
- Demo kullanıcıların `@ello.com` e-postaları ve otomasyon botu e-postası
  şimdilik korunmalıdır.
- Tarayıcıdaki `ello:*` event/localStorage anahtarları ve `ello://contact`
  protokolü kontrollü migration olmadan değiştirilmemelidir.
- RotaTakip ve RotaChat backend'leri ayrı Prisma migration zincirleri
  üretmemelidir.
- `npm audit fix --force` çalıştırılmamalıdır; React Router'ı ayrı bir
  open-redirect/XSS advisory'sinden etkilenen 7.11.0 sürümüne düşürür.

## 8. Bilinen Teknik Borçlar

- RotaChat web Create React App'ten Vite 8/Vitest 4'e taşındı; typecheck, 52 unit
  test, production build, 39 Playwright E2E ve nginx Docker image build'i geçti.
- Production npm audit: `0 critical`, `2 high`, `0 moderate`, `0 low`. İki kayıt
  RotaChat'in kullanmadığı React Router RSC mode için aynı CSRF advisory'sidir.
  `react-router-dom` 7.18.2 exact pinlidir; yamalı sürüm yayımlandığında
  güncellenmelidir. 7.11.0'a dönülmemelidir çünkü ayrı open-redirect/XSS
  advisory'sinden etkilenir.
- Kullanılmayan Material Design Icons ve Remix Icon aileleri kaldırılıp mevcut
  kullanımlar Boxicons'a taşındı. Bootstrap `5.3.8`e exact pinlendi; global CSS
  `662.88 KB`den `379.98 KB`ye, font çıktısı `2534.10 KB`den `572.49 KB`ye indi.
  Typecheck, 52 unit, production build ve 39 Playwright E2E geçti.
- Bootstrap ve yerel tema zincirindeki eski Sass `@import`/fonksiyon uyarıları
  devam ediyor. Bunlar build veya testleri bozmuyor ve yapılandırmayla
  susturulmadı. 6 Ağustos'ta ikon zinciri `@use` modüllerine ve projeye ait eski
  global fonksiyonlar resmi Sass modüllerine taşındı. Expanded CSS çıktısı eski
  sürümle eşdeğer, 53 unit ve 40/40 Playwright testi geçti. Tam giriş zinciri
  Bootstrap 5.3'ün aşağı yönlü `@extend` davranışını değiştirdiği için zorlanmadı;
  kalan geçiş upstream Bootstrap desteği veya kontrollü tema ayrıştırması ister.
  Reactstrap
  tooltip/alert ve büyük JS chunk uyarıları 5 Ağustos audit'inde kaldırıldı.
- Desktop Node `24.18.0` ve npm `11.16.0` kullanır; önceki jsdom patch uyarısı
  artık geçerli değildir.
- RotaTakip API'nin proje geneli ESLint komutunda entegrasyon testleri ve eski
  servislerde 30 tip-güvenliği hatası ile 1 uyarı bulunur. Bu MVP diliminde
  değiştirilen araç ve HTTP E2E dosyalarının hedefli ESLint kontrolü temizdir;
  genel lint borcu davranış değişikliğinden ayrı bir temizlik dilimidir.
- Demo e-postaları, otomasyon botu e-postası, `ello:*` tarayıcı anahtarları ve
  `ello://contact` veri/oturum uyumluluğu için bilinçli olarak korunuyor.

## 9. Next Work

### Güncel Sıra

Persistence, migration, canlı outbox akışı, read-only iş sohbeti ve outbox
operasyon ekranı desktopta doğrulandı. Beş rolün API hiyerarşisi/coğrafi kapsam
testleri PR #11 ile tamamlandı; personel ve araç
erişimlerindeki kapsam kaçakları kapatıldı. Bölge/il sorumlusu grup manager
üyelikleri ayrı geçici PostgreSQL ve iki API containerında canlı doğrulandı;
geçici ortam kaldırıldı ve ana database değiştirilmedi. Saha sorumlusu kapsamı
PR #12 ile `main`e birleştirildi. Güvenli Sass dilimi PR #13, CI sadeleştirmesi
PR #14, desired-state RotaChat grup API'si PR #15 ile `main`e birleştirildi.
RotaTakip lifecycle senkronizasyonu PR #16, tam platform doğrulaması PR #17 ile
`main`e birleştirildi. Güncel `main` commit'i `8073813`dür. Merge sonrası
RotaTakip CI, RotaChat API CI, RotaChat Web CI ve Secret Scan başarılıdır.
Sıradaki çalışma sırası:

1. Bu daldaki rol bazlı web izin matrisi ve zorunlu gerekçeli araç bırakma audit
   değişikliklerini gözden geçir; kullanıcı onayıyla commit/push ve PR hazırla.
2. Çok personelli iş emri için kabul, aktif/eski atama ve tamamlanma onayı veri
   modelini ürün kararıyla tasarla; mevcut tek personelli MVP'yi koru.
3. Gerçek GPS/tracker sağlayıcısı belli olduğunda araç ve personel konum giriş
   sözleşmesini tanımla; o zamana kadar sabit demo koordinatlarını koru.
4. Bootstrap tema zincirinin kalan `@import` geçişini 5.3 üzerinde zorlama;
   modül uyumlu upstream sürüm veya ayrı tema ayrıştırma planını bekle.

### 6 Ağustos MVP Tamamlama Dilimi

- Beş rolün RotaTakip web yetkileri tek bir capability matrisinde toplandı.
  Arayüzde iş oluşturma/düzenleme, kaynak yönetimi ve araç bırakma eylemleri
  oturum rolüne göre gösterilir; matris 7 birim testiyle kilitlendi.
- Personel yalnız kendi aracını bırakabilir. İl/bölge sorumlusu ve süperadmin
  kapsamındaki aracı zorla bırakabilir; bu işlemde en fazla 500 karakterlik
  gerekçe zorunludur.
- Araç atama geçmişi `releaseNote`, `releasedById` ve `releasedByRole` alanlarıyla
  kalıcı audit taşır. Geçmiş `GET /api/vehicles/:id/assignments` üzerinden
  coğrafi kapsam denetimiyle okunabilir. Merkezi migration zinciri 21'e çıktı.
- Demo seed tekrar çalıştığında mevcut kullanıcıların parola hash'ini yeniden
  üretmiyor. Böylece kısmi Docker restartında çalışan RotaChat API'nin önbelleği
  ile veritabanı arasında geçici giriş uyumsuzluğu oluşmuyor.
- Desktop veritabanı migration öncesi repo dışında
  `RotaPlatform-backups/rotaplatform-pre-vehicle-audit-20260806-192859.dump`
  dosyasına yedeklendi; 19, 20 ve 21. migration mevcut veri silinmeden uygulandı.
- Son doğrulama: RotaTakip istemci `3`, API unit `50` (`4` koşullu skip), web
  `7`, HTTP E2E `34`, gerçek PostgreSQL persistence `4/4`; RotaChat API `75`,
  web `53`; dört production build, Prisma validate/generate ve temiz PostgreSQL
  üzerinde 21 migration geçti. Güncel Docker stack altı serviste healthy ve
  gerçek yaşam döngüsü smoke testi `9/9` geçti.

Tam platform bağlantısı bu dalda tamamlandı. Kalıcı kullanıcı-personel/rol
eşlemesi, RotaChat üzerinden gerçek iş+araç kabulü, saha/personel/araç Prisma
yönetimi, iş detayı/düzenleme/audit arayüzü, yönetici kapatma kuralı ve aracın
personelde kalma politikası birlikte çalışır. Son sonuç: lifecycle `9/9`,
RotaTakip istemci `3` + API `49`, RotaChat API `75` + web `53`, PostgreSQL
persistence `4/4`; iki production build ve Prisma validate geçti. Masaüstü ve
mobil tarayıcı kontrollerinde yakalanan personel kartı taşması ile iş kabul
butonu kontrastı da düzeltildi.

Arama sekmesi kaldırılmış durumda; sesli arama, destek ve çalışan diğer RotaChat
özellikleri düşük kullanım varsayımıyla silinmeyecek.

Kişi 1 dalı `codex/rotachat-integration-validation` üzerinde gerçek Docker
servislerine karşı tam yaşam döngüsü smoke testi eklendi. Test sırasında
tamamlanan/iptal edilen işlerin araç atamasını açık bıraktığı bulundu;
PostgreSQL transaction'ı ve in-memory yol araç atamasını kapatıp aracı yeniden
uygun yapacak şekilde düzeltildi. Canlı lifecycle `8/8`, RotaTakip API `47`,
istemci `3` ve gerçek PostgreSQL persistence `3/3` test geçti. İlk dilim branch'e
commitlenip pushlandı; çalışma henüz `main`e alınmadı.

Aynı dalın ikinci diliminde outbox teslimatı bağlantı kaybıyla `failed` yapılıp
manuel retry sonrası `completed` duruma getirildi; event UUID'sinin iki denemede
de aynı mesaj idempotency anahtarı kaldığı test edildi. Embed testleri aktif
üyeye erişim, arşivli salt-okunur görünüm ve çıkarılan üyenin eski tokenının
anında reddedilmesini kapsar. Tam sonuç: RotaChat API `73`, RotaChat web `53`,
RotaTakip API `47`, istemci `3` test geçti.

Görsel kontrolde arşivli RotaChat iframe'i salt okunur durum, katılımcılar ve
sekiz bot mesajıyla doğru açıldı. Kişi 2/RotaTakip web kapsamına iki bulgu
bırakıldı: genel listede `completed` durumu `Ara verildi` etiketiyle gösteriliyor
ve arşiv kartında personel adı yerine UUID yazıyor. Backend verisi doğru olduğu
için Kişi 1 dalında RotaTakip web dosyaları değiştirilmedi.

RotaChat bot API'de `PUT /api/bot/groups/sync`, tipli istemcide `syncGroup` ve
`syncWorkOrderGroup` hazırlandı. Kalıcı `externalRef` üzerinden oluşturma/yeniden
kullanma, tam aktif üye ve manager rolü eşitleme, ad/politika/durum güncelleme,
global admin/bot koruması ve aynı istek tekrarında sıfır değişiklik doğrulandı.
Son doğrulama: 70 API unit, 18 HTTP E2E ve 3 istemci testi. Bu altyapı PR #15 ile
`main`e alındı.

RotaTakip outbox bağlantısı tamamlandı. Grup oluşturma, claim, iş düzenleme,
yeniden onay ve status olayları desired-state senkronizasyona bağlıdır. Geçmiş
atamalar sohbet üyesi kalır, tamamlanma/iptal mesajı arşivden önce gider ve aynı
işin olayları kesin sırayla işlenir. `work_order_updated` ile
`work_order_reapproval_responded` event türlerini ekleyen 20. migration boş
geçici PostgreSQL'de doğrulandı. 44 unit test, 3 gerçek persistence testi,
API/web build ve gerçek RotaChat API istemci testi geçti.

PR #16 kapanış doğrulamasında RotaTakip tarafında 44 unit test geçti, 3 test
yalnız gerçek PostgreSQL koşulu olmadığı durumlar için skip kaldı ve 32 HTTP E2E
testi geçti. RotaChat tarafında 70 API unit, 18 HTTP E2E ve 53 web unit testi;
istemci tarafında 3 unit test ve gerçek API lifecycle testi geçti. Temiz geçici
PostgreSQL'e 20 migration uygulandı ve 3 persistence entegrasyon testi geçti.
Geçici test veritabanı kaldırıldı; mevcut desktop verisine dokunulmadı.

Saha sorumlusu MVP'si bu dalda tamamlandı: tek `siteId` JWT'ye taşınır; iş,
araç ve personel görünürlüğü sahayla sınırlıdır; claim, yeniden onay ve diğer
yazma yolları kapalıdır. Saha ataması bölge/il kapsamıyla doğrulanır ve ilgili iş
sohbetinde manager üyeliği verilir. Nullable araç-saha ilişkisi 19. migration
olarak eklendi. Ayrı geçici PostgreSQL ve API containerlarında migration, seed,
kapsam, `403` ve gerçek bot grup rolü doğrulandı; geçici ortam kaldırıldı. Son
otomatik doğrulama 7 suite/42 unit test, 1 suite/32 HTTP E2E test ve production
build olarak geçti.

### Geçmiş Bağlam

`glsimayyeni` RotaTakip içeriği sahiplik kuralıyla güvenli biçimde entegre
edildi: RotaChat dosyalarında güncel `main`, RotaTakip dosyalarında ekip dalı
esas alındı. Uzak daldaki açık MSSQL bağlantı bilgisi main geçmişine taşınmaması
için normal merge yerine squash içerik aktarımı kullanıldı; bağlantı ayarları
ortam değişkenlerine çevrildi. RotaTakip iş emri ekranında demo saha seçimi
bulunuyor. MSSQL `DatabaseService` ve `Sites` servisleri henüz uygulama modülüne
ve frontend'e bağlı değildir.

RotaTakip bağlantısındaki sonraki iş; merkezi PostgreSQL ürün kararı ile MSSQL
iskeleti arasındaki kaynak-sistem kararını netleştirmek, ardından Sites modülünü
yetkilendirme ve hata davranışlarıyla bağlayıp sabit frontend seçeneklerini API
verisiyle değiştirmektir. Uzak dalda paylaşılmış veritabanı parolası ayrıca
değiştirilmelidir.

`codex/emir-rotachat-jobs` dalında ürün akışına odaklanan RotaChat İşler
entegrasyonu hazırlandı. Ana menüde Aramalar yerine İşler açılır; kabul bekleyen
işler solda, uygun araçlar sağda gösterilir. İş ve araç seçimi RotaChat'te
çoğaltılmadan, sunucu tarafındaki kısa ömürlü JWT köprüsü üzerinden RotaTakip
API'ye iletilir. Araç zorunlu işler araç seçilmeden kabul edilemez. Yönetici
hesaplar ilk sürümde yalnız görüntüler, normal RotaChat kullanıcıları RotaTakip
personeli olarak işlem yapar. Demo kapsamı `ROTATAKIP_DEFAULT_REGION` ve
`ROTATAKIP_DEFAULT_PROVINCE` ile belirlenir.

Bu dal ayrıca arşivlenmiş sohbetlerdeki kaydedilmiş mesajların görünmesini ve
sol menü profil baş harflerinin ortalanmasını içerir. Calls bileşeni kodda ve
sesli arama sohbet eylemlerinde korunur; yalnız birincil navigasyondan çıkarılır.
Bu dal hazırlanırken RotaTakip iş/araç depoları bellek içindeydi. Güncel branch'te
kalıcı kullanıcı-personel/kapsam eşlemesi ve PostgreSQL depoları tamamlandı.

Dal doğrulaması: RotaChat API 14 suite/64 unit test, RotaChat web 17 suite/53
unit test, 40/40 Playwright E2E, RotaTakip API 5 suite/16 test, iki uygulamanın
production build'leri, Compose config ve `rotatakip-api:local` Docker build'i
geçti. Eski Sass deprecation uyarıları devam ediyor fakat build'i bozmuyor.

ellO -> RotaChat dönüşümü PR #1 ile `main`e alındı. RotaTakip bağlantısı için
`codex/emir-rotatakip-integration` dalında ortak sözleşme tipleri ve backend-only
`@rota/rotachat-client` paketi eklendi. Paket grup oluşturma, üye/rol yönetimi,
bot mesajları, arşivleme ve read-only iframe token/URL işlemlerini kapsar.

Canlı RotaChat sözleşme testi ve merkezi Prisma sahipliği `main`e alındı. Mevcut
schema ve ilk 16 migration, SQL içerikleri değiştirilmeden
`packages/database/prisma` altına taşındı. Bu yeni bir database oluşturmaz;
RotaChat ve RotaTakip aynı PostgreSQL ve aynı `_prisma_migrations` geçmişini
kullanır.

Merkezi schema validate/generate, RotaChat 60 unit + 17 E2E, canlı istemci
sözleşmesi, RotaTakip build/test, Compose config ve `migrate`/`rotachat-api`
Docker build'leri geçti. Ayrı geçici PostgreSQL'de 16 migration deploy edildi;
55 index ve 27 foreign key audit'i ile güncel migration status doğrulandı ve
container silindi. Desktop PostgreSQL kapalı olduğu için mevcut database'e
hiçbir işlem yapılmadı.

`glsimayy-rotatakip` dalı PR #5 ile `main`e alındı. Merge sırasında RotaTakip'in
eski küçük iskeleti yerine yeni API/web uygulaması alındı; ortak RotaChat
istemcisi ve merkezi database sahipliği korundu. PR'ın 7/7 CI kontrolü geçti;
superadmin girişi ve dashboard gerçek tarayıcıda doğrulandı.

Bu aşamada Emir'in işi yalnızca RotaChat kapsamındaydı. İlk adım RotaChat'in
güncel `main` hali üzerinde API, web, bot API, Socket.IO, WebRTC, embed, CI ve
Docker kontrollerini kapsayan regresyon audit'ini tamamlamaktır. Bu audit 5
Ağustos'ta tamamlandı; yüksek öncelikli işlevsel regresyon bulunmadı ve Docker
runtime'daki `socket.io-parser` güvenlik kaydı düzeltildi.

Reactstrap tooltip/alert transition uyarıları kaldırıldı ve bu sırada bulunan
yönetici sohbeti geçiş yarışı düzeltildi. Route-level code splitting tamamlandı;
ilk JS paketi `%64.6` küçüldü ve büyük JS chunk uyarısı kalktı. Sıradaki RotaChat
işinde kullanılmayan ikon aileleri çıkarıldı, font formatları sadeleştirildi ve
global tema CSS çıktısı `%42.7` küçültüldü. Kalan çalışma eski Bootstrap Sass
`@import` zincirini kontrollü biçimde modern modüllere taşımaktır; geniş tema
etkisi nedeniyle ayrı kısa ömürlü branch ve kendi regresyon kontrolleriyle
yürütülmelidir.

RotaTakip'in bellek depolarını PostgreSQL'e taşıma ve iş emri olaylarını
`@rota/rotachat-client` üzerinden transactional outbox'a bağlama işleri
`codex/emir-platform-persistence` branch'inde tamamlandı. Backend read-only embed
endpoint'i `codex/rotatakip-chat-iframe` dalında RotaTakip genel bakış, aktif işler
ve arşiv ekranlarına bağlandı. Gerçek arşivli grup masaüstü/mobil tarayıcıda
doğrulandı; RotaTakip web build/lint ve 20 RotaTakip testi geçti. Mevcut
PostgreSQL verisi silinmemeli ve bütün şema değişiklikleri yalnız
`packages/database/prisma` altında ileri yönlü migration ile yapılmalıdır.

`codex/outbox-operations` dalında superadmin outbox özet/liste endpoint'i,
yalnız başarısız event için atomik manuel retry ve RotaTakip Entegrasyon ekranı
eklendi. Dört yeni outbox testi dahil 21 RotaTakip unit testi ve iki istemci
testi geçti. Canlı Compose verisinde 11/11 event tamamlanmış göründü; personel
erişimi `403`, tamamlanmış event retry'ı `409` döndü. Masaüstü ve mobil tablo
kaydırma alanları doğrulandı; mevcut veriye yapay hata eklenmedi.
