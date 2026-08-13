# Rota Platform Ürün ve Mimari Kararları

Son güncelleme: 10 Ağustos 2026

Bu belge, RotaTakip ve RotaChat için ekip içinde kesinleştirilen iş kurallarının
ana kaynağıdır. Burada **Açık konu** olarak belirtilmeyen maddeler ilk sürümün
hedef davranışı kabul edilir.

## 1. Ürünlerin Amacı

Rota Platform iki uygulamadan oluşur:

- **RotaTakip:** Baz istasyonu ve saha operasyonları için iş emri, personel,
  araç, konum ve süreç yönetimi uygulamasıdır.
- **RotaChat:** Her iş emrine bağlı olarak bot tarafından açılan iletişim
  grubunu yönetir. ellO v0.1'in çalışan sohbet altyapısı RotaChat tabanı olarak
  aktarılmıştır; ürün kuralları sonraki adımlarda RotaTakip akışına göre
  daraltılacaktır.

İş emri RotaTakip'te oluşturulur. İlgili RotaChat grubu kullanıcı tarafından
değil, RotaTakip otomasyonu üzerinden bot tarafından oluşturulur.

## 2. Teknik ve Repo Kararları

- Proje eski ellO reposunda değil, `Emoviro/rota-platform` reposunda geliştirilir.
- Repo private bir monorepodur.
- RotaTakip ve RotaChat ayrı frontend ve backend uygulamaları olarak geliştirilir.
- İki backend aynı mevcut PostgreSQL veritabanını kullanır.
- Mevcut ellO verileri başlangıçta korunur; ihtiyaç kesinleşmeden toplu veri
  silinmez.
- Şema değişiklikleri eklemeli migration'larla yapılır.
- İki backend bağımsız Prisma migration üretmez. Veritabanı migration'larının
  tek sahibi `packages/database` olacaktır.
- RotaTakip iş emri, personel, araç, coğrafi kapsam ve audit kayıtları aynı
  merkezi PostgreSQL şemasında kalıcı tutulur. Bellek deposu yalnız DB'siz unit
  test modu için kullanılabilir.
- RotaTakip -> RotaChat olay aktarımı doğrudan çift yazma ile yapılmaz. İş
  transaction'ında kalıcı outbox eventi oluşturulur; idempotent worker grup,
  üyelik, mesaj ve arşiv işlemlerini retry ederek tamamlar.
- Veritabanındaki `superadmin`, RotaChat domaininde global `admin` yetkisine;
  saha/il/bölge yöneticileri ise yalnız grup üyeliklerinden gelen yetkileri olan
  normal sohbet kullanıcısına çevrilir. İş claim yetkisi kalıcı platform rolü
  `user` üzerinden doğrulanır.
- ellO'nun çalışan sohbet tabanı Git geçmişi korunarak `apps/rotachat-api` ve
  `apps/rotachat-web` altına taşınmıştır. Workspace, Docker, CI ve çalıştırma
  yolları bu dizinleri kullanır.
- Mevcut demo kullanıcı e-postaları, veritabanı kimlikleri ve tarayıcıdaki
  `ello:*` uyumluluk anahtarları veri kaybı yaratmamak için şimdilik korunur.
  Bunlar ürün markası değildir; kullanıcıya görünen ad RotaChat'tir.
- Docker Compose uygulama adı `rotachat` olarak sabittir. Web, API, Java webhook
  ve PostgreSQL ayrı containerlar olarak kalır, fakat Docker Desktop'ta tek
  RotaChat uygulama grubu altında yönetilir.
- Migration ve yerleşik kullanıcı bootstrap işleri tek `rotachat-tools` image'ını
  farklı komutlarla kullanır.
- Mevcut `chat-app-demo_postgres_data` volume'u veri uyumluluğu için ismi
  değiştirilmeden external volume olarak kullanılır. Compose container adlarının
  RotaChat olarak değişmesi veriyi değiştirmez.
- Containerlar arası entegrasyon sınırı `rotachat_network` ağıdır. Başka bir
  container RotaChat işlevlerini kullanacaksa doğrudan PostgreSQL volume'unu
  paylaşmak yerine bu ağa katılıp RotaChat API'yi kullanmalıdır.
