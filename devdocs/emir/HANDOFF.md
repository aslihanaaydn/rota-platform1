# Emir Laptop Handoff

Son güncelleme: 10 Ağustos 2026

## Güncel Teslim Noktası: v0.1.1

`v0.1.1`, v0.1 ürün kapsamına temiz pull/clone kurulum yaması ekler. Docker
Desktop kurulu bir Windows makinede repo kökünden yalnızca aşağıdaki komut
yeterlidir; host `node_modules`, kök `.env` ve host `cloudflared` kurulumu
gerekmez:

```powershell
npm.cmd run platform:publish
```

Script Docker Engine kapalıysa Docker Desktop'ı başlatmayı dener, izlenen
`.env.docker.dev` ayarlarıyla stack'i kurar, local kontrolleri çalıştırır ve
RotaChat/RotaTakip için doğrulanmış iki geçici Cloudflare adresi üretir. Normal
Windows DNS'inde çözülemeyen bir Quick Tunnel otomatik silinip yeniden oluşturulur.
Linkleri paylaşmadan önce `npm.cmd run platform:publish:status`, kapatmak için
`npm.cmd run platform:unpublish` kullanılır. Yama doğrulama kaydı
[`../STABLE_RELEASE_V0.1.1.md`](../STABLE_RELEASE_V0.1.1.md) içindedir. Yeni özellik
çalışmaları `emir/v0.2` dalında devam eder.

## Önceki Teslim Noktası: v0.1.0

`main`, 10 Ağustos 2026 tam kod kontrolünden geçen sabit sürümdür. Yeni işler
`emir/v0.2` dalında devam eder. Test, build, audit ve Docker sonuçlarının tamamı
[`../STABLE_RELEASE_V0.1.md`](../STABLE_RELEASE_V0.1.md) içindedir.

- RotaChat: API `81/81` + E2E `18/18`, web `67/67`
- RotaTakip: client `3/3`, API `59/59` + E2E `37/37`, web `26/26`
- PostgreSQL persistence `5/5`, lifecycle `9/9`, demo hesaplar `15/15`
- Dört production build ve güncel Docker build geçti; altı servis `healthy`
- İki production dependency auditi `0` bilinen açık
- RotaTakip Swagger varsayılan açık: `http://localhost:3100/api/docs`

Bu başlık altındaki eski branch/commitlenmedi notları tarihsel kayıttır ve yeni
oturumlarda kullanılmamalıdır.

## En Son Yapılanlar: Araç Bırakma ve Kullanım Geçmişi

Personelin zimmetli aracı RotaChat `İşler` ekranında seçili işin coğrafi
filtresinden ve aktif iş kartından bağımsız gösterilir. `Aracı bırak` komutu yeni
`POST /api/operations/vehicles/:vehicleId/release` köprüsü üzerinden kısa
ömürlü personel tokenıyla RotaTakip'e gider. Asıl sahiplik ve rol kontrolü
RotaTakip API'de kalır; personel yalnız kendi aracını bırakabilir. İşin durumu
değişmez ve araç diğer personeller için yeniden müsait olur.

RotaTakip `Araçlar` ekranı yönetim rolleri için genişletildi. Aktif zimmette
personel, alınma zamanı ve bağlı iş kart üzerinde görünür. Açılır kullanım
geçmişi personel adı, iş kodu/başlığı, alınma-bırakılma zamanları, bırakan
kullanıcı ve zorunlu bırakma notunu gösterir. Saha sorumlusu salt okunur geçmişi
görebilir; il/bölge/süperadmin mevcut gerekçeli zorla bırakma yetkisini korur.

Canlı Docker akışında `DEMO-WO-028`, `21 RTA 053` ile claim edildi; araç RotaChat
arayüzünden gerçekten bırakıldı, yönetici geçmişi zengin alanlarla okundu ve iş
test sonunda `paused` durumuna alınarak havuza döndürüldü. Headless Playwright
iki ekranı da masaüstünde kontrol etti. RotaChat API `81/81`, web `65/65`;
RotaTakip API `59/59` + `5` koşullu skip, web `26/26`, PostgreSQL persistence
`5/5` geçti. Dört production build ve Dockerfile buildleri başarılı; altı uzun
ömürlü servis `healthy`.

