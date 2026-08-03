# Emir Laptop Handoff

Son güncelleme: 3 Ağustos 2026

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
yeniden adlandırma. Next Work bölümünden devam et.
```

## 1. Repo ve Git Durumu

- Repo: <https://github.com/Emoviro/rota-platform>
- Ana dal: `main`
- RotaChat geçiş commit'i: `e4a2908`
- RotaChat geçiş dalı: `codex/rotachat-migration`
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

## 2. Tamamlanan İşler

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

## 3. Güncel Uygulama Yapısı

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

## 4. Laptop Kurulumu ve Çalıştırma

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

## 5. Son Doğrulama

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

## 6. Korunacak Uyumluluk Kararları

- Mevcut PostgreSQL verileri silinmemelidir.
- Compose içindeki mevcut database, container ve volume adları veri sürekliliği
  için şimdilik değiştirilmemelidir.
- Demo kullanıcıların `@ello.com` e-postaları ve otomasyon botu e-postası
  şimdilik korunmalıdır.
- Tarayıcıdaki `ello:*` event/localStorage anahtarları ve `ello://contact`
  protokolü kontrollü migration olmadan değiştirilmemelidir.
- RotaTakip ve RotaChat backend'leri ayrı Prisma migration zincirleri
  üretmemelidir.
- `npm audit fix --force` çalıştırılmamalıdır; eski CRA zincirini kırıcı sürüme
  yöneltiyor.

## 7. Bilinen Teknik Borçlar

- Mevcut npm audit: `0 critical`, `16 high`, `7 moderate`, `9 low`.
- Bulguların çoğu RotaChat'in eski Create React App/`react-scripts` zincirinden
  geliyor.
- Sass ve React Router geliştirme uyarıları var; build veya testleri bozmuyor.
- Docker imaj build'i desktopta Docker motoru kapalı olduğu için doğrulanamadı.
- `java-webhook` içindeki bazı Java package adları hâlâ ellO kökenlidir.

## 8. Next Work

Sıradaki iş merkezi veritabanı sahipliğini güvenli biçimde hazırlamaktır:

1. `apps/rotachat-api/prisma/schema.prisma` ve bütün migration zincirini incele.
2. Mevcut tabloları, enum'ları, ilişkileri ve olası RotaTakip isim çakışmalarını
   raporla.
3. `packages/database` paketinin iki API tarafından nasıl tüketileceğini tasarla.
4. Bölge, il, saha, iş kodu ve rol kapsamı için eklemeli model taslağı hazırla.
5. İş emri, katılımcı, personel durumu, araç ve audit modellerini ürün kararlarıyla
   eşleştir.
6. Gerçek migration üretmeden önce model ve migration sahipliği planını gözden
   geçir.

İlk adım analiz ve tasarımdır. Mevcut migration dosyaları taşınmadan, schema
formatlanmadan veya veritabanına migration uygulanmadan önce plan açıkça
doğrulanmalıdır.
