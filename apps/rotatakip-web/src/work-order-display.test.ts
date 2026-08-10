import { describe, expect, it } from "vitest";
import {
  getPersonnelJobsView,
  getWorkOrderStatusLabel,
  matchesWorkOrderSearch,
} from "./work-order-display";

describe("work-order status labels", () => {
  it.each([
    ["pending", "Bekliyor"],
    ["staffing", "Personel bekleniyor"],
    ["accepted", "İş alındı"],
    ["en_route", "Yolda"],
    ["on_site", "Sahada"],
    ["paused", "Ara verildi"],
    ["completed_pending_approval", "Tamamlama onayı bekliyor"],
    ["completed", "Tamamlandı"],
    ["cancelled", "İptal edildi"],
  ])("renders %s as %s", (status, label) => {
    expect(getWorkOrderStatusLabel(status)).toBe(label);
  });
});

describe("personnel jobs view", () => {
  it("shows the work pool when the personnel has no active work", () => {
    expect(getPersonnelJobsView(0)).toBe("pool");
  });

  it("shows current work when the personnel has an active work", () => {
    expect(getPersonnelJobsView(1)).toBe("active");
  });
});

describe("work-order search", () => {
  const workOrder = {
    code: "DEMO-WO-007",
    title: "Periyodik saha bakımı",
    description: "Ankara enerji kontrolü",
    operator: "turkcell_mobile",
    location: "Çankaya",
    personnel: "Emir Saha Personeli",
    province: "Ankara",
    siteId: "site-007",
    mapPinCode: "TM-ANKARA-001",
  };

  it.each(["demo-wo", "ANKARA", "emir", "tm-ankara", "enerji"])(
    "matches %s across visible work fields",
    (query) => {
      expect(matchesWorkOrderSearch(workOrder, query)).toBe(true);
    },
  );

  it("rejects unrelated work", () => {
    expect(matchesWorkOrderSearch(workOrder, "Diyarbakır")).toBe(false);
  });
});
