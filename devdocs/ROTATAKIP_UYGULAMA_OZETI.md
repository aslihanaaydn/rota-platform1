# RotaTakip Uygulama Özeti

Son güncelleme: 7 Ağustos 2026

## 7 Ağustos Araç Zimmeti Güncellemesi

Personel RotaChat `İşler` ekranında zimmetli aracını seçili işten bağımsız görür
ve `Aracı bırak` komutuyla serbest bırakabilir. İstek RotaChat operasyon
köprüsünden kısa ömürlü tokenla RotaTakip'e iletilir; sahiplik kontrolü ve audit
tek kaynak olan RotaTakip API'de yapılır.

RotaTakip `Araçlar` ekranı yönetim rolleri için aktif zimmet personeli, alınma
zamanı ve bağlı işi gösterir. Açılır kullanım geçmişinde aracın gittiği işler,
personel, başlangıç/bitiş zamanları, bırakan kullanıcı ve varsa zorla bırakma
notu bulunur. Saha sorumlusu geçmişi salt okunur görür; üst roller kapsamları
içinde mevcut yönetim eylemlerini kullanır.

Canlı Docker/Playwright kontrolünde araç RotaChat arayüzünden bırakıldı ve aynı
kayıt RotaTakip yönetici geçmişinde isim ve iş bilgileriyle görüldü. Güncel
paketler RotaChat API `81/81`, web `65/65`, RotaTakip API `59/59` + `5` koşullu
skip, RotaTakip web `26/26` ve PostgreSQL persistence `5/5` geçti.

## 7 Ağustos Operasyon Güncellemesi

İş durumu ilerletme RotaChat'e de bağlandı. Personel, RotaTakip'in yanında
RotaChat `İşler` kartından yola çıkabilir, sahaya ulaştığını bildirebilir, ara
verebilir veya bitirme onayı isteyebilir. RotaChat bu işlemleri ortak kimlikten
üretilen kısa ömürlü tokenla asıl RotaTakip API'sine iletir; ayrı bir durum
kaynağı oluşturmaz.

İki iş havuzu 5 saniyelik yenilemeyle yeni kayıtları F5 gerektirmeden alır. Ara
verilen işlerde `updatedAt` ara verme tarihi olarak gösterilir. RotaChat araç
seçimi açıkça temizlenebilir. Demo seed'in tekrar çalışması aktif personel ve
araç durumlarını artık sıfırlamaz.

Arşivlenmiş sohbetlerde eski bookmark hedefi için mesajın zamanına göre sayfa
yüklenir; hedef mesaj ortalanıp vurgulanır. Güncel paketler RotaChat API
`79/79`, web `64/64`, RotaTakip API `58/58` + `5` koşullu skip ve RotaTakip web
`26/26` geçti.

## Kapsam

`apps/rotatakip-api` içinde NestJS backend; `apps/rotatakip-web` içinde
React/Vite frontend geliştirildi. `glsimayy-rotatakip` dalı entegrasyon
düzeltmeleriyle birlikte PR #5 üzerinden `main`e alındı. Auth, coğrafi kapsam,
personel, araç, iş emri ve audit kayıtları merkezi Prisma şemasında kalıcıdır.

## Kimlik doğrulama ve roller

- JWT tabanlı giriş ekranı backend API'sine bağlıdır.
- Ortam değişkenleriyle oluşturulan bootstrap yönetici hesabı `superadmin`
  rolündedir.
- Bir adet `personnel` rolünde Personel hesabı tanımlıdır; Marmara bölgesindeki iş emirlerini görür.
- Yönetici; iş emri oluşturabilir, personel ve araç atayabilir.
- Personel; kendi işini kabul/reddedebilir ve yalnızca kendi aktif işinin sürecini güncelleyebilir.

## İş emirleri

