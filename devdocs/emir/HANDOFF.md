# Emir Laptop Handoff

Son güncelleme: 4 Ağustos 2026

Bu belge desktop'tan laptop'a geçerken Rota Platform çalışmasını kaldığı yerden
devam ettirmek içindir. Önce bu dosya, ardından
[`../PRODUCT_DECISIONS.md`](../PRODUCT_DECISIONS.md) okunmalıdır.

## Codex'e Verilecek Başlangıç Mesajı

```text
SETUP: laptop
RotaPlatform reposunda main dalını pull et.
devdocs/emir/HANDOFF.md, devdocs/PRODUCT_DECISIONS.md ve
devdocs/CURRENT_STATUS.md dosyalarını oku.
Git, Node/npm ve Docker durumunu doğrula; .env değerlerini gösterme.
Mevcut PostgreSQL verisini silme ve ello:* uyumluluk anahtarlarını topluca
yeniden adlandırma. Emir Çalışma Kapsamı bölümünü esas al ve Next Work
bölümünden devam et.
```

## 1. Repo ve Git Durumu

- Repo: <https://github.com/Emoviro/rota-platform>
- Ana dal: `main`
- RotaChat geçiş commit'i: `e4a2908`
- Güncel çalışma dalı: `codex/emir-rotachat-scope`
- Eski remote `codex/` dalları 4 Ağustos'ta temizlendi.
- Ekip hesapları: `Emoviro`, `glsimayy`, `aslihanaaydn`
- `glsimayy` ve `aslihanaaydn` için GitHub davetleri gönderildi; kabul durumları
  GitHub repo ayarlarından kontrol edilmelidir.

Laptopta ilk Git işlemleri:

```powershell
git switch main
git pull --ff-only origin main
git status --short --branch
```

Yeni çalışma için doğrudan `main` üzerinde değişiklik yapılmamalıdır:

```powershell
git switch -c codex/<kisa-is-adi>
```

## 2. Emir Çalışma Kapsamı

Bu handoff kapsamındaki sorumluluk, ellO v0.1 sohbet uygulamasını Rota Platform
içinde **RotaChat** olarak çalışır, doğrulanmış ve sürdürülebilir hale getirmekle
sınırlıdır.

Kapsama dahil işler:

- Kullanıcıya görünen ellO marka ve ürün metinlerini RotaChat olarak güncellemek.
- Sohbet API ve web uygulamasının `apps/rotachat-api` ve `apps/rotachat-web`
  dizinlerinde doğru çalışmasını sağlamak.
- Paket, workspace, Docker Compose, Nginx, CI, Playwright, Java webhook ve
  çalıştırma scriptlerindeki taşıma kaynaklı yol/ad sorunlarını düzeltmek.
- Mevcut endpoint, Socket.IO, WebRTC, bot API, Prisma şeması, migration geçmişi
  ve demo verileri bozulmadan dönüşümü doğrulamak.
- Build, test, typecheck, Prisma ve Docker kontrollerini çalıştırmak; dönüşümden
  kalan bilinçli uyumluluk borçlarını belgelemek.

Dönüşüm tamamlanana kadar öncelikli olmayan işler:

- RotaTakip için yeni özellik, ekran veya gerçek API geliştirmek.
- Merkezi Prisma sahipliğini `packages/database` içine taşımak.
- Bölge, il, saha, rol, iş emri, araç, claim, yeniden onay veya audit modellerini
  tasarlamak ve migration üretmek.
- RotaTakip ile RotaChat arasında yeni iş emri/bot/iframe entegrasyonu geliştirmek.

Bu işler ellO -> RotaChat dönüşümü tamamlandıktan ve ekip öncelikleri yeniden
belirlendikten sonra ayrı görevlerle ele alınmalıdır. `@ello.com`, `ello:*` ve
`ello://contact` gibi korunan
uyumluluk değerleri kullanıcıya görünen marka hatası sayılmaz; kontrollü veri
migration kararı olmadan topluca yeniden adlandırılmaz.

