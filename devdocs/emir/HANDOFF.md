# Emir Setup Handoff

Son güncelleme: 10 Ağustos 2026

Bu dosya setup değişiminde ilk okunacak kısa ve güncel kaynaktır. Tarihsel geliştirme
ayrıntıları `devdocs/CURRENT_STATUS.md` içinde tutulur; branch ve çalışma ağacı
durumunda bu dosyanın **Güncel Git Durumu** bölümü esas alınır.

## Hızlı Durum

- Repo: <https://github.com/Emoviro/rota-platform>
- Sabit v0.1 sürümü: `v0.1.1`
- Güncel `main`: `3161540`
- Aktif geliştirme dalı: `emir/v0.2`
- `main` Cloudflare DNS doğrulama yaması `emir/v0.2` dalına da alınmıştır.
- Çalışma ağacı merge tamamlandıktan sonra temiz ve remote ile eşit olmalıdır.
- v0.2 özellik geliştirmesi henüz başlamadı; dal v0.1.1 tabanında hazır bekliyor.

Script Docker Engine kapalıysa Docker Desktop'ı başlatmayı dener, izlenen
`.env.docker.dev` ayarlarıyla stack'i kurar, local kontrolleri çalıştırır ve
RotaChat/RotaTakip için doğrulanmış iki geçici Cloudflare adresi üretir. Normal
Windows DNS'inde çözülemeyen bir Quick Tunnel otomatik silinip yeniden oluşturulur.
Linkleri paylaşmadan önce `npm.cmd run platform:publish:status`, kapatmak için
`npm.cmd run platform:unpublish` kullanılır. Yama doğrulama kaydı
[`../STABLE_RELEASE_V0.1.1.md`](../STABLE_RELEASE_V0.1.1.md) içindedir. Yeni özellik
çalışmaları `emir/v0.2` dalında devam eder.

## Setup Değişiminde Codex'e Verilecek Mesaj

`SETUP` değerini yeni makineye göre `laptop` veya `desktop` yaz:

```text
SETUP: laptop
RotaPlatform reposunda origin'i fetch/prune et ve emir/v0.2 dalına geçip
ff-only pull yap. devdocs/emir/HANDOFF.md dosyasını tamamen; ardından
devdocs/PRODUCT_DECISIONS.md, devdocs/CURRENT_STATUS.md ve
devdocs/BUILT_IN_DEMO_DATA.md dosyalarının güncel bölümlerini oku.
Git, Node/npm ve Docker durumunu doğrula; .env değerlerini gösterme.
Mevcut PostgreSQL verisini veya Docker volume'lerini silme. ello:* uyumluluk
anahtarlarını topluca yeniden adlandırma. Handoff'taki Next Work bölümünden devam et.
```

## Yeni Makinede Git Başlangıcı

Repo mevcutsa:

```powershell
git fetch origin --prune
git switch emir/v0.2
git pull --ff-only origin emir/v0.2
git status --short --branch
```

Temiz clone içinde yerel `emir/v0.2` henüz yoksa:

```powershell
git fetch origin --prune
git switch --track -c emir/v0.2 origin/emir/v0.2
git status --short --branch
```

Beklenen durum:

```text
## emir/v0.2...origin/emir/v0.2
```

İlk kontrolde farklı yerel değişiklikler görülürse bunlar kullanıcıya ait kabul
edilmeli; silinmemeli veya geri alınmamalıdır.

## Güncel Git Durumu

10 Ağustos 2026 setup kapanışında GitHub branch'leri:

- `main`: sabit v0.1.1
- `emir/v0.2`: aktif ve pushlanmış geliştirme dalı
- `glsimayyeni`: `main`de olmayan iki eski commit taşır; boş olmadığı için
  otomatik silinmedi. İncelenmeden merge edilmemeli veya silinmemelidir.