- Yeni iş emri yalnızca il yöneticisi, bölge yöneticisi ve süper yönetici rollerinde görünür.
- İş oluştururken Türkiye coğrafi bölgeleri haritasından bölge seçilir.
- Bekleyen işler, aktif işler ve arşiv ayrı ekranlardadır.
- Yönetici bekleyen iş için personel atayabilir.
- Personel; bekleyen işi kabul edebilir veya reddedebilir.
- Reddedilen iş, reddeden personele tekrar gösterilmez.
- Personel iş süreçleri:
  - İş alındı
  - Yapım aşamasında
  - Ara verildi
  - Devam et
  - Tamamlandı
- Ara verilen iş `paused` durumunda kalır, mevcut personel serbest bırakılır ve
  iş yeniden claim edilebilir.
- Tamamlanan işler Arşiv ekranına taşınır.
- İş emirlerinde audit/değişiklik geçmişi backend tarafında tutulur.

## Araçlar

- Personel işi kabul ederken kapsamındaki müsait aracı aynı istekte seçer; araç
  zorunluysa seçim yapılmadan kabul gerçekleşmez.
- Atanmış araç bilgisi iş detayında plaka/model ile gösterilir. İş kapansa da
  araç personelde kalır ve açık bir bırakma işlemiyle serbest bırakılır.
- Personel RotaChat'teki kalıcı zimmet panelinden kendi aracını bırakabilir.
- Yönetim rolleri araç kartında mevcut personel/iş/zaman özetini ve açılır tam
  kullanım geçmişini görür.
- Yetkili roller araç kaydını gerçek API formundan oluşturabilir.

## Personel ve saha ekranları

- Personel ekranı ortak PostgreSQL'deki gerçek ad, e-posta, rol, coğrafya ve
  uygunluk durumunu gösterir; superadmin yeni personel hesabı oluşturabilir.
- Araç ekranı gerçek saha bağlı araçları ve mevcut kullanıcı/iş atamasını
  gösterir; yetkili kullanıcı araç ekleyebilir veya bırakabilir.
- Saha kayıtları ortak Prisma `RotaSite/Province/Region` tablolarından gelir;
  superadmin yeni bölge/il/saha hiyerarşisini aynı formdan oluşturabilir.

## Arayüz

- RotaTakip giriş ekranı ve operasyon paneli, nötr yüzeyler ile koyu yeşil
  operasyon vurguları kullanan tutarlı ve responsive bir tasarıma sahiptir.
- Sol menü: Genel Bakış, Bekleyen İşler, Aktif İşler, Personel, Araçlar, Saha Kayıtları, Arşiv.
- Profil ekranında ad, soyad, rol ve sorumlu bölge gösterilir.
- Profil ekranı oturumdaki kullanıcının gerçek adı, e-postası, rolü ve sorumlu
  bölgesini gösterir; hardcoded demo profil metni kaldırılmıştır.

## Entegrasyon sırasında yapılan düzeltmeler

- RotaChat URL/secret değişkenleri ile RotaTakip JWT/bootstrap değişkenleri aynı
  `.env.example` dosyasında birleştirildi.
- Bootstrap yönetici rolü ürün kararına uygun olarak `superadmin` yapıldı.
- Pause işlemi personeli serbest bırakacak ve paused işi yeniden claim edilebilir
  bırakacak şekilde düzeltildi.
- Araç atama testleri zorunlu iş emri kimliği sözleşmesine uyarlandı.
- RotaTakip React ve ReactDOM `18.3.1` sürümüne sabitlendi; eski nested React 19
  kaydının giriş sonrası oluşturduğu boş ekran giderildi.
- Genel durum ve Emir handoff belgeleri güncellendi.

## Önemli teknik not

RotaTakip Docker/runtime ortamında RotaChat ile aynı PostgreSQL veritabanını ve
`packages/database/prisma` altındaki tek migration zincirini kullanır. Unit
testlerde `DATABASE_URL` verilmediğinde izole bellek modu devreye girer.

İş oluşturma, claim ve durum değişiklikleri aynı transaction içinde kalıcı
outbox eventlerine yazılır. Worker RotaChat grubunu açar, personeli ekler, bot
mesajlarını yollar ve tamamlanan/iptal edilen grubu arşivler. RotaChat geçici
olarak kapalıysa event kaybolmaz ve artan gecikmeyle yeniden denenir.

