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
```

Tam is emri ornegi ve hata yonetimi
[`docs/rotatakip-rotachat-integration.md`](../../docs/rotatakip-rotachat-integration.md)
dosyasindadir.

```powershell
npm --workspace @rota/rotachat-client test
npm run test:rotachat-client:integration
```
