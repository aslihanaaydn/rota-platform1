# RotaTakip Uygulama Özeti

Son güncelleme: 5 Ağustos 2026

## Kapsam

`apps/rotatakip-api` içinde NestJS backend; `apps/rotatakip-web` içinde
React/Vite frontend geliştirildi. `glsimayy-rotatakip` dalı entegrasyon
düzeltmeleriyle birlikte PR #5 üzerinden `main`e alındı. Veritabanı katmanına
henüz RotaTakip modelleri eklenmedi.

## Kimlik doğrulama ve roller

- JWT tabanlı giriş ekranı backend API'sine bağlıdır.
- Ortam değişkenleriyle oluşturulan bootstrap yönetici hesabı `superadmin`
  rolündedir.
- Bir adet `personnel` rolünde Personel hesabı tanımlıdır; Marmara bölgesindeki iş emirlerini görür.
- Yönetici; iş emri oluşturabilir, personel ve araç atayabilir.
- Personel; kendi işini kabul/reddedebilir ve yalnızca kendi aktif işinin sürecini güncelleyebilir.

## İş emirleri

- Yeni iş emri yalnızca il yöneticisi, bölge yöneticisi ve süper yönetici rollerinde görünür.
- İş oluştururken Türkiye coğrafi bölgeleri haritasından bölge seçilir.
- Bekleyen işler, aktif işler ve arşiv ayrı ekranlardadır.
- Yönetici bekleyen iş için personel atayabilir.
- Personel; bekleyen işi kabul edebilir veya reddedebilir.
- Reddedilen iş, reddeden personele tekrar gösterilmez.
- Personel iş süreçleri:
  - İş alındı
  - Yapım aşamasında
  - Ara verildi
  - Devam et
  - Tamamlandı
- Ara verilen iş `paused` durumunda kalır, mevcut personel serbest bırakılır ve
  iş yeniden claim edilebilir.
- Tamamlanan işler Arşiv ekranına taşınır.
- İş emirlerinde audit/değişiklik geçmişi backend tarafında tutulur.

## Araçlar

- Yönetici, personel işi kabul etmeden önce müsait bir aracı iş emrine atayabilir.
- Atanmış araç bilgisi iş detayında `Araç atandı`, plaka ve model olarak gösterilir.
- Araç kaydı uygulama arayüzünden eklenmez; backend/veritabanı kaynağından listelenir.

## Personel ve saha ekranları

- Personel ekranı backendden gelen personel listesini gösterir.
- Personel hesabı listede `Personel` adıyla görünür.
- Araçlar ve saha kayıtları için boş durum ekranları bulunmaktadır; veri geldikçe listelenir.

## Arayüz

- Turuncu RotaTakip temasına sahip giriş ekranı ve operasyon paneli oluşturuldu.
- Sol menü: Genel Bakış, Bekleyen İşler, Aktif İşler, Personel, Araçlar, Saha Kayıtları, Arşiv.
- Profil ekranında ad, soyad, rol ve sorumlu bölge gösterilir.
- Normal Personel hesabında profil adı `Personel`, rolü `Saha personeli` olarak görünür.
- Yönetici profilindeki `Gülsima Canpolat / Bölge sorumlusu` metni şu anda
  frontend demo metnidir; session rolü backend tarafında `superadmin`dir.

## Entegrasyon sırasında yapılan düzeltmeler

- RotaChat URL/secret değişkenleri ile RotaTakip JWT/bootstrap değişkenleri aynı
  `.env.example` dosyasında birleştirildi.
- Bootstrap yönetici rolü ürün kararına uygun olarak `superadmin` yapıldı.
- Pause işlemi personeli serbest bırakacak ve paused işi yeniden claim edilebilir
  bırakacak şekilde düzeltildi.
- Araç atama testleri zorunlu iş emri kimliği sözleşmesine uyarlandı.
- RotaTakip React ve ReactDOM `18.3.1` sürümüne sabitlendi; eski nested React 19
  kaydının giriş sonrası oluşturduğu boş ekran giderildi.
- Genel durum ve Emir handoff belgeleri güncellendi.

## Önemli teknik not

Şu an iş emri, araç ve personel kayıtları backendde geçici bellek üzerinde çalışmaktadır. Backend yeniden başlatılırsa bu geçici kayıtlar silinir. Kalıcı kullanım için sonraki aşamada mevcut veritabanı katmanına repository/persistence entegrasyonu yapılmalıdır.

## Doğrulama

- `npm run build:rotatakip`: geçti
- `npm run test:rotatakip`: 14 RotaTakip API testi ve 2 RotaChat istemci testi
  geçti
- `npm run database:check:ownership`: geçti
- `npm run database:validate`: geçti
- GitHub PR #5: 7/7 CI kontrolü geçti
- Superadmin girişi ve operasyon dashboard'u gerçek tarayıcıda doğrulandı

Mevcut PostgreSQL verisine merge sırasında migration uygulanmadı veya veri
silme işlemi yapılmadı.
