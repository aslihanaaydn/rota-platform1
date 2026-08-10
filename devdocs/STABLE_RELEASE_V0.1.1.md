# Rota Platform v0.1.1 Kurulum Yaması

Doğrulama tarihi: 10 Ağustos 2026

`v0.1.1`, `v0.1.0` ürün kapsamını değiştirmeyen bir kurulum ve geçici yayın
yamasıdır. Amaç, yeni clone veya pull alan bir ekip üyesinin host makinede
`npm install` ya da `cloudflared` kurulumu yapmadan repo kökünde şu komutla
platformu çalıştırıp yayınlayabilmesidir:

```powershell
npm.cmd run platform:publish
```

## Yapılan Değişiklikler

- Docker CLI kurulu fakat Engine kapalıysa Windows'ta Docker Desktop otomatik
  başlatılır ve en fazla 150 saniye hazır olması beklenir.
- Varsayılan environment kaynağı her makinede izlenen `.env.docker.dev` dosyasıdır;
  kökte kalmış kişisel `.env` dosyası sonucu sessizce değiştirmez.
- Özel environment dosyası gerektiğinde `ROTAPLATFORM_ENV_FILE` ile açıkça
  seçilebilir.
- Cloudflare Quick Tunnel adresi hem public resolver hem de host makinenin normal
  DNS yolu üzerinden doğrulanır. Tarayıcının çözemeyeceği bir URL yalnızca
  `curl --resolve` ile geçerli sayılmaz; başarısız tunnel kaldırılıp en fazla üç
  yeni URL denenir.
- `npm.cmd run platform:publish:status`, kaydedilen iki public adresi normal DNS
  ve gerçek `/api/health` çağrılarıyla yeniden kontrol eder.
- Compose başlangıcı veya host readiness kontrolü geçici olarak başarısız olursa
  stale containerlar volume silinmeden kaldırılır ve başlangıç bir kez daha
  denenir.
- RotaChat ve RotaTakip tünelleri açılmadan önce local web, API ve Socket.IO
  readiness kontrolleri korunur.

## Doğrulama

- Üzerinde `node_modules` ve kök `.env` bulunmayan temiz Git çalışma kopyasında
  `npm.cmd run platform:publish` çalıştırıldı.
- RotaChat frontend/API/Socket.IO ve RotaTakip frontend/API local kontrolleri
  geçti.
- İki ayrı Cloudflare Quick Tunnel açıldı; public RotaChat ve public RotaTakip
  kontrolleri geçti.
- Public RotaTakip adresi gerçek tarayıcıda açılarak giriş ekranı ve sayfa başlığı
  doğrulandı; bilerek geçersiz verilen DNS fixture'ı status komutunda reddedildi.
- `npm.cmd run platform:unpublish` iki tüneli kaldırdı, iframe adresini locale
  döndürdü ve local servislerin sağlıklı kaldığını doğruladı.

İlk kurulumda Docker image'ları indirileceği ve uygulamalar build edileceği için
komut birkaç dakika sürebilir. Sonraki yayınlarda image'lar güncelse
`npm.cmd run platform:publish:fast` kullanılabilir.
