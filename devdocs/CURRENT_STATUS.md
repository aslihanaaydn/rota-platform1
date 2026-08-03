# Rota Platform Güncel Geliştirme Durumu

Son güncelleme: 3 Ağustos 2026

## 1. Repo Bilgisi

- GitHub: <https://github.com/Emoviro/rota-platform>
- Görünürlük: Private
- Yerel konum: `C:\Users\WİN11\Documents\RotaPlatform`
- Ana dal: `main`
- Paylaşılan güncel dal: `main`
- Handoff hazırlama dalı: `codex/emir-handoff`
- ellO v0.1 kaynak repo son commit'i: `c219bad`
- Yeni repodaki ellO baseline commit'i: `2f951e1`
- Rota Platform foundation commit'i: `6e750c3`
- Davet edilen ekip üyeleri: `glsimayy`, `aslihanaaydn`
- Her iki collaborator daveti de gönderildi; kabul durumları GitHub üzerinden
  takip edilmelidir.

## 2. Mevcut Ürünler

Rota Platform aynı repoda dört uygulamadan oluşur:

- `apps/rotatakip-api`: İş emri uygulamasının NestJS API temeli
- `apps/rotatakip-web`: İş emri uygulamasının React/Vite prototipi
- `apps/rotachat-api`: ellO v0.1'den aktarılan NestJS sohbet API'si
- `apps/rotachat-web`: ellO v0.1'den aktarılan React sohbet arayüzü

RotaChat aktarımı mevcut endpoint sözleşmelerini, Prisma şemasını, migration
geçmişini, Socket.IO mesajlaşmayı, bot API'lerini, WebRTC sesli aramayı ve demo
verilerini bozmayacak şekilde yapılmıştır.

Geçiş `e4a2908` commit'iyle `main` dalına fast-forward merge edilmiş ve GitHub'a
pushlanmıştır.

## 3. Tamamlanan RotaChat Geçişi

### Dizin ve workspace

- Eski `backend` klasörü Git geçmişiyle `apps/rotachat-api` altına taşındı.
- Eski `frontend` klasörü Git geçmişiyle `apps/rotachat-web` altına taşındı.
- Paket adları `rotachat-api` ve `rotachat-web` olarak güncellendi.
- Kök `dev:rotachat`, `build:rotachat` ve `test:rotachat` komutları yeni npm
  workspace'lerini kullanıyor.
- RotaTakip ve RotaChat web uygulamaları monorepo içinde ortak ve tutarlı React
  18 tip zincirini kullanıyor.

### Altyapı

- Docker Compose build context'leri ve servis bağlantıları yeni RotaChat
  dizinlerine geçirildi.
- Compose servis adları `rotachat-api` ve `rotachat-web` oldu.
- Nginx, Java webhook, Playwright ve geçici Cloudflare script yolları
  güncellendi.
- Backend ve frontend CI iş akışları RotaChat adı ve yeni çalışma dizinleriyle
  yenilendi.
- Teknik dokümanlardaki çalıştırılabilir eski `backend`/`frontend` yolları
  güncellendi.

Mevcut PostgreSQL verisini korumak için Compose veritabanı adı, container adı ve
volume adı değiştirilmedi.

### Marka ve uyumluluk

- Web arayüzü, sayfa başlığı, giriş ekranı ve çevirilerde görünen ürün adı
  RotaChat oldu.
- API health çıktısı `rotachat-api`, Swagger başlığı `RotaChat API` olarak
  güncellendi.
- Otomasyon botunun görünen adı `RotaChat Automation Bot` oldu. Mevcut bot
  kaydı bulunduğunda kimliği ve mesaj geçmişi korunarak adı güncellenir.
- Mevcut demo kullanıcı e-postaları (`@ello.com`), otomasyon botu e-postası ve
  `ello:*` tarayıcı anahtarları veri/oturum uyumluluğu için bilerek korundu.
  Bunlar daha sonra ayrı ve kontrollü bir veri migration'ıyla değiştirilebilir.

## 4. Güncel Dizin Yapısı

```text
RotaPlatform/
  apps/
    rotatakip-api/
    rotatakip-web/
    rotachat-api/
    rotachat-web/
  java-webhook/
  packages/
    contracts/
    database/
    shared-config/
  infra/
  devdocs/
    emir/HANDOFF.md
  docs/
```