## 3. Tamamlanan İşler

- ellO v0.1'in çalışan sohbet altyapısı yeni Rota Platform reposuna aktarıldı.
- RotaTakip için ayrı NestJS API ve React/Vite web temeli oluşturuldu.
- Sohbet API'si `apps/rotachat-api` altına taşındı.
- Sohbet web uygulaması `apps/rotachat-web` altına taşındı.
- Workspace, Docker Compose, CI, Nginx, Playwright, Java webhook ve geçici
  Cloudflare script yolları yeni dizinlere geçirildi.
- Web, Swagger, health çıktısı ve kullanıcıya görünen metinler RotaChat olarak
  güncellendi.
- Mevcut PostgreSQL şeması, migration geçmişi, endpoint sözleşmeleri, mesajlar,
  kullanıcı kimlikleri, bot API'leri, Socket.IO ve WebRTC davranışı korundu.
- RotaChat geçişi test edildi, commitlendi, remote'a pushlandı ve `main`e
  fast-forward merge edildi.
- Docker Compose uygulaması `rotachat` adı altında tek grupta toplandı.
- Migration ve yerleşik kullanıcı bootstrap servisleri aynı
  `rotachat-tools:local` image'ını kullanacak şekilde birleştirildi.
- `chat-app-demo_postgres_data` external volume olarak bağlandı; mevcut veriler
  korunarak eski ellO containerlarından yeni RotaChat containerlarına geçildi.
- `rotachat_network` sabit ağı eklendi ve başka bir containerın RotaChat API'ye
  bu ağ üzerinden erişebildiği doğrulandı.

## 4. Güncel Uygulama Yapısı

```text
apps/
  rotatakip-api/       # İş emri API temeli, port 3100
  rotatakip-web/       # Operasyon dashboard prototipi, port 5174
  rotachat-api/        # Çalışan sohbet API'si, port 3000
  rotachat-web/        # Çalışan sohbet arayüzü, port 5173
packages/
  contracts/           # Ortak TypeScript kontratları
  database/            # Gelecekteki tek Prisma migration sahibi
  shared-config/
```

RotaTakip henüz mock verilerle çalışan foundation aşamasındadır. RotaChat ise
ellO'nun çalışan özelliklerini koruyan mevcut sohbet uygulamasıdır.

## 5. Laptop Kurulumu ve Çalıştırma

Gereken temel sürümler:

- Node.js `>=20.11`
- npm `>=10`
- Git
- Docker Desktop ve çalışan Linux container motoru

Repo kökünde:

```powershell
npm install
npm run dev:rotachat
```

RotaChat adresleri:

- Web: `http://localhost:5173`
- Alternatif web adresi: `http://127.0.0.1:5173`
- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

RotaTakip'i ayrı çalıştırmak için:

```powershell
npm run dev:rotatakip
```

Ortam dosyaları repoya commitlenmemelidir. `.env.example` ve
`.env.compose.example` kaynak alınmalı, gerçek secret değerleri terminal veya
Codex çıktısında gösterilmemelidir.

Production benzeri bütün RotaChat altyapısını tek Docker grubu olarak açıp
kapatmak için:

```powershell
docker volume create chat-app-demo_postgres_data
docker compose up -d --build
docker compose down
```

İlk komut mevcut volume varsa içeriğini değiştirmez. Volume external olduğu için
`docker compose down` ile silinmez; veri işlemlerinde yine de `-v`
kullanılmamalıdır.

## 6. Son Doğrulama

RotaChat geçişinde geçen kontroller:

- API unit: 13 suite, 60 test
- API E2E: 1 suite, 17 test
- Web: 15 suite, 49 test
- API/web production build
- API ve test typecheck
- Prisma generate ve schema validate
- RotaTakip build ve test
- Docker Compose config doğrulaması
- Canlı RotaChat health ve Türkçe giriş ekranı