- `main` her zaman çalışabilir tutulur. Kısa ömürlü feature branch kullanılır ve
  pull request'ler squash merge ile birleştirilir. Kalıcı `develop` veya kişisel
  branch kullanılmaz.

Hedef dizin düzeni:

```text
apps/
  rotatakip-api/
  rotatakip-web/
  rotachat-api/       # ellO'dan aktarılan RotaChat API
  rotachat-web/       # ellO'dan aktarılan RotaChat web
packages/
  contracts/
  database/
  shared-config/
infra/
devdocs/
```

Geliştirici setup geçişleri için kişisel handoff dosyaları `devdocs/<kullanıcı>`
altında tutulur. Bu dosyalar ürün kararlarının yerine geçmez; devam komutlarını,
doğrulama durumunu ve sıradaki işi özetler.

## 3. Yetki Hiyerarşisi

Yetki sırası düşükten yükseğe şöyledir:

1. `personnel` - Personel
2. `province_manager` - İl sorumlusu
3. `region_manager` - Bölge sorumlusu
4. `superadmin` - Süperadmin

Yetkiler kullanıcının tanımlı coğrafi etki alanıyla sınırlıdır:

- Personel yalnızca kendisine uygun bölgesel iş havuzunu, kendi işlerini ve
  erişebildiği iş gruplarını görür.
- İl sorumlusu yalnızca kendi ili kapsamındaki işlemleri yönetir.
- Bölge sorumlusu yalnızca kendi bölgesi kapsamındaki işlemleri yönetir.
- Süperadmin kullanıcı, bölge, il, saha, iş kodu ve araç kayıtlarını yönetir;
  sistemdeki tüm iş ve sohbetleri görebilir.

İlk sürümde iş emri açabilen en düşük rol il sorumlusudur. Personel iş emri
açamaz.

### Beş rol ve demo hesap altyapısı

Uygulama ve demo seed altyapısı aşağıdaki beş rolü temsil eder:

1. `user` - Kullanıcı
2. `field_manager` - Saha sorumlusu
3. `province_manager` - İl sorumlusu
4. `region_manager` - Bölge sorumlusu
5. `superadmin` - Süperadmin

Veritabanındaki `user` rolü RotaTakip API'de `personnel` olarak yorumlanır. Demo
hesaplar tekrar çalıştırılabilir seed komutuyla oluşturulabilir; mevcut bir
veritabanına seed uygulanmadan önce veri koruma durumu ayrıca doğrulanır.

Mevcut `personnel` rolünün `user` rolüne dönüşümü sırasında iş kabul etme, kendi
işlerini ve erişebildiği RotaChat gruplarını görme davranışları korunacaktır.
İl sorumlusu, bölge sorumlusu ve süperadmin yetkileri bu bölümün üstündeki mevcut
coğrafi kapsam kurallarını korur. `field_manager` tek atanmış saha kapsamında
iş, araç ve personeli salt-okunur görür. İş emri, personel uygunluğu ve araç
yönetim komutlarını, claim veya yeniden onay işlemlerini çalıştıramaz; saha
ataması zorunludur ve kendi bölge/iliyle eşleşir. İlgili saha işinin RotaChat
grubuna manager olarak katılır. Çoklu saha ataması ileride ayrı model kararıyla
genişletilebilir.

## 4. Coğrafi Yapı ve Saha Kodu

- Hiyerarşi değiştirilebilir olmakla birlikte ilk sürümde
  `bölge -> il -> saha` şeklindedir.
- Her saha kaydında operatör, bölge, il, adres, koordinat ve iş kodu üretmek için
  gereken kod alanları zorunludur.
- İş/saha kodu örneği `TM-EF-132201` biçimindedir.
- `TM` gibi ilk bölüm operatörü, `EF` gibi ikinci bölüm bölge veya il kodunu,
  devamındaki bölüm saha ve iş numarasını temsil eder.
- Kod eşleme tablosu süperadmin tarafından yönetilir.
- Demo aşamasında personel, araç ve saha koordinatları sabit olabilir.

İlk operatör listesi:

- Turkcell Mobil
- Vodafone Mobil
- Turkcell Sabit
- Vodafone Sabit

İlk iş tipi listesi:

- Yakıt takviyesi
- Arıza müdahalesi
- Periyodik bakım
- Saha kontrolü

