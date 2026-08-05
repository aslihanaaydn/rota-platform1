# RotaChat Client

`@rota/rotachat-client`, RotaTakip gibi guvenilir backend servislerinin RotaChat
bot ve iframe endpointlerini tipli olarak kullanmasini saglar. Paket tarayiciya
konulmamalidir; `ROTACHAT_BOT_SECRET` yalnizca backend ortaminda tutulur.

```ts
import { RotaChatClient } from "@rota/rotachat-client";

const rotaChat = new RotaChatClient({
  apiBaseUrl: process.env.ROTACHAT_API_URL!,
  webBaseUrl: process.env.ROTACHAT_WEB_URL!,
  botSecret: process.env.ROTACHAT_BOT_SECRET!,
});

const result = await rotaChat.syncWorkOrderGroup({
  workOrderId: "42",
  workOrderCode: "TM-EF-42",
  title: "Generator fuel delivery",
  participantIds: [personnelUserId],
  managerIds: [provinceManagerUserId],
  status: "active",
});

console.log(result.conversation.id, result.updatedFields);
```

Bu metot ayni `workOrderId` icin grubu olusturur veya mevcut grubu verilen uye,
manager, ayar ve durum listesine getirir. Bot ile global superadmin uyelikleri
otomatik korunur.

Tam is emri ornegi ve hata yonetimi
[`docs/rotatakip-rotachat-integration.md`](../../docs/rotatakip-rotachat-integration.md)
dosyasindadir.

```powershell
npm --workspace @rota/rotachat-client test
npm run test:rotachat-client:integration
```
