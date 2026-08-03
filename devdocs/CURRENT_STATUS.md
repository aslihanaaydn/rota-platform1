# Rota Platform Güncel Geliştirme Durumu

Son güncelleme: 3 Ağustos 2026

## 1. Repo Bilgisi

- GitHub: <https://github.com/Emoviro/rota-platform>
- Görünürlük: Private
- Yerel konum: `C:\Users\WİN11\Documents\RotaPlatform`
- Ana dal: `main`
- Aktif geliştirme dalı: `codex/platform-foundation`
- ellO v0.1 kaynak repo son commit'i: `c219bad`
- Yeni repodaki ellO baseline commit'i: `2f951e1`
- RotaTakip foundation commit'i: `cc45e39`
- Davet edilen ekip üyesi: `glsimayy` (davet kabulü GitHub üzerinden
  tamamlanmalı)
- Üçüncü ekip üyesinin GitHub hesabı henüz belirlenmedi.

## 2. Başlangıç Tabanı

Yeni repo, ellO'nun en son temiz ve remote'a pushlanmış `main` sürümünün kaynak
snapshot'ı ile oluşturuldu.

Aktarılan başlıca parçalar:

- NestJS sohbet backend'i
- React sohbet frontend'i
- PostgreSQL/Prisma şeması ve bütün migration geçmişi
- Bot grup yönetimi API'leri
- Socket.IO gerçek zamanlı mesajlaşma
- WebRTC sesli arama altyapısı
- Java webhook servisi
- Docker Compose, testler, CI iş akışları ve teknik dokümanlar

Gizli `.env` dosyaları ve yerel sırlar yeni repoya aktarılmadı. Örnek `.env`
dosyaları korundu.

## 3. Tamamlanan Foundation Çalışması

### Repo ve workspace

- Yeni npm workspace kökü `rota-platform` adıyla yapılandırıldı.
- `apps/*` ve `packages/*` workspace kapsamına alındı.
- RotaTakip ve RotaChat için ayrı geliştirme komutları eklendi.
- Node.js `>=20.11` ve npm `>=10` gereksinimi tanımlandı.
- Kök README yeni ürün ve geçiş düzenine göre yenilendi.

### RotaTakip API

`apps/rotatakip-api` altında NestJS 11 uygulaması oluşturuldu.

Hazır olanlar:

- Varsayılan port `3100`
- Varsayılan global prefix `/api`
- Geliştirme CORS adresi `http://localhost:5174`
- `GET /api` servis bilgisi
- `GET /api/health` health endpoint'i
- Unit test
- E2E health testi
- ESLint ve production build
- `.env.example`

Henüz veritabanına bağlı değildir; bu bilinçli bir foundation sınırıdır.

### RotaTakip Web

`apps/rotatakip-web` altında React 19 + TypeScript + Vite uygulaması oluşturuldu.

Hazır prototip davranışları:

- Operasyon odaklı responsive dashboard
- Bekleyen, aktif, müsait personel ve araç metrikleri
- İş emri tablosu
- İş kodu, saha, operatör ve personele göre arama
- Duruma göre sekmeli filtreleme
- Saha hareketleri paneli
- Mobil açılır navigasyon
- Yeni iş emri modalı
- Formdan oluşturulan işin yerel state içinde listeye eklenmesi
- Masaüstü ve mobil yerleşim kontrolü

Ekrandaki veriler şimdilik mock veridir ve sayfa yenilenince sıfırlanır.

### Ortak paketler

`packages/contracts` içinde ilk ortak TypeScript kontratları eklendi:

- `UserRole`
- `WorkOrderStatus`
- `WorkerProgressStatus`
- `WorkOrderSummary`
- `ApiSuccessResponse`

`packages/database` merkezi migration sahipliği için ayrıldı. Mevcut Prisma
şeması henüz taşınmadı; ilk eklemeli RotaTakip migration'ından önce taşınacak.

`packages/shared-config` ve `infra` sonraki ortak yapılandırmalar için ayrıldı.

## 4. Güncel Dizin Durumu