Operatör ve iş tipi iş emri oluşturulurken seçilir ve daha sonra değiştirilmez.

## 5. İş Emri Oluşturma

İş emrinde en az şu bilgiler tutulur:

- İş kimliği ve iş kodu
- Başlık ve açıklama
- Operatör ve iş tipi
- Bölge, il ve saha
- Saha/map pin kodu
- Adres, enlem ve boylam
- Gerekli personel sayısı
- Araç gerekip gerekmediği ve işte kullanılan araç geçmişi
- Oluşturan kullanıcı
- Oluşturma ve güncelleme zamanları
- Genel iş durumu

İş emri 1 ile 20 arasında personel gerektirebilir. Yetkili yönetici coğrafi olarak
uygun bir veya daha fazla personeli aday gösterir; personel yalnız kendi aday
listesinden kabul eder. Ekip lideri veya birincil personel rolü yoktur; aktif
atamalardaki bütün personeller aynı iş ekibinin eşit üyeleridir.

Saha personeli sabit mesai veya vardiya planına göre çalışmaz. Yetkili yönetici
işi coğrafi olarak uygun bir veya birden fazla personelin kişisel aday listesine
gönderir; personel yalnız kendi listesinden işi kabul eder. Platform işin ilerleyişini
ve operasyonel sürelerini takip eder; ücret, hakediş veya ödeme kararı vermez.

## 6. İşin Claim Edilmesi ve Personel Durumu

- Yeni iş genel personel havuzuna düşmez. Yetkili yönetici işi bir veya daha fazla
  coğrafi olarak uygun personelin kişisel aday listesine gönderir.
- Personel yalnız kendisine aday gösterilmiş işi kabul veya reddedebilir. Doğrudan
  API çağrısı bu adaylık ve coğrafi kapsam kontrolünü atlayamaz.
- Personel aynı anda yalnızca bir aktif işte çalışabilir.
- Gerekli personel sayısı birden fazlaysa ilk claim işi `staffing` durumuna alır.
  Claim yapan personel başka iş alamaz, ancak iş süreci henüz ilerletilemez.
- Son gerekli personel claim ettiğinde ekip tamamlanır ve iş `accepted` durumuna
  geçer. `en_route`, `on_site` ve tamamlama adımları ekip tamamlanmadan kapalıdır.
- Aktif ekip üyelerinden biri yalnız `staffing` aşamasında işten çekilebilir.
  Çekilme audit ve entegrasyon olayına yazılır; sayı sıfıra düşerse iş yeniden
  `pending` olur.
- Ekip tamamlandıktan sonra işin tek ortak ilerleme durumu bulunur. İşi kabul etmiş
  aktif personellerden herhangi biri ortak durumu güncelleyebilir; ayrı personel
  ilerleme durumları tutulmaz.
- Ortak durum akışı `kabul edildi -> yolda -> sahada -> bitirme onayı bekliyor`
  şeklindedir. Bir ekip üyesinin durum değişikliği bütün iş emri için geçerlidir.
- Ayrı ekip lideri onayı aranmaz.
- Personelin `bitirdi` demesi işi kapatmaz; işi `completed_pending_approval`
  durumuna getirir ve yetkili yönetim onayını bekletir.
- Bitirme bildirimiyle işi kabul etmiş personeller yeni iş kabul edebilecek şekilde
  müsait olur. İş emrini yalnız kapatma yetkisi olan yönetim rolü `completed`
  durumuna getirebilir.
- Personel işi reddedebilir.
- Her personelin kabul/atama geçmişi saklanır; yola çıkış, sahaya varış ve bitirme
  zamanı iş emrinin ortak ilerleme zamanlarıdır.
- Yol ve saha süresi ayrı operasyonel metriklerdir. Saha süresi işin `sahaya ulaştım`
  bildirimiyle başlar ve `bitirdiğimizi bildir` adımıyla sona erer.
- Saha süresi saniye hassasiyetinde saklanır; platform bu süre üzerinden ücret veya
  ödeme hesabı üretmez.
- İzin, vardiya, ofis devamlılığı ve klasik fazla mesai modülleri ürün kapsamına
  alınmayacaktır. İş deadline ve SLA kayıtları personel mesaisi değil, operasyonel
  hedef olarak kullanılacaktır.

