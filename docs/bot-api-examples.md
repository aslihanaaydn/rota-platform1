# Bot API Kullanim Ornekleri

Bu ornekler Windows PowerShell'de sirayla calistirilabilir. Backend'in
`http://localhost:3000` adresinde acik oldugu varsayilir.

Swagger uzerinden denemek icin ayni islemler
`http://localhost:3000/api/docs#/bot` altinda hazir request ornekleriyle
bulunur.

## 1. Ortak Degiskenler

Root `.env` dosyasindaki `BOT_WEBHOOK_SECRET` degerini asagidaki degiskene
gir:

```powershell
$api = "http://localhost:3000/api"
$botSecret = "<BOT_WEBHOOK_SECRET>"
$headers = @{ "x-bot-secret" = $botSecret }
```

Bot endpointleri JWT yerine `x-bot-secret` kullanir.

## 2. Grup Olustur

Built-in demo kullanicilari `1` ile `6` arasindaki kisa ID'lerle
gonderilebilir. Normal kullanicilar icin UUID kullanilir.

```powershell
$createBody = @{
  name = "Destek Talebi #4821"
  description = "Musteri destek koordinasyonu"
  participantIds = @("2", "4")
  managerIds = @("1")
  memberCanSendMessages = $false
  membersCanLeave = $false
  sourceName = "Destek sistemi"
  externalRef = "ticket-4821-$(Get-Date -Format yyyyMMddHHmmss)"
  initialBotMessage = "Destek talebi alindi. Bir temsilci yakinda katilacak."
} | ConvertTo-Json

$group = Invoke-RestMethod `
  -Method Post `
  -Uri "$api/bot/groups" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body $createBody

$conversationId = $group.data.id
$conversationId
```

`externalRef` tekrar gonderim anahtaridir. Ayni degerle tekrar cagrildiginda
yeni grup acilmaz; response icinde `reused: true` doner.

Tum global adminler `participantIds` veya `managerIds` listesine yazilmasalar
bile gruba otomatik olarak manager eklenir. Ilk bildirim tercihleri sessizdir;
arayuzden actiklari tercih daha sonraki bot retry isteklerinde korunur.

### 2.1 Grubu Tek Cagrida Istenen Duruma Getir

RotaTakip gibi grup uyeligini kendi verisinden yoneten servisler icin onerilen
endpoint `PUT /api/bot/groups/sync`tir:

```powershell
$syncBody = @{
  externalRef = "rotatakip:work-order:42"
  name = "TM-EF-42 | Jenerator yakit ikmali"
  description = "Erzurum saha operasyonu"
  participantIds = @("4", "6")
  managerIds = @("2")
  memberCanSendMessages = $true
  membersCanLeave = $false
  sourceName = "RotaTakip"
  status = "active"
  initialBotMessage = "Is emri acildi ve personel bekleniyor."
} | ConvertTo-Json

$sync = Invoke-RestMethod `
  -Method Put `
  -Uri "$api/bot/groups/sync" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body $syncBody

$conversationId = $sync.data.conversation.id
$sync.data | Select-Object created, addedParticipantIds, `
  removedParticipantIds, roleUpdatedParticipantIds, updatedFields
```

`participantIds` ve `managerIds` tam istenen aktif sohbet listesidir. Listeden
cikarilan normal kullanicilarin katilimi `leftAt` ile kapatilir; gecmis kaydi
silinmez. Bot ve global superadminler otomatik korunur. `initialBotMessage`
yalnizca grup ilk kez olusturulurken gonderilir. Ayni govde tekrarlandiginda
degisiklik listeleri bos doner.

## 3. Grubu Ve Uyeleri Oku

```powershell
Invoke-RestMethod `
  -Method Get `
  -Uri "$api/bot/groups/$conversationId" `
  -Headers $headers

Invoke-RestMethod `
  -Method Get `
  -Uri "$api/bot/groups/$conversationId/participants" `
  -Headers $headers
