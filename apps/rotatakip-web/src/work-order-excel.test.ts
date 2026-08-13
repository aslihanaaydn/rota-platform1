import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { createWorkOrdersExcelBuffer } from "./work-order-excel";

describe("work-order Excel export", () => {
  it("creates a formatted xlsx workbook without corrupting Turkish text", async () => {
    const generatedAt = new Date("2026-08-12T10:00:00.000Z");
    const buffer = await createWorkOrdersExcelBuffer({
      generatedAt,
      generatedBy: "Emir Yönetici",
      rows: [
        {
          code: "İŞ-001",
          title: "Şebeke güç ünitesi bakımı",
          status: "Tamamlandı",
          priority: "Yüksek",
          operator: "Turkcell Mobil",
          workType: "Arıza müdahalesi",
          region: "İç Anadolu",
          province: "Çorum",
          location: "Örnek çalışma sahası",
          requiredPersonnel: 2,
          assignedPersonnel: 2,
          vehicleStatus: "06 RTA 001 · Ford Transit",
          targetCompletion: generatedAt,
          createdAt: generatedAt,
        },
      ],
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet("İş Emirleri");

    expect(workbook.subject).toBe("RotaTakip iş emri raporu");
    expect(sheet?.getCell("A1").value).toBe("ROTA TAKİP | İŞ EMRİ RAPORU");
    expect(sheet?.getCell("A8").value).toBe("İŞ-001");
    expect(sheet?.getCell("B8").value).toBe("Şebeke güç ünitesi bakımı");
    expect(sheet?.getCell("H8").value).toBe("Çorum");
    expect(sheet?.autoFilter).toBeTruthy();
  });
});
