# RotaTakip Yetki Matrisi

Son güncelleme: 5 Ağustos 2026

Bu belge RotaTakip API'de şu anda uygulanan rol ve coğrafi kapsam davranışını
özetler. Ürün kararlarının ana kaynağı `PRODUCT_DECISIONS.md` dosyasıdır.

## Rol Hiyerarşisi

Yetki sırası düşükten yükseğe şöyledir:

1. `personnel`
2. `field_manager`
3. `province_manager`
4. `region_manager`
5. `superadmin`

Bir endpoint'in istediği rol, hiyerarşide ondan üstteki rollere de izin verir.

## Coğrafi Kapsam

| Rol | Uygulanan kapsam |
| --- | --- |
| `personnel` | Kendi bölgesindeki bekleyen işler ve araçlar; kendi aktif/eski işleri |
| `field_manager` | Kendi ili içindeki iş ve araç verisi; personel dizini kapalı |
| `province_manager` | Kendi ili |
| `region_manager` | Kendi bölgesi |
| `superadmin` | Tüm bölgeler ve iller |

`field_manager` için bu davranış geçicidir: il içindeki operasyon işlerini ve
araçları okuyabilir, fakat personel dizinine erişemez ve
`province_manager` isteyen iş emri/personel/araç yönetim komutlarını çalıştıramaz.
Kesin saha kapsamı ve yönetim yetkileri ayrıca ürün kararı bekler.

## API İşlem Matrisi

| İşlem | En düşük rol | Ek sınır |
| --- | --- | --- |
| İş emri listeleme/detay | `personnel` | Rolün coğrafi kapsamı; personel için havuz ve atama kuralları |
| İş emri oluşturma/düzenleme/audit/atama | `province_manager` | Rolün coğrafi kapsamı |
| İş claim/reddetme/yeniden onay | `personnel` | Bağlı personel kimliği ve iş yaşam döngüsü |
| Personel listeleme/detay | `province_manager` | İl, bölge veya global kapsam |
| Personel oluşturma/düzenleme | `superadmin` | Global yönetim |
| Uygunluk durumu güncelleme | `personnel` | Personel yalnız kendisini; yöneticiler kendi kapsamını |
| Araç listeleme/detay | `personnel` | Rolün coğrafi kapsamı |
| Araç oluşturma | `region_manager` | Kendi bölgesi; superadmin global |
| Araç atama | `province_manager` | Aracın coğrafi kapsamı |
| Araç bırakma | `personnel` | Personel yalnız kendi aracını; yöneticiler kendi kapsamını |
| RotaChat outbox görüntüleme/retry | `superadmin` | Yalnız başarısız event retry edilebilir |

İş claim sırasında seçilen aracın da çağrıyı yapan personelin coğrafi kapsamında
olması gerekir. Liste sorgusuna farklı bir `region` veya `province` verilmesi
kullanıcının kapsamını genişletmez.

## Otomatik Doğrulama

- Rol hiyerarşisi birim testleri: beş rolün alt/üst rol geçişleri
- Coğrafi kapsam birim testleri: bölge, il ve global görünürlük
- Personel/araç servis testleri: liste, detay, oluşturma ve araç bırakma sınırları
- HTTP E2E matrisi: iş emri, personel, araç ve outbox endpoint guard sonuçları
- RotaChat outbox testi: bölge sorumlusunun açtığı işte ilgili il sorumlusunun da
  manager yapılması; il sorumlusunun açtığı işte bölge sorumlusunun eklenmemesi

Komutlar:

```powershell
npm --workspace rotatakip-api test -- --runInBand
npm --workspace rotatakip-api run test:e2e -- --runInBand
npm run build:rotatakip
```

Desktop PostgreSQL'de şu anda beş demo rol hesabının tamamı bulunmadığı için
mevcut veriye seed uygulanmadı. Grup yöneticiliği testi ayrı ve geçici PostgreSQL
containerında 18 migration ve beş rol seed'iyle çalıştırıldı:

- Bölge sorumlusu iş açtığında işi açan bölge sorumlusu, işin ilindeki il
  sorumlusu ve global superadmin `manager` oldu.
- İl sorumlusu iş açtığında il sorumlusu ve global superadmin `manager` oldu;
  bölge sorumlusu gruba eklenmedi.

Geçici iki API ve PostgreSQL containerı test sonunda kaldırıldı. Ana desktop
veritabanı değiştirilmedi.