```text
RotaPlatform/
  apps/
    rotatakip-api/       # Yeni, çalışıyor
    rotatakip-web/       # Yeni, prototip ekran çalışıyor
  backend/               # ellO/RotaChat API, taşınmadı
  frontend/              # ellO/RotaChat web, taşınmadı
  java-webhook/          # ellO webhook servisi, karar bekliyor
  packages/
    contracts/           # İlk domain tipleri hazır
    database/            # Merkezi Prisma hedefi
    shared-config/       # Ayrıldı, henüz boş
  infra/                 # Ayrıldı, henüz boş
  devdocs/               # Ürün kararları ve güncel durum
  docs/                  # Eski ellO teknik dokümanları
```

Eski RotaChat klasörleri hemen `apps` altına taşınmadı. Böylece mevcut Docker,
CI, test ve import yolları foundation aşamasında kırılmadı. Taşıma ayrı ve test
edilebilir bir değişiklik olarak yapılacak.

## 5. Çalıştırma

Repo kökünde:

```powershell
npm install
npm run dev
```

Adresler:

- RotaTakip web: `http://localhost:5174`
- RotaTakip API: `http://localhost:3100/api`
- RotaTakip health: `http://localhost:3100/api/health`

Yalnızca bir uygulamayı açmak için:

```powershell
npm run dev:rotatakip:web
npm run dev:rotatakip:api
```

Mevcut RotaChat'i çalıştırmak için bağımlılıklar kendi klasörlerinde kurulur:

```powershell
npm --prefix backend install
npm --prefix frontend install
npm run dev:rotachat
```

## 6. Son Doğrulama Sonuçları

Foundation sonrasında aşağıdaki kontroller başarıyla geçti:

```powershell
npm run build:rotatakip
npm run test:rotatakip
npm --workspace rotatakip-api run test:e2e -- --runInBand
npm --workspace rotatakip-api run lint
npm --workspace rotatakip-web run lint
npm audit --audit-level=high
```

Sonuçlar:

- RotaTakip API build: geçti
- RotaTakip web production build: geçti
- Ortak contracts build: geçti
- API unit test: 1/1 geçti
- API E2E test: 1/1 geçti
- API lint: geçti
- Web lint: geçti
- npm audit: `0 vulnerabilities`
- Canlı `/api/health` isteği: `success: true`, `status: ok`
- Yeni iş emri modalı ve yerel kayıt ekleme: tarayıcıda geçti
- Mobil menü açma/kapatma: tarayıcıda geçti
- 390 px görünümde body yatay taşma kontrolü: geçti

## 7. Henüz Yapılmayanlar

- RotaTakip kullanıcı girişi ve JWT entegrasyonu
- Yeni bölgesel rol modelinin veritabanına eklenmesi
- Bölge, il, saha ve iş kodu tabloları
- İş emri, personel claim ve süreç tabloları
- Araç, araç konumu, claim ve atama geçmişi
- Audit/değişiklik geçmişi ve yeniden onay akışı
- RotaTakip API ile web arasındaki gerçek veri bağlantısı
- İş emrinden RotaChat bot grubu oluşturma
- Kısa ömürlü iframe token ve read-only sohbet görünümü
- Yeni servislerin Docker Compose ve CI'a eklenmesi
- RotaChat klasörlerinin hedef monorepo dizinine taşınması

## 8. Önerilen Sıradaki İş

Bir sonraki geliştirme adımı merkezi veritabanı temelidir:

1. Mevcut `backend/prisma` şema ve migration sahipliğini kırmadan
   `packages/database` geçiş planını oluşturmak.
2. Mevcut tablolarla isim ve ilişki çakışmalarını incelemek.
3. Bölge, il, saha, saha kodu ve yeni rol kapsamını eklemeli Prisma modeliyle
   tasarlamak.
4. İş emri, iş katılımcısı, personel durumu, araç ve audit tablolarını çoklu
   personel geleceğine açık şekilde modellemek.
5. Migration SQL'ini mevcut ellO verilerini silmeden üretmek.
6. Migration testi ve veritabanı audit kontrolünü çalıştırmak.
7. İlk gerçek API olarak coğrafi kayıtları ve bekleyen iş listesi kontratını
   RotaTakip web'e bağlamak.

Bu aşamada mevcut veriler silinmemeli ve iki backend'den ayrı migration
üretilmemelidir.
