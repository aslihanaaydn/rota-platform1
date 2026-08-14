# Rota Platform

[![RotaChat API CI](https://github.com/Emoviro/rota-platform/actions/workflows/rotachat-api-ci.yml/badge.svg)](https://github.com/Emoviro/rota-platform/actions/workflows/rotachat-api-ci.yml)
[![RotaChat Web CI](https://github.com/Emoviro/rota-platform/actions/workflows/rotachat-web-ci.yml/badge.svg)](https://github.com/Emoviro/rota-platform/actions/workflows/rotachat-web-ci.yml)
[![RotaTakip CI](https://github.com/Emoviro/rota-platform/actions/workflows/rotatakip-ci.yml/badge.svg)](https://github.com/Emoviro/rota-platform/actions/workflows/rotatakip-ci.yml)
[![Java Webhook CI](https://github.com/Emoviro/rota-platform/actions/workflows/java-webhook-ci.yml/badge.svg)](https://github.com/Emoviro/rota-platform/actions/workflows/java-webhook-ci.yml)
[![Secret Scan](https://github.com/Emoviro/rota-platform/actions/workflows/security-ci.yml/badge.svg)](https://github.com/Emoviro/rota-platform/actions/workflows/security-ci.yml)

Rota Platform, saha operasyonlarını yöneten **RotaTakip** ile iş emrine bağlı
iletişimi sağlayan **RotaChat** uygulamalarını aynı PostgreSQL veritabanı üzerinde
bir araya getirir.

- **RotaTakip:** iş emri, aday personel, yetkinlik, araç, saha, kontrol listesi,
  kanıt dosyası, SLA ve operasyon geçmişi yönetimi.
- **RotaChat:** gerçek zamanlı mesajlaşma, iş grupları, ekler, konum paylaşımı,
  sesli görüşme, destek talepleri, moderasyon ve yetkili `/` komutları.
- **Java webhook:** dış sistem olaylarını RotaChat bot API'sine uyarlayan Spring
  Boot servisi.
- **Ortak veri katmanı:** iki backend için tek Prisma şeması ve tek migration
  sahipliği.

## Sıfırdan Kurulum

Bu bölüm, bilgisayarda repo bulunmadığını varsayar. Windows ve PowerShell için
önerilen geliştirme akışıdır.

### 1. Gereksinimleri kurun

- [Git](https://git-scm.com/download/win)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Node.js 22 LTS](https://nodejs.org/) `22.22.2+` (önerilen) veya Node.js
  `24.15.0+`
- npm `10` veya daha yeni sürüm

Docker Desktop için BIOS/UEFI sanallaştırması ve Windows'ta WSL 2 açık olmalıdır.
Kurulumdan sonra yeni bir PowerShell penceresinde şunları doğrulayın:

```powershell
git --version
node --version
npm.cmd --version
docker version
docker compose version
```

`docker version` yalnızca istemciyi değil **Server** bölümünü de göstermelidir.
Server görünmüyorsa Docker Desktop'ı açıp Engine hazır olana kadar bekleyin.

### 2. Repoyu klonlayın

```powershell
cd $HOME\Documents\GitHub
git clone https://github.com/Emoviro/rota-platform.git
cd rota-platform
git switch main
git pull --ff-only origin main
```

Komutları bundan sonra `package.json` dosyasının bulunduğu bu repo kökünde
çalıştırın.

### 3. Platformu tek komutla başlatın

```powershell
npm.cmd run platform:start
```

İlk çalıştırma internet ve bilgisayar hızına göre birkaç dakika sürebilir. Komut:

1. Docker Engine'i kontrol eder.
2. Kalıcı PostgreSQL volume'unu oluşturur.
3. Uygulama image'larını build eder.
4. Migration, built-in kullanıcı bootstrap'ı ve demo seed'ini çalıştırır.
5. İki API, iki web uygulaması, Socket.IO ve Java webhook servislerini başlatır.
6. Beş readiness kontrolünün tamamını doğrular.

Başarılı çıktının sonunda şu adresler kullanılabilir:

| Servis              | Adres                              |
| ------------------- | ---------------------------------- |
| RotaChat            | <http://localhost:5173>            |
| RotaTakip           | <http://localhost:5174>            |
| RotaChat Swagger    | <http://localhost:3000/api/docs>   |
| RotaTakip Swagger   | <http://localhost:3100/api/docs>   |
| RotaChat health     | <http://localhost:3000/api/health> |
| RotaTakip health    | <http://localhost:3100/api/health> |
| Java webhook health | <http://localhost:8080/health>     |

Platform daha önce build edildiyse daha hızlı açmak için:

```powershell
npm.cmd run platform:start:fast
```

Sadece açık servisleri kontrol etmek için:

```powershell
npm.cmd run platform:check
```

### 4. Demo hesaplarıyla giriş yapın

RotaTakip için önerilen ilk hesaplar:

| Amaç                         | E-posta                        | Parola     |
| ---------------------------- | ------------------------------ | ---------- |
| Tüm yönetim özellikleri      | `emir.admin@rota.demo`         | `rota1234` |
| Yerel saha sorumlusu         | `emir.saha@rota.demo`          | `rota1234` |
| Yerel personel               | `emir.personel@rota.demo`      | `rota1234` |
| Tüm bölgeleri gören personel | `emir.superpersonel@rota.demo` | `rota1234` |

RotaChat'ın sabit demo hesapları:

| Rol       | E-posta              | Parola   |
| --------- | -------------------- | -------- |
| Admin     | `emiradmin@ello.com` | `123456` |
| Kullanıcı | `emiruser@ello.com`  | `123456` |
| Admin     | `asliadmin@ello.com` | `123456` |
| Kullanıcı | `asliuser@ello.com`  | `123456` |

Demo seed; Emir, Gülsima ve Aslı için toplam `27` RotaTakip rol hesabı, `7`
bölge, `14` il, `28` saha, `56` araç ve örnek iş emirleri oluşturur. Tüm hesaplar
ve coğrafi yetki farkları
[`devdocs/BUILT_IN_DEMO_DATA.md`](devdocs/BUILT_IN_DEMO_DATA.md) dosyasındadır.

### 5. Temel kullanım

**Yönetici akışı:**

1. RotaTakip'e superadmin veya sorumlu hesabıyla giriş yapın.
2. `Bekleyen İşler` bölümünden işi açın veya yeni iş emri oluşturun.
3. İşe aday personelleri, kullanılabilecek aracı, zorunlu yetkinlikleri ve kontrol
   listesini belirleyin.
4. Aktif işi, kanıtları, personel ve araç geçmişini takip edin.
5. Personel bitirme onayı istediğinde kanıtları denetleyip iş emrini tamamlayın.

**Personel akışı:**

1. RotaTakip veya RotaChat'a personel hesabıyla giriş yapın.
2. Yalnızca kişisel aday listenize ve coğrafi kapsamınıza uygun işleri görün.
3. İşi kabul edin; gerekiyorsa yetkilinin uygun ilan ettiği araçlardan birini seçin.
4. İş durumunu `Yolda`, `Sahada` ve `Bitirme onayı bekliyor` adımlarında ilerletin.
5. Zorunlu kontrol listelerini ve kanıt dosyalarını tamamlayın.

Bir iş emrindeki aktif ekip üyelerinden herhangi biri ortak iş durumunu
güncelleyebilir. İşte en fazla bir aktif araç bulunur. Personel bitirme onayı
isteyebilir; iş emrini yalnız yetkili yönetim tamamlar ve RotaChat iş grubu ancak
bu karardan sonra arşivlenir.

## Günlük Kullanım Komutları

### Logları izleme

```powershell
npm.cmd run docker:dev:logs
```

Belirli bir servisin son logları:

```powershell
docker compose --env-file .env.docker.dev logs --tail 100 rotachat-api
docker compose --env-file .env.docker.dev logs --tail 100 rotatakip-api
```

### Kapatma ve yeniden açma

Servisleri durdurup PostgreSQL verisini korumak için:

```powershell
npm.cmd run platform:stop
```

Sonraki açılışta:

```powershell
npm.cmd run platform:start:fast
```

Container'ları kaldırıp veriyi yine korumak için:

```powershell
npm.cmd run docker:dev:stop
```

`docker compose down -v` veya volume silme komutlarını kullanmayın; bunlar kalıcı
demo ve test verilerini siler.

### Yeni kodu çekme

```powershell
git switch main
git pull --ff-only origin main
npm.cmd run platform:start
```

Migration veya dependency değişmiş olsa bile `platform:start` gerekli build ve
başlangıç işlerini tekrar uygular. Mevcut PostgreSQL verisini silmez.

## Environment ve Kalıcı Veri

Temiz clone, repoda izlenen `.env.docker.dev` dosyasını kullanır. Bu dosya yalnız
local/demo için açık ve sahte secret'lar içerir; production ortamında
kullanılmamalıdır.

Repo kökünde `.env` varsa başlangıç scripti geriye uyumluluk için onu tercih eder.
Her makinede aynı paylaşılan geliştirme ayarını zorlamak için:

```powershell
npm.cmd run docker:dev:shared
```

Paylaşılan geliştirme verisi external `rota-platform-dev-postgres-data` Docker
volume'unda tutulur. Container veya bilgisayar yeniden başlatıldığında veriler
korunur. Ayrıntılar [`docs/full-stack-docker.md`](docs/full-stack-docker.md)
dosyasındadır.

## Geçici İnternet Yayını

RotaChat ve RotaTakip'i geçici Cloudflare Quick Tunnel adresleriyle paylaşmak
için:

```powershell
npm.cmd run platform:publish
npm.cmd run platform:publish:status
```

Yalnız public erişimi kapatıp local servisleri açık bırakmak için:

```powershell
npm.cmd run platform:unpublish
```

Quick Tunnel geliştirme ve demo içindir; uptime garantisi yoktur. Ayrıntılı akış
[`docs/temporary-public-server.md`](docs/temporary-public-server.md) dosyasındadır.

## Geliştirici Kurulumu

Docker dışındaki test, typecheck ve yerel geliştirme komutları için bağımlılıkları
repo kökünde kurun:

```powershell
npm.cmd ci
npm.cmd run database:generate
```

Uygulamaları ayrı geliştirme sunucularında çalıştırmak için PostgreSQL ve gerekli
environment değerleri hazır olmalıdır:

```powershell
npm.cmd run dev:rotachat
npm.cmd run dev:rotatakip
```

Monorepo dizinleri:

```text
apps/
  rotachat-api/       NestJS sohbet ve otomasyon API'si
  rotachat-web/       React + Vite RotaChat arayüzü
  rotatakip-api/      NestJS saha operasyon API'si
  rotatakip-web/      React + Vite RotaTakip arayüzü
java-webhook/          Spring Boot dış sistem adaptörü
packages/
  contracts/           Ortak TypeScript kontratları
  database/            Merkezi Prisma şeması ve migration'lar
  rotachat-client/     RotaTakip -> RotaChat istemcisi
```

## Test ve Kalite Kontrolü

Ana yerel doğrulama komutları:

```powershell
npm.cmd run database:check:ownership
npm.cmd run database:validate
npm.cmd run check:licenses
npm.cmd run build:rotachat
npm.cmd run test:rotachat
npm.cmd run build:rotatakip
npm.cmd run test:rotatakip
npm.cmd run test:rotachat-client:integration
npm.cmd --workspace rotachat-web run typecheck
npm.cmd --workspace rotachat-web run test:e2e
```

Docker stack açıksa RotaTakip API `3100` portunu kullanır. Playwright'ın kendi
backend'ini farklı portta başlatmak için:

```powershell
$env:CI='true'
$env:E2E_BACKEND_URL='http://127.0.0.1:3200'
$env:E2E_FRONTEND_URL='http://127.0.0.1:5273'
npm.cmd --workspace rotachat-web run test:e2e
Remove-Item Env:CI,Env:E2E_BACKEND_URL,Env:E2E_FRONTEND_URL
```

Java webhook testini yerelde çalıştırmak için JDK 21 gerekir:

```powershell
cd java-webhook
.\mvnw.cmd --batch-mode test
cd ..
```

Çalışan Docker platformuna karşı entegrasyon kontrolleri:

```powershell
npm.cmd run platform:check
npm.cmd run test:demo-accounts
npm.cmd run test:rotachat-lifecycle
npm.cmd run test:v0.2-operations
```

GitHub Actions şu alanları ayrı iş akışlarında denetler:

- RotaChat API test, build, Prisma ve smoke/load testleri
- RotaChat web unit, typecheck, build ve Playwright tarayıcı testleri
- RotaTakip API/web/client build ve testleri
- Java webhook test ve production image build'i
- secret taraması

## Sık Karşılaşılan Sorunlar

**`docker: command not found`**

Docker Desktop kurulmamış veya terminal yeniden açılmamıştır.

**`Cannot connect to the Docker daemon` / Docker kapalı**

Docker Desktop'ı açın, Engine hazır olunca `docker version` ve ardından
`npm.cmd run platform:start` çalıştırın.

**Port kullanımda (`3000`, `3100`, `5173`, `5174`, `8080`, `5432`)**

```powershell
docker compose --env-file .env.docker.dev ps
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 3000,3100,5173,5174,8080,5432
```

Eski Rota Platform container'ları varsa veri silmeden toparlamak için önce
`npm.cmd run docker:dev:stop`, sonra `npm.cmd run platform:start` kullanın.

**Migration veya seed servisi hata verdi**

```powershell
docker compose --env-file .env.docker.dev logs --no-color migrate
docker compose --env-file .env.docker.dev logs --no-color demo-data-seed
```

**Frontend açılıyor fakat API isteği başarısız**

```powershell
npm.cmd run platform:check
docker compose --env-file .env.docker.dev ps -a
```

Hata devam ederse ilgili API logunu inceleyin. Volume'u silmek ilk çözüm değildir.

## Dokümantasyon

- [Geliştirici belgeleri dizini](devdocs/README.md)
- [Güncel teknik durum](devdocs/CURRENT_STATUS.md)
- [Ürün ve mimari kararları](devdocs/PRODUCT_DECISIONS.md)
- [Demo hesapları ve verileri](devdocs/BUILT_IN_DEMO_DATA.md)
- [Docker kurulumu](docs/full-stack-docker.md)
- [Test ve CI rehberi](docs/testing.md)
- [RotaTakip - RotaChat entegrasyonu](docs/rotatakip-rotachat-integration.md)
- [API ve Java webhook referansı](docs/api-java-webhook-reference.md)
- [Bot API örnekleri](docs/bot-api-examples.md)
- [Demo runbook](docs/demo-runbook.md)

## Veritabanı ve Git Kuralları

- İki backend aynı PostgreSQL veritabanını kullanır.
- Migration üreten tek kaynak `packages/database/prisma` dizinidir.
- Uygulama klasörlerinde bağımsız Prisma migration'ı oluşturulmaz.
- `main` çalışabilir tutulur; işler kısa ömürlü feature branch'lerinde hazırlanır.
- Mevcut PostgreSQL volume'u açık talep olmadan silinmez.
