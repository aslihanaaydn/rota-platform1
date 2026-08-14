# Rota Platform Test ve CI Rehberi

Bu belge, GitHub Actions iş akışlarıyla yerel doğrulama komutlarının eşleşmesini
ve release öncesi tam kontrol sırasını açıklar. Tüm komutlar repo kökünde
PowerShell ile çalıştırılır.

## Gereksinimler

- Node.js `22.22.2+` LTS veya `24.15.0+`
- npm `10+`
- Docker Desktop ve çalışan Docker Engine
- Java webhook'u yerelde test etmek için JDK 21
- İlk tarayıcı testi öncesinde Playwright Chromium

```powershell
npm.cmd ci
npm.cmd run database:generate
npx.cmd playwright install chromium
```

## GitHub Actions Matrisi

| İş akışı        | Yerel karşılığı                                             | Kapsam                                 |
| --------------- | ----------------------------------------------------------- | -------------------------------------- |
| Secret Scan     | `npm.cmd run check:licenses` ve Git secret kontrolü         | Secret ve lisans politikası            |
| RotaChat API CI | `npm.cmd run build:rotachat`, `npm.cmd run test:rotachat`   | API typecheck, unit/e2e, build, Prisma |
| RotaChat Web CI | web typecheck/unit/build ve Playwright                      | Arayüz ve gerçek tarayıcı akışları     |
| RotaTakip CI    | `npm.cmd run build:rotatakip`, `npm.cmd run test:rotatakip` | API, web ve ortak istemci              |
| Java Webhook CI | `java-webhook\.\mvnw.cmd test`                              | Spring webhook ve hata davranışları    |

GitHub'daki son çalışmaları görmek için:

```powershell
gh auth status
gh run list --branch main --limit 10
```

Başarısız bir çalışmanın adımlarını ve loglarını açmak için:

```powershell
gh run view <RUN_ID>
gh run view <RUN_ID> --log-failed
```

## Statik ve Birim Kontroller

```powershell
npm.cmd run database:check:ownership
npm.cmd run database:validate
npm.cmd run check:licenses
npm.cmd audit
npm.cmd audit --prefix apps/rotachat-web

npm.cmd run build:rotachat
npm.cmd run test:rotachat

npm.cmd run build:rotatakip
npm.cmd run test:rotatakip
npm.cmd run test:rotachat-client:integration
```

Java:

```powershell
cd java-webhook
.\mvnw.cmd --batch-mode test
cd ..
```

`No compiler is provided` hatası alınırsa `JAVA_HOME` bir JRE'yi değil JDK 21
dizinini göstermelidir.

## RotaChat Tarayıcı Testleri

Docker kapalıysa standart komut yeterlidir:

```powershell
npm.cmd --workspace rotachat-web run test:e2e
```

Docker açıkken `3100` RotaTakip API'ye aittir. Playwright backend'ini alternatif
portta çalıştırın:

```powershell
$env:CI='true'
$env:E2E_BACKEND_URL='http://127.0.0.1:3200'
$env:E2E_FRONTEND_URL='http://127.0.0.1:5273'
npm.cmd --workspace rotachat-web run test:e2e
Remove-Item Env:CI,Env:E2E_BACKEND_URL,Env:E2E_FRONTEND_URL
```

CI modu tek worker kullanır ve GitHub Actions davranışına daha yakındır.

## Docker Entegrasyon Kontrolleri

```powershell
npm.cmd run platform:start
npm.cmd run platform:check
npm.cmd run test:demo-accounts
npm.cmd run test:rotachat-lifecycle
npm.cmd run test:v0.2-operations
```

- `platform:start` seçilen environment ile imajları kurar, migration ve seed
  servislerini çalıştırır ve readiness bekler.
- `test:demo-accounts` 27 hesabın iki uygulamadaki ortak kimliğini ve rollerini
  doğrular. Login rate limit nedeniyle bilinçli beklemeler yapar.
- `test:rotachat-lifecycle` uygun, aktif işi olmayan demo personelini seçer;
  yalnız eski `SMOKE-*` test kayıtlarını temizler.
- `test:v0.2-operations` bağımlılık, yetkinlik, İSG, malzeme, personel devri,
  müşteri kanıtı, sohbet arşivi ve API restart sonrası kalıcılığı doğrular.

Environment seçim sırası tüm platform ve smoke scriptlerinde aynıdır:

1. `ROTAPLATFORM_ENV_FILE`
2. `.env`
3. `.env.docker.dev`

Secret değerlerini loga veya test raporuna yazdırmayın.

## Release Öncesi Kabul Ölçütü

1. Beş GitHub iş akışı yeşil olmalıdır.
2. Veritabanı sahipliği ve Prisma doğrulaması geçmelidir.
3. İki uygulamanın build ve test paketleri geçmelidir.
4. Playwright paketi hatasız tamamlanmalıdır.
5. Java webhook testi geçmelidir.
6. Docker readiness ve iki yaşam döngüsü testi geçmelidir.

RotaChat'in Bootstrap 5/Doot legacy Sass katmanı Vite yapılandırmasında sınırlı
deprecation listesiyle izole edilmiştir. RotaTakip ExcelJS export'u yalnız kullanıcı
export istediğinde yüklenen ayrı chunk'tır; başlangıç entry chunk'ları build sırasında
`500 KB` bütçe kapısından geçer. Bu sınırların dışındaki yeni build uyarıları teknik
borç sayılmamalı, hata olarak incelenmelidir.