`main`e tamamen dahil olmuş dokuz eski `codex/*`, `emir/ui-theme-refinement` ve
`glsimayy-rotatakip` remote branch'i temizlendi. Yerelde yalnızca `main` ve
`emir/v0.2` bırakıldı.

Sabit etiketler:

- `v0.1.0`: ilk tam sabit teslim
- `v0.1.1`: temiz pull/clone yayın kurulum yaması

`v0.1.0` etiketi değiştirilmedi. Yeni özellikler `main` üzerinde değil,
`emir/v0.2` üzerinde geliştirilmelidir.

## Çalıştırma

Gereksinimler:

- Node.js ve `npm.cmd`
- Docker Desktop

Host makinede `npm install` veya `cloudflared` kurulumu gerekmez. Tam platformu
yerelde build edip başlatmak için:

```powershell
npm.cmd run platform:start
```

Image'lar güncelse hızlı başlangıç:

```powershell
npm.cmd run platform:start:fast
```

Local platform kontrolü:

```powershell
npm.cmd run platform:check
```

Local platformu başlatıp iki Cloudflare Quick Tunnel ile geçici yayınlamak için:

```powershell
npm.cmd run platform:publish
```

Yayın scripti Windows'ta Docker Engine kapalıysa Docker Desktop'ı başlatmayı dener,
izlenen `.env.docker.dev` dosyasını kullanır ve public RotaChat/RotaTakip adreslerini
gerçek HTTP/Socket.IO kontrollerinden sonra gösterir.

Yalnızca public tünelleri kapatıp local servisleri açık bırakmak için:

```powershell
npm.cmd run platform:unpublish
```

Tünelleri ve local stack'i birlikte kapatmak için:

```powershell
npm.cmd run platform:stop
```

Varsayılan local adresler:

- RotaChat: <http://localhost:5173>
- RotaChat API: <http://localhost:3000>
- RotaChat Swagger: <http://localhost:3000/api/docs>
- RotaTakip: <http://localhost:5174>
- RotaTakip API: <http://localhost:3100>
- RotaTakip Swagger: <http://localhost:3100/api/docs>

Built-in kullanıcılar, roller, araçlar, sahalar ve iş emirleri
`devdocs/BUILT_IN_DEMO_DATA.md` içinde belgelenmiştir. Şifre veya environment
değerleri bu handoff'a tekrar yazılmamalıdır.

## v0.1.1 Doğrulaması

`v0.1.1` için şu senaryo gerçekten çalıştırıldı:

- Ayrı ve temiz Git worktree oluşturuldu.
- Kök `node_modules` yoktu.
- Kök `.env` yoktu.
- İzlenen `.env.docker.dev` mevcuttu.
- `npm.cmd run platform:publish` ek hazırlık olmadan çalıştı.
- RotaChat frontend/API/Socket.IO kontrolleri geçti.
- RotaTakip frontend/API kontrolleri geçti.
- İki public Cloudflare tüneli doğrulandı.
- `npm.cmd run platform:unpublish` tünelleri kaldırdı ve local servisleri sağlıklı
  bıraktı.

Ayrıntılı kayıtlar:

- `devdocs/STABLE_RELEASE_V0.1.md`
- `devdocs/STABLE_RELEASE_V0.1.1.md`

## Güncel Mimari

Monorepo dört ana uygulama ve ortak paketlerden oluşur:

```text
apps/
  rotachat-api/       # NestJS sohbet ve operasyon köprüsü, port 3000
  rotachat-web/       # React/Vite sohbet arayüzü, port 5173
  rotatakip-api/      # NestJS iş/personel/araç/saha API'si, port 3100
  rotatakip-web/      # React/Vite operasyon arayüzü, port 5174
packages/
  contracts/          # Ortak TypeScript sözleşmeleri
  database/           # Tek Prisma schema ve migration sahibi
  rotachat-client/    # RotaTakip -> RotaChat istemcisi
```

