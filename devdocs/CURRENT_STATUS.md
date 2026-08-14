# Rota Platform Güncel Geliştirme Durumu

## CI, dokümantasyon ve tam doğrulama - 14 Ağustos 2026

- Güncel `main` tabanı `619db69` üzerinde GitHub Actions incelendi. Secret Scan,
  Java Webhook, RotaChat API ve RotaTakip iş akışları yeşildi. RotaChat Web CI'da
  yalnız Playwright konum paylaşımı senaryosu eski composer davranışını beklediği
  için hata vardı.
- Konum testi güncel modal ve kalıcı harita mesajı davranışına geçirildi. Tam
  tarayıcı turunda ortaya çıkan yönetim denetimi satır belirsizliği mesaj kimliğiyle,
  iş kabul fixture'ındaki araç uygunluğu ise `eligibleVehicleIds` sözleşmesiyle
  düzeltildi. Playwright sonucu `41/41` başarılıdır.
- Yaşam döngüsü smoke testi kirli geliştirme verisinde manuel aktif işe dokunmadan
  uygun personel seçer hale getirildi. Platform ve v0.2 smoke scriptlerinin
  environment önceliği `ROTAPLATFORM_ENV_FILE -> .env -> .env.docker.dev` olarak
  başlangıç scriptiyle eşitlendi.
- Yerel doğrulama sonuçları: RotaChat API `90/90` ve e2e `18/18`; RotaTakip API
  `91` başarılı (`6` veritabanı testi ilgili pakette ayrı koşul için atlandı),
  RotaTakip web `31/31`, ortak istemci `3/3 + 1/1`, Java webhook `20/20`,
  Playwright `41/41`.
- Docker imajları sıfırdan kuruldu; iki frontend, iki API, Socket.IO, PostgreSQL
  ve Java webhook readiness kontrolleri geçti. Demo hesapları `27/27`, RotaChat
  yaşam döngüsü `9/9`, v0.2 operasyon kabulü `10/10` başarılıdır.
- Kök ve standalone RotaChat web bağımlılık taramalarında açık sayısı `0`'dır.
  Standalone kilit dosyasındaki `socket.io-parser` ve yalnız geliştirme zincirindeki
  `nanoid` güvenli patch sürümlerine yükseltildi; temiz Docker `npm ci` çıktısı da
  `0 vulnerabilities` vermektedir.
- Kök README sıfır clone'dan kullanıma, demo rollere, günlük komutlara,
  environment/kalıcılık davranışına ve sorun gidermeye göre yenilendi.
  `docs/full-stack-docker.md` ve yeni `docs/testing.md` ayrıntılı operasyon ve test
  kaynağıdır.
- RotaChat'in Bootstrap 5/Doot legacy Sass sınırı Vite yapılandırmasında izole
  edildi; daha önce her build'de üretilen `351` deprecation uyarısı kaldırıldı.
  RotaTakip ExcelJS export'u ayrı lazy chunk olarak korunurken ilk yüklenen entry
  chunk'larına gerçek `500 KB` bütçe kapısı eklendi. Entry JS `303.91 KB`, yalnız
  export sırasında yüklenen Excel chunk'ı `934.08 KB` ölçüldü.
- Teknik borç turunda RotaChat web `86/86`, RotaTakip web `31/31` test; iki
  typecheck/production build ve kök npm audit (`0` açık) başarılıdır.

Son doğrulama: 14 Ağustos 2026

## v0.2 uygulama güncellemesi - 11 Ağustos 2026

- V0.2 saha operasyon paketi tamamlandı. Personel sertifikaları iş kabulünde doğrulanır;
  zorunlu iş güvenliği maddeleri sahaya geçişi, zorunlu genel maddeler bitirme bildirimini
  engeller.
- İş emrinde malzeme planı/kullanımı, eksik malzeme notu, teknik dosya, hasar fotoğrafı,
  müşteri imzası ve teslim fotoğrafı tutulur. Müşteri onayı zorunlu seçilen iş kanıt
  yüklenmeden yönetim tarafından kapatılamaz.
- İş devri yönetici onaylıdır; atama geçmişi korunur. İş bağımlılıkları kabulü bloke eder;
  gecikme, erteleme ve escalation bilgileri kalıcı ve denetlenebilirdir.
- İş emri şablonları, çevrimdışı oluşturma kuyruğu, CSV export, yazdır/PDF ve açıklamalı
  iptal akışı eklendi. Personel sertifikaları yönetim ekranından doğrulanabilir.
- `20260811234500_field_operations_pack` gerçek Docker PostgreSQL'e uygulandı. API
  `76/76`, web `29/29`, iki production build, 31 migration ve veritabanı audit'i geçti;
  yeni rotalar gerçek superadmin tokenıyla smoke test edildi.

- Opsiyonel AI, bildirim/escalation ve harici takvim entegrasyonları dışındaki v0.2
  backlog tamamlandı. RotaTakip ana menüsüne hedef bitişleri öncelik/SLA bilgisiyle
  gösteren responsive operasyon ajandası eklendi.
- Yeni iş arayüzünde planlanan başlangıç kaldırıldı; deadline seçilirse servis teknik
  başlangıcı oluşturma anı olarak saklıyor. Personel ve araç adayları arama, toplu
  seçim, rastgele adet, aktif iş filtresi ve iş yükü sıralaması sunan tam ekran seçim
  yüzeylerinde yönetiliyor.