`GET /api/work-orders/:id/chat/embed` kısa ömürlü read-only sohbet URL'sini
üretir. RotaTakip web bu URL'yi genel bakış, aktif işler ve arşiv ekranlarından
açılan iş sohbeti penceresinde iframe olarak gösterir. Kullanıcı RotaChat'e
ayrıca giriş yapmaz; panel yükleme, yetki, grup hazırlanıyor ve yeniden deneme
durumlarını yönetir.

`GET /api/integrations/rotachat/outbox` superadmin için event sayaçlarını ve
son eventleri döndürür. RotaTakip yönetim menüsündeki Entegrasyon ekranı bu
kayıtları on saniyede bir yeniler. `POST
/api/integrations/rotachat/outbox/:id/retry` yalnız `failed` eventi atomik olarak
yeniden kuyruğa alır; personel erişimi ve geçersiz durum retry'ı engellenir.

## Doğrulama

- `npm run build:rotatakip`: geçti
- `npm run test:rotatakip`: 49 RotaTakip API testi ve 3 RotaChat istemci testi
  geçti
- Gerçek PostgreSQL persistence/outbox paketi: 4/4 test geçti; fixture'lar test
  sonunda temizlenir ve Docker API otomatik geri açılır
- Gerçek Docker RotaChat/RotaTakip lifecycle testi: 9/9 adım geçti
- `npm run database:check:ownership`: geçti
- `npm run database:validate`: geçti
- GitHub PR #5: 7/7 CI kontrolü geçti
- Superadmin girişi, gerçek profil/personel/saha/araç verisi, iş detayı,
  düzenleme ve audit geçmişi masaüstü/mobil tarayıcıda doğrulandı
- Read-only iş sohbeti masaüstü ve mobil görünümde gerçek arşivli RotaChat
  grubuna karşı doğrulandı; mesaj geçmişi, yenileme ve klavyeyle kapatma geçti
- Entegrasyon ekranı canlı 11 tamamlanmış eventle masaüstü/mobil doğrulandı;
  personel erişimi `403`, tamamlanmış event retry'ı `409` döndü

6 Ağustos kapanış turunda personel claim akışı gerçek Docker servislerinde
yeniden sınandı. Araç zorunlu işte personelin daha önce claim ettiği araç
otomatik seçilir; araç isteğe bağlıysa seçim boş kalır. Kabul, yolda, sahada,
ara verildi, yeniden claim, yeniden onay, personelin bitirme bildirimi,
yetkilinin kapatması, bot grubu ve arşivleme lifecycle smoke testinde `9/9`
geçti. RotaTakip ve RotaChat ekranlarının ikisinde de canlı claim doğrulandı.

Kaynak yönetiminde süperadmin personel, araç ve sahayı oluşturup düzenleyebilir;
bölge sorumlusu kendi kapsamındaki aracı oluşturup düzenleyebilir. Yetkili zorla
araç bırakmada gerekçe ve audit kaydı korunur. İlk sürüm tek aktif personel
desteklediğinden gerekli personel sayısı API ve formda `1` ile sınırlıdır.

Geçici PostgreSQL'de 18 migration sıfırdan deploy edildi, idempotent seed iki
kez çalıştırıldı ve custom-format yedek ayrı recovery veritabanına başarıyla
restore edildi. Bu desktop setup'ta gerçek/mevcut PostgreSQL volume'u olmadığı
için kullanıcı verisine migration veya veri silme işlemi uygulanmadı.
Temiz RotaTakip API Docker imajı workspace paketleriyle birlikte build edildi,
geçici PostgreSQL'e bağlı container'da açıldı ve `/api/health` kontrolünü geçti.

Desktop full-stack testinde yeni external volume üzerine 18 migration uygulandı.
İş oluşturma, otomatik RotaChat grubu, claim, embed, personelin tamamlanma
talebi, yetkilinin kapatması ve sohbetin arşivlenmesi canlı API'lerle geçti.

