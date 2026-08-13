# Rota Platform

Rota Platform, saha operasyonlarini yoneten **RotaTakip** ile is emrine bagli
iletisimi saglayan **RotaChat** uygulamalarini ayni PostgreSQL veritabani
uzerinde bir araya getirir.

Bu repo ellO v0.1'in son calisan surumunden baslatildi. Sohbet uygulamasi
calisan ozellikleri korunarak RotaChat adiyla `apps/rotachat-*` dizinlerine
tasindi. Eski endpoint ve veri iliskileri korunurken kullaniciya gorunen marka,
servis adlari ve gelistirme komutlari Rota Platform'a uyarlandi.

## Dizinler

```text
apps/
  rotatakip-api/       NestJS is emri API'si
  rotatakip-web/       React + Vite operasyon arayuzu
  rotachat-api/        NestJS mesajlasma ve otomasyon API'si
  rotachat-web/        React RotaChat arayuzu
java-webhook/          RotaChat bot webhook adaptoru
packages/
  contracts/           Iki uygulamanin ortak TypeScript kontratlari
  database/            Ortak Prisma migration sahipligi icin hedef konum
  shared-config/       Paylasilan gelistirme ayarlari icin hedef konum
infra/                  Platform altyapisi icin hedef konum
docs/                   Teknik ve operasyon dokumanlari
```

## RotaTakip'i Calistirma

Node.js 20.11 veya daha yeni bir surumle repo kokunde:

```powershell
npm install
npm run dev
```

- RotaTakip web: `http://localhost:5174`
- RotaTakip API: `http://localhost:3100/api`
- Health: `http://localhost:3100/api/health`

Uygulamalar ayri ayri da baslatilabilir:

```powershell
npm run dev:rotatakip:web
npm run dev:rotatakip:api
```

Kontrol komutlari:

```powershell
npm run build:rotatakip
npm run test:rotatakip
```

## RotaChat'i Calistirma

Repo kokunde bagimliliklar kurulduktan sonra:

```powershell
npm run dev:rotachat
```

- RotaChat web: `http://localhost:5173`
- RotaChat API: `http://localhost:3000/api`
- RotaChat Swagger: `http://localhost:3000/api/docs`
- RotaTakip Swagger: `http://localhost:3100/api/docs`

Kontrol komutlari:

```powershell
npm run build:rotachat
npm run test:rotachat
```

## Pull Sonrasi Tek Komutla Calistirma

Docker Desktop acikken yeni clone veya pull sonrasinda host makineye ayri ayri
paket kurmadan tum platformu baslatmak icin:

```powershell
npm.cmd run platform:start
```

Komut gerekli volume'u olusturur; image'lari build eder; migration, yerlesik
kullanici bootstrap'i ve demo seed'ini calistirir; servislerin saglikli olmasini
bekler. Son olarak iki frontend, iki API ve RotaChat Socket.IO yolunu kontrol
eder. Ardindan RotaChat `http://localhost:5173`, RotaTakip ise
`http://localhost:5174` adresinde hazirdir.

Image'lar zaten guncelse build adimini atlamak veya acik platformu tekrar
kontrol etmek icin:

```powershell
npm.cmd run platform:start:fast
npm.cmd run platform:check
```

Makinede eski bir kok `.env` bulunsa bile repodaki paylasilan gelistirme
ayarlarini ve `rota-platform-dev-postgres-data` volume'unu kesin olarak secmek
icin su komut kullanilir:

```powershell
npm.cmd run docker:dev:shared
```

Eski `docker:dev` komutlari uyumluluk icin korunur. Stack'i kapatip PostgreSQL
verisini korumak icin:

```powershell
npm.cmd run platform:stop
```

Loglari izlemek icin `npm.cmd run docker:dev:logs` kullanilir.

## Cloudflare ile Gecici Internet Yayini

RotaChat ve RotaTakip'i ellO'daki gibi gecici Cloudflare adresleriyle birlikte
yayinlamak icin:

```powershell
npm.cmd run platform:publish
```