- RotaChat metin, ek ve görsel mesaj menülerinden RotaTakip yeni iş formuna kaynak
  mesaj kimliği/bağlantısı ve açıklamasıyla taslak aktarılır. Öncelik kalıcı iş emri
  alanıdır; oluşturma ve düzenleme ekranlarında yönetilir.
- Checklist kanıtı artık gerçek JPEG/PNG/WebP/PDF/metin dosyası olabilir. 10 MB sınırı,
  MIME doğrulaması, rol/aktif ekip kontrolü ve korumalı indirme endpointi bulunur.
- Bitirme bildirimi personeli yeni işe uygun hale getirirken RotaChat iş grubundaki
  üyeliğini korur. Grup yalnız yetkili yönetimin `completed` kararıyla arşivlenir.
- Yeni migration `20260811233000_checklist_evidence_files` gerçek PostgreSQL'e
  uygulandı. Prisma doğrulaması, RotaTakip API `76/76`, web `29/29`, kalıcılık
  `6/6`, RotaChat API `89/89`, web `70/70`, production/Docker buildleri,
  veritabanı audit'i ve platform readiness geçti.

- RotaChat mesaj alanına rol duyarlı slash komut paleti eklendi. Sohbet ekranları ve
  sohbet işlemleri ile RotaTakip iş/araç/saha/personel akışları `/` komutlarıyla
  çalıştırılabilir.
- Komut önerisine tıklamak veya `Tab` tuşuna basmak baloncukta gösterilen tam kullanım
  örneğini mesaj alanına doldurur. Komut açıklamaları, sonuçları, rol/durum adları ve
  kullanıcıya gösterilen hata metinleri Türkçedir; yönetim durum komutları Türkçe durum
  adlarını da kabul eder.
- Komut yanıtları sohbet geçmişine yazılmaz. RotaTakip işlemleri ortak veritabanı
  kimliğinden üretilen kısa ömürlü token ile hedef API'ye iletilir; global kapsam dahil
  rol ve coğrafi yetki denetimi hedef serviste korunur.
- Salt-okunur gruplarda mesaj gönderimi kapalı kalırken komut alanı kullanılabilir.
  RotaChat API `89/89`, web `70/70`, iki production build, Docker image buildleri ve
  tam platform readiness temizdir. Personel/il sorumlusu/global personel API smoke
  testi ile masaüstü ve 390 px tarayıcı görünümü doğrulandı.

- İş emrine planlanan başlangıç ve hedef bitiş zamanı eklendi. Başlangıç gecikmesi,
  yaklaşan hedef, SLA ihlali ve zamanında tamamlanma API tarafından canlı hesaplanır.
- Yönetim genel bakışında SLA dikkat sayacı, durum rozeti ve bölge/il/saha/iş tipi
  filtreleri; iş detayında plan ve hedef zamanları bulunur.
- Yeni migration: `20260811223000_work_order_sla`. API testi `75/75`, production
  build, gerçek PostgreSQL migration ve platform readiness temizdir.
- İş emrine sıralı kontrol listesi eklendi. Maddeler zorunlu/isteğe bağlı ve kanıt
  notu gerekli olacak şekilde tanımlanabilir; tamamlayan kullanıcı ile zaman damgası
  PostgreSQL'de saklanır.
- Aktif ekipteki herhangi bir personel ortak listeyi günceller. Ekip dışındaki
  kullanıcılar madde değiştiremez ve zorunlu maddeler bitmeden personel tamamlama
  bildirimi yapamaz.
- Yeni migration: `20260811213000_work_order_checklists`. API testi `68/68`, web
  testi `29/29`, production build ve gerçek API yaz/oku smoke testi temizdir.
- İş ilerlemesi artık iş emri seviyesinde ortaktır. Kabul edilen ekip üyelerinden
  herhangi biri ortak durumu ilerletebilir. RotaChat iş detayında yinelenen kişisel/ekip
  ilerleme alanları kaldırıldı; ortak adım çubuğu ile son durum güncellemesini yapan kişi
  ve zaman korunur.
- Bitirme bildirimi tüm ekibi yeni iş için müsait yapar; iş, araç ve RotaChat grubu
  yönetim onayına kadar açık kalır.
- Bilinen P0 sapma: mevcut uygulamada `completed_pending_approval` geçişinde assignment
  kayıtları serbest bırakıldığı için RotaChat üye senkronizasyonu personeli gruptan
  çıkarabiliyor. Doğru hedef davranış, personelin grupta kalması ve grubun yalnız
  yetkili yönetici işi `completed` yaptığında arşivlenmesidir. Düzeltme
  `devdocs/V0.2_BACKLOG.md` dosyasına alınmıştır.
- Kalıcı kişisel aday listeleri ve uygun araç listeleri eklendi. Ekip dolduğunda
  bekleyen diğer adaylıklar transaction içinde sona erer.
- Yeni iş ekranı aday personelleri ve kullanılabilecek araçları seçtirir. Araçsız iş
  desteklenir; araç gereken işte uygun araç zorunludur ve iş başına en fazla bir
  aktif araç veritabanı indeksiyle korunur.
- Coğrafi erişim demo e-postalarından çıkarılıp kalıcı kapsam verisine taşındı.
  Normal roller bölge/il/saha kapsamıyla sınırlıdır; `isGlobalScope` taşıyan yönetici
  veya personel hesabı rol yetkilerini koruyarak tüm haritayı görebilir.
