# Rota Platform Gecici Internet Yayini

Bu akis RotaChat ve RotaTakip'i kalici deploy etmeden, bilgisayardaki Docker
servisleri uzerinden gecici Cloudflare Quick Tunnel adresleriyle internete acar.
Her uygulama icin ayri bir public adres olusur.

API ve Socket.IO trafigi ilgili frontend Nginx proxy'sinden gecer. NestJS,
PostgreSQL ve Java webhook portlari internete dogrudan acilmaz. RotaTakip'in
sohbet iframe baglantilari yayin boyunca public RotaChat adresini kullanir.

## Gereksinimler

1. Docker Desktop kurulu olmali. Windows'ta kapaliysa script otomatik baslatmayi
   dener ve Docker Engine'i bekler.
2. Node.js ile `npm.cmd` erisilebilir olmali.
3. Komutlar repo kokunde calistirilmali.

Host makinede `npm install` veya `cloudflared` kurulumu gerekmez. Script varsayilan
olarak repodaki `.env.docker.dev` demo ayarlarini kullanir; eski bir kok `.env`
dosyasi akisi degistirmez. Ozel dosya gerekirse `ROTAPLATFORM_ENV_FILE` ile
acikca secilir.

## Local Platformu Baslatma

Yeni clone veya pull sonrasinda:

```powershell
npm.cmd run platform:start
```

Bu komut Docker image'larini build eder, migration/bootstrap/seed adimlarini
calistirir ve asagidaki yollari dogrular:

- RotaChat frontend ve API
- RotaChat Socket.IO handshake
- RotaTakip frontend ve API

Image'lar zaten guncelse build adimini atlamak icin:

```powershell
npm.cmd run platform:start:fast
```

Calisan platformu yeniden kontrol etmek icin:

```powershell
npm.cmd run platform:check
```

## Iki Uygulamayi Yayinlama

Normal kullanim:

```powershell
npm.cmd run platform:publish
```

Script su islemleri otomatik yapar:

1. Docker Desktop gerekirse baslatilir; Docker Engine, Compose ve paylasilan demo
   environment dosyasi kontrol edilir.
2. Tam platformu build edip baslatir ve local readiness kontrollerini yapar.
3. Docker icindeki resmi `cloudflare/cloudflared` image'ini kullanir.
4. RotaChat icin bir Quick Tunnel acar; public DNS, frontend, API ve Socket.IO'yu
   bilgisayarin normal internet baglantisi uzerinden test eder.
5. RotaTakip iframe URL'lerini public RotaChat adresine baglar.
6. RotaTakip icin ikinci Quick Tunnel acar; public DNS, frontend ve API'yi test
   eder.
7. Terminale iki public `https://...trycloudflare.com` adresini yazdirir.

Cloudflare bazen yeni bir Quick Tunnel alan adini gec yayabilir. Script tarayicida
acilmayacak bir adresi basarili saymaz; DNS veya HTTP kontrolu gecmezse tunnel'i
silip en fazla uc yeni adres dener.

Image'lar guncelse build adimini atlamak icin:

```powershell
npm.cmd run platform:publish:fast
```

Terminal kapatilsa bile tunnel container'lari calismaya devam eder. Public
adresler her yeniden yayinlamada degisebilir.

Adresleri ekibe gondermeden once calisir durumda olduklarini tekrar kontrol etmek
icin:

```powershell
npm.cmd run platform:publish:status
```

Iki satirda da `PASS` gorulmelidir. `FAIL` gorulurse eski linkleri paylasma;
`npm.cmd run platform:publish:fast` ile yeni adresler olustur.

## Yayini Kapatma

Yalnizca public erisimi kapatip local servisleri acik birakmak icin:

```powershell
npm.cmd run platform:unpublish
```

Bu komut iki tunnel'i kaldirir, RotaTakip iframe ayarini tekrar local RotaChat
adresine dondurur ve local readiness kontrollerini calistirir. Komut tekrar
calistirilsa da guvenlidir.

Public erisimle birlikte local platformu da durdurup PostgreSQL verisini korumak
icin:

```powershell
npm.cmd run platform:stop
```

`docker compose down -v` kullanma. `-v`, PostgreSQL volume'unu ve verileri siler.

## Durum ve Loglar

```powershell
docker compose ps
docker logs rotaplatform-rotachat-quick-tunnel
docker logs rotaplatform-rotatakip-quick-tunnel
```

Local adresler:

- RotaChat: `http://localhost:5173`
- RotaTakip: `http://localhost:5174`

## Guvenlik ve Kalici Yayin

- Quick Tunnel adresini bilen herkes uygulamaya ulasabilir.
- Demo hesap parolalari basit oldugundan adresleri yalnizca ekip icinde paylas.
- Test bitince `platform:unpublish` calistir.
- Hostta `3000`, `3100`, `5432` ve `8080` gibi servis portlarini internete acma.
- Bu akis demo ve gecici test icindir. Kalici ortam icin adlandirilmis Cloudflare
  Tunnel, alan adi, gercek secret yonetimi, yedekleme ve sesli gorusme icin TURN
  servisi planlanmalidir.
- Quick Tunnel servisinde calisma suresi garantisi yoktur ve URL her yeniden
  baslatmada degisir. Script acilis anini guvenilir hale getirir; uzun sureli veya
  sabit adresli yayin icin Cloudflare hesabi ve named tunnel gerekir.
