const workOrderStatusLabels: Record<string, string> = {
  pending: "Bekliyor",
  staffing: "Personel bekleniyor",
  accepted: "İş alındı",
  en_route: "Yolda",
  on_site: "Sahada",
  paused: "Ara verildi",
  completed_pending_approval: "Tamamlama onayı bekliyor",
  completed: "Tamamlandı",
  cancelled: "İptal edildi",
};

export function getWorkOrderStatusLabel(apiStatus?: string): string {
  return apiStatus
    ? (workOrderStatusLabels[apiStatus] ?? apiStatus)
    : "Bekliyor";
}

export function getPersonnelJobsView(activeCount: number): "active" | "pool" {
  return activeCount > 0 ? "active" : "pool";
}

type SearchableWorkOrder = {
  code: string;
  title: string;
  description: string;
  operator: string;
  location: string;
  personnel: string;
  province: string;
  siteId: string;
  mapPinCode: string;
};

export function matchesWorkOrderSearch(
  workOrder: SearchableWorkOrder,
  search: string,
): boolean {
  const query = search.trim().toLocaleLowerCase("tr-TR");
  if (!query) return true;
  return [
    workOrder.code,
    workOrder.title,
    workOrder.description,
    workOrder.operator,
    workOrder.location,
    workOrder.personnel,
    workOrder.province,
    workOrder.siteId,
    workOrder.mapPinCode,
  ].some((value) => value.toLocaleLowerCase("tr-TR").includes(query));
}
