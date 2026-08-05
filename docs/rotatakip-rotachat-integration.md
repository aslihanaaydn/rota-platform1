# RotaTakip - RotaChat Entegrasyonu

Bu rehber RotaTakip backend'inin is emri olaylarini RotaChat bot API'sine nasil
aktaracagini tanimlar. Entegrasyon `@rota/rotachat-client` paketini kullanir ve
RotaChat kullanici JWT'sine ihtiyac duymaz.

## Ortam Degiskenleri

```env
ROTACHAT_API_URL=http://localhost:3000/api
ROTACHAT_WEB_URL=http://localhost:5173
ROTACHAT_BOT_SECRET=<RotaChat BOT_WEBHOOK_SECRET ile ayni deger>
```

`ROTACHAT_BOT_SECRET` frontend'e, iframe URL'sine veya API response'una
yazilmamalidir. Yalnizca RotaTakip backend'i tarafindan okunur.

## Istemciyi Olusturma

```ts
import { RotaChatClient } from "@rota/rotachat-client";

export const rotaChat = new RotaChatClient({
  apiBaseUrl: process.env.ROTACHAT_API_URL!,
  webBaseUrl: process.env.ROTACHAT_WEB_URL!,
  botSecret: process.env.ROTACHAT_BOT_SECRET!,
  timeoutMs: 10_000,
});
```

## 1. Is Emri Acilinca Grup Olusturma

RotaTakip entegrasyonu icin onerilen yol grubun istenen son durumunu tek cagrida
gondermektir:

```ts
const sync = await rotaChat.syncWorkOrderGroup({
  workOrderId: workOrder.id,
  workOrderCode: workOrder.code,
  title: workOrder.title,
  participantIds: desiredChatParticipantIds,
  managerIds: responsibleManagerIds,
  description: `${workOrder.operator} / ${workOrder.siteName}`,
  status: workOrder.completed ? "archived" : "active",
  initialBotMessage: "Is emri acildi ve personel onayi bekleniyor.",
});

await workOrderRepository.saveChatConversationId(
  workOrder.id,
  sync.conversation.id,
);
```

`syncWorkOrderGroup`, grup yoksa olusturur; varsa ad, politika, durum, aktif uye
listesi ve manager rollerini verilen son duruma getirir. Ayni payload tekrar
gonderildiginde degisiklik dizileri bos doner ve yeni sistem mesaji uretilmez.
Bot ve global superadminler listede yazilmasa da korunur. Urun karari geregi
sohbette kalmasi gereken eski personeller de `desiredChatParticipantIds`
listesinde tutulmalidir; bu liste yalnizca guncel is atamalarindan uretilmemelidir.

Asagidaki parcali metotlar geriye uyumluluk ve ozel otomasyonlar icin kullanilabilir:

```ts
const chat = await rotaChat.createWorkOrderGroup({
  workOrderId: workOrder.id,
  workOrderCode: workOrder.code,
  title: workOrder.title,
  participantIds: initialPersonnelIds,
  managerIds: responsibleManagerIds,
  description: `${workOrder.operator} / ${workOrder.siteName}`,
  initialBotMessage: "Is emri acildi ve personel onayi bekleniyor.",
});

await workOrderRepository.saveChatConversationId(workOrder.id, chat.id);
```

Paket `externalRef` alanini `rotatakip:work-order:<workOrderId>` olarak uretir.
Ayni istek yeniden gonderilirse RotaChat yeni grup acmak yerine var olan grubu
dondurur. RotaTakip yine de donen `chat.id` degerini is emrinde saklamalidir.

## 2. Personel Claim Edince

```ts
await rotaChat.addParticipants(workOrder.chatConversationId, {
  participantIds: [personnel.userId],
});

await rotaChat.sendMessage(workOrder.chatConversationId, {
  content: `${personnel.displayName} isi kabul etti.`,
  clientMessageId: event.id,
});
```

`clientMessageId` UUID v4 olmalidir. Ayni olay tekrar islenirse mesaja ikinci bir
kopya eklenmesini engeller.

Ara verilen veya atamasi sona eren eski personel urun karari geregi sohbetten
otomatik cikarilmaz. Eski personel grubu okumaya ve mesaj gondermeye devam eder,
ancak RotaTakip tamamlama hesabinda yalnizca guncel atamalari kullanir.

## 3. Is Durumu Degisince

```ts
await rotaChat.sendMessage(workOrder.chatConversationId, {
  content: "Is durumu: Sahada",
  clientMessageId: statusChangeEvent.id,
});
```

Mesaj metni kullaniciya gosterilecegi icin onceki ve yeni durum acik yazilabilir:
`Is durumu degisti: Yolda -> Sahada`.

## 4. Salt Okunur Iframe

Iframe URL'si RotaTakip backend'inde, oturum acmis ve grupta aktif olan kullanici
icin uretilir:

```ts
const embed = await rotaChat.createEmbedUrl(
  workOrder.chatConversationId,
  currentUser.id,
  300,
);

return { iframeUrl: embed.url, expiresAt: embed.expiresAt };
```

```html
<iframe
  src="<iframeUrl>"
  title="Is emri sohbeti"
  style="width: 100%; height: 640px; border: 0"
></iframe>
```

