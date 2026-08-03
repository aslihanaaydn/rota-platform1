# Rota Platform

Rota Platform, saha operasyonlarini yoneten **RotaTakip** ile is emrine bagli
iletisimi saglayan **RotaChat** uygulamalarini ayni PostgreSQL veritabani
uzerinde bir araya getirir.

Bu repo ellO v0.1'in son calisan surumunden baslatildi. Gecis boyunca mevcut
RotaChat kodu `backend` ve `frontend` klasorlerinde calismaya devam eder; yeni
RotaTakip uygulamalari `apps` altinda gelistirilir. Bu yaklasim calisan sohbet
uygulamasini buyuk bir dosya tasimasiyla kirmadan ilerlememizi saglar.

## Dizinler

```text
apps/
  rotatakip-api/       NestJS is emri API'si
  rotatakip-web/       React + Vite operasyon arayuzu
backend/               Gecici RotaChat NestJS API konumu
frontend/              Gecici RotaChat React konumu
java-webhook/          ellO webhook adaptoru; gecis sirasinda korunuyor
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

## Mevcut RotaChat'i Calistirma

Gecis tamamlanana kadar RotaChat bagimliliklari kendi klasorlerinde tutulur:

```powershell
npm --prefix backend install
npm --prefix frontend install
npm run dev:rotachat
```

Mevcut PostgreSQL, RotaChat, Java webhook ve frontend Docker ortami halen
`docker-compose.yml` ile calisir. RotaTakip servisleri veri modeli
netlestirildikten sonra bu stack'e eklenecek.

## Veritabani Kurali

Iki backend ayni PostgreSQL veritabanini kullanacak, ancak migration ureten tek
bir paket olacak. Ilk RotaTakip migration'i tasarlanana kadar ellO semasi ve
migration gecmisi `backend/prisma` altinda korunur. Iki API'den bagimsiz Prisma
migration'i olusturulmaz.

## Git Akisi

- `main` her zaman calisabilir durumda tutulur.
- Isler kisa omurlu feature branch'lerinde gelistirilir.
- Pull request'ler squash merge ile birlestirilir.
- Kalici `develop` veya kisiye ozel branch tutulmaz.

ellO v0.1 ayrintilari ve eski API notlari `docs` altinda referans olarak durur.

## Gelistirici Belgeleri

- Kesinlesen urun ve mimari kararlari: `devdocs/PRODUCT_DECISIONS.md`
- Son yapilanlar, calistirma ve siradaki is: `devdocs/CURRENT_STATUS.md`
