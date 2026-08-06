# RotaTakip Uygulama Özeti

Son güncelleme: 5 Ağustos 2026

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
- Yetkili roller araç kaydını gerçek API formundan oluşturabilir.

## Personel ve saha ekranları

- Personel ekranı ortak PostgreSQL'deki gerçek ad, e-posta, rol, coğrafya ve
  uygunluk durumunu gösterir; superadmin yeni personel hesabı oluşturabilir.
- Araç ekranı gerçek saha bağlı araçları ve mevcut kullanıcı/iş atamasını
  gösterir; yetkili kullanıcı araç ekleyebilir veya bırakabilir.
- Saha kayıtları ortak Prisma `RotaSite/Province/Region` tablolarından gelir;
  superadmin yeni bölge/il/saha hiyerarşisini aynı formdan oluşturabilir.

## Arayüz

- Turuncu RotaTakip temasına sahip giriş ekranı ve operasyon paneli oluşturuldu.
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

Geçici PostgreSQL'de 18 migration sıfırdan deploy edildi, idempotent seed iki
kez çalıştırıldı ve custom-format yedek ayrı recovery veritabanına başarıyla
restore edildi. Bu desktop setup'ta gerçek/mevcut PostgreSQL volume'u olmadığı
için kullanıcı verisine migration veya veri silme işlemi uygulanmadı.
Temiz RotaTakip API Docker imajı workspace paketleriyle birlikte build edildi,
geçici PostgreSQL'e bağlı container'da açıldı ve `/api/health` kontrolünü geçti.

Desktop full-stack testinde yeni external volume üzerine 18 migration uygulandı.
İş oluşturma, otomatik RotaChat grubu, claim, embed, personelin tamamlanma
talebi, yetkilinin kapatması ve sohbetin arşivlenmesi canlı API'lerle geçti.