Son kapanış kontrolünde persistence paketi `5/5`e çıktı. Yeni test, personelin
kalıcı veritabanında işi reddettiğinde başarılı yanıt aldığını ve aynı işin o
personelin bekleyen listesinden çıktığını doğrular. Canlı RotaTakip ekranında
isteğe bağlı araçlı iş hem kabul edildi hem ayrı bir fixture üzerinde reddedildi;
iki eylem de sayaç ve satır içi başarı mesajıyla doğrulandı. Lifecycle testi ara
verme, aracı personelde tutma, işi tekrar havuza alma ve aynı araçla yeniden
claim adımlarını da kapsar.

Son bütünleşik doğrulamada RotaChat API `76/76`, RotaChat web `57/57`, Playwright
E2E `41/41`; RotaTakip istemci `3/3`, API `54` pass + `5` koşullu skip, web
`18/18`, HTTP E2E `35/35` ve PostgreSQL persistence `5/5` geçti. İki production
build, lifecycle `9/9` ve support realtime smoke testi de başarılıdır.

Personel bir işi kabul ettikten sonra tek `İşler` sekmesi mevcut iş görünümüne
geçer. Buradan kabul edilen işi yola çıkarma veya ara verme, yoldaki işi sahaya
ulaştırma veya ara verme, sahadaki işi ara verme veya tamamlanmak üzere
bildirme işlemleri yapılır. Durum isteğinin başarı ve hata sonucu iş kartında
gösterilir. Yetkili, personelin bitirme bildiriminden sonra işi kapatır.

RotaTakip API, kimlik doğrulamalı listelerin sayfa yenilemesinde boş kalmasına
yol açabilen koşullu HTTP cache davranışını kapatır: `etag` devre dışıdır ve
yanıtlar `Cache-Control: no-store` taşır. Bu sözleşme HTTP E2E testine eklendi.

7 Ağustos built-in demo yenilemesinde veritabanı geri dönüş yedeği alındıktan
sonra temiz kuruldu. Güncel idempotent seed 7 bölge, 14 il, 28 saha, 56 araç ve
28 bekleyen iş üretir. Üç built-in personel hesabı sunumda bütün örnekleri
deneyebilmek için tüm demo bölgelerini görür; normal kullanıcıların coğrafi
yetkilendirmesi değişmez. Bütün iş grubu outbox olayları `28/28` tamamlandı.

RotaTakip global iş araması kod, saha, map pin, personel, açıklama ve konum
alanlarında çalışır; sonuçlar genel bakış, İşler, Aktif İşler ve Arşiv
ekranlarında uygulanır. Giriş ekranındaki parola göz düğmesiyle gösterilip
gizlenebilir. RotaChat İşler görünümünde uzun iş ve araç listeleri bağımsız
kayar; aktif işi olan personel havuz yerine `Şu anki iş` özetini görür.

## Dil, tema ve son kullanıcı deneyimi (7 Ağustos 2026)

- RotaTakip'e kalıcı Türkçe/İngilizce ve açık/koyu tema tercihleri eklendi.
  Tercihler tarayıcıda saklanır; giriş ekranından, üst bardan ve profil
  ayarlarından değiştirilebilir. Seçim `html lang` ve tema niteliğine de uygulanır.
- Giriş, navigasyon, iş emirleri, durumlar, roller, personel, araç, saha,
  arşiv, entegrasyon ve yönetim formlarındaki sabit arayüz metinleri iki dilde
  sunulur. Tarihler seçilen dile göre biçimlendirilir.
- RotaTakip'in sakladığı bot otomasyon mesajları RotaChat'te kullanıcının
  seçtiği dile göre gösterilir. Bu dönüşüm ana sohbet, mesaj arama,
  kaydedilen mesajlar ve read-only embed için geçerlidir; eski mesajlar da
  çevrilir, tanınmayan veya normal kullanıcı mesajı değiştirilmez.
- RotaChat'te iş kabulünden sonra iş kodu, konum, durum, seçilen araç ve
  sonraki adımı gösteren responsive başarı penceresi açılır.
- RotaTakip mobil genel bakış tablosu dar ekranda iş emri, durum ve eylem
  sütunlarına odaklanır. 390 px açık/koyu görünümlerde yatay taşma olmadığı
  Playwright ile doğrulandı.