Ara verme davranışı ortak iş durumu ve kişisel aday listesi modeline göre yeniden
tasarlanacaktır. Ara verilen iş genel havuza düşmeyecek; yeniden aday gösterme ve
mevcut ekibin müsaitlik davranışı uygulanmadan önce ayrıca kesinleştirilecektir.

## 7. İş Emri Düzenleme ve Yeniden Onay

- İş emrini oluşturan kullanıcı ve kapsam içindeki daha yüksek yetkili kişiler
  düzenleyebilir.
- Personel iş alanlarını düzenleyemez; kabul ettiği işin ortak süreç durumunu
  güncelleyebilir.
- Operatör ve iş tipi oluşturma sonrasında sabittir.
- En küçük iş emri değişikliği bile aktif personelden yeniden onay ister.
- Aktif ekip üyelerinden herhangi biri değişikliği onaylarsa ekip işe mevcut
  durumundan devam eder.
- Aktif ekip üyelerinden herhangi biri değişikliği reddederse bütün aktif
  atamalar kaldırılır; iş yeniden genel havuza düşmez ve yönetim yeni adayları
  belirler.
- Her değişiklik denetim kaydına yazılır.
- Değişiklik geçmişi önceki değer ve yeni değer açıkça görülecek şekilde
  gösterilir.

## 8. İşi Tamamlama, İptal ve Arşiv

- Aktif ekip üyelerinden herhangi biri işin bittiğini bildirebilir; işi kapatamaz.
- Tek bir geçerli bitirme bildirimi işi `completed_pending_approval` durumuna
  getirir ve bütün aktif personeli yeni iş kabul edebilecek şekilde müsait yapar.
- İşi kapatacak kullanıcı işin RotaChat grubunda bulunmalıdır.
- Grupta olmayan kullanıcı, rolü yüksek olsa bile işi kapatamaz.
- Gruptaki personel dışındaki en düşük uygun yetkiliden başlayarak il sorumlusu,
  bölge sorumlusu ve süperadmin kapatma yetkisine sahip olabilir.
- İşi oluşturan veya kapsam içindeki daha yüksek yetkili kullanıcı işi iptal
  edebilir.
- Yönetim onaylı tamamlama veya iptal aktif iş atamalarını sonlandırır. RotaChat
  grubu yalnız iş `completed` veya `cancelled` olduğunda arşivlenir; personelin
  bitirme bildirimi sırasında arşivlenmez.
- İş tamamlandığında, iptal edildiğinde veya ara verildiğinde işe bağlı araçlar
  otomatik olarak müsait havuza döner.
- Tamamlanan ve iptal edilen işler fiziksel olarak silinmez.
- Arşivlenmiş işler ve sohbetler süresiz saklanır ve ayrı arşiv sekmesinde
  infinite scroll ile listelenir.

## 9. RotaChat Grup Kuralları

- Bütün iş grupları yalnızca RotaTakip botu tarafından oluşturulur.
- Personel, il sorumlusu, bölge sorumlusu ve süperadmin manuel grup oluşturamaz.
- İş emri oluşturulduğu anda sohbet grubu açılır.
- İş kabul edildiğinde her ekip üyesi bot tarafından gruba eklenir; ekip doluluk
  bilgisi sistem mesajında gösterilir.
- Aktif atama değişirse bot grup üyeliğini günceller.
- `staffing` aşamasında çekilen personel aktif gruptan çıkarılır. Ara verme veya
  iş devri geçmişindeki eski personel grupta kalabilir, ancak aktif ekip hesabına
  dahil edilmez.
- Personel bitirme bildirimi yaptığında grup açık kalır. Grup yalnız yönetim işi
  tamamladığında veya iptal ettiğinde arşivlenir.
- Arşivlenen grupta işi daha önce üstlenmiş personeller tarihçe için korunur.

Yönetici üyeliği iş emrini açan role göre belirlenir:

- İl sorumlusu iş açarsa kendi ilindeki grubun yöneticisi olur. Bölge sorumlusu
  bu küçük kapsamlı işe otomatik eklenmez.
- Bölge sorumlusu iş açarsa iş koduna göre ilgili il sorumlusu varsa gruba
  yönetici olarak eklenir. İşi açan bölge sorumlusu da yöneticidir.