`packages/database` merkezi migration sahipliği için ayrılmıştır. Mevcut
RotaChat Prisma şeması henüz bu pakete taşınmadı; bu işlem yeni RotaTakip
tabloları eklenmeden önce ve mevcut migration zinciri korunarak yapılmalıdır.

## 5. Çalıştırma

Repo kökünde bağımlılıkları kurup iki RotaChat uygulamasını açmak için:

```powershell
npm install
npm run dev:rotachat
```

Adresler:

- RotaChat web: `http://127.0.0.1:5173`
- RotaChat API: `http://localhost:3000/api`
- RotaChat Swagger: `http://localhost:3000/api/docs`
- RotaChat health: `http://localhost:3000/api/health`
- RotaTakip web: `http://localhost:5174`
- RotaTakip API: `http://localhost:3100/api`

Bu desktop ortamında `localhost:5173` adresinin IPv6 tarafında başka bir süreç
dinlediği görüldü. Güncel RotaChat geliştirme sunucusuna kesin olarak ulaşmak
için `http://127.0.0.1:5173` kullanılmalıdır.

## 6. Son Doğrulama Sonuçları

RotaChat geçişinden sonra:

- RotaChat API production build: geçti
- RotaChat web production build: geçti
- RotaChat API typecheck ve test typecheck: geçti
- RotaChat API unit testleri: 13 suite, 60 test geçti
- RotaChat API E2E testleri: 1 suite, 17 test geçti
- RotaChat web testleri: 15 suite, 49 test geçti
- Prisma generate ve schema validate: geçti
- RotaTakip API/web build: geçti
- RotaTakip testleri: 1 test geçti
- Docker Compose config doğrulaması: geçti
- Canlı API health: `success: true`, servis `rotachat-api`
- RotaChat giriş ekranı ve Türkçe görünen marka: tarayıcıda doğrulandı

Docker imaj build'i Docker Desktop motoru kapalı olduğu için çalıştırılamadı.
Motor açıldıktan sonra şu komut yeniden denenmelidir:

```powershell
docker compose --env-file .env.compose.example build rotachat-api rotachat-web
```

Kök npm audit sonucu `0 critical`, `16 high`, `7 moderate`, `9 low` olarak
raporlandı. Bulguların çoğu eski Create React App/`react-scripts` build ve test
zincirinden geliyor. `npm audit fix --force` geçersiz veya kırıcı bir
`react-scripts` sürümüne yöneldiği için uygulanmadı; bu borç kontrollü frontend
toolchain migration'ıyla ele alınmalıdır.

## 7. Henüz Yapılmayanlar

- RotaTakip kullanıcı girişi ve JWT entegrasyonu
- Bölgesel rol, bölge, il, saha ve iş kodu tabloları
- İş emri, personel claim, süreç ve yeniden onay akışları
- Araç, konum, claim ve atama geçmişi
- Audit/değişiklik geçmişi
- RotaTakip API ile web arasındaki gerçek veri bağlantısı
- İş emrinden RotaChat bot grubu oluşturma ve üyelik güncelleme
- Kısa ömürlü iframe token ve read-only sohbet görünümü
- Merkezi Prisma migration sahipliğinin `packages/database` içine alınması
- RotaChat'te Rota Platform için gereksiz özelliklerin ürün kararıyla azaltılması
- CRA/Sass bağımlılık zincirinin güncellenmesi

## 8. Önerilen Sıradaki İş

Bir sonraki geliştirme adımı merkezi veritabanı ve entegrasyon sınırıdır:

1. `apps/rotachat-api/prisma` şema ve migration zincirini inceleyip
   `packages/database` sahipliğine veri kaybetmeden geçiş planı hazırlamak.
2. RotaTakip için bölge, il, saha, iş kodu ve rol kapsamını eklemeli modellerle
   tasarlamak.
3. İş emri, katılımcı, personel durumu, araç ve audit tablolarını gelecekte çoklu
   personele açılabilecek şekilde modellemek.
4. İlk gerçek RotaTakip API'sini bölgesel bekleyen iş listesiyle web'e bağlamak.
5. İş emri oluşturulunca RotaChat bot API'sinden grup açan idempotent entegrasyon
   akışını eklemek.

Bu aşamada mevcut veriler silinmemeli ve iki backend bağımsız Prisma migration
üretmemelidir.

Laptop devam talimatları ve doğrulama komutları
[`devdocs/emir/HANDOFF.md`](./emir/HANDOFF.md) içinde tutulur.