- Demo seed 27 Rota hesabı üretir: üç admin ve her admin dışı rol için normal/global
  çiftler. Admin doğrudan globaldir; `superbolge`, `superil`, `supersaha` ve
  `superpersonel` hesapları tüm demo coğrafyasını görür.
- Eski global `*.personel@rota.demo` UUID'leri ve ilişkileri `superpersonel`
  kimliğine taşınır. Yeni normal personeller yalnız kendi sahalarındaki işlere
  adaydır; yöneticiler bölge, il veya saha yetki alanları dışındaki veriyi göremez.
- Yeni migration'lar: `20260811180000_shared_work_progress`,
  `20260811190000_work_candidates_and_eligible_vehicles` ve
  `20260811200000_global_personnel_scope`.
- Prisma şeması, RotaTakip API unit testleri `68/68`, web testleri `29/29`,
  production build ve gerçek PostgreSQL kalıcılık testleri `6/6` temizdir.
- Docker PostgreSQL üzerinde 29 migration uygulandı; veritabanı denetimi 55 indeks
  ve 27 foreign key ile geçti. RotaChat/RotaTakip readiness kontrollerinin tamamı
  başarılıdır.

Son güncelleme: 11 Ağustos 2026

## v0.2 çalışma özeti ve atama modeli

- Personel hesabına özel `Çalışma özeti` görünümü eklendi. Personelin katıldığı
  işler ortak saha süresi ve yol süresiyle listelenir.
- Ödeme ve hakediş platform kapsamından çıkarıldı. Ekran para veya tarife göstermez;
  operasyonel süreler saniye hassasiyetinde korunur.
- Masaüstü ve 390 px mobil görünüm tarayıcıda doğrulandı; RotaTakip web testleri
  `29/29` ve production build geçti.
- Genel havuz yerine kalıcı kişisel aday listesi uygulanır. Yönetici birden fazla
  coğrafi olarak uygun personeli aday gösterir; kabul ve ret yalnız adaydan gelir.
- İş, personel ve araç görünürlüğü bölge/il/saha kapsamına göre servis katmanında
  doğrulanır. Üç global süperpersonel hesabı bütün haritayı görebilir.

## v0.2 iş bazlı araç ve süre modeli

- Araç atamaları personel zimmeti olmaktan çıkarılıp iş emri kaynağı haline
  getirildi. Yönetici uygun araç listesini belirler; işte en fazla bir aktif araç
  bulunur ve araç aynı anda yalnız bir aktif işe bağlanabilir.
- Araç bağlayan personel yalnız denetim geçmişinde tutulur. Araç yönetim onaylı
  tamamlama veya iptal sonrasında yeniden müsait olur.
- `enRouteAt`, `onSiteAt` ve bitirme bildirimi iş emri seviyesinde ortak saklanır.
  Saha süresi `on_site` ile `completed_pending_approval` arasında saniye olarak
  hesaplanır. Yol ve saha süreleri yalnız operasyonel raporlama içindir.

## Güncel Patch: v0.1.1

- `v0.1.0` ürün kapsamı korunarak temiz clone/pull sonrasında tek komutlu yayın
  akışı sağlamlaştırıldı. Ayrıntılar `devdocs/STABLE_RELEASE_V0.1.1.md` içindedir.
- `npm.cmd run platform:publish`, hostta `npm install` veya `cloudflared`
  gerektirmez; Docker Desktop kapalıysa Windows'ta başlatmayı dener ve izlenen
  `.env.docker.dev` demo ayarlarını kullanır.
- Local web/API/Socket.IO kontrolleri ile iki public Cloudflare tüneli gerçek
  komut üzerinden doğrulandı. `platform:unpublish` tünelleri kaldırıp local
  platformu sağlıklı bıraktı.
- Public kontrol, tarayıcının kullanmadığı `curl --resolve` kestirmesinden
  arındırıldı. Normal sistem DNS'inde görünmeyen Quick Tunnel otomatik yenilenir;
  `npm.cmd run platform:publish:status` iki paylaşım adresini sonradan da denetler.
- Yeni özellik geliştirmeleri `emir/v0.2` dalında devam eder.

## Sabit Sürüm: v0.1.0

- `main`, tam kod kontrolü ve Docker doğrulamasından geçen sabit Rota Platform
  teslimidir. Ayrıntılı kalite kaydı `devdocs/STABLE_RELEASE_V0.1.md` içindedir.
- RotaTakip Swagger `http://localhost:3100/api/docs` adresinde varsayılan açıktır;
  `ROTATAKIP_SWAGGER_ENABLED=false` ile kapatılabilir.
- Kök ve RotaChat bağımsız lockfile auditleri temizdir. Docker Compose güncel
  kaynaklardan yeniden kurulmuş ve altı uzun ömürlü servis `healthy` olmuştur.
- Yeni geliştirmeler `emir/v0.2` dalında devam edecektir. Aşağıdaki tarihsel
  branch notları yalnız önceki turların kaydıdır.

## Son Tur: Araç Zimmeti ve Yönetim Geçmişi

- RotaChat API'ye `POST /api/operations/vehicles/:vehicleId/release` eklendi.
  Köprü yalnız ortak veritabanında `personnel` olan kullanıcı için kısa ömürlü
  token üretir; RotaTakip personelin yalnız kendi zimmetini bırakmasına izin
  verir ve audit kaydını `manual` olarak kapatır.
