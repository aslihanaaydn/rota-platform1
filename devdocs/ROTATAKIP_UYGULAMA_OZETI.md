# RotaTakip Uygulama Özeti

Son güncelleme: 5 Ağustos 2026

## Kapsam

`apps/rotatakip-api` içinde NestJS backend; `apps/rotatakip-web` içinde React/Vite frontend geliştirildi. Veritabanı katmanına dokunulmadı.

## Kimlik doğrulama ve roller

- JWT tabanlı giriş ekranı backend API'sine bağlıdır.
- Gülsima Canpolat hesabı `region_manager` rolündedir ve Marmara bölgesi kapsamındadır.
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
- Ara verilen işler Aktif İşler ekranında kalır.
- Tamamlanan işler Arşiv ekranına taşınır.
- İş emirlerinde audit/değişiklik geçmişi backend tarafında tutulur.

## Araçlar

- Yönetici, personel işi kabul etmeden önce müsait bir aracı iş emrine atayabilir.
- Atanmış araç bilgisi iş detayında `Araç atandı`, plaka ve model olarak gösterilir.
- Örnek araç kaydı: `06 RTA 455` — `RotaTakip Saha Aracı`, Marmara / İstanbul.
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

## Önemli teknik not

Şu an iş emri, araç ve personel kayıtları backendde geçici bellek üzerinde çalışmaktadır. Backend yeniden başlatılırsa bu geçici kayıtlar silinir. Kalıcı kullanım için sonraki aşamada mevcut veritabanı katmanına repository/persistence entegrasyonu yapılmalıdır.

## Doğrulama

- Frontend: `npm --workspace=rotatakip-web run build`
- Backend: `npm --workspace=rotatakip-api run build`

Her iki derleme de son güncellemelerde başarıyla tamamlandı.
