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

İş emri 1 ile 20 arasında personel gerektirebilir. Doğrudan personel ataması
yapılmaz; uygun personel işi bölgesel bekleyen işler havuzundan kendi isteğiyle
alır. Ekip lideri veya birincil personel rolü yoktur; aktif atamalardaki bütün
personeller aynı iş ekibinin eşit üyeleridir.

Saha personeli sabit mesai veya vardiya planına göre çalışmaz. Personel,
coğrafi olarak yetkili olduğu havuzdan uygun işi kendi isteğiyle alır ve
onaylanan iş süresine göre kazanç elde eder. Bu, platformun operasyon ve
ücretlendirme modelidir; çalışanların hukuki statüsünü tek başına tanımlamaz.

## 6. İşin Claim Edilmesi ve Personel Durumu

- Yeni iş, uygun bir personel claim edene kadar bölgesel bekleyen işler
  havuzunda kalır.
- Personel aynı anda yalnızca bir aktif işte çalışabilir.
- Personel durumu kişi bazında tutulur.
- Gerekli personel sayısı birden fazlaysa ilk claim işi `staffing` durumuna alır.
  Claim yapan personel başka iş alamaz, ancak iş süreci henüz ilerletilemez.
- Son gerekli personel claim ettiğinde ekip tamamlanır ve iş `accepted` durumuna
  geçer. `en_route`, `on_site` ve tamamlama adımları ekip tamamlanmadan kapalıdır.
- Aktif ekip üyelerinden biri yalnız `staffing` aşamasında işten çekilebilir.
  Çekilme audit ve entegrasyon olayına yazılır; sayı sıfıra düşerse iş yeniden
  `pending` olur.
- Ekip tamamlandıktan sonra her aktif ekip üyesi yalnız kendi ilerleme durumunu
  günceller. Bir personelin yola çıkması, sahaya ulaşması veya bitirdiğini
  bildirmesi diğer personelleri otomatik ilerletmez.
- Kişisel durum akışı `kabul edildi -> yolda -> sahada -> bitirdiğini bildirdi`
  şeklindedir. Genel iş durumu aktif ekipteki en gerideki kişisel aşamayı
  gösterir; böylece bütün ekip ilgili aşamaya gelmeden iş ileri taşınmaz.
- Ayrı ekip lideri onayı aranmaz.
- Personelin `bitirdi` demesi işi kapatmaz; iş sorumlu onayını bekler.
- Personel işi reddedebilir.
- Her personelin kabul, yola çıkış, sahaya varış ve bitirme zamanları kişi bazında
  saklanacaktır. Ücretlendirilebilir süre ve kazanç, ortak iş durumundan değil
  personelin kendi atama geçmişinden hesaplanacaktır.
- Yol süresi ücretsizdir. Ücretlendirilebilir saha süresi personelin `sahaya
  ulaştım` bildirimiyle başlar ve `bitirdiğimi bildir` adımıyla sona erer.
- Saha süresi saniye hassasiyetinde saklanır. Saatlik tarife, yuvarlama ve ödeme
  onayı daha sonra bu ham süreye uygulanır.
- İzin, vardiya, ofis devamlılığı ve klasik fazla mesai modülleri ürün kapsamına
  alınmayacaktır. İş deadline ve SLA kayıtları personel mesaisi değil, operasyonel
  hedef olarak kullanılacaktır.

Ara verme davranışı:

- Çok personelli işte tek kişinin bütün ekip adına ara vermesi desteklenmez.
  v0.2'de ara verme yalnız tek personelli işlerde kullanılabilir.
- Ara veren personel başka bir işi claim edebilecek şekilde müsait olur.
- Ara verilen eski iş tamamlanmış sayılmaz.
- Personel eski işin RotaChat grubunda kalır; mesajları okuyabilir ve mesaj
  gönderebilir.
- Ara verilen iş tekrar havuza düşer.
- Eski personel müsaitse işi tekrar alabilir. Başka işteyse uygun başka personel
  claim edebilir.
- Yeni personel işi aldığında eski personel sohbet grubunda kalır, ancak
  tamamlanma hesabına dahil edilmez.

## 7. İş Emri Düzenleme ve Yeniden Onay

- İş emrini oluşturan kullanıcı ve kapsam içindeki daha yüksek yetkili kişiler
  düzenleyebilir.
- Personel iş alanlarını düzenleyemez; yalnızca kendi süreç durumunu günceller.
- Operatör ve iş tipi oluşturma sonrasında sabittir.
- En küçük iş emri değişikliği bile aktif personelden yeniden onay ister.
- Aktif ekip üyelerinden herhangi biri değişikliği onaylarsa ekip işe mevcut
  durumundan devam eder.