- RotaChat `İşler` ekranında zimmetli araç seçili iş filtresinden bağımsız bir
  panelde görünür. Personel aktif işi varken de plaka, model, konum ve alınma
  zamanını görüp aracı bırakabilir.
- RotaTakip araç geçmişi API'si personel adı, iş kodu/başlığı ve bırakan kullanıcı
  özetlerini döndürür. Yönetim rolleri Araçlar ekranında aktif zimmeti doğrudan,
  bütün geçmişi açılır zaman çizelgesinde görür. Saha sorumlusu salt okunur;
  il/bölge/süperadmin gerekçeli zorla bırakma yetkisini korur.
- Canlı akışta `DEMO-WO-028` ve `21 RTA 053` claim edildi, araç RotaChat
  arayüzünden bırakıldı, zengin yönetici geçmişi okundu ve iş tekrar `paused`
  durumuna alındı. Playwright iki yeni masaüstü görünümü kontrol etti.
- Doğrulama: RotaChat API `81/81`, web `65/65`; RotaTakip API `59/59` + `5`
  koşullu skip, web `26/26`, PostgreSQL persistence `5/5`. Dört production build
  ve Docker buildleri geçti; altı uzun ömürlü servis `healthy`.
- Paylaşılan geliştirme ortamı belgelenen `rota-platform-dev-postgres-data`
  volume'ünde çalışır. Önceki `chat-app-demo_postgres_data` volume'u korunur.

## Önceki Tur: İş İlerlemesi ve Bookmark Odağı

- RotaChat API'ye `PATCH /api/operations/work-orders/:workOrderId/status`
  eklendi. Personel, RotaTakip'teki mevcut kontrollerin yanında RotaChat `İşler`
  kartından da yola çıkabilir, sahaya ulaşabilir, ara verebilir veya bitirme
  onayı isteyebilir.
- RotaChat havuzu 5 saniyede bir sessiz yenilenir. Ara verilen iş hem RotaChat
  hem RotaTakip havuzunda `Ara verildi` ve `updatedAt` tarihiyle görünür. Araç
  seçimi başka işe geçmeden açık komutla temizlenebilir.
- Arşivli sohbet bookmark'ı açılırken bookmark zamanına göre hedef mesajı içeren
  sayfa yüklenir; sohbet açıldıktan sonra mesaj ortalanır ve vurgulanır.
- Demo seed yeniden çalıştığında personel uygunluğunu ve araç zimmetini artık
  `available` değerine zorlamaz; çalışma anındaki durum korunur.
- Canlı Docker testinde `DEMO-WO-025`, RotaChat üzerinden
  `accepted -> en_route -> paused` akışını geçti ve tarihli olarak havuza döndü.
  Görünüm testi için kayıt `paused` bırakıldı.
- Doğrulama: RotaChat API `79/79`, RotaChat web `64/64`, RotaTakip API `58/58`
  - `5` koşullu skip, RotaTakip web `26/26`; dört production build ve normal
    Dockerfile buildleri geçti. Altı uzun ömürlü Compose servisi `healthy`.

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
Bu görsel kontrolde `completed` kayıtların `Ara verildi` etiketiyle eşlenmesi ve
arşiv kartında personel adı yerine profil UUID'si gösterilmesi bulunmuştu. İki
RotaTakip web bulgusu 6 Ağustos demo kapanış turunda düzeltildi; API ve
PostgreSQL verisi başından beri doğruydu.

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

### 6 Ağustos Demo Kapanış Doğrulaması

- Personelin araç zorunlu işi alamıyor görünmesine neden olan seçim akışı
  düzeltildi. Uygun araçlar coğrafi kapsama göre süzülür; ara verilmiş işte
  personelin üzerinde kalan araç RotaTakip ve RotaChat'te otomatik seçilir.
  İsteğe bağlı araçlı işlerde otomatik araç ataması yapılmaz.
- RotaTakip kabul ekranı artık API hata mesajını satır içinde gösterir, işlem
  sürerken tekrar gönderimi engeller ve başarısız istekte seçimi korur.
- Sekiz backend iş durumu kullanıcıya ayrı etiketlerle gösterilir. İlk sürümün
  tek aktif personel modeli hem API'de hem oluşturma/düzenleme formunda açıkça
  `1` ile sınırlandı; çok personelliymiş gibi çalışan sahte bir kontrol kalmadı.
- Süperadmin personel, saha ve araç kayıtlarını web üzerinden düzenleyebilir.
  Bölge sorumlusu kendi kapsamındaki araçları düzenleyebilir; araç `PATCH`
  endpoint'i aynı coğrafi kapsam kontrollerini uygular. Saha ataması bulunmayan
  yönetici kaydı düzenlenirken mevcut bölge/il kapsamı korunur.
- Persistence doğrulama scripti desktopta önce kök `.env`, yoksa
  `.env.docker.dev` seçecek biçimde Docker başlatma scriptiyle eşitlendi.
- Destek ticket realtime smoke komutu ve lifecycle testinde gerçek
  `participant:added` Socket.IO doğrulaması eklendi.

Son doğrulama: RotaTakip istemci `3/3`, API `53` geçiş + `4` koşullu skip, web
`18/18`, HTTP E2E `35/35`, PostgreSQL persistence `4/4`; RotaChat API `75/75`,
web `54/54`; iki production build, canlı lifecycle `9/9` ve destek ticket
realtime smoke testi geçti. Araç/personel/saha düzenleme formları gerçek Docker
API ve mevcut PostgreSQL üzerinde gönderilerek kontrol edildi; geçici araç model
değişikliği test sonunda geri alındı.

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