- İlgili il sorumlusu yoksa grup yönetimini bölge sorumlusu üstlenir.
- Süperadminler bütün grupları görebilir ve mesaj gönderebilir.
- Süperadminler çok sayıda gruba dahil olacağı için grup bildirimleri varsayılan
  olarak sessizdir. Etiketlenme veya kullanıcının grup bildirimlerini açması bu
  davranışı değiştirir.

## 10. Araç Yönetimi

- Araçlar ayrı bir kaynak olarak tutulur.
- Araç için plaka/kimlik, bağlı bölge, durum, koordinat, mevcut iş ve atama
  zamanları izlenir.
- İş emrinde ayrıca o işte kullanılan araçların tarihçesi tutulur.
- Araç bir iş için zorunlu olmayabilir.
- Yetkili yönetici iş için kullanılabilecek sıfır veya daha fazla aday aracı
  önceden belirler. Personel yalnız bu aday araçlar arasından seçim yapabilir.
- Araçsız iş desteklenir. İş için araç gerekli değilse personel araç seçmeden işi
  kabul edebilir.
- Personel işi kabul ederken yönetimin belirlediği adaylar içinden boş ve coğrafi
  kapsamı uygun araçları görür.
- Uzaklık personelin güncel koordinatına göre hesaplanır. İlk demoda sabit
  koordinatlar kullanılabilir.
- Personel işi ve isteğe bağlı aracı tek işlemde kabul eder; yarış durumlarını
  önlemek için işlem transaction içinde yapılır.
- Her iş emrinde en fazla bir aktif araç bulunabilir. Araç ataması personele değil
  işe aittir; seçimi yapan personel yalnız audit amacıyla saklanır.
- Bir araç aynı anda yalnızca bir aktif işe bağlı olabilir.
- Aktif iş katılımcıları aracı işten ayırabilir. İşin son personeli staffing
  aşamasında çekilirse işe bağlı araçlar da serbest bırakılır.
- Yetkili yönetici aracı zorla bırakabilir veya yeniden atayabilir; bu işlem
  gerekçesiyle birlikte audit kaydına yazılır.

RotaChat içindeki operasyon erişimi şu sınırlar içinde sunulur:

- Ana menüdeki eski `Aramalar` yeri `İşler` olarak kullanılır. Sesli arama
  yeteneği sohbet ayrıntısındaki kullanıcı eylemlerinde korunur.
- `İşler` ekranının solunda kullanıcının kapsamındaki kabul bekleyen işler,
  sağında seçili işle eşleşen müsait araçlar gösterilir; ayrı araç sekmesi yoktur.
- İş ve isteğe bağlı/zorunlu araç tek kabul isteğinde RotaTakip API'ye gönderilir.
  Araç zorunluysa müsait araç seçilmeden iş kabul edilemez.
- İş emri ve araçların kaynak sistemi RotaTakip'tir. RotaChat bunları kopyalamaz;
  oturumdaki kullanıcı adına sunucu tarafı, kısa ömürlü bir entegrasyon token'ı
  ile RotaTakip API'ye bağlanır.
- RotaChat yöneticileri bu ekranı gözlemleyebilir; ilk sürümde iş kabulü personel
  rolündeki kullanıcılarla sınırlıdır.
- RotaChat kullanıcısı, ortak PostgreSQL'deki aynı kullanıcı ve bağlı personel
  profili üzerinden RotaTakip rolü/coğrafi kapsamına eşlenir. Ortam değişkeni
  tabanlı sahte rol veya personel eşlemesi kullanılmaz.
- Kullanıcının aktif ve kapsam içindeki personel profili yoksa İşler ekranında
  iş kabulü açılmaz; yöneticiler aynı ekranı salt-okunur izler.

## 11. RotaTakip İçinde RotaChat

- RotaTakip ve RotaChat ayrı frontend uygulamalarıdır.
- RotaTakip iş detayında `groupId` kullanılarak RotaChat iframe'i açılır.
- İlk sürümde iframe yalnızca mesaj geçmişini gösterir; mesaj gönderme zorunlu
  değildir.
- Kullanıcının RotaChat'e ayrıca giriş yapması gerekmez.
- RotaTakip oturumu, yalnızca ilgili grubu okumaya yetkili kısa ömürlü ve dar
  kapsamlı bir iframe token'ı üretir.
