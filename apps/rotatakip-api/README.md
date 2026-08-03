# RotaTakip API

RotaTakip is emirleri, bolgesel yetkilendirme, personel uygunlugu, arac claim
akisi ve denetim kayitlari icin NestJS API uygulamasidir.

```powershell
npm run start:dev
```

Varsayilan adres `http://localhost:3100/api`, health endpoint'i
`GET /api/health` olur. Yerel ayarlar icin `.env.example` referans alinabilir.

Veritabani migration'lari bu uygulamanin icinde tutulmayacak; iki backend'in
ortak migration sahibi `packages/database` olacaktir.
