# Built-in Demo Verileri

Bu belge, Rota Platform geliştirme ve demo ortamında kod tarafından otomatik
oluşturulan kullanıcıları ve operasyon verilerini tek yerde tanımlar. Buradaki
parolalar yalnızca local/demo içindir; production ortamında kullanılmamalıdır.

## Otomatik Kurulum

```powershell
npm.cmd run platform:start
```

Komut migration sonrasında sırasıyla RotaChat built-in kullanıcı bootstrap'ını
ve Rota Platform demo seed'ini çalıştırır. İşlemler tekrar çalıştırılabilir ve
aynı sabit kayıtları günceller.

## RotaChat Sabit Kullanıcıları

Bu altı hesap bot API'sinde kısa `automationId` değerleriyle kullanılabilir.
UUID, e-posta ve automation ID sabittir. Ortak parola `123456` değeridir.

| Automation ID | UUID | E-posta | Kullanıcı adı | RotaChat rolü |
| --- | --- | --- | --- | --- |
| `1` | `00000000-0000-4000-8000-000000000001` | `emiradmin@ello.com` | `emiradmin` | `admin` |
| `2` | `00000000-0000-4000-8000-000000000002` | `emiruser@ello.com` | `emiruser` | `user` |
| `3` | `00000000-0000-4000-8000-000000000003` | `asliadmin@ello.com` | `aslıadmin` | `admin` |
| `4` | `00000000-0000-4000-8000-000000000004` | `asliuser@ello.com` | `aslıuser` | `user` |
| `5` | `00000000-0000-4000-8000-000000000005` | `gulsimaadmin@ello.com` | `gülsimaadmin` | `admin` |
| `6` | `00000000-0000-4000-8000-000000000006` | `gulsimauser@ello.com` | `gülsimauser` | `user` |

Bootstrap aynı UUID, automation ID, e-posta veya kullanıcı adını başka bir
kayıtta görürse sessizce üzerine yazmak yerine çakışma hatası verir.

## RotaTakip Rol Hesapları

Emir, Gulsima ve Asli için birer superadmin; bölge, il, saha ve personel rollerinin
hem normal hem de global `Süper` karşılıkları oluşturulur. Bu 27 hesabın ortak
parolası `.env` içindeki `ROTAPLATFORM_DEMO_PASSWORD` değeridir; paylaşılan
geliştirme ayarında `rota1234` kullanılır.

| Kişi | Superadmin | Bölge / Süper bölge | İl / Süper il | Saha / Süper saha | Personel / Süper personel |
| --- | --- | --- | --- | --- | --- |
| Emir | `emir.admin@rota.demo` | `emir.bolge@rota.demo` / `emir.superbolge@rota.demo` | `emir.il@rota.demo` / `emir.superil@rota.demo` | `emir.saha@rota.demo` / `emir.supersaha@rota.demo` | `emir.personel@rota.demo` / `emir.superpersonel@rota.demo` |
| Gulsima | `sima.admin@rota.demo` | `sima.bolge@rota.demo` / `sima.superbolge@rota.demo` | `sima.il@rota.demo` / `sima.superil@rota.demo` | `sima.saha@rota.demo` / `sima.supersaha@rota.demo` | `sima.personel@rota.demo` / `sima.superpersonel@rota.demo` |
| Asli | `asli.admin@rota.demo` | `asli.bolge@rota.demo` / `asli.superbolge@rota.demo` | `asli.il@rota.demo` / `asli.superil@rota.demo` | `asli.saha@rota.demo` / `asli.supersaha@rota.demo` | `asli.personel@rota.demo` / `asli.superpersonel@rota.demo` |

Roller sırasıyla `superadmin`, `region_manager`, `province_manager`,
`field_manager` ve `user` olarak kaydedilir. Superadmin dışındaki 24 hesap için
personel profili oluşur. Normal hesaplar rolüne göre bölge, il veya saha kapsamıyla
sınırlıdır. `superbolge`, `superil`, `supersaha` ve `superpersonel` hesaplarında
`isGlobalScope` açıktır; rol yetkileri değişmeden bütün demo coğrafyası görülebilir.
Superadmin zaten global erişime sahip olduğundan ayrı bir süper kopyası yoktur.

Önceki sürümde bütün haritayı gören `*.personel@rota.demo` kimlikleri mevcutsa seed
bu eski UUID'leri ve ilişkilerini `*.superpersonel@rota.demo` adına taşır. Yerel
`*.personel@rota.demo` hesapları yeni UUID ile oluşturulur. Böylece geçmiş iş/sohbet
ilişkileri global test hesabında korunurken normal personel yalnız bağlı olduğu
bölge, il ve sahada çalışır.

Seed eski uzun rol e-postasını bulursa aynı kullanıcı UUID'sini koruyarak sade
e-postaya taşır. Böylece mevcut iş, sohbet ve denetim ilişkileri kopmaz.

## Coğrafya