`.env.docker.dev` tarafından beklenen harici
`rota-platform-dev-postgres-data` volume'u başlangıç scriptiyle oluşturuldu ve
idempotent demo seed uygulandı. Önceki `chat-app-demo_postgres_data` volume'u
silinmedi. Branch `codex/mvp-completion`; bütün devam değişiklikleri halen
commitlenmedi ve pushlanmadı.

## Önceki Tur: Durum, Polling ve Bookmark

RotaChat operasyon köprüsüne personel durum güncelleme endpoint'i eklendi.
`İşler` ekranında mevcut iş için durum geçiş düğmeleri vardır; havuz 5 saniyede
bir sessiz yenilenir. `paused` işler ara verme tarihiyle listelenir ve seçili araç
başka bir işe tıklamadan temizlenebilir. RotaTakip havuzuna da aynı tarih bilgisi
eklendi; mevcut polling ve durum kontrolleri korundu.

Bookmark açılışı hedef mesaj eskiyse bookmark zamanını `before` sınırı olarak
kullanır. Arşivli grupta son 100 mesaj dışında kalan kaydedilmiş mesaj böylece
yüklenir, ortalanır ve vurgulanır.

Demo seed upsert'leri mevcut personel uygunluğunu ve araç durumunu artık
`available` değerine zorlamaz. Normal Docker build/recreate tamamlandı ve tüm
uzun ömürlü servisler `healthy`. Canlı `emir.personel@rota.demo` akışında
`DEMO-WO-025` RotaChat'ten kabul edildi, yola çıkarıldı, ara verildi ve tarihli
olarak havuza döndü; görünüm testi için `paused` bırakıldı.

Son doğrulama: RotaChat API `79/79`, RotaChat web `64/64`, RotaTakip API
`58/58` + `5` koşullu skip, RotaTakip web `26/26`; dört production build geçti.
Branch `codex/mvp-completion`; bütün devam değişiklikleri halen commitlenmedi ve
pushlanmadı.

Bu belge desktop'tan laptop'a geçerken Rota Platform çalışmasını kaldığı yerden
devam ettirmek içindir. Önce bu dosya, ardından
[`../PRODUCT_DECISIONS.md`](../PRODUCT_DECISIONS.md) okunmalıdır.

## Codex'e Verilecek Başlangıç Mesajı