```

## 4. Uye Ekle, Rolunu Degistir Ve Cikar

```powershell
$participantsBody = @{
  participantIds = @("6")
  managerIds = @("5")
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "$api/bot/groups/$conversationId/participants" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body $participantsBody

Invoke-RestMethod `
  -Method Patch `
  -Uri "$api/bot/groups/$conversationId/participants/6/role" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{ role = "manager" } | ConvertTo-Json)

Invoke-RestMethod `
  -Method Delete `
  -Uri "$api/bot/groups/$conversationId/participants/6" `
  -Headers $headers
```

Otomasyon botu ve global adminler gruptan cikarilamaz. Global admin `member`
rolune de dusurulemez; bu istekler `400 Bad Request` doner.

## 5. Bot Mesaji Gonder, Duzenle Ve Sil

```powershell
$message = Invoke-RestMethod `
  -Method Post `
  -Uri "$api/bot/groups/$conversationId/messages" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{
    content = "Talep onceligi yuksek olarak degistirildi."
    clientMessageId = [guid]::NewGuid().ToString()
  } | ConvertTo-Json)

$messageId = $message.data.id

Invoke-RestMethod `
  -Method Patch `
  -Uri "$api/bot/groups/$conversationId/messages/$messageId" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{ content = "Talep onceligi kritik olarak duzeltildi." } | ConvertTo-Json)

Invoke-RestMethod `
  -Method Delete `
  -Uri "$api/bot/groups/$conversationId/messages/$messageId" `
  -Headers $headers
```

Bot yalnizca kendi gonderdigi ve daha once silinmemis mesajlari
duzenleyebilir veya silebilir. Degisiklikler acik istemcilere Socket.IO ile
anlik iletilir.

## 6. Grubu Kapat, Ac Veya Arsivle

```powershell
Invoke-RestMethod `
  -Method Patch `
  -Uri "$api/bot/groups/$conversationId" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{ status = "closed" } | ConvertTo-Json)

Invoke-RestMethod `
  -Method Patch `
  -Uri "$api/bot/groups/$conversationId" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{ status = "active" } | ConvertTo-Json)

Invoke-RestMethod `
  -Method Patch `
  -Uri "$api/bot/groups/$conversationId" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{ status = "archived" } | ConvertTo-Json)
```

`closed` ve `archived` gruplara yeni mesaj gonderilemez. Yeniden mesaj
gondermek icin status `active` yapilmalidir.

## 7. Salt Okunur Iframe Baglantisi Olustur

Token yalnizca grupta aktif olan bir kullanici icin uretilebilir. Varsayilan
omur 300 saniye, izin verilen aralik 60-900 saniyedir.

```powershell
$embedToken = Invoke-RestMethod `
  -Method Post `
  -Uri "$api/bot/groups/$conversationId/embed-tokens" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body (@{
    userId = "4"
    ttlSeconds = 300
  } | ConvertTo-Json)

$rotaChatWeb = "http://localhost:5173"
$encodedToken = [uri]::EscapeDataString($embedToken.data.token)
$iframeUrl = "$rotaChatWeb/embed/conversations/$conversationId#token=$encodedToken"
$iframeUrl
```

RotaTakip is detayinda URL su sekilde kullanilir:

```html
<iframe
  src="<IFRAME_URL>"
  title="Is emri sohbeti"
  style="width: 100%; height: 640px; border: 0"
></iframe>
```

Token URL'nin fragment (`#token`) bolumundedir; sayfa isteginde veya sunucu
loglarinda gonderilmez. RotaChat sayfasi tokeni aldiktan sonra fragmenti adres
cubugundan temizler. Ekran salt okunurdur ve yeni mesajlari bes saniyede bir
yeniler. Kullanici gruptan cikarilirsa veya token suresi dolarsa eski baglanti
artik veri okuyamaz.
