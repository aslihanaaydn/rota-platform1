# Rota Platform Full-Stack Docker

Bu belge PostgreSQL, migration, iki NestJS API, iki web uygulaması ve Java
webhook servisinin aynı Docker Compose projesinde nasıl çalıştırıldığını açıklar.
Yeni kullanıcı için başlangıç özeti kök [`README.md`](../README.md) dosyasındadır.

## Gereksinimler

- Docker Desktop ve çalışan Docker Engine
- Docker Compose v2
- PowerShell 5.1 veya daha yeni sürüm
- Scriptleri çağırmak için Node.js `20.11+` ve npm `10+`

Docker akışı host makinede `npm install` gerektirmez. Uygulama bağımlılıkları
image build sırasında kurulur.

## Önerilen Başlangıç

Repo kökünde:

```powershell
npm.cmd run platform:start
```

Script şu sırayı uygular:

1. Docker Engine'i hazırlar veya hazır olmasını bekler.
2. Seçili environment dosyasını doğrular.
3. External PostgreSQL volume'u yoksa oluşturur.
4. `docker compose up -d --build --wait` çalıştırır.
5. Migration, built-in kullanıcı bootstrap'ı ve demo seed'in başarıyla
   tamamlanmasını bekler.
6. RotaChat web/API/Socket.IO ile RotaTakip web/API yollarını doğrular.
7. Başlangıç bir kez başarısız olursa volume'u silmeden eski container'ları
   kaldırıp bir kez kontrollü tekrar dener.

Image'lar güncelse build'i atlamak için:

```powershell
npm.cmd run platform:start:fast
```

Yalnız readiness kontrolü:

```powershell
npm.cmd run platform:check
```

## Environment Seçimi

Seçim önceliği:

1. `ROTAPLATFORM_ENV_FILE` ile açıkça verilen dosya
2. Repo kökündeki `.env`
3. Repoda izlenen `.env.docker.dev`

Temiz clone otomatik olarak `.env.docker.dev` kullanır. Bu dosya yalnız local
demo ortamına ait sahte secret'lar içerir ve production için uygun değildir.

Paylaşılan geliştirme dosyasını kesin olarak seçmek için:

```powershell
npm.cmd run docker:dev:shared
```

Özel bir environment dosyasıyla:

```powershell
$env:ROTAPLATFORM_ENV_FILE='.env'
npm.cmd run platform:start
```

Özel `.env` hazırlanacaksa başlangıç noktası:

```powershell
Copy-Item .env.compose.example .env
```

En az şu değerler production-benzeri kullanımda benzersiz ve güçlü olmalıdır:

- `POSTGRES_PASSWORD`
- `DATABASE_URL` içindeki PostgreSQL parolası
- `JWT_SECRET`
- `BOT_WEBHOOK_SECRET`
- `WEBHOOK_SECRET`

`POSTGRES_PASSWORD` ile `DATABASE_URL` içindeki parola aynı olmalıdır.

## Servisler ve Portlar

| Compose servisi | Görev                           | Host adresi      |
| --------------- | ------------------------------- | ---------------- |
| `postgres`      | PostgreSQL 16                   | `127.0.0.1:5432` |
| `rotachat-api`  | Sohbet ve otomasyon API'si      | `127.0.0.1:3000` |
| `rotachat-web`  | RotaChat + API/Socket.IO proxy  | `0.0.0.0:5173`   |
| `rotatakip-api` | Saha operasyon API'si           | `127.0.0.1:3100` |
| `rotatakip-web` | RotaTakip + API proxy           | `127.0.0.1:5174` |
| `java-webhook`  | Spring Boot dış sistem adaptörü | `127.0.0.1:8080` |

Tek seferlik servisler:

- `migrate`: merkezi Prisma migration'larını ve veritabanı audit'ini çalıştırır.
- `built-in-users-bootstrap`: altı sabit RotaChat kullanıcısını hazırlar.
- `demo-data-seed`: RotaTakip rol hesaplarını ve operasyon verilerini seed eder.

Kullanılabilir adresler:

- RotaChat: <http://localhost:5173>
- RotaTakip: <http://localhost:5174>
- RotaChat Swagger: <http://localhost:3000/api/docs>
- RotaTakip Swagger: <http://localhost:3100/api/docs>
- Java health: <http://localhost:8080/health>
- Java readiness: <http://localhost:8080/ready>

Frontend'ler API çağrılarını aynı origin üzerinden Nginx ile proxy eder. RotaChat
Socket.IO trafiği de aynı şekilde backend'e yönlendirilir.