- Aktif ekip üyelerinden herhangi biri değişikliği reddederse bütün aktif
  atamalar kaldırılır ve iş yeniden havuza düşer.
- Her değişiklik denetim kaydına yazılır.
- Değişiklik geçmişi önceki değer ve yeni değer açıkça görülecek şekilde
  gösterilir.

## 8. İşi Tamamlama, İptal ve Arşiv

- Aktif ekip üyeleri yalnızca kendi işlerinin bittiğini bildirir; işi kapatamaz.
- İş, ekip tamamlanmadan ve bütün aktif ekip üyeleri bitirme talebi oluşturmadan
  `completed_pending_approval` durumuna geçmez.
- İşi kapatacak kullanıcı işin RotaChat grubunda bulunmalıdır.
- Grupta olmayan kullanıcı, rolü yüksek olsa bile işi kapatamaz.
- Gruptaki personel dışındaki en düşük uygun yetkiliden başlayarak il sorumlusu,
  bölge sorumlusu ve süperadmin kapatma yetkisine sahip olabilir.
- İşi oluşturan veya kapsam içindeki daha yüksek yetkili kullanıcı işi iptal
  edebilir.
- Tamamlama veya iptal bütün aktif ekip atamalarını sonlandırır;
  personelleri iş açısından müsait hale getirir. Tamamlama ve iptal RotaChat
  grubunu arşivler.
- İş tamamlandığında, iptal edildiğinde veya ara verildiğinde işe bağlı araçlar
  otomatik olarak müsait havuza döner.
- Tamamlanan ve iptal edilen işler fiziksel olarak silinmez.
- Arşivlenmiş işler ve sohbetler süresiz saklanır ve ayrı arşiv sekmesinde
  infinite scroll ile listelenir.

## 9. RotaChat Grup Kuralları

- Bütün iş grupları yalnızca RotaTakip botu tarafından oluşturulur.
- Personel, il sorumlusu, bölge sorumlusu ve süperadmin manuel grup oluşturamaz.
- İş emri oluşturulduğu anda sohbet grubu açılır.
- İş claim edildiğinde her ekip üyesi bot tarafından gruba eklenir; ekip doluluk
  bilgisi sistem mesajında gösterilir.
- Aktif atama değişirse bot grup üyeliğini günceller.
- `staffing` aşamasında çekilen personel aktif gruptan çıkarılır. Ara verme veya
  iş devri geçmişindeki eski personel grupta kalabilir, ancak aktif ekip hesabına
  dahil edilmez.
- İş tamamlandığında veya iptal edildiğinde grup arşivlenir.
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
- Personel işi claim ederken kendi konumuna yakın, boş ve kendi bölgesine atanmış
  araçları görür.
- Uzaklık personelin güncel koordinatına göre hesaplanır. İlk demoda sabit
  koordinatlar kullanılabilir.
- Personel işi ve isteğe bağlı aracı tek işlemde claim eder; yarış durumlarını
  önlemek için işlem transaction içinde yapılır.
- Çok personelli işte tek geçerli aktif ekip aracı zorunluluğu karşılamaya
  yeterlidir; sonraki üyelerden ikinci araç zorunlu olarak istenmez. Ancak ekip
  üyeleri farklı zamanda veya farklı güzergâhtan gidecekse aynı iş için ayrı
  araç seçebilir. Araç ataması işe aittir; bağlayan personel yalnız audit amacıyla
  saklanır.
- Bir işte birden fazla araç bulunabilir. Bir araç aynı anda yalnızca bir aktif
  işe bağlı olabilir.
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

## 14. Açık Konular

RotaChat'te arama sekmesi kaldırılmıştır; sohbet içindeki sesli arama, destek,
mesaj ve yönetim özellikleri korunacaktır. Çalışan bir özellik yalnız düşük
kullanım tahmini nedeniyle kaldırılmayacak; kaldırma ancak güvenlik, bakım veya
ürün çakışması gibi somut bir gerekçeyle ayrıca kararlaştırılacaktır.

Aşağıdaki konular henüz kesinleşmemiştir:

- Çok personelli işlerde ileride personel bazlı alt görevlerin gerekip gerekmediği
- Saat ücretinin personel, iş tipi veya iş emri bazında nasıl belirleneceği
- Süre yuvarlama, minimum hakediş, iptal ve itiraz kuralları
- Saha kodunun bütün bileşenleri ve resmi kod eşleme tablosu
- Gerçek GPS tracker sağlayıcısı ve veri formatı
- İl ve bölge sorumlusu dışında yeni operasyon rolleri
- Iframe içinden mesaj göndermenin hangi sürümde açılacağı
- Bildirim altyapısının push, e-posta veya yalnızca uygulama içi olup olmayacağı
- Mevcut Java webhook servisinin Rota Platform'da korunup korunmayacağı