- RotaChat ve RotaTakip aynı PostgreSQL veritabanı ve merkezi Prisma modelini
  kullanır.
- RotaTakip'in ayrı backendi vardır: `apps/rotatakip-api`.
- İş yaşam döngüsü transactional outbox üzerinden RotaChat grup yaşam döngüsüne
  bağlanır.
- RotaTakip iş detayındaki sohbet, kısa ömürlü embed token ile read-only RotaChat
  iframe'i açar.
- RotaChat kendi sohbet akışında Socket.IO kullanır. İş havuzu ve bazı operasyon
  ekranlarında kontrollü polling davranışı da vardır.
- Docker Compose PostgreSQL, iki API, iki web uygulaması ve Java webhook servisini
  birlikte çalıştırır.

## Korunacak Ürün Kuralları

Kesin kararların tam kaynağı `devdocs/PRODUCT_DECISIONS.md` dosyasıdır. Özet:

- İş grupları yalnızca RotaTakip/bot otomasyonu tarafından açılır; kullanıcılar ve
  superadminler manuel grup oluşturamaz.
- Superadmin bütün iş gruplarını görebilir ve mesaj gönderebilir.
- Personel normalde aynı anda tek aktif işte çalışır; `paused` iş havuza dönebilir.
- Personel işi claim eder, durumunu günceller ve bitirme onayı ister; yetkili yönetici
  işi kapatır.
- Araç personelde, açıkça bırakılana kadar zimmetli kalır.
- Eski personel iş grubunda kalabilir; güncel tamamlama hesabına dahil edilmez.
- İş kapatıldığında RotaChat grubu arşivlenir ve arşiv geçmişi korunur.
- Mevcut PostgreSQL verileri, kullanıcı kimlikleri ve migration geçmişi korunmalıdır.
- `ello:*`, `@ello.com` ve benzeri geriye uyumluluk anahtarları kontrollü migration
  kararı olmadan topluca değiştirilmemelidir.

## Bilinen Teknik Borç

- RotaChat'in eski Bootstrap/Sass zinciri production build'i geçirir fakat Dart Sass
  `@import` ve eski global fonksiyon deprecation uyarıları üretir.
- Cloudflare Quick Tunnel adresleri geçicidir ve her yayında değişir.
- Gerçek production dağıtımında kalıcı domain, TLS, secret yönetimi ve gerekirse TURN
  altyapısı ayrıca tasarlanmalıdır.
- `glsimayyeni` branch'indeki iki eski commit güncel mimariyle karşılaştırılmadan
  silinmemeli veya merge edilmemelidir.

## Next Work

v0.2 dalı hazırdır fakat v0.2 için yeni özellik değişikliği henüz yapılmamıştır.
Yeni setup'taki ilk tur:

1. `emir/v0.2` dalının temiz ve remote ile eşit olduğunu doğrula.
2. Docker ve local platform readiness kontrolünü çalıştır.
3. Kullanıcıyla v0.2 kapsamını netleştir; seçilmemiş bir özelliği varsayarak kodlama
   başlatma.
4. İlk v0.2 işi seçilince değişiklikleri doğrudan `main` yerine `emir/v0.2` üzerinde
   geliştir, test et ve belgeleri güncelle.

Muhtemel v0.2 adayları, öncelik sırası henüz kararlaştırılmadan:

- RotaChat Sass/Bootstrap teknik borcunu kontrollü modernize etmek.
- Read-only iframe ve operasyon ekranlarındaki polling/realtime sınırını yeniden
  değerlendirmek.
- Kalıcı hosting, secret yönetimi ve TURN gereksinimlerini production hedeflerine göre
  tasarlamak.
- Genel kod kontrolünden çıkacak yeni bug ve kullanılabilirlik işlerini önceliklendirmek.

Setup değişimi anında gerekli tüm v0.1 değişiklikleri commitlenmiş, `main` ve
`emir/v0.2` remote branch'lerine pushlanmış durumdadır.