Docker Desktop kurulu fakat kapaliysa script Windows'ta uygulamayi otomatik
baslatip Engine'in hazir olmasini bekler. Komut her zaman repoda izlenen
`.env.docker.dev` demo ayarlarini kullanir; kokte kalmis eski bir `.env` yayini
etkilemez. Stack'i baslatip kontrol eder ve Docker icindeki resmi `cloudflared`
image'iyla iki ayri `trycloudflare.com` adresi uretir. RotaTakip'teki sohbet
iframe baglantilari yayin boyunca public RotaChat adresini kullanir. Host
makineye `cloudflared` kurmak gerekmez. Yeni URL normal sistem DNS'i ve gercek
public HTTP istekleriyle calismiyorsa script tunnel'i otomatik yeniler; tarayicida
acilmayacak bir URL'yi basarili sonuc olarak yazdirmaz.

Ozel bir environment dosyasi kullanmak icin komuttan once acikca secilebilir:

```powershell
$env:ROTAPLATFORM_ENV_FILE='.env'
npm.cmd run platform:publish
```

Image'lar guncelse `npm.cmd run platform:publish:fast` kullanilabilir. Yalniz
iki public adresi yeniden kontrol etmek icin:

```powershell
npm.cmd run platform:publish:status
```

Iki uygulama icin de `PASS` goruldukten sonra linkler paylasilabilir. Yalniz
internet erisimini kapatip local servisleri acik birakmak icin:

```powershell
npm.cmd run platform:unpublish
```

Ayrintili akis ve guvenlik notlari
[`docs/temporary-public-server.md`](docs/temporary-public-server.md) dosyasindadir.

Built-in demo seed tekrar calistirilabilir ve 15 Rota rol hesabinin yaninda
7 bolge, 14 il, 28 saha, 56 arac ve 28 bekleyen is emri olusturur. Uc demo
personel hesabi (`emir`, `sima`, `asli`) sunum kolayligi icin butun demo
bolgelerindeki isleri, sahalari ve araclari gorebilir. Normal personel hesaplari
atanmis bolge kisitini korur.

Personel is durumunu hem RotaTakip hem RotaChat `Isler` ekranindan ilerletebilir.
RotaChat havuzu 5 saniyede bir arka planda yenilenir; ara verilen isler ara verme
tarihiyle tekrar havuzda gorunur. Secilen arac, isi degistirmeden
`Arac secimini kaldir` komutuyla temizlenebilir.

Calisan Docker ortamina karsi RotaTakip -> RotaChat is emri yasam dongusunu
dogrulamak icin:

```powershell
npm.cmd run test:rotachat-lifecycle
```

Komut benzersiz bir `SMOKE-*` isi olusturur; claim, ara verme, araci personelde
tutarak yeniden claim, yeniden onay, durum gecisleri, outbox, bot mesaji, embed
ve sohbetin aktif listeden arsive tasinmasini denetler. Basarili test
kaydi denetim izi olarak arsivde kalir. Stack acikca `.env.docker.dev` ile
baslatildiysa ayni dosya testte de `$env:ROTAPLATFORM_ENV_FILE='.env.docker.dev'`
ile secilebilir.

Destek ticket'inin yenileme olmadan admin ekranına ulaştığını doğrulamak için:

```powershell
npm.cmd run test:rotachat-realtime
```

Bu smoke testi ticket'i kullanıcı hesabıyla açar, admin Socket.IO oturumunda
`ticket:created` olayını bekler ve ticket'i claim edip kapatarak temizler.

Gercek PostgreSQL uzerindeki auth, saha, personel, arac, is emri, grup
katilimi ve outbox kaliciligini dogrulamak icin:

```powershell
npm.cmd run test:rotatakip:persistence
```

Bu komut calisan RotaTakip API'yi kontrollu olarak durdurur, izole test
kayitlarini olusturup temizler ve API'yi yeniden saglikli duruma getirir.

v0.2 saha operasyon paketini gerçek PostgreSQL ve RotaChat üzerinde baştan sona
doğrulamak için:

```powershell
npm.cmd run test:v0.2-operations
```