### 6 Ağustos Arşiv ve Personel Yanıtı Kapanışı

- Bot tarafından `status=archived` yapılan iş grupları artık kullanıcı tercihi
  olmasa da etkili biçimde arşivlidir. `GET /api/conversations?archived=true`
  yalnız arşivi, `archived=false` yalnız aktif sohbetleri sayfalı döndürür.
- RotaChat Arşiv sekmesi 25 kayıtlık sayfaları görünür alanın sonuna gelindikçe
  yükler. Grup dönüştürücüsündeki eksik `isChannel` işareti giderildi; bot iş
  grupları kişi bileşeninde render edilip ekranı çökertmez.
- Personelin kalıcı veritabanında iş reddetmesi kaydı yazdıktan sonra kendi
  kapsam okumasıyla `403` üretiyordu; persistence yolu bellek içi davranışla
  eşitlendi. Reddeden kişi işi artık görmez, iş diğer uygun personele açık kalır.
- Lifecycle smoke testi ara verme, personelin serbest kalması, aracın personelde
  kalması, işin havuza dönmesi ve aynı araçla yeniden claim adımlarını da gerçek
  PostgreSQL ve iki API üzerinde doğrular. Outbox kontrolü bu akışta 10/10 event
  bekler.
- Canlı tarayıcıda RotaTakip personel hesabıyla hem kabul hem reddet eylemleri,
  RotaChat'te bot arşivli grubun listelenmesi ve okunması doğrulandı. Test için
  açılan geçici işler sonunda iptal edildi.

Güncel doğrulama: RotaTakip istemci `3/3`, API `54` geçiş + `5` koşullu skip,
web `18/18`, HTTP E2E `35/35`, PostgreSQL persistence `5/5`; RotaChat API
`76/76`, web `57/57`; Playwright E2E paketinin
tamamı `41/41` geçti, lifecycle `9/9` ve support realtime smoke `PASS`.
RotaChat production build/typecheck ile iki güncel Docker image build'i geçti.

### Sade demo hesapları (6 Ağustos 2026)

- Üç ekip üyesinin beşer rol hesabı kısa e-posta düzenine taşındı:
  `<emir|sima|asli>.<admin|bolge|il|saha|personel>@rota.demo`.
- On beş hesabın ortak demo şifresi `rota1234` oldu.
- Seed eski uzun e-postayı bularak aynı `User.id` kaydını günceller; mevcut iş,
  mesaj ve denetim ilişkileri kopmaz. Seed tekrar çalıştırılabilir.
- `npm run test:demo-accounts`, 15 hesabın tamamında hem RotaTakip hem RotaChat
  girişini canlı API'ler üzerinden sınar ve rol eşleşmelerini doğrular. Ayrıca eski
  şifrenin ve eski uzun e-posta kalıbının artık reddedildiğini kontrol eder.

### Personel durum güncelleme akışı (6-7 Ağustos 2026)

- Personel menüsünde ayrı `Bekleyen İşler` ve `Aktif İşler` yerine tek `İşler`
  sekmesi kullanılır. Aktif işi varsa mevcut iş ve durum eylemleri, aktif işi
  yoksa claim edebileceği iş havuzu otomatik gösterilir.
- Personel bir işi kabul ettiğinde aynı `İşler` sekmesi otomatik olarak mevcut
  iş görünümüne geçer; durum kontrollerini bulmak için yeniden gezinmek gerekmez.
- Kabul edilen işte `Ara ver` ve `Yola çık`, yoldaki işte `Ara ver` ve
  `Sahaya ulaştım`, sahadaki işte `Ara ver` ve `Bitirdiğimi bildir` eylemleri
  gösterilir. İstek sürerken butonlar kilitlenir; başarı ve API hatası kart
  içinde gösterilir.
- Canlı Docker verisinde personel hesabıyla `accepted -> en_route`,
  `accepted -> paused` ve aynı işi yeniden claim etme akışları doğrulandı.
  Geçici test işi iptal edildi, daha önce var olan test işi başlangıçtaki
  `accepted` durumuna getirildi.
- Kimlik doğrulamalı GET isteklerinde tarayıcının boş `304` yanıtıyla ekranı
  boş bırakmaması için RotaTakip API `etag` üretimini kapatır ve
  `Cache-Control: no-store` döndürür. HTTP E2E kapsamı bu davranışı doğrular.
- Güncel frontend kaynak kodunun production build'i geçti. Docker Hub TLS
  hatası nedeniyle son Dockerfile build'i tamamlanamadı; aynı `/api` ayarıyla
  üretilen yerel production bundle çalışan web container'ına aktarıldı ve
  `rotatakip-web:local` imajına kaydedildi.

### Built-in demo veri yenilemesi (7 Ağustos 2026)

- Desktop PostgreSQL temizlenmeden önce custom-format yedek
  `C:\Users\WİN11\RotaPlatformBackups\pre-builtin-demo-reset-20260807-000934.dump`
  dosyasına alındı. Ardından `public` şeması sıfırlanıp `21/21` migration ve
  database audit yeniden çalıştırıldı.
