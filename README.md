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

Kontrol komutlari:

```powershell
npm run build:rotachat
npm run test:rotachat
```

## Tek Komutla Docker Gelistirme Ortami

Docker Desktop acikken yeni bir clone'da ek `.env` hazirlamadan tum platformu
baslatmak icin:

```powershell
npm.cmd run docker:dev
```

Komut gerekli volume'u olusturur; image'lari build eder; migration, yerlesik
kullanici bootstrap'i ve demo seed'ini calistirir; servislerin saglikli olmasini
bekler. Ardindan RotaChat `http://localhost:5173`, RotaTakip ise
`http://localhost:5174` adresinde acilir.

Makinede eski bir kok `.env` bulunsa bile repodaki paylasilan gelistirme
ayarlarini ve `rota-platform-dev-postgres-data` volume'unu kesin olarak secmek
icin su komut kullanilir:

```powershell
npm.cmd run docker:dev:shared
```

PowerShell execution policy `npm.ps1` dosyasina izin veriyorsa ayni komut
`npm run docker:dev` olarak da calistirilabilir. Stack'i kapatmak icin:

```powershell
npm.cmd run docker:dev:stop
```

Loglari izlemek icin `npm.cmd run docker:dev:logs` kullanilir.

Calisan Docker ortamina karsi RotaTakip -> RotaChat is emri yasam dongusunu
dogrulamak icin:

```powershell
npm.cmd run test:rotachat-lifecycle
```

Komut benzersiz bir `SMOKE-*` isi olusturur; claim, yeniden onay, durum
gecisleri, outbox, bot mesaji, embed ve arsivlemeyi denetler. Basarili test
kaydi denetim izi olarak arsivde kalir. Stack acikca `.env.docker.dev` ile
baslatildiysa ayni dosya testte de `$env:ROTAPLATFORM_ENV_FILE='.env.docker.dev'`
ile secilebilir.

Gercek PostgreSQL uzerindeki auth, saha, personel, arac, is emri, grup
katilimi ve outbox kaliciligini dogrulamak icin:

```powershell
npm.cmd run test:rotatakip:persistence
```

Bu komut calisan RotaTakip API'yi kontrollu olarak durdurur, izole test
kayitlarini olusturup temizler ve API'yi yeniden saglikli duruma getirir.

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
Butun hesaplarin gelistirme sifresi `RotaDemo123!` degeridir.

| Kisi    | Superadmin                     | Bolge sorumlusu                    | Il sorumlusu                         | Saha sorumlusu                    | Kullanici                |
| ------- | ------------------------------ | ---------------------------------- | ------------------------------------ | --------------------------------- | ------------------------ |
| Emir    | `emir.superadmin@rota.demo`    | `emir.region_manager@rota.demo`    | `emir.province_manager@rota.demo`    | `emir.field_manager@rota.demo`    | `emir.user@rota.demo`    |
| Gulsima | `gulsima.superadmin@rota.demo` | `gulsima.region_manager@rota.demo` | `gulsima.province_manager@rota.demo` | `gulsima.field_manager@rota.demo` | `gulsima.user@rota.demo` |
| Asli    | `asli.superadmin@rota.demo`    | `asli.region_manager@rota.demo`    | `asli.province_manager@rota.demo`    | `asli.field_manager@rota.demo`    | `asli.user@rota.demo`    |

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