Komut platformu build edip başlatır; iş bağımlılığı, yetkinlik, güvenlik kontrolü,
malzeme kullanımı, personel devri, müşteri onayı, sohbet arşivleme ve API restart
sonrası kalıcılığı `10/10` senaryoyla denetler. Benzersiz `V02-*` test kayıtları
denetim izi olarak veritabanında kalır.

Repoya eklenen `.env.docker.dev` yalnizca acik ve sahte gelistirme degerleri
icerir; production deploy'unda kullanilmaz. Makinede kok `.env` varsa baslatma
scripti mevcut volume uyumlulugunu korumak icin onu tercih eder. Yoksa paylasilan
dev dosyasini kullanir.

Paylasilan dev akisi PostgreSQL verisini external
`rota-platform-dev-postgres-data` volume'unda tutar. Eski kok `.env` kullanan
kurulumlar geriye uyumluluk icin varsayilan `chat-app-demo_postgres_data`
volume'unda kalir. Baslatma ve kapatma komutlari mevcut veriyi silmez. Veri
temizligi amaclanmiyorsa volume elle silinmemeli ve Compose komutlarinda `-v`
kullanilmamalidir.

### Demo hesaplari

Seed, Emir, Gulsima ve Asli icin bes rolun tamamini idempotent olarak olusturur.
Butun hesaplarin gelistirme sifresi `rota1234` degeridir.

| Kisi    | Superadmin              | Bolge sorumlusu          | Il sorumlusu       | Saha sorumlusu       | Personel               |
| ------- | ----------------------- | ------------------------ | ------------------ | -------------------- | ---------------------- |
| Emir    | `emir.admin@rota.demo` | `emir.bolge@rota.demo`   | `emir.il@rota.demo` | `emir.saha@rota.demo` | `emir.personel@rota.demo` |
| Gulsima | `sima.admin@rota.demo` | `sima.bolge@rota.demo`   | `sima.il@rota.demo` | `sima.saha@rota.demo` | `sima.personel@rota.demo` |
| Asli    | `asli.admin@rota.demo` | `asli.bolge@rota.demo`   | `asli.il@rota.demo` | `asli.saha@rota.demo` | `asli.personel@rota.demo` |

`npm run test:demo-accounts` komutu 15 hesabin hem RotaTakip hem RotaChat girisini
canli API'ler uzerinden dogrular. Seed eski uzun e-posta kayitlarini ayni kullanici
ID'lerini koruyarak bu sade adlara tasir; is ve sohbet gecmisi kopmaz.

RotaChat'in sabit automation ID'leri, tum demo hesaplari, bolge/il/saha listesi,
araclar ve is emirleri
[`devdocs/BUILT_IN_DEMO_DATA.md`](devdocs/BUILT_IN_DEMO_DATA.md) dosyasinda
tek tabloda belgelenmistir.

Migration ve yerlesik kullanici bootstrap islemleri ayni `rotachat-tools`
image'ini kullanir. Demo seed de API'ler baslamadan once ayni image ile tek
seferlik calisir. Baska bir container RotaChat API'yi kullanacaksa
`rotachat_network` agina katilip `http://rotachat-api:3000` adresine erisebilir;
PostgreSQL veri volume'u baska bir database container'iyla paylasilmamalidir.

## Veritabani Kurali

Iki backend ayni PostgreSQL veritabanini kullanir ve migration ureten tek kaynak
`packages/database/prisma` klasorudur. Mevcut RotaChat migration gecmisi isim ve
SQL icerigi degistirilmeden merkezi pakete tasinmistir. Iki API icinde bagimsiz
Prisma migration'i olusturulmaz.

## Git Akisi

- `main` her zaman calisabilir durumda tutulur.
- Isler kisa omurlu feature branch'lerinde gelistirilir.
- Pull request'ler squash merge ile birlestirilir.
- Kalici `develop` veya kisiye ozel branch tutulmaz.

ellO v0.1 ayrintilari ve eski API notlari `docs` altinda referans olarak durur.

## Gelistirici Belgeleri

- Kesinlesen urun ve mimari kararlari: `devdocs/PRODUCT_DECISIONS.md`
- Son yapilanlar, calistirma ve siradaki is: `devdocs/CURRENT_STATUS.md`
