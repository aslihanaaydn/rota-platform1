import ExcelJS from "exceljs";

export type WorkOrderExportRow = {
  code: string;
  title: string;
  status: string;
  priority: string;
  operator: string;
  workType: string;
  region: string;
  province: string;
  location: string;
  requiredPersonnel: number;
  assignedPersonnel: number;
  vehicleStatus: string;
  targetCompletion: Date | null;
  createdAt: Date;
};

const colors = {
  green: "FF0B5D45",
  greenSoft: "FFE4F2EC",
  ink: "FF20352E",
  muted: "FF62716B",
  line: "FFD8E1DD",
  white: "FFFFFFFF",
  amberSoft: "FFFFF2D8",
};

const tr = {
  subject: "RotaTakip i\u015f emri raporu",
  sheet: "\u0130\u015f Emirleri",
  title: "ROTA TAK\u0130P | \u0130\u015e EMR\u0130 RAPORU",
  subtitle: "Operasyon kapsam\u0131ndaki g\u00fcncel i\u015f emirleri",
  total: "Toplam i\u015f",
  active: "Aktif / bekleyen",
  completed: "Tamamlanan",
  generatedBy: "Raporu olu\u015fturan",
  generatedAt: "Olu\u015fturma zaman\u0131",
  completedStatus: "Tamamland\u0131",
  cancelledStatus: "\u0130ptal edildi",
  footer: "\u0130\u015f Emri Raporu",
  headers: [
    "\u0130\u015f kodu",
    "\u0130\u015f ba\u015fl\u0131\u011f\u0131",
    "Durum",
    "\u00d6ncelik",
    "Operat\u00f6r",
    "\u0130\u015f tipi",
    "B\u00f6lge",
    "\u0130l",
    "Konum",
    "Gerekli personel",
    "Atanan personel",
    "Ara\u00e7 durumu",
    "Hedef biti\u015f",
    "Olu\u015fturma",
  ],
};

export async function createWorkOrdersExcelBuffer({
  rows,
  generatedBy,
  generatedAt,
}: {
  rows: WorkOrderExportRow[];
  generatedBy: string;
  generatedAt: Date;
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Rota Platform";
  workbook.company = "Rota Platform";
  workbook.created = generatedAt;
  workbook.modified = generatedAt;
  workbook.subject = tr.subject;

  const sheet = workbook.addWorksheet(tr.sheet, {
    properties: { defaultRowHeight: 20 },
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ state: "frozen", ySplit: 7 }],
  });

  sheet.columns = [
    { key: "code", width: 24 },
    { key: "title", width: 34 },
    { key: "status", width: 21 },
    { key: "priority", width: 13 },
    { key: "operator", width: 20 },
    { key: "workType", width: 24 },
    { key: "region", width: 20 },
    { key: "province", width: 16 },
    { key: "location", width: 38 },
    { key: "requiredPersonnel", width: 16 },
    { key: "assignedPersonnel", width: 16 },
    { key: "vehicleStatus", width: 22 },
    { key: "targetCompletion", width: 21 },
    { key: "createdAt", width: 21 },
  ];

  sheet.mergeCells("A1:N1");
  const title = sheet.getCell("A1");
  title.value = tr.title;
  title.font = {
    name: "Aptos Display",
    size: 20,
    bold: true,
    color: { argb: colors.white },
  };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: colors.green } };
  title.alignment = { vertical: "middle", horizontal: "left" };
  sheet.getRow(1).height = 38;

  sheet.mergeCells("A2:N2");
  const subtitle = sheet.getCell("A2");
  subtitle.value = tr.subtitle;
  subtitle.font = { name: "Aptos", size: 11, color: { argb: colors.muted } };
  subtitle.alignment = { vertical: "middle", horizontal: "left" };
  sheet.getRow(2).height = 24;

  const closedStatuses = [tr.completedStatus, tr.cancelledStatus];
  const summary = [
    [tr.total, rows.length],
    [tr.active, rows.filter((row) => !closedStatuses.includes(row.status)).length],
    [tr.completed, rows.filter((row) => row.status === tr.completedStatus).length],
    [tr.generatedBy, generatedBy],
    [tr.generatedAt, generatedAt],
  ] as const;

  summary.forEach(([label, value], index) => {
    const startColumn = 1 + index * 2;
    sheet.mergeCells(4, startColumn, 4, startColumn + 1);
    sheet.mergeCells(5, startColumn, 5, startColumn + 1);
    const labelCell = sheet.getCell(4, startColumn);
    const valueCell = sheet.getCell(5, startColumn);
    labelCell.value = label;
    valueCell.value = value;
    labelCell.font = { name: "Aptos", size: 9, bold: true, color: { argb: colors.muted } };
    valueCell.font = { name: "Aptos", size: 13, bold: true, color: { argb: colors.ink } };
    labelCell.fill = valueCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: colors.greenSoft },
    };
    labelCell.alignment = valueCell.alignment = { vertical: "middle", horizontal: "left" };
    for (const cell of [labelCell, valueCell]) {
      cell.border = {
        top: { style: "thin", color: { argb: colors.line } },
        left: { style: "thin", color: { argb: colors.line } },
        bottom: { style: "thin", color: { argb: colors.line } },
        right: { style: "thin", color: { argb: colors.line } },
      };
    }
    if (value instanceof Date) valueCell.numFmt = "dd.mm.yyyy hh:mm";
  });
  sheet.getRow(4).height = 20;
  sheet.getRow(5).height = 28;

  const headerRow = sheet.getRow(7);
  headerRow.values = tr.headers;
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: colors.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: colors.green } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: colors.green } } };
  });

  rows.forEach((item, index) => {
    const row = sheet.addRow(item);
    row.height = 28;
    row.eachCell((cell) => {
      cell.font = { name: "Aptos", size: 10, color: { argb: colors.ink } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cell.border = { bottom: { style: "thin", color: { argb: colors.line } } };
      if (index % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7FAF8" } };
      }
    });
    row.getCell(10).alignment = row.getCell(11).alignment = {
      vertical: "middle",
      horizontal: "center",
    };
    row.getCell(13).numFmt = "dd.mm.yyyy hh:mm";
    row.getCell(14).numFmt = "dd.mm.yyyy hh:mm";
    row.getCell(3).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb:
          item.status === tr.completedStatus
            ? colors.greenSoft
            : item.status === tr.cancelledStatus
              ? "FFFFE5E5"
              : colors.amberSoft,
      },
    };
    row.getCell(3).font = { name: "Aptos", size: 10, bold: true, color: { argb: colors.ink } };
  });

  const lastRow = Math.max(7, sheet.rowCount);
  sheet.autoFilter = { from: "A7", to: `N${lastRow}` };
  sheet.pageSetup.printTitlesRow = "1:7";
  sheet.headerFooter.oddFooter = `&LRota Platform&C${tr.footer}&R&P / &N`;

  return workbook.xlsx.writeBuffer();
}

export async function downloadWorkOrdersExcel(options: {
  rows: WorkOrderExportRow[];
  generatedBy: string;
  generatedAt: Date;
}) {
  const buffer = await createWorkOrdersExcelBuffer(options);
  const blob = new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `rota-is-emirleri-${options.generatedAt.toISOString().slice(0, 10)}.xlsx`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
