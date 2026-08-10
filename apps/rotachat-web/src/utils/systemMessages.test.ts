import i18n from "../i18n";
import { translateKnownSystemMessage } from "./systemMessages";

describe("known system message translations", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("translates known group lifecycle templates", async () => {
    await i18n.changeLanguage("tr");
    const translate = i18n.t.bind(i18n);

    expect(
      translateKnownSystemMessage('Group "Demo" was created.', translate),
    ).toBe('"Demo" grubu oluşturuldu.');
    expect(
      translateKnownSystemMessage("aslıuser joined the group.", translate),
    ).toBe("aslıuser gruba katıldı.");
    expect(
      translateKnownSystemMessage(
        "A user was removed from the group.",
        translate,
      ),
    ).toBe("Bir kullanıcı gruptan çıkarıldı.");
  });

  it("translates combined group setting events without touching other text", async () => {
    await i18n.changeLanguage("tr");
    const translate = i18n.t.bind(i18n);

    expect(
      translateKnownSystemMessage(
        "Group description was updated. Members can now send messages.",
        translate,
      ),
    ).toBe("Grup açıklaması güncellendi. Üyeler artık mesaj gönderebilir.");
    expect(
      translateKnownSystemMessage(
        "User-authored text stays the same.",
        translate,
      ),
    ).toBe("User-authored text stays the same.");
  });

  it("translates RotaTakip automation events into Turkish", async () => {
    await i18n.changeLanguage("tr");
    const translate = i18n.t.bind(i18n);

    expect(
      translateKnownSystemMessage(
        "Emir Demo isi kabul etti. Arac: 34 RTA 001.",
        translate,
      ),
    ).toBe("Emir Demo işi kabul etti. Araç: 34 RTA 001.");
    expect(
      translateKnownSystemMessage(
        "Asli Demo isi kabul etti ve ekibe katildi. Ekip: 1/2.",
        translate,
      ),
    ).toBe("Asli Demo iş ekibine katıldı (1/2).");
    expect(
      translateKnownSystemMessage(
        "Asli Demo ekip tamamlanmadan isten cekildi.",
        translate,
      ),
    ).toBe("Asli Demo gerekli ekip tamamlanmadan işten geri çekildi.");
    expect(
      translateKnownSystemMessage(
        "Is durumu degisti: accepted -> en_route",
        translate,
      ),
    ).toBe("İş durumu değişti: iş alındı → yolda");
    expect(
      translateKnownSystemMessage(
        "Is emri guncellendi. title: Eski -> Yeni; vehicleRequired: false -> true",
        translate,
      ),
    ).toBe(
      "İş emri güncellendi. başlık: Eski → Yeni; araç gereksinimi: hayır → evet",
    );
  });

  it("translates persisted RotaTakip events into English", async () => {
    await i18n.changeLanguage("en");
    const translate = i18n.t.bind(i18n);

    expect(
      translateKnownSystemMessage(
        "Personel is emri degisikliklerini reddetti; is yeniden bekleyenler havuzuna alindi.",
        translate,
      ),
    ).toBe(
      "Personnel rejected the work order changes; the work was returned to the pending pool.",
    );
    expect(
      translateKnownSystemMessage(
        "Is sorumlu tarafindan tamamlandi ve sohbet arsivlendi.",
        translate,
      ),
    ).toBe(
      "The work was completed by the responsible manager and the chat was archived.",
    );
  });
});