## Kalıcı Veri

Paylaşılan geliştirme ortamı external
`rota-platform-dev-postgres-data` volume'unu kullanır. Container'lar durdurulsa,
kaldırılsa veya bilgisayar yeniden başlatılsa da PostgreSQL verisi korunur.

Mevcut volume'ları görmek için:

```powershell
docker volume ls
```

Veriyi koruyan kapatma seçenekleri:

```powershell
npm.cmd run platform:stop
npm.cmd run docker:dev:stop
```

İlk komut servisleri durdurur. İkinci komut container ve ağı kaldırır fakat
external PostgreSQL volume'una dokunmaz.

> `docker compose down -v` ve `docker volume rm` kalıcı veriyi siler. Açıkça
> temiz test ortamı istenmediği sürece kullanılmamalıdır.

## Manuel Compose Kullanımı

Script dışından Compose çalıştırırken environment dosyasını açıkça verin:

```powershell
docker compose --env-file .env.docker.dev config --quiet
docker compose --env-file .env.docker.dev up -d --build --wait
docker compose --env-file .env.docker.dev ps -a
```

Bu yol scriptin otomatik Engine kontrolü, readiness doğrulaması ve kontrollü
toparlanma adımlarını sağlamaz. Günlük kullanımda `platform:start` tercih edilir.

## Log ve Sağlık Kontrolü

Tüm logları canlı izlemek için:

```powershell
npm.cmd run docker:dev:logs
```

Belirli servislerin son logları:

```powershell
docker compose --env-file .env.docker.dev logs --tail 100 rotachat-api
docker compose --env-file .env.docker.dev logs --tail 100 rotatakip-api
docker compose --env-file .env.docker.dev logs --tail 100 java-webhook
docker compose --env-file .env.docker.dev logs --no-color migrate
docker compose --env-file .env.docker.dev logs --no-color demo-data-seed
```

Doğrudan sağlık kontrolleri:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
Invoke-RestMethod http://localhost:3100/api/health
Invoke-RestMethod http://localhost:8080/health
Invoke-RestMethod http://localhost:8080/ready
```

## Başka Cihazdan Local Erişim

RotaChat frontend `5173` portunda LAN erişimine açıktır. Aynı özel ağdaki cihaz,
host bilgisayarın IPv4 adresiyle erişebilir:

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' }
```

Örnek: `http://192.168.1.50:5173`

Windows Firewall'da TCP `5173` için yalnız özel ağ izni gerekebilir. PostgreSQL,
backend ve Java portlarını LAN'a açmayın. RotaTakip `5174` varsayılan Compose
ayarında yalnız localhost'a bağlıdır; internet paylaşımı için platformun
Cloudflare scripti kullanılmalıdır.

## Entegrasyon Kontrolleri

Platform açıkken:

```powershell
npm.cmd run platform:check
npm.cmd run test:demo-accounts
npm.cmd run test:rotachat-lifecycle
npm.cmd run test:v0.2-operations
```

- `platform:check`: iki frontend, iki API ve Socket.IO proxy kontrolü.
- `test:demo-accounts`: 27 RotaTakip hesabının iki API'de giriş ve kapsam kontrolü.
- `test:rotachat-lifecycle`: iş emri - bot grubu yaşam döngüsü.
- `test:v0.2-operations`: saha operasyon kurallarının gerçek PostgreSQL kabul testi.

## Sorun Giderme

### Docker Engine'e ulaşılamıyor

```powershell
docker version
```

Server bölümü yoksa Docker Desktop'ı açın. Sanallaştırma ve WSL 2 durumunu
kontrol edin.

### Port kullanımda

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object LocalPort -in 3000,3100,5173,5174,8080,5432
```

Eski platform container'larını veri silmeden kaldırıp tekrar başlatın:

```powershell
npm.cmd run docker:dev:stop
npm.cmd run platform:start
```

### Migration PostgreSQL'e ulaşamıyor

```powershell
docker compose --env-file .env.docker.dev ps -a
docker compose --env-file .env.docker.dev logs --no-color postgres migrate
```

`postgres` healthy olmadan `migrate` başlamamalıdır. Hata ilk açılış yarışından
kaynaklanıyorsa `platform:start` bir kontrollü toparlanma denemesi yapar.

### Image build başarısız

Tam hata bağlamını almak için:

```powershell
docker compose --env-file .env.docker.dev build --progress plain
```

Lockfile veya dependency hatasında önce güncel `main` ve temiz Git durumunu
doğrulayın. Volume silmek build sorununu çözmez.