- Eski operasyon, mesaj, destek ve test kayıtları kaldırıldı. Built-in bootstrap
  ve idempotent demo seed sonunda 24 kullanıcı (6 ellO built-in, 15 Rota rol
  hesabı ve sistem/bot hesapları), 7 bölge, 14 il, 28 saha, 56 araç ve 28
  bekleyen iş bulunur.
- Seed'deki 28 işin tamamı RotaChat outbox üzerinden işlendi: `28 completed`,
  `0 incomplete`; iş ve yönetim gruplarıyla 56 conversation oluştu.
- `emir.personel@rota.demo`, `sima.personel@rota.demo` ve
  `asli.personel@rota.demo` yalnız demo kolaylığı için global coğrafi kapsama
  sahiptir. Üç hesap da canlı API'de 28 iş, 28 saha ve 56 araç görür. Diğer
  personellerin normal bölge kısıtı değişmedi.
- Bütün uzun ömürlü Compose servisleri reset sonrasında `healthy` doğrulandı.

### İş ekranı kullanılabilirlik düzeltmeleri (7 Ağustos 2026)

- RotaChat İşler ekranında kabul bekleyen işler ve uygun araçlar masaüstünde
  ayrı kaydırma alanlarına alındı. Başlıklar ile kabul action bar'ı görünür
  kalır; uzun iş listesi yüzünden kabul butonuna ulaşmak için sayfanın sonuna
  inmek gerekmez. Mobilde iki liste kontrollü yükseklikte ayrı kayar.
- RotaChat API'ye `GET /api/operations/work-orders/current` eklendi. Personelin
  aktif işi varsa İşler sekmesi havuz yerine kod, başlık, konum ve durum içeren
  `Şu anki iş` kartını gösterir. Claim sonrasındaki yenileme de bu karta geçer.
- RotaTakip üst araması artık genel bakışın yanında personel İşler, Aktif İşler
  ve Arşiv listelerine uygulanır. Kod, başlık, açıklama, operatör, konum,
  personel, il, saha ID ve map pin alanları Türkçe büyük/küçük harf duyarlı
  olmadan aranır.
- RotaTakip giriş parolası göz simgeli erişilebilir düğmeyle gösterilip
  gizlenebilir.
- Canlı servisler arası current-work kontrolü geçici `DEMO-WO-001` atamasıyla
  geçti; fixture sonunda tekrar pending/available durumuna getirildi. RotaChat
  API `77/77`, web `58/58`, RotaTakip web `26/26`; typecheck, lint, production
  build ve üç Docker image build'i geçti.

### Dil, tema ve arayüz kapanışı (7 Ağustos 2026)

- RotaTakip'e tarayıcıda saklanan Türkçe/İngilizce ve açık/koyu tema
  tercihleri eklendi. Giriş, üst bar ve profil ayarları aynı tercihi yönetir;
  sabit ekran metinleri, rol/durum adları, formlar ve tarihler seçilen dile uyar.
- RotaTakip botunun daha önce kaydettiği ve yeni ürettiği bilinen iş emri
  otomasyon mesajları RotaChat diline göre istemcide çevrilir. Ana sohbet, arama,
  kaydedilen mesajlar ve read-only embed aynı davranışı kullanır; normal
  kullanıcı mesajlarına dokunulmaz.
- RotaChat iş kabul sonucu, iş/araç özeti ve sonraki adımı içeren responsive
  bir başarı penceresine taşındı. Türkçe-açık desktop ve İngilizce-koyu
  390 px mobil görünüm gerçek sayfada kontrollü API fixture'ıyla doğrulandı.
- RotaTakip nötr/koyu yeşil operasyon paletine alındı; koyu mod kontrastı,
  odak/hover durumları ve dar ekran iş tablosu düzeltildi. Playwright ölçümünde
  1440 px ve 390 px görünümlerin tamamında sayfa genişliği viewport ile aynıdır.

Son doğrulama: RotaChat web `20/20` dosya ve `67/67` test, RotaChat API
`16/16` suite ve `81/81` test; RotaTakip web `3/3` dosya ve `26/26` test,
RotaTakip API `59` geçiş + `5` koşullu skip ve PostgreSQL persistence `5/5`.
İki web ile iki API production build'i, `15/15` demo hesabı, lifecycle `9/9`
ve support ticket realtime smoke testi geçti. Bu kapsam MVP completion
teslimatında birlikte kaydedilmek üzere doğrulandı.

### Pull-sonrası kurulum ve Cloudflare yayını (7 Ağustos 2026)

- Yeni clone veya pull sonrasında `npm.cmd run platform:start`, hostta ayrıca
  paket kurmadan Docker üzerinden iki uygulamayı build eder; migration,
  bootstrap ve seed adımlarını çalıştırıp bütün platformu hazırlar. Kök `.env`
  varsa onu, yoksa izlenen `.env.docker.dev` dosyasını seçer.
- `npm.cmd run platform:check`; RotaChat frontend/API, Socket.IO polling
  handshake ve RotaTakip frontend/API olmak üzere beş erişim yolunu doğrular.
  `platform:start:fast`, image'lar güncelse build adımını atlar.
- `npm.cmd run platform:publish`, hosta `cloudflared` kurmadan resmi Docker
  image'ıyla RotaChat ve RotaTakip için iki ayrı Cloudflare Quick Tunnel açar.
  Public frontend/API yollarını ve RotaChat Socket.IO bağlantısını yayını
  tamamlamadan önce test eder.
