# RotaTakip API

RotaTakip is emirleri, bolgesel yetkilendirme, personel uygunlugu, arac claim
akisi ve denetim kayitlari icin NestJS API uygulamasidir.

```powershell
npm run start:dev
```

Varsayilan adres `http://localhost:3100/api`, health endpoint'i
`GET /api/health` olur. Yerel ayarlar icin `.env.example` referans alinabilir.

Veritabani migration'lari bu uygulamanin icinde tutulmaz; iki backend'in ortak
schema ve migration sahibi `packages/database/prisma` klasorudur.