Seed yedi bölge, her bölgede iki il ve her ilde iki saha üretir:

| Bölge | İller |
| --- | --- |
| Marmara | İstanbul, Bursa |
| Ege | İzmir, Muğla |
| Akdeniz | Antalya, Adana |
| İç Anadolu | Ankara, Konya |
| Karadeniz | Samsun, Trabzon |
| Doğu Anadolu | Erzurum, Malatya |
| Güneydoğu Anadolu | Gaziantep, Diyarbakır |

Toplam `7` bölge, `14` il ve `28` saha vardır. Saha kodları
`TM-<IL_KODU>-<001|002>` biçimindedir; map pin kodu saha koduyla aynıdır.
Koordinatlar seed içindeki şehir merkezlerine yakın sabit demo değerleridir.

## Araçlar ve İş Emirleri

- Her sahaya iki araç eklenir: toplam `56` araç.
- Plakalar `<IL_PLAKA> RTA <SIRA>` biçimindedir.
- Modeller Ford Transit, Renault Master, Fiat Doblo ve Toyota Hilux arasında
  dönüşümlü seçilir.
- Her saha için bir iş emri oluşturulur: `DEMO-WO-001` - `DEMO-WO-028`.
- Operatörler Turkcell Mobil, Vodafone Mobil, Turkcell Sabit ve Vodafone Sabit
  enum değerleri arasında dönüşümlüdür.
- İş tipleri yakıt ikmali, arıza müdahalesi, periyodik bakım ve saha kontrolü
  arasında dönüşümlüdür.
- İşlerin araç zorunluluğu seed sırasına göre dönüşümlü ayarlanır.
- Her demo işine üç global süperpersonel aday gösterilir ve aynı sahadaki iki araç
  uygun araç listesine eklenir.
- Normal personel hesapları demo amaçlı farklı doğrulanmış yetkinliklerle seed
  edilir. Emir personelde temel İSG, B ehliyet ve elektrik güvenliği; Sima
  personelde temel İSG, yanıcı madde güvenliği ve bakım tekniği; Asli personelde
  bunların tamamı bulunur.
- `emir.superpersonel`, `sima.superpersonel` ve `asli.superpersonel` hesaplarının
  üçü de standart beş yetkinliğin tamamına sahiptir. Seed, bu altı demo personelin
  yetkinlik setini idempotent biçimde günceller ve eski demo fazlalıklarını temizler.
- Personel RotaChat mesaj alanında `/yetkinliklerim` veya `/yetkinlik` yazarak
  yalnız doğrulanmış ve süresi geçmemiş kendi yetkinliklerini görebilir.
- Tüm demo işleri `ISG-TEMEL` şartını her ekip üyesi için taşır. Araç gereken işlere
  ekipte en az bir kişi için `EHLIYET-B`; arıza, yakıt ve bakım işlerine ilgili
  teknik/güvenlik şartı otomatik eklenir.
- Yerel personeller yalnız kendi `siteId` değerleriyle eşleşen demo işine adaydır;
  seed kapsam dışındaki bekleyen yerel adaylıkları temizler.
- Temiz kurulumda işler `pending`, araçlar `available` başlar.
- Her iş için oluşturma audit kaydı ve `work_order_created` integration event'i
  yazılır. Outbox tamamlandığında 28 iş sohbeti ve 28 yönetici sohbeti oluşur.

Seed idempotenttir. Var olan `DEMO-WO-*` işlerini yeniden oluşturmaz ve canlı
durumlarını sıfırlamaz; bu nedenle kullanılmış bir volume'daki sayılar ve iş
durumları temiz kurulumdan farklı olabilir.

## Seed Dışındaki Sistem Kayıtları

`automation.bot@ello.local` hesabı RotaChat otomasyon servisinin sistem
kullanıcısıdır ve login için kullanılmaz. Eski volume'larda
`admin@example.com` ve `personel@example.com` hesapları önceki RotaTakip
bootstrap ayarlarından kalabilir. Bu iki hesap güncel temiz kurulum demo
seed'inin parçası değildir ve veri korunduğu için otomatik silinmez.

## Kaynaklar ve Doğrulama

- RotaChat kullanıcı kaynağı:
  `apps/rotachat-api/scripts/bootstrap-built-in-users.js`
- RotaTakip seed kaynağı:
  `packages/database/scripts/seed-rotaplatform-demo.js`
- Paylaşılan demo ayarları: `.env.docker.dev`

```powershell
npm.cmd run test:demo-accounts
npm.cmd run platform:check
```

İlk komut 27 Rota rol hesabının iki API'de de giriş yapabildiğini ve normal/global
kapsam bayraklarının doğru döndüğünü doğrular.
İkinci komut iki frontend, iki API ve RotaChat Socket.IO yolunu kontrol eder.

Production profilinde demo seed ancak `ALLOW_DEMO_SEED=true` açıkça verilirse
çalışır. Kalıcı ortamda bu bayrak kapalı tutulmalıdır.