- Yayın sırasında RotaTakip API public RotaChat URL'siyle yeniden oluşturulur;
  böylece iş detayındaki iframe dış ağda da doğru sohbeti açar.
  `platform:unpublish` iki tüneli kaldırır, iframe hostunu local ayara geri
  döndürür ve readiness testini tekrar çalıştırır. Komut idempotenttir.
- Gerçek Quick Tunnel testinde iki ayrı public URL oluştu. RotaChat
  frontend/API/Socket.IO, RotaTakip frontend/API, public admin login, iş listesi
  ve embed endpoint'i geçti. Embed URL'sinin public RotaChat hostunu kullandığı,
  kapatma sonrasında tekrar `localhost:5173`e döndüğü doğrulandı.

Test tünelleri kapatıldı ve `.runtime` yayın durumu temizlendi. Local altı uzun
ömürlü Compose servisi çalışır ve sağlıklıdır.

### İş kartı ve tema ayrımı (7 Ağustos 2026)

- RotaChat personel `İşler` ekranındaki küçük ve dikey ortalanmış `Şu anki iş`
  kartı, operasyon alanını kullanan geniş bir çalışma paneline dönüştürüldü.
  İş kodu ve başlığın yanında dört aşamalı süreç göstergesi; konum, adres,
  operatör, iş tipi, araç ve açılış zamanı birlikte görünür. Aktif aşamalarda
  durum güncelleme komutları, tamamlama talebinde sorumlu onayı bilgisi aynı
  panelde sunulur.
- Panel mobilde tek sütuna iner; süreç adımları iki sütunda taşmadan gösterilir
  ve komut alanı detayların altına geçer. Bilinen operatör ve iş tipi adları
  Türkçe/İngilizce kaynaklara bağlandı.
- RotaTakip tema kimliği iki görünüm olarak ayrıldı. Açık mod önceki sıcak
  turuncu RotaTakip paletini ve turuncu sidebar/login yüzeyini kullanır; koyu
  mod güncel koyu yeşil operasyon arayüzünü korur. Yerleşim ve özellikler iki
  temada ortaktır, yalnız görsel tokenlar değişir.
- Canlı Compose üzerinde RotaChat personel hesabının `DEMO-WO-022` mevcut iş
  görünümü ile RotaTakip giriş ve operasyon ekranlarının açık/koyu halleri
  tarayıcıda doğrulandı. RotaChat web `67/67`, RotaTakip web `26/26` test;
  RotaChat typecheck, RotaTakip lint ve iki production build geçti. Altı uzun
  ömürlü Compose servisi yeni image'larla `healthy` durumundadır.
- Kapsam `emir/ui-theme-refinement` branch'inde hazırlanıp `main`e
  birleştirildi; `output/` klasörüne dokunulmadı.

### Built-in veri belgesi ve teslim kapanışı (7 Ağustos 2026)

- RotaChat'in altı sabit automation hesabı ile RotaTakip'in 15 rol hesabı iki
  ayrı built-in katman olarak doğrulandı.
- Demo coğrafyası, 56 araç, 28 iş emri, parola ayrımı, idempotent seed davranışı
  ve eski volume kayıtları `devdocs/BUILT_IN_DEMO_DATA.md` içinde toplandı.
- README, full-stack Docker, Cloudflare yayın rehberi ve demo runbook güncel
  `platform:*` komutlarına taşındı.
- `codex/mvp-completion` kapsamı `main` teslimatı için test edilmiş tek paket
  olarak hazırlandı; `output/` klasörüne dokunulmadı.

### v0.2 çok personelli iş modeli (10 Ağustos 2026)

- İş emirleri artık `requiredPersonnelCount` ile 1-20 personel isteyebilir. Ekip
  lideri yoktur; aktif atamalardaki personeller eşit yetkiye sahiptir.
- Yeni `staffing` durumu eklendi. İlk kabul personeli rezerve eder, gerekli sayı
  tamamlanana kadar yola çıkma/saha/tamamlama adımlarını kilitler; son kabul işi
  `accepted` durumuna geçirir.
- Personel yalnız ekip tamamlanmadan `POST /api/work-orders/:id/withdraw` ile
  çekilebilir. RotaChat operasyon köprüsünde aynı davranış
  `POST /api/operations/work-orders/:workOrderId/withdraw` yoluyla sunulur.
- PostgreSQL kısmi unique indexleri bir personelin aynı anda yalnızca tek aktif
  işte olmasını ve aynı işte yinelenen aktif atamayı veri tabanı seviyesinde
  engeller. Claim transaction'ı yarış hatalarını kontrollü conflict yanıtına
  çevirir.
- Çok personelli işte en fazla tek aktif ekip aracı bulunur. İlk katılan personel
  aracı seçtiğinde sonraki ekip üyeleri aynı araçla işe katılır; ikinci araç
  seçemez. Araç ataması iş emri kaynağı olarak tutulur.
- Ekip tamamlandıktan sonra `accepted -> en_route -> on_site ->
completed_pending_approval` ilerlemesi iş emri seviyesinde ortaktır. Aktif ekip
  üyelerinden birinin yaptığı güncelleme tüm iş emrine uygulanır ve güncelleyen kişi
  audit kaydında saklanır. Çok personelli işte ara verme kapalıdır.