```text
SETUP: laptop
RotaPlatform reposunda emir/v0.2 dalını pull et.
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

Demo şifresi `rota1234` değeridir. E-postalar her kişi için
`<emir|sima|asli>.<admin|bolge|il|saha|personel>@rota.demo` kalıbındadır. Seed eski
uzun e-posta kayıtlarını aynı kullanıcı ID'lerini koruyarak sade hesaplara taşır.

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

1. Bu daldaki rol bazlı izinler, araç bırakma/audit, RotaChat zimmet paneli ve
   RotaTakip kullanım geçmişi dahil doğrulanmış değişiklikleri gözden geçir;
   kullanıcı onayıyla commit/push ve PR hazırla.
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

### 6 Ağustos Demo Kapanış Devamı

- Branch: `codex/mvp-completion`. Önceki yerel commit `14ce973`; aşağıdaki
  değişiklikler henüz commitlenmedi ve pushlanmadı.
- RotaTakip ve RotaChat iş kabul ekranları, ara verilmiş işte personelin üzerinde
  kalan uygun aracı otomatik seçer. Araç zorunlu değilse otomatik seçim yapılmaz.
  RotaTakip formu artık hata/başarı durumunu satır içinde gösterir.
- Genel bakış ve iş detayında bütün API durumları doğru Türkçe etiketlenir.
  Mevcut veri modeli tek aktif claimant desteklediği için
  `requiredPersonnelCount` ilk sürümde API ve form tarafında tam olarak `1`dir.
- Personel, araç ve saha kartlarına yetkili düzenleme eylemleri eklendi. Araç
  düzenleme endpoint'i `PATCH /api/vehicles/:id` olarak açıldı ve bölge kapsamı
  servis katmanında doğrulanır. Saha ataması olmayan yöneticinin düzenlenmesi
  mevcut coğrafi kapsamını korur.
- `npm run test:rotachat-realtime` destek ticket'inin `ticket:created` olayını
  admin socketinde doğrular, claim ve close ile fixture'ı kapatır. Lifecycle
  smoke testi claim sonrasında `participant:added` olayını da bekler.
- `verify-rotatakip-persistence.ps1`, Docker başlatıcıyla aynı ortam seçimini
  kullanır: açıkça verilmiş dosya, ardından kök `.env`, ardından
  `.env.docker.dev`. Desktop persistence testi bu düzeltmeden sonra `4/4` geçti.

Canlı doğrulama sonucu: lifecycle `9/9`, support realtime `PASS`, RotaTakip
istemci `3/3`, API `53` + `4` koşullu skip, web `18/18`, HTTP E2E `35/35`,
persistence `4/4`; RotaChat API `75/75`, web `54/54`; iki production build
başarılı. RotaTakip `http://127.0.0.1:5174`, RotaChat
`http://127.0.0.1:5173` adresinde Docker üzerinden çalışır. Demo verisi
silinmedi; yalnız canlı form testi için araç modeli geçici değiştirilip geri
alındı. Commit/push için kullanıcı talimatı bekleniyor.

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
sekiz bot mesajıyla doğru açıldı. O turda Kişi 2/RotaTakip web kapsamına genel
listede yanlış `completed` etiketi ve arşiv kartında personel UUID'si gösterimi
bulguları bırakılmıştı. İkisi de 6 Ağustos demo kapanış devamında düzeltildi;
backend verisi başından beri doğruydu.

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

### 6 Ağustos Son Canlı Kapanış Bulguları

- RotaChat bot-arşivli iş grupları için etkili arşiv filtresi eklendi. Arşiv
  endpoint'i sayfalıdır; frontend 25 kayıtlık sayfaları IntersectionObserver ile
  yükler. Grup adapter'ına `isChannel` eklenerek Arşiv sekmesine tıklayınca oluşan
  tam React çöküşü giderildi.
- Arşiv davranışı API unit testi, 57 web unit testi, Playwright E2E paketinin tamamı,
  gerçek Docker tarayıcı tıklaması ve lifecycle içindeki aktif/arşiv liste
  kontrolleriyle doğrulandı. Arşivli iş grubu açıldı ve bot mesajları okundu.
- RotaTakip kalıcı `decline` yolu, kaydı yazdıktan sonra reddeden personel için
  yeniden kapsam kontrolü yapıp `403` döndürüyordu. Sonuç iç okumayla döndürülür;
  sonraki normal liste okumalarında iş reddeden kişiden gizlenmeye devam eder.
- Canlı RotaTakip personel ekranında gerçek bir iş kabul edildi, ayrı iş reddedildi
  ve iki fixture da superadmin ile iptal edilerek aktif liste temizlendi.
- Lifecycle artık claim -> pause -> yeniden claim akışını da kapsar; personel
  serbestleşirken araç onda kalır ve iş tekrar havuza düşer. 10 outbox eventi,
  arşiv liste yerleşimi ve açık araç bırakma birlikte `9/9` geçti.

Son sayılar: RotaTakip istemci `3/3`, API `54` pass + `5` koşullu skip, web
`18/18`, HTTP E2E `35/35`, persistence `5/5`; RotaChat API `76/76`, web `57/57`,
Playwright `41/41`; lifecycle `9/9` ve support
realtime `PASS`. Branch halen
`codex/mvp-completion`; bu devam değişiklikleri commitlenmedi ve pushlanmadı.

### 6 Ağustos 2026 - sade demo hesapları

Demo kullanıcıları veri ilişkileri korunarak kısa adlara taşındı. Güncel kalıp
`<emir|sima|asli>.<admin|bolge|il|saha|personel>@rota.demo`, bütün hesapların
şifresi `rota1234`. Tam tablo README içindeki `Demo hesaplari` bölümünde.