4 Ağustos laptop ortamında Docker Engine `29.6.1` çalışır durumda doğrulandı ve
yaklaşık `18.54 GB` kullanılmayan build cache temizlendi. RotaChat image'ları bu
repodan build edildi, Java build'i içindeki 20 test geçti ve eski ellO
containerlarından yeni `rotachat` Compose grubuna geçiş tamamlandı. API health,
web `200`/`RotaChat` başlığı, bütün uzun ömürlü servislerin health durumu,
ortak tools image'ı, dış container ağ erişimi ve tam down/up sonrası veri
kalıcılığı doğrulandı. Veri sayıları geçişten önce ve sonra 7 kullanıcı,
18 sohbet, 67 mesaj ve 3 ek olarak aynı kaldı.
Doğrulama sonrasında kullanılmayan eski `chat-app-demo-*` ve
`ello-java-webhook:0.1-test` image etiketleri kaldırıldı.

Geçiş öncesi geri dönüş yedeği:
`C:\Users\emovi\OneDrive\Masaüstü\rotachat-pre-cutover-20260804-145448.dump`

Laptopta hızlı doğrulama:

```powershell
npm run build:rotachat
npm run test:rotachat
npm run build:rotatakip
npm run test:rotatakip
docker compose --env-file .env.compose.example config --quiet
```

Docker motoru çalışıyorsa daha önce desktopta tamamlanamayan imaj kontrolü:

```powershell
docker compose --env-file .env.compose.example build rotachat-api rotachat-web
```

## 7. Korunacak Uyumluluk Kararları

- Mevcut PostgreSQL verileri silinmemelidir.
- Compose içindeki mevcut database ve `chat-app-demo_postgres_data` volume adı
  veri sürekliliği için şimdilik değiştirilmemelidir. Container adları RotaChat
  grubuna geçirilmiştir.
- Demo kullanıcıların `@ello.com` e-postaları ve otomasyon botu e-postası
  şimdilik korunmalıdır.
- Tarayıcıdaki `ello:*` event/localStorage anahtarları ve `ello://contact`
  protokolü kontrollü migration olmadan değiştirilmemelidir.
- RotaTakip ve RotaChat backend'leri ayrı Prisma migration zincirleri
  üretmemelidir.
- `npm audit fix --force` çalıştırılmamalıdır; eski CRA zincirini kırıcı sürüme
  yöneltiyor.

## 8. Bilinen Teknik Borçlar

- Mevcut npm audit: `0 critical`, `16 high`, `7 moderate`, `9 low`.
- Bulguların çoğu RotaChat'in eski Create React App/`react-scripts` zincirinden
  geliyor.
- Sass ve React Router geliştirme uyarıları var; build veya testleri bozmuyor.
- `java-webhook` içindeki bazı Java package adları hâlâ ellO kökenlidir.

## 9. Next Work

Sıradaki iş ellO -> RotaChat dönüşümünün kalan noktalarını denetlemek ve
tamamlamaktır:

1. Repo genelindeki `ellO`, `ello` ve eski `backend`/`frontend` referanslarını
   tarayıp kullanıcıya görünen marka, teknik uyumluluk değeri ve eski yol olarak
   sınıflandır.
2. Kullanıcıya görünen eski marka kalıntılarını RotaChat olarak düzelt; korunan
   e-posta, veri kimliği, protokol ve tarayıcı anahtarlarına dokunma.
3. Workspace komutları, Nginx, CI, Playwright, geçici sunucu scriptleri ve Java
   webhook yollarının yalnızca yeni RotaChat dizinlerini kullandığını doğrula.
4. RotaChat API/web tam test, typecheck ve Prisma doğrulama komutlarını yeniden
   çalıştır.
5. Swagger, giriş ve temel mesajlaşma akışını canlı doğrula.
6. Bilerek korunan ellO uyumluluk değerlerini ve kalan dönüşüm borçlarını
   `CURRENT_STATUS.md` içinde açıkça belgeleyerek kapsamı kapat.

Bu liste tamamlandıktan sonra RotaTakip işleri ekip önceliğine göre yeniden
sıralanır ve ayrı görevlerle devam eder.