- Ürün modeli sabit mesai/vardiya yerine coğrafi kapsamlı kişisel aday listesinden
  iş kabul etme ve operasyonel süre takibi olarak kesinleştirildi.
  Vardiya, izin, klasik fazla mesai ve ödeme/hakediş backlogdan çıkarıldı; SLA,
  kontrol listesi ve chat mesajından iş taslağı öncelikleri
  `devdocs/V0.2_BACKLOG.md` içinde sıralandı.
- RotaTakip ve RotaChat arayüzleri ekip doluluğunu, güvenlik kilidini ve çekilme
  komutunu gösterir. RotaChat sistem mesajları Türkçe/İngilizce yeni staffing ve
  çekilme metinlerini tanır.
- Coğrafi kapsam oluşturma normalize edilmiş bölge/il kodunu esas alacak şekilde
  düzeltildi; `İstanbul/Istanbul` gibi yazım farkları unique çakışması üretmez.
  Arşivlenen RotaChat iş grubunda geçmiş ekip üyeleri korunur.
- Doğrulama: tam RotaTakip paketi istemci `3/3`, API `64` geçiş ve web `27/27`;
  RotaChat İşler hedef testi `10/10` geçti. Gerçek PostgreSQL
  persistence senaryoları `6/6` sonuçlandı. İki web ve iki API production build'i
  geçti; `platform:start` beş readiness kontrolünü başarıyla tamamladı.

### Excel, özel şablon ve ekip aracı açıklığı (12 Ağustos 2026)

- RotaTakip dışa aktarma akışı CSV metni yerine gerçek `.xlsx` çalışma kitabı
  üretir. Başlık bandı, özet metrikleri, filtreli kolonlar, sabit başlık satırı,
  tarih biçimleri, durum renkleri ve yazdırma ayarları bulunur. Ekrandaki filtreler
  Excel çıktısına da uygulanır.
- Türkçe karakterlerin bozulmadığı, üretilen dosyanın ExcelJS ile yeniden
  okunmasıyla otomatik testte doğrulandı. Excel paketi yalnız dışa aktarma
  tıklandığında dinamik yüklenir.
- İş emri şablonları oluşturan yöneticiye özeldir. Aynı şablon adı farklı
  yöneticilerce kullanılabilir; `Şablonlarım` alanı boşken de görünür ve seçilen
  şablon React state'ine bağlı ekip sayısı, kontrol listesi ve onay ayarlarını da
  uygular.
- Çok personelli işte bir ekip üyesi araç seçmişse sonraki personel kabul
  ekranında aracın plaka ve modelini görür. İkinci araç seçimi sunulmaz; eşzamanlı
  seçim çakışması anlaşılır bir yenileme mesajına çevrilir.
- Migration `20260812140000_private_work_order_templates` çalışan PostgreSQL'e
  uygulandı. RotaTakip web `30/30`, API `83/83` test ve iki production build geçti.

### Yetkinlik ve İSG atama kuralları (12 Ağustos 2026)

- İş emri yetkinlikleri iki kapsama ayrıldı: `every_member` her ekip üyesinin,
  `at_least_one` ise ekipte en az bir kişinin şartı karşılamasını gerektirir.
- Tüm işlerde temel İSG yetkinliği otomatik zorunludur. Araç gereken işlerde ekipten
  en az bir kişide B sınıfı ehliyet bulunmalıdır; çok kişili işlerde her personelin
  ehliyetli olması gerekmez.
- Arıza müdahalesi, yakıt ikmali ve periyodik bakım iş tipleri kendi teknik/güvenlik
  yetkinliklerini otomatik ekler. Yönetici ayrıca iş oluştururken manuel yetkinlik,
  başlık ve kapsam ekleyebilir.
- Aday seçimi, işi kabul etme, ekibin tamamlanması ve personel devri aynı kurallarla
  API tarafında doğrulanır. Arayüz uygun olmayan personeli gerekçesiyle pasif gösterir
  ve ekip seviyesindeki eksikleri iş emri kaydedilmeden bildirir.
- `20260812170000_qualification_requirement_scope` migration'ı yerel PostgreSQL'e
  uygulandı. Prisma doğrulaması, RotaTakip API `84` ve web `30` testi, production
  build'leri ve platform readiness kontrolü başarıyla tamamlandı.
- Personel atama merkezi işin tüm yetkinlik şartlarını kapsam bilgisiyle üstte;
  adayın geçerli, işle eşleşen ve eksik zorunlu yetkinliklerini kendi satırında
  gösterir. Her personelde zorunlu şartı eksik aday seçilemez; ekip kapsamlı
  şartlarda bir uygun ekip üyesi yeterlidir.
- RotaChat'e otomatik tamamlanan `/yetkinliklerim` (`/yetkinlik`) komutu eklendi.
  Komut yalnız çağıran hesaba bağlı profili okur, doğrulanmamış veya süresi dolmuş
  kayıtları ayıklar.
- Demo seed tekrar çalıştırıldı. Üç normal personel farklı yetkinlik setlerini
  korurken üç `superpersonel` hesabının her biri standart beş yetkinliğin tamamına
  sahip olacak şekilde PostgreSQL üzerinde doğrulandı.
- Son doğrulamada RotaChat API `90`, web `70`; RotaTakip istemci `3`, API `84` ve
  web `30` test geçti. Typecheck, lint, iki production build ve Prisma validation
  başarılıdır. Kalan çıktılar eski Sass API deprecation ve lazy Excel chunk boyutu
  uyarılarıdır.