Seed legacy e-postayı veya yeni e-postayı bulup aynı kullanıcı ID'sini günceller;
ikinci çalıştırma yeni kullanıcı üretmez. `npm run test:demo-accounts` 15 hesabın
RotaTakip ve RotaChat girişlerini, token üretimini ve RotaTakip rol eşleşmesini
canlı servislerde doğrular; eski şifre ve legacy e-posta da `401` vermelidir.
Değişiklikler halen commitlenmedi ve pushlanmadı.

### 6-7 Ağustos 2026 - personel durum ekranı ve HTTP cache

Personel navigasyonu tek `İşler` sekmesinde birleştirildi. Aktif iş sayısı
sıfırsa havuz, sıfırdan büyükse mevcut iş ve ilerleme butonları aynı sekmede
gösterilir; pause sonrası görünüm kendiliğinden tekrar havuza döner. Reset öncesi
bu davranış Emir personel hesabındaki aktif iş üzerinde doğrulandı; ilgili eski
iş 7 Ağustos demo veritabanı temizliğinde kaldırıldı.

Personel claim işlemi başarılı olduğunda RotaTakip web aynı `İşler` sekmesinde
mevcut iş görünümüne geçer. Durum kontrolleri `accepted` için `Ara ver` /
`Yola çık`, `en_route` için `Ara ver` / `Sahaya ulaştım`, `on_site` için
`Ara ver` / `Bitirdiğimi bildir` olarak sunulur. İstek boyunca tekrar gönderim
engellenir ve sonuç kartta gösterilir.

Canlı personel oturumunda yola çıkma, ara verme ve claim sonrası otomatik ekran
geçişi doğrulandı. Emir'in mevcut işine dokunulmadı; geçici fixture iptal edildi
ve kullanılan mevcut Sima test işi tekrar `accepted` durumuna getirildi.

RotaTakip API bootstrap'ı Express `etag` desteğini kapatır ve tüm yanıtlara
`Cache-Control: no-store` ekler. Bunun nedeni, authenticated GET isteğinin
yenilemede `304` döndürüp SPA ekranını boş bırakabilmesiydi. Yeni HTTP E2E testi
stale `If-None-Match` ile de `200`, `no-store` ve ETag bulunmamasını doğrular.

RotaTakip web `18/18`, HTTP E2E `36/36`, API build ve web production build
geçti. Docker Hub'a erişimde geçici TLS/sertifika hatası olduğundan en son
frontend Dockerfile build'i tamamlanamadı. `/api` ile yerel üretilen eşdeğer
production bundle çalışan container'a kopyalanıp `rotatakip-web:local` olarak
kaydedildi. Ağ düzeldiğinde normal `docker compose build rotatakip-web` yeniden
çalıştırılmalıdır. Bu devam değişiklikleri commitlenmedi ve pushlanmadı.

### 7 Ağustos 2026 - desktop database reset ve zengin built-in seed

Kullanıcı isteğiyle desktop database, geri dönüş yedeği alındıktan sonra tamamen
temizlendi. Yedek repo dışında
`C:\Users\WİN11\RotaPlatformBackups\pre-builtin-demo-reset-20260807-000934.dump`
konumundadır. `public` şeması yeniden oluşturuldu; 21 migration, 55 index ve
27 foreign key audit'i geçti.

Built-in bootstrap ve güncellenen idempotent seed iki kez çalıştı. Son durum:
24 kullanıcı, 7 bölge, 14 il, 28 saha, 56 uygun araç, 28 bekleyen iş, 0 support
ticket ve 28/28 tamamlanmış RotaChat outbox olayı. 28 iş grubu ile bunların
yönetim sohbetleri toplam 56 conversation üretti. Bütün servisler `healthy`.