- Süperadmin RotaChat'in kendi arayüzünde bütün grupları görebilir ve mesaj
  gönderebilir.

## 12. İlk Ekranlar

İlk ürün kapsamındaki ekranlar:

- Giriş
- Operasyon dashboard'u
- Bekleyen işler
- Aktif işler / işlerim
- Arşivlenmiş işler
- İş emri oluşturma ve düzenleme
- İş detayı, konum ve süreç geçmişi
- Personel uygunluk ve durum geçmişi
- Read-only RotaChat iframe geçmişi
- Kullanıcı yönetimi
- Bölge, il ve saha yönetimi
- Araç yönetimi
- Audit/değişiklik geçmişi

Ayrı bir bildirim merkezi ilk sürüm için zorunlu değildir. Yeniden onay ve
önemli durumlar badge, görünür sayaç ve toast ile gösterilebilir.

## 13. İlk Milestone

İlk milestone şu sırayı hedefler:

1. Monorepo ve temel geliştirme komutları
2. Mevcut PostgreSQL'i koruyan merkezi Prisma yapısı
3. Rol ve coğrafi yetkilendirme
4. RotaTakip giriş ve dashboard
5. Bölge, il, saha ve iş kodu yönetimi
6. Araç, konum ve claim akışı
7. İş emri oluşturma, claim ve durum akışı
8. Değişiklik/audit geçmişi ve yeniden onay
9. Bot ile RotaChat grubu oluşturma ve üye güncelleme
10. İş detayında read-only RotaChat iframe

## 14. RotaChat Slash Komutları

- RotaChat mesaj alanı `/` ile başlayan özel komutları normal mesajdan ayırır.
- Komut öneri balonuna tıklamak veya `Tab` kullanmak, yalnız komut adını değil balonda
  gösterilen tam kullanım örneğini mesaj alanına doldurur. Kullanıcıya dönük komut dili
  Türkçedir; teknik API yol ve HTTP yöntemleri gerektiğinde özgün biçimini korur.
- Komut çıktısı konuşma katılımcılarına gönderilmez; yalnız çağıran kullanıcının
  arayüzünde geçici sonuç olarak gösterilir.
- RotaChat'e ait arşiv, sessize alma, sabitleme ve gruptan ayrılma komutları mevcut
  korumalı sohbet API'lerini kullanır.
- RotaTakip komutlarında RotaChat API yalnız kimlik köprüsüdür. Paylaşılan veritabanı
  kullanıcısından kısa ömürlü RotaTakip tokeni üretir; rol, global/coğrafi kapsam ve
  kaynak sahipliği kontrolleri RotaTakip API tarafından yeniden uygulanır.
- Gelişmiş `/rota` komutu genel amaçlı iç ağ proxy'si değildir. Yöntem ve kaynak yolu
  izin listesiyle sınırlıdır; hassas auth/metrics yolları komut katmanına açılmaz.
- Sohbette mesaj gönderme politikası slash komutlarını engellemez; komutlar konuşmaya
  içerik eklemediği için salt-okunur gruplarda da kullanılabilir.

## 15. Açık Konular

RotaChat'te arama sekmesi kaldırılmıştır; sohbet içindeki sesli arama, destek,
mesaj ve yönetim özellikleri korunacaktır. Çalışan bir özellik yalnız düşük
kullanım tahmini nedeniyle kaldırılmayacak; kaldırma ancak güvenlik, bakım veya
ürün çakışması gibi somut bir gerekçeyle ayrıca kararlaştırılacaktır.

Aşağıdaki konular henüz kesinleşmemiştir:

- Çok personelli işlerde ileride personel bazlı alt görevlerin gerekip gerekmediği
- Saha kodunun bütün bileşenleri ve resmi kod eşleme tablosu
- Gerçek GPS tracker sağlayıcısı ve veri formatı
- İl ve bölge sorumlusu dışında yeni operasyon rolleri
- Iframe içinden mesaj göndermenin hangi sürümde açılacağı
- Bildirim altyapısının push, e-posta veya yalnızca uygulama içi olup olmayacağı
- Mevcut Java webhook servisinin Rota Platform'da korunup korunmayacağı