Token 60-900 saniye gecerlidir. Kullanici gruptan cikarilirsa veya token suresi
dolarsa iframe erisimi sona erer.

## 5. Is Tamamlaninca

RotaTakip outbox worker'i tamamlama veya iptal mesajini grup arsivlenmeden once
gonderir, ardindan ayni desired-state endpoint'i ile grubu arsivler. Uygulama
kodunun ayrica bot endpoint'i cagirmasi gerekmez.

Outbox kullanmayan ozel backend entegrasyonlari icin yardimci metot bu sirayi
korur:

```ts
const result = await rotaChat.completeWorkOrderChat(
  workOrder.chatConversationId,
  {
    message: "Is sorumlu tarafindan tamamlandi ve sohbet arsivlendi.",
    clientMessageId: completionEvent.id,
  },
);

logger.info({ alreadyArchived: result.alreadyArchived });
```

Arsivlenen gruba yeni mesaj gonderilemez; grup RotaChat'te arsivlenen sohbetler
arasinda kalici olarak gorunmeye devam eder. Ayni tamamlama olayi tekrar gelirse
yardimci metot grubu yeniden arsivlemeye veya mesaj atmaya calismaz ve
`alreadyArchived: true` dondurur.

## Hata Yonetimi

```ts
import { RotaChatClientError } from "@rota/rotachat-client";

try {
  await rotaChat.sendMessage(conversationId, payload);
} catch (error) {
  if (error instanceof RotaChatClientError) {
    logger.error({
      statusCode: error.statusCode,
      errorCode: error.errorCode,
      message: error.message,
    });
  }
  throw error;
}
```

Network ve `5xx` hatalari kalici basarisizlik sayilmamali; is emri olayi UUID v4
`clientMessageId` ve kalici `externalRef` ile kuyruktan yeniden denenebilmelidir.
`4xx` hatalari ise kullanici eslesmesi, grup durumu veya yapilandirma problemi
olarak incelenmelidir.

## Outbox Operasyonu

Yalniz `superadmin` rolu kalici outbox durumunu okuyabilir:

```http
GET /api/integrations/rotachat/outbox
GET /api/integrations/rotachat/outbox?status=failed&limit=50
Authorization: Bearer <rotatakip-jwt>
```

Response `pending`, `processing`, `completed`, `failed` ve toplam sayilarini;
ayrica son eventlerin is emri, olay tipi, deneme sayisi, son hata ve zaman
bilgilerini dondurur. `limit` 1-100 araligina sinirlanir.

Yalniz `failed` durumundaki bir event atomik olarak yeniden kuyruga alinabilir:

```http
POST /api/integrations/rotachat/outbox/{eventId}/retry
Authorization: Bearer <rotatakip-jwt>
```

Retry deneme sayisini sifirlamaz; gecmiste kac kez calistigi izlenmeye devam
eder. Tamamlanmis, kuyrukta veya halen islenen event icin `409 Conflict`, mevcut
olmayan event icin `404 Not Found` doner. Worker yeniden kuyruklanan eventi
hemen veya sonraki bes saniyelik dongude isler.

Kalici outbox su olaylarin tamamini kapsar:

- `work_order_created`: grubu acar ve ilk manager listesini kurar.
- `work_order_claimed`: tum eski/guncel atamalari uyelerle esler; personel ve
  varsa arac plakasini mesaja yazar.
- `work_order_updated`: degisen alanlari onceki/yeni degerleriyle mesaja yazar,
  grup adi ve kapsam manager listesini yeniler.
- `work_order_reapproval_responded`: onay veya red sonucunu mesaja yazar; red
  sonrasi is bekleyenler havuzuna donse de eski personeli sohbetten cikarmaz.
- `work_order_status_changed`: normal durum mesajlarini yollar; tamamlanma veya
  iptalde mesaji gonderdikten sonra grubu arsivler.

Ayni is emrine ait olaylar kesin sirayla islenir. Daha eski bir olay
tamamlanmadan sonraki olay islenmez. Her mesajda outbox event UUID'si
`clientMessageId` olarak kullanilir; retry mesaj kopyasi uretmez. Her olay ayrica
`syncWorkOrderGroup` calistirdigi icin kismi bir arizadan sonra grup tekrar guncel
uye, manager, ad ve durumuna yakinsar.

## Kullanilabilir Islemler

- `syncGroup` ve `syncWorkOrderGroup` (RotaTakip icin onerilen idempotent yol)
- `createGroup` ve `createWorkOrderGroup`
- `getGroup` ve `listParticipants`
- `addParticipants`, `removeParticipant`, `setParticipantRole`
- `sendMessage`, `updateMessage`, `deleteMessage`
- `updateGroup`, `archiveGroup`, `completeWorkOrderChat`
- `issueEmbedToken`, `buildEmbedUrl`, `createEmbedUrl`

Paket testi sahte HTTP sunucusu uzerinde tum temel is emri yasam dongusunu
dogrular:

```powershell
npm --workspace @rota/rotachat-client test
```

Gercek sozlesme testi RotaChat API'yi gecici bellekte ve bos bir yerel portta
baslatir. PostgreSQL verisine dokunmadan grup, katilimci, mesaj, iframe tokeni ve
arsivleme akislarini gercek endpointlere karsi dogrular:

```powershell
npm run test:rotachat-client:integration
```