Built-in personel e-postaları `emir.personel@rota.demo`,
`sima.personel@rota.demo`, `asli.personel@rota.demo` global demo coğrafi
kapsamına sahiptir. Canlı API kontrolünde üç hesabın her biri 28 iş, 28 saha ve
56 araç gördü. Bu istisna yalnız üç açık e-posta için geçerlidir; başka
personeller normal region/province/site kurallarında kalır. API unit paketi
`58 passed + 5 conditional skip` geçti. Değişiklikler commitlenmedi ve
pushlanmadı.

### 7 Ağustos 2026 - İşler UI kapanışı

RotaChat İşler ekranının iki kolonu desktopta bağımsız kaydırılır; action bar
sabit görünür alandadır. Mobilde listelere ayrı maksimum yükseklik verildi.
Yeni `/api/operations/work-orders/current` köprüsü yalnız kısa ömürlü personel
tokenıyla bütün görünür işleri okur ve aktif durumdaki, oturum personeline ait
tek işi döndürür. Frontend aktif iş varsa havuzu gizleyip `Şu anki iş` kartını
gösterir. Canlı bridge testi `DEMO-WO-001` ile geçti ve SQL fixture geri alındı.

RotaTakip araması bütün iş liste ekranlarına bağlandı ve saha/map pin/açıklama
dahil dokuz alanda çalışır. Login parola alanına `Eye/EyeOff` ikonlu,
`aria-label` ve tooltip taşıyan göster/gizle düğmesi eklendi.

Doğrulama: RotaChat API `77/77`, RotaChat web `58/58`, RotaTakip web `26/26`;
RotaChat typecheck, iki web production build'i, RotaTakip lint ve RotaChat
API build geçti. `rotachat-api:local`, `rotachat-web:local` ve
`rotatakip-web:local` normal Dockerfile akışıyla yeniden build edilip Compose'a
alındı. Değişiklikler commitlenmedi ve pushlanmadı.

### 7 Ağustos 2026 - TR/EN, açık/koyu tema ve UX kapanışı

RotaTakip'e `ui-preferences.tsx` ile kalıcı Türkçe/İngilizce ve açık/koyu
tema sağlayıcısı eklendi. Giriş, üst bar ve profil ayarları tercihleri yönetir;
görünür sabit metinler, roller, iş durumları, formlar ve tarih biçimleri dile
bağlıdır. Operasyon paneli nötr yüzey/koyu yeşil palete alındı. Mobil tabloda
ikincil sütunlar gizlenerek 390 px yatay taşma giderildi; masaüstü ve mobil
açık/koyu ekranlar Playwright ile görsel olarak kontrol edildi.

RotaChat bilinen RotaTakip otomasyon mesajlarını kullanıcının seçili dilinde
render eder. Dönüşüm Message, MessageSearchPanel, Bookmark ve
EmbedConversation akışlarında ortaktır; veritabanındaki eski bot mesajları da
çevrilir. Tanınmayan sistem metni ve kullanıcı mesajı aynen kalır.

İş kabulü ardından RotaChat'te iş kodu/başlık/konum, kabul durumu, atanan
araç ve sonraki durum adımını gösteren responsive modal açılır. Türkçe
desktop ve İngilizce koyu mobil canlı sayfa testi geçti.

Son sayılar: RotaChat web `67/67`, API `81/81`; RotaTakip web `26/26`, API
`59 pass + 5 conditional skip`, persistence `5/5`; demo hesapları `15/15`,
lifecycle `9/9`, support realtime `PASS`. İki web ve iki API production build'i
geçti. Bu kapsam `codex/mvp-completion` teslimatında birlikte toplandı.

### 7 Ağustos 2026 - minimum efor kurulum ve Cloudflare yayını

Pull sonrasında önerilen local başlangıç komutu artık:

```powershell
npm.cmd run platform:start
```

Komut varsa `.env`, yoksa `.env.docker.dev` kullanır; Docker image build,
migration, bootstrap, seed ve readiness işlerini tek akışta tamamlar. Hostta
uygulama bağımlılıklarını ayrıca kurmak gerekmez. Image'lar güncelse
`platform:start:fast`, yalnız kontrol için `platform:check` kullanılabilir.

Geçici internet yayını:

```powershell
npm.cmd run platform:publish
```

