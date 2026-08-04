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

PostgreSQL, RotaChat, Java webhook ve web uygulamasinin production benzeri
ortami `docker-compose.yml` ile calisir. RotaTakip servisleri veri modeli
netlestirildikten sonra ayni stack'e eklenecek.

Kok `.env` dosyasini `.env.compose.example` uzerinden hazirlayip ornek secret
degerlerini degistirdikten sonra butun RotaChat altyapisini tek Docker Desktop
grubu olarak baslatmak icin:

```powershell
docker volume create chat-app-demo_postgres_data
docker compose up -d --build
```

Docker Desktop'ta uygulama `rotachat` adiyla gorunur. Kapatmak icin:

```powershell
docker compose down
```

PostgreSQL verisi external `chat-app-demo_postgres_data` volume'unda tutulur ve
`docker compose down` ile silinmez. Veri temizligi amaclanmiyorsa volume elle
silinmemeli ve Compose komutlarinda `-v` kullanilmamalidir.

Migration ve yerlesik kullanici bootstrap islemleri ayni `rotachat-tools`
image'ini kullanir. Baska bir container RotaChat API'yi kullanacaksa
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