Bu komut Docker içindeki resmi `cloudflare/cloudflared` image'ıyla RotaChat ve
RotaTakip için iki Quick Tunnel açar. RotaChat frontend/API/Socket.IO ve
RotaTakip frontend/API public readiness kontrolünden geçmeden başarı yazmaz.
RotaTakip API yayın sırasında public RotaChat hostuna bağlanır; bu nedenle iş
detayındaki sohbet iframe'i dışarıdan da açılır.

```powershell
npm.cmd run platform:unpublish
npm.cmd run platform:stop
```

İlk komut yalnız tünelleri kapatır, iframe bağlantısını `localhost:5173`e geri
döndürür ve local stack'i açık bırakır. İkinci komut public erişimle local
servisleri birlikte durdurur; PostgreSQL volume'unu silmez.

Akış gerçek Quick Tunnel ile uçtan uca denendi: iki public URL, iki frontend,
iki API, Socket.IO handshake, RotaTakip public admin login, iş listesi ve public
RotaChat hostlu embed endpoint'i geçti. Ardından yayın kapatıldı; iki tunnel
container'ı ve `.runtime` state dosyası kaldırıldı, local iframe hostu geri
döndü ve altı uzun ömürlü Compose servisi healthy kaldı.

### 7 Ağustos 2026 - built-in veri belgesi ve main teslimi

RotaChat altı sabit automation kullanıcısı (`automationId` 1-6, parola
`123456`) ile RotaTakip 15 rol hesabı (parola `rota1234`) koddan ve canlı
PostgreSQL'den ayrı ayrı doğrulandı. Yedi bölge, 14 il, 28 saha, 56 araç ve 28
seed iş emrinin bütün ayrıntıları `devdocs/BUILT_IN_DEMO_DATA.md` dosyasına
yazıldı. Eski volume'da kalabilen `admin@example.com` ve
`personel@example.com` hesaplarının temiz seed parçası olmadığı da belirtildi.

README, demo runbook, full-stack Docker ve iki uygulamalı Cloudflare yayın
belgeleri güncel komutlarla eşleştirildi. MVP completion kapsamı main teslimi
öncesinde `platform:start`, beş readiness kontrolü ve gerçek iki Quick Tunnel
akışıyla doğrulandı. `output/` klasörüne dokunulmadı.

### 7 Ağustos 2026 - current-work UI ve iki temalı RotaTakip

RotaChat `İşler` sekmesindeki aktif iş görünümü yeniden tasarlandı. Önceki
720 px küçük kart ve dikey merkezleme kaldırıldı; panel 1080 px'e kadar çalışma
alanını kullanır. Başlık, durum rozeti, kabul/yol/saha/tamamlama ilerleme hattı,
iş açıklaması, konum, saha adresi, operatör, iş tipi, araç ve açılış tarihi aynı
ekranda gösterilir. Durum eylemleri sağdaki komut alanındadır; tamamlanmayı
bildirmiş personel bunun yerine sorumlu onayı beklendiğini görür. Dar ekranda
detay ve komut alanı tek sütuna iner.

RotaTakip açık tema eski ürün görünümüne geri bağlandı: sıcak açık yüzeyler,
turuncu vurgu ve turuncu gradient sidebar/login kullanılır. Koyu tema güncel
koyu yeşil operasyon tasarımında kaldı. Tema düğmesi aynı component ve
yerleşim üzerinde bu iki token seti arasında geçiş yapar.

Canlı `emir.personel@rota.demo` oturumunda RotaChat `DEMO-WO-022` paneli ve
RotaTakip dashboard'un açık/koyu halleri gerçek Docker servislerinde görsel
olarak kontrol edildi; yatay taşma görülmedi. RotaChat web `67/67`, RotaTakip
web `26/26`; RotaChat typecheck, RotaTakip lint ve iki web production build'i
geçti. Compose'un PostgreSQL, iki API, iki web ve Java webhook servisleri
`healthy`. Kapsam `emir/ui-theme-refinement` üzerinden `main`e alındı;
`output/` değişmedi.
