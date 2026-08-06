import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import "./App.css";

type AuthSession = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    fullName?: string;
    role: string;
    region?: string;
    province?: string;
    siteId?: string;
    personnelId?: string;
  };
};
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3100/api";

function LoginScreen({ onLogin }: { onLogin: (session: AuthSession) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as
        AuthSession | { message?: string };
      if (!response.ok || !("accessToken" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "Giriş yapılamadı.")
            : "Giriş yapılamadı.",
        );
      sessionStorage.setItem("rotatakip:session", JSON.stringify(result));
      onLogin(result);
    } catch (loginError) {
      setError(
        loginError instanceof Error ? loginError.message : "Giriş yapılamadı.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <main className="login-page">
      <section className="login-hero">
        <div className="login-brand">
          <img src="/rota-takip-logo.png" alt="RotaTakip" />
        </div>
        <p>Saha operasyonlarını güvenle planla, takip et ve yönet.</p>
        <span className="login-hero-note">
          İş emirleri · ekipler · araçlar · sahalar
        </span>
      </section>
      <section className="login-card-wrap">
        <form className="login-card" onSubmit={handleSubmit}>
          <div>
            <span className="eyebrow">ROTA TAKİP</span>
            <h1>Hoş geldin</h1>
            <p>Operasyon paneline erişmek için giriş yap.</p>
          </div>
          <label className="field">
            <span>E-posta</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>Parola</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="primary-button login-submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Giriş yapılıyor…" : "Giriş yap"}
          </button>
        </form>
      </section>
    </main>
  );
}

type WorkStatus = "waiting" | "active" | "approval" | "completed" | "cancelled";

type WorkOrder = {
  id: string;
  code: string;
  title: string;
  description: string;
  operator: string;
  workType: string;
  location: string;
  status: WorkStatus;
  personnel: string;
  createdAt: string;
  region?: TurkeyRegion;
  province: string;
  siteId: string;
  mapPinCode: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount: number;
  createdBy: string;
  createdByRole?: string;
  apiStatus?: string;
  vehicleRequired: boolean;
  requiresReapproval: boolean;
  auditTrail: WorkOrderAuditEntry[];
};

type WorkOrderAuditEntry = {
  id: string;
  action: string;
  actorId: string;
  actorRole: string;
  createdAt: string;
  changes?: Record<string, { previous: unknown; next: unknown }>;
};

type ApiWorkOrder = {
  id: string;
  code: string;
  title: string;
  description: string;
  operator: string;
  workType: string;
  region: string;
  province: string;
  siteId: string;
  mapPinCode: string;
  address: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount: number;
  status: string;
  createdBy: string;
  createdByRole?: string;
  currentPersonnelId?: string;
  assignments?: Array<{ personnelId: string; personnelName?: string }>;
  vehicleRequired: boolean;
  requiresReapproval: boolean;
  auditTrail?: WorkOrderAuditEntry[];
  createdAt: string;
};

type ChatEmbedResponse = {
  url: string;
  expiresAt: string;
};

const apiStatusToUiStatus: Record<string, WorkStatus> = {
  pending: "waiting",
  accepted: "active",
  en_route: "active",
  on_site: "active",
  paused: "waiting",
  completed_pending_approval: "approval",
  completed: "completed",
  cancelled: "cancelled",
};

const operatorLabels: Record<string, string> = {
  turkcell_mobile: "Turkcell Mobil",
  vodafone_mobile: "Vodafone Mobil",
  turkcell_fixed: "Turkcell Sabit",
  vodafone_fixed: "Vodafone Sabit",
};

function toUiWorkOrder(workOrder: ApiWorkOrder): WorkOrder {
  const relevantAssignment = workOrder.currentPersonnelId
    ? [...(workOrder.assignments ?? [])]
        .reverse()
        .find(
          (assignment) =>
            assignment.personnelId === workOrder.currentPersonnelId,
        )
    : workOrder.assignments?.at(-1);
  const personnelName = relevantAssignment?.personnelName;
  return {
    id: workOrder.id,
    code: workOrder.code,
    title: workOrder.title,
    description: workOrder.description,
    operator: operatorLabels[workOrder.operator] ?? workOrder.operator,
    workType: workOrder.workType,
    location: workOrder.address || workOrder.province,
    status: apiStatusToUiStatus[workOrder.status] ?? "waiting",
    personnel:
      personnelName ??
      (workOrder.status === "pending"
        ? "Atama bekliyor"
        : "Personel ataması yapılmadı"),
    createdAt: new Date(workOrder.createdAt).toLocaleString("tr-TR"),
    region: turkeyRegions.includes(workOrder.region as TurkeyRegion)
      ? (workOrder.region as TurkeyRegion)
      : undefined,
    province: workOrder.province,
    siteId: workOrder.siteId,
    mapPinCode: workOrder.mapPinCode,
    latitude: workOrder.latitude,
    longitude: workOrder.longitude,
    requiredPersonnelCount: workOrder.requiredPersonnelCount,
    createdBy: workOrder.createdBy,
    createdByRole: workOrder.createdByRole,
    apiStatus: workOrder.status,
    vehicleRequired: workOrder.vehicleRequired,
    requiresReapproval: workOrder.requiresReapproval,
    auditTrail: workOrder.auditTrail ?? [],
  };
}

function WorkOrderChatDialog({
  workOrder,
  accessToken,
  onClose,
}: {
  workOrder: WorkOrder;
  accessToken: string;
  onClose: () => void;
}) {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();

    const loadEmbed = async () => {
      setIsLoading(true);
      setError(null);
      setEmbedUrl(null);

      try {
        const response = await fetch(
          `${API_URL}/work-orders/${workOrder.id}/chat/embed`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
          },
        );
        const result = (await response.json().catch(() => null)) as
          ChatEmbedResponse | { message?: string | string[] } | null;

        if (!response.ok || !result || !("url" in result)) {
          const responseMessage =
            result && "message" in result ? result.message : null;
          const message = Array.isArray(responseMessage)
            ? responseMessage.join(" ")
            : responseMessage;
          if (response.status === 409)
            throw new Error(
              "Sohbet grubu hazırlanıyor. Birkaç saniye sonra yeniden deneyin.",
            );
          if (response.status === 403)
            throw new Error(
              "Bu işin sohbetini görüntüleme yetkiniz bulunmuyor.",
            );
          throw new Error(message || "İş sohbeti yüklenemedi.");
        }

        setEmbedUrl(result.url);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "İş sohbeti yüklenemedi.",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadEmbed();
    return () => controller.abort();
  }, [accessToken, reloadKey, workOrder.id]);

  return (
    <div
      className="modal-backdrop chat-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="chat-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="work-chat-title"
      >
        <header className="chat-dialog-header">
          <div className="chat-dialog-heading">
            <span className="chat-dialog-icon">
              <MessageSquareText size={21} />
            </span>
            <div>
              <span>{workOrder.code}</span>
              <h2 id="work-chat-title">{workOrder.title}</h2>
              <p>
                {workOrder.location} · {workOrder.operator}
              </p>
            </div>
          </div>
          <div className="chat-dialog-actions">
            <span className="chat-readonly">
              <LockKeyhole size={15} /> Salt okunur
            </span>
            <button
              className="icon-button"
              type="button"
              aria-label="Sohbet bağlantısını yenile"
              title="Sohbeti yenile"
              disabled={isLoading}
              onClick={() => setReloadKey((current) => current + 1)}
            >
              <RefreshCw size={18} />
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Pencereyi kapat"
              title="Kapat"
              onClick={onClose}
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="chat-dialog-body">
          {isLoading && (
            <div className="chat-dialog-state" role="status">
              <RefreshCw className="spin" size={28} />
              <strong>İş sohbeti açılıyor</strong>
              <span>Güvenli bağlantı hazırlanıyor.</span>
            </div>
          )}
          {!isLoading && error && (
            <div className="chat-dialog-state chat-dialog-error" role="alert">
              <XCircle size={30} />
              <strong>Sohbet açılamadı</strong>
              <span>{error}</span>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
              >
                <RefreshCw size={17} /> Yeniden dene
              </button>
            </div>
          )}
          {!isLoading && embedUrl && (
            <iframe
              className="work-chat-frame"
              src={embedUrl}
              title={`${workOrder.code} iş emri sohbeti`}
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
            />
          )}
        </div>
      </section>
    </div>
  );
}

const auditActionLabels: Record<string, string> = {
  created: "İş emri oluşturuldu",
  updated: "İş emri güncellendi",
  declined: "Personel işi reddetti",
  reapproval_accepted: "Değişiklikler onaylandı",
  reapproval_rejected: "Değişiklikler reddedildi",
  status_changed: "İş durumu değişti",
};

function WorkOrderDetailDialog({
  workOrder,
  sites,
  accessToken,
  canEdit,
  onClose,
  onOpenChat,
  onSaved,
}: {
  workOrder: WorkOrder;
  sites: SiteRecord[];
  accessToken: string;
  canEdit: boolean;
  onClose: () => void;
  onOpenChat: () => void;
  onSaved: (workOrder: ApiWorkOrder) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [siteId, setSiteId] = useState(workOrder.siteId);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const saveChanges = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const site = sites.find((candidate) => candidate.id === siteId);
    if (!site) {
      setError("Geçerli bir saha seçin.");
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      const response = await fetch(`${API_URL}/work-orders/${workOrder.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          title: String(form.get("title")),
          description: String(form.get("description")),
          region: site.region,
          province: site.province,
          siteId: site.id,
          mapPinCode: site.mapPinCode,
          address: site.address,
          latitude: site.latitude,
          longitude: site.longitude,
          requiredPersonnelCount: Number(form.get("personnelCount")),
          vehicleRequired: form.get("vehicleRequired") === "on",
        }),
      });
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : null;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message || "İş emri güncellenemedi.",
        );
      }
      onSaved(result);
      setIsEditing(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "İş emri güncellenemedi.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="modal work-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="work-detail-title"
      >
        <div className="modal-header">
          <div>
            <span>{workOrder.code}</span>
            <h2 id="work-detail-title">{workOrder.title}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Pencereyi kapat"
            title="Kapat"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {isEditing ? (
          <form onSubmit={saveChanges}>
            <label className="field full-field">
              <span>İş başlığı</span>
              <input name="title" defaultValue={workOrder.title} required />
            </label>
            <label className="field full-field">
              <span>Açıklama</span>
              <textarea
                name="description"
                rows={4}
                defaultValue={workOrder.description}
                required
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Saha</span>
                <select
                  name="siteId"
                  value={siteId}
                  onChange={(event) => setSiteId(event.target.value)}
                  required
                >
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.code} — {site.name} — {site.province}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Gerekli personel</span>
                <input
                  name="personnelCount"
                  type="number"
                  min="1"
                  max="20"
                  defaultValue={workOrder.requiredPersonnelCount}
                  required
                />
              </label>
            </div>
            <label className="field vehicle-required-field">
              <span>Araç gereksinimi</span>
              <span className="checkbox-line">
                <input
                  name="vehicleRequired"
                  type="checkbox"
                  defaultChecked={workOrder.vehicleRequired}
                />{" "}
                Bu iş için araç zorunlu
              </span>
            </label>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setError("");
                  setSiteId(workOrder.siteId);
                }}
              >
                Vazgeç
              </button>
              <button
                className="primary-button"
                type="submit"
                disabled={isSaving}
              >
                {isSaving ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
              </button>
            </div>
          </form>
        ) : (
          <div className="work-detail-content">
            <div className="work-detail-grid">
              <div>
                <span>Durum</span>
                <strong>{statusLabels[workOrder.status]}</strong>
              </div>
              <div>
                <span>Operatör</span>
                <strong>{workOrder.operator}</strong>
              </div>
              <div>
                <span>İş tipi</span>
                <strong>{workOrder.workType}</strong>
              </div>
              <div>
                <span>Personel</span>
                <strong>{workOrder.personnel}</strong>
              </div>
              <div>
                <span>Konum</span>
                <strong>{workOrder.location}</strong>
              </div>
              <div>
                <span>Map pin</span>
                <strong>{workOrder.mapPinCode}</strong>
              </div>
              <div>
                <span>Gerekli personel</span>
                <strong>{workOrder.requiredPersonnelCount}</strong>
              </div>
              <div>
                <span>Araç</span>
                <strong>
                  {workOrder.vehicleRequired ? "Zorunlu" : "İsteğe bağlı"}
                </strong>
              </div>
            </div>
            <div className="work-detail-description">
              <span>Açıklama</span>
              <p>{workOrder.description}</p>
            </div>
            {workOrder.requiresReapproval && (
              <div className="work-detail-warning">
                Bu işteki değişiklikler aktif personelin yeniden onayını
                bekliyor.
              </div>
            )}
            <section className="audit-section">
              <div className="audit-heading">
                <h3>Değişiklik geçmişi</h3>
                <span>{workOrder.auditTrail.length} kayıt</span>
              </div>
              {workOrder.auditTrail.length === 0 ? (
                <p className="audit-empty">Henüz denetim kaydı yok.</p>
              ) : (
                <ol className="audit-list">
                  {[...workOrder.auditTrail].reverse().map((entry) => (
                    <li key={entry.id}>
                      <span className="audit-dot" />
                      <div>
                        <strong>
                          {auditActionLabels[entry.action] ?? entry.action}
                        </strong>
                        <p>
                          {entry.actorRole} ·{" "}
                          {new Date(entry.createdAt).toLocaleString("tr-TR")}
                        </p>
                        {entry.changes && (
                          <small>
                            {Object.entries(entry.changes)
                              .map(
                                ([field, change]) =>
                                  `${field}: ${String(change.previous ?? "boş")} → ${String(change.next ?? "boş")}`,
                              )
                              .join(" · ")}
                          </small>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <div className="modal-actions work-detail-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={onOpenChat}
              >
                <MessageSquareText size={17} /> Sohbeti aç
              </button>
              {canEdit && (
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => setIsEditing(true)}
                >
                  <Pencil size={17} /> Düzenle
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

type TurkeyRegion =
  | "Marmara"
  | "Ege"
  | "Akdeniz"
  | "İç Anadolu"
  | "Karadeniz"
  | "Doğu Anadolu"
  | "Güneydoğu Anadolu";

const statusLabels: Record<WorkStatus, string> = {
  waiting: "Bekliyor",
  active: "Sahada",
  approval: "Onay bekliyor",
  completed: "Tamamlandı",
  cancelled: "İptal edildi",
};

type PersonnelRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  region: string;
  province?: string;
  siteId?: string;
  status: string;
};
type ApiPersonnel = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  region: string;
  province?: string;
  siteId?: string;
  availabilityStatus: string;
};
type VehicleRecord = {
  id: string;
  plate: string;
  model: string;
  region: string;
  province?: string;
  status: string;
  currentPersonnelId?: string;
  currentWorkOrderId?: string;
};
type ApiVehicle = VehicleRecord;
type SiteRecord = {
  id: string;
  code: string;
  mapPinCode: string;
  name: string;
  address: string;
  region: string;
  province: string;
  latitude: number;
  longitude: number;
};
type ManagementResource = "personnel" | "vehicle" | "site";
type OutboxStatus = "pending" | "processing" | "completed" | "failed";
type OutboxEvent = {
  id: string;
  type:
    | "work_order_created"
    | "work_order_claimed"
    | "work_order_updated"
    | "work_order_reapproval_responded"
    | "work_order_status_changed";
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  availableAt: string;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  workOrder: { id: string; code: string; title: string };
};
type OutboxResponse = {
  summary: Record<OutboxStatus, number> & { total: number };
  items: OutboxEvent[];
};

const navItems = [
  { label: "Genel Bakış", icon: LayoutDashboard, active: true },
  { label: "Bekleyen İşler", icon: Clock3, badge: "0" },
  { label: "Aktif İşler", icon: BriefcaseBusiness, badge: "0" },
  { label: "Personel", icon: Users },
  { label: "Araçlar", icon: CarFront },
];

const turkeyRegions: TurkeyRegion[] = [
  "Marmara",
  "Ege",
  "Akdeniz",
  "İç Anadolu",
  "Karadeniz",
  "Doğu Anadolu",
  "Güneydoğu Anadolu",
];

function PendingOrdersScreen({
  workOrders,
  vehicles,
  canRespond,
  canCancel,
  currentPersonnelId,
  onAccept,
  onDecline,
  onCancel,
}: {
  workOrders: WorkOrder[];
  vehicles: VehicleRecord[];
  canRespond: boolean;
  canCancel: boolean;
  currentPersonnelId?: string;
  onAccept: (workOrderId: string, vehicleId?: string) => void;
  onDecline: (workOrderId: string) => void;
  onCancel: (workOrderId: string) => void;
}) {
  const waitingOrders = [...workOrders]
    .filter((workOrder) => workOrder.status === "waiting")
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const selectedOrder = waitingOrders.find(
    (workOrder) => workOrder.id === selectedOrderId,
  );
  const eligibleVehicles = selectedOrder
    ? vehicles.filter(
        (vehicle) =>
          vehicle.region === selectedOrder.region &&
          (vehicle.status === "available" ||
            vehicle.currentPersonnelId === currentPersonnelId),
      )
    : [];

  if (waitingOrders.length === 0) {
    return (
      <section className="assignment-page">
        <div className="page-heading">
          <div>
            <h1>Bekleyen işler</h1>
            <p>İşleri incele ve yanıtını ver.</p>
          </div>
          <span className="assignment-count">0 bekleyen iş</span>
        </div>
        <div className="assignment-no-orders">
          <ClipboardCheck size={34} />
          <h2>Bekleyen iş bulunmuyor</h2>
          <p>Yeni bir iş emri oluşturulduğunda burada listelenecek.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Bekleyen işler</h1>
          <p>İşleri incele ve yanıtını ver.</p>
        </div>
        <span className="assignment-count">
          {waitingOrders.length} bekleyen iş
        </span>
      </div>
      <div className="assignment-layout">
        <div className="assignment-orders">
          {waitingOrders.map((order) => (
            <button
              key={order.id}
              className={`assignment-order ${selectedOrderId === order.id ? "selected" : ""}`}
              onClick={() => {
                setSelectedOrderId(order.id);
                setSelectedVehicleId("");
              }}
            >
              <strong>{order.code}</strong>
              <span>{order.title}</span>
              <small>
                <MapPin size={14} /> {order.location}
              </small>
            </button>
          ))}
        </div>
        <aside className="assignment-detail">
          {selectedOrder ? (
            <>
              <span className="eyebrow">İŞ ONAYI</span>
              <h2>{selectedOrder.title}</h2>
              <p>
                {selectedOrder.code} · {selectedOrder.operator} ·{" "}
                {selectedOrder.location}
              </p>
              {canRespond ? (
                <>
                  <label className="field">
                    <span>
                      {selectedOrder.vehicleRequired
                        ? "Araç seçimi (zorunlu)"
                        : "Araç seçimi (isteğe bağlı)"}
                    </span>
                    <select
                      value={selectedVehicleId}
                      onChange={(event) =>
                        setSelectedVehicleId(event.target.value)
                      }
                    >
                      <option value="">Araç kullanmadan devam et</option>
                      {eligibleVehicles.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.plate} — {vehicle.model}
                          {vehicle.currentPersonnelId === currentPersonnelId
                            ? " — sende"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="approval-actions">
                    <button
                      className="secondary-button reject-button"
                      onClick={() => {
                        onDecline(selectedOrder.id);
                        setSelectedOrderId(null);
                      }}
                    >
                      <XCircle size={18} /> Reddet
                    </button>
                    <button
                      className="primary-button assignment-claim"
                      disabled={
                        selectedOrder.vehicleRequired && !selectedVehicleId
                      }
                      onClick={() => {
                        onAccept(
                          selectedOrder.id,
                          selectedVehicleId || undefined,
                        );
                        setSelectedOrderId(null);
                        setSelectedVehicleId("");
                      }}
                    >
                      <CheckCircle2 size={18} /> İşi kabul et
                    </button>
                  </div>
                  <small className="assignment-note">
                    İş ve seçilen araç tek işlemde sana atanır.
                  </small>
                </>
              ) : (
                <div className="assignment-empty">
                  <Users size={30} />
                  <strong>Personel kabulü bekleniyor</strong>
                  <span>
                    Bu iş, uygun saha personeli tarafından havuzdan alınır.
                  </span>
                  {canCancel && (
                    <button
                      className="secondary-button reject-button"
                      type="button"
                      onClick={() => onCancel(selectedOrder.id)}
                    >
                      İşi iptal et
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="assignment-empty">
              <ClipboardCheck size={30} />
              <strong>Bir iş seç</strong>
              <span>Onay veya onaylamama kararı burada verilir.</span>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function ActiveOrdersScreen({
  workOrders,
  canUpdate,
  canClose,
  onUpdate,
  onReapproval,
  onOpenChat,
}: {
  workOrders: WorkOrder[];
  canUpdate: boolean;
  canClose: boolean;
  onUpdate: (workOrderId: string, status: string) => void;
  onReapproval: (workOrderId: string, approved: boolean) => void;
  onOpenChat: (workOrder: WorkOrder) => void;
}) {
  const activeOrders = [...workOrders]
    .filter(
      (workOrder) =>
        workOrder.status === "active" || workOrder.status === "approval",
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Aktif işler</h1>
          <p>Sahada işlem gören iş emirlerini buradan takip edebilirsin.</p>
        </div>
        <span className="assignment-count active-count">
          {activeOrders.length} aktif iş
        </span>
      </div>
      {activeOrders.length === 0 ? (
        <div className="assignment-no-orders">
          <BriefcaseBusiness size={34} />
          <h2>Aktif iş bulunmuyor</h2>
          <p>Onaylanan işler burada listelenecek.</p>
        </div>
      ) : (
        <div className="active-orders-list">
          {activeOrders.map((order) => (
            <article key={order.id} className="active-order-card">
              <span className={`status-badge status-${order.status}`}>
                {{
                  accepted: "İş alındı",
                  en_route: "Yolda",
                  on_site: "Sahada",
                  completed_pending_approval: "Tamamlama onayı bekliyor",
                }[order.apiStatus ?? "accepted"] ?? "Sahada"}
              </span>
              <div>
                <strong>{order.code}</strong>
                <h2>{order.title}</h2>
                <p>
                  <MapPin size={15} /> {order.location}
                  {order.region ? ` · ${order.region}` : ""}
                </p>
              </div>
              <div className="active-order-personnel">
                <span>Personel</span>
                <strong>{order.personnel}</strong>
              </div>
              <div className="work-progress-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => onOpenChat(order)}
                >
                  <MessageSquareText size={17} /> Sohbet
                </button>
                {canUpdate && order.requiresReapproval && (
                  <>
                    <button
                      className="secondary-button reject-button"
                      type="button"
                      onClick={() => onReapproval(order.id, false)}
                    >
                      Değişikliği reddet
                    </button>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => onReapproval(order.id, true)}
                    >
                      Değişikliği onayla
                    </button>
                  </>
                )}
                {canUpdate && !order.requiresReapproval && (
                  <>
                    {order.apiStatus === "accepted" && (
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => onUpdate(order.id, "en_route")}
                      >
                        Yola çık
                      </button>
                    )}
                    {order.apiStatus === "en_route" && (
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => onUpdate(order.id, "on_site")}
                      >
                        Sahaya ulaştım
                      </button>
                    )}
                    {order.apiStatus === "on_site" && (
                      <>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => onUpdate(order.id, "paused")}
                        >
                          Ara ver
                        </button>
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() =>
                            onUpdate(order.id, "completed_pending_approval")
                          }
                        >
                          Bitirdiğimi bildir
                        </button>
                      </>
                    )}
                  </>
                )}
                {canClose &&
                  order.apiStatus === "completed_pending_approval" && (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => onUpdate(order.id, "completed")}
                    >
                      Onayla ve kapat
                    </button>
                  )}
                {canClose && (
                  <button
                    className="secondary-button reject-button"
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Bu iş emrini iptal etmek istediğinize emin misiniz?",
                        )
                      )
                        onUpdate(order.id, "cancelled");
                    }}
                  >
                    İşi iptal et
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ArchiveScreen({
  workOrders,
  onOpenChat,
}: {
  workOrders: WorkOrder[];
  onOpenChat: (workOrder: WorkOrder) => void;
}) {
  const completedOrders = [...workOrders]
    .filter((workOrder) =>
      ["completed", "cancelled"].includes(workOrder.apiStatus ?? ""),
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Arşiv</h1>
          <p>Tamamlanan ve iptal edilen iş emirleri burada saklanır.</p>
        </div>
        <span className="assignment-count active-count">
          {completedOrders.length} arşivlenmiş iş
        </span>
      </div>
      {completedOrders.length === 0 ? (
        <div className="assignment-no-orders">
          <ClipboardCheck size={34} />
          <h2>Arşivde iş bulunmuyor</h2>
          <p>Tamamlanan ve iptal edilen iş emirleri burada görünecek.</p>
        </div>
      ) : (
        <div className="active-orders-list">
          {completedOrders.map((order) => (
            <article key={order.id} className="active-order-card">
              <span className={`status-badge status-${order.status}`}>
                {order.apiStatus === "cancelled"
                  ? "İptal edildi"
                  : "Tamamlandı"}
              </span>
              <div>
                <strong>{order.code}</strong>
                <h2>{order.title}</h2>
                <p>
                  <MapPin size={15} /> {order.location}
                  {order.region ? ` · ${order.region}` : ""}
                </p>
              </div>
              <div className="archive-order-actions">
                <div className="active-order-personnel">
                  <span>Personel</span>
                  <strong>{order.personnel}</strong>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => onOpenChat(order)}
                >
                  <MessageSquareText size={17} /> Sohbet
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function PersonnelScreen({
  personnel,
  onCreate,
}: {
  personnel: PersonnelRecord[];
  onCreate?: () => void;
}) {
  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Personel</h1>
          <p>Saha ekipleri ve çalışma durumları burada listelenir.</p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {personnel.length} personel
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> Yeni personel
            </button>
          )}
        </div>
      </div>
      {personnel.length === 0 ? (
        <div className="assignment-no-orders">
          <Users size={34} />
          <h2>Personel kaydı bulunmuyor</h2>
          <p>Veritabanından gelen personel kayıtları burada görünecek.</p>
        </div>
      ) : (
        <div className="directory-list">
          {personnel.map((person) => (
            <article key={person.id} className="directory-card">
              <span className="avatar">
                {person.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <div>
                <h2>{person.name}</h2>
                <p>
                  {roleLabels[person.role] ?? person.role} · {person.email} ·{" "}
                  {person.province ?? person.region}
                </p>
              </div>
              <span className="status-badge status-active">
                {personnelStatusLabels[person.status] ?? person.status}
              </span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function VehiclesScreen({
  vehicles,
  canRelease,
  currentPersonnelId,
  onRelease,
  onCreate,
}: {
  vehicles: VehicleRecord[];
  canRelease: boolean;
  currentPersonnelId?: string;
  onRelease: (vehicleId: string) => void;
  onCreate?: () => void;
}) {
  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Araçlar</h1>
          <p>Saha araçları ve kullanım durumları burada listelenir.</p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {vehicles.length} araç
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> Yeni araç
            </button>
          )}
        </div>
      </div>
      {vehicles.length === 0 ? (
        <div className="assignment-no-orders">
          <CarFront size={34} />
          <h2>Araç kaydı bulunmuyor</h2>
          <p>Veritabanından gelen araç kayıtları burada görünecek.</p>
        </div>
      ) : (
        <div className="directory-list">
          {vehicles.map((vehicle) => (
            <article key={vehicle.id} className="directory-card">
              <span className="metric-icon vehicle-icon">
                <CarFront size={20} />
              </span>
              <div>
                <h2>{vehicle.plate}</h2>
                <p>
                  {vehicle.model} · {vehicle.province ?? vehicle.region}
                </p>
              </div>
              <div className="directory-actions">
                <span
                  className={`status-badge ${vehicle.status === "available" ? "status-active" : "status-approval"}`}
                >
                  {vehicle.status === "available"
                    ? "Müsait"
                    : vehicle.status === "assigned"
                      ? "Personelde"
                      : vehicle.status}
                </span>
                {vehicle.status === "assigned" &&
                  (canRelease ||
                    vehicle.currentPersonnelId === currentPersonnelId) && (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => onRelease(vehicle.id)}
                    >
                      Aracı bırak
                    </button>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function SitesScreen({
  sites,
  onCreate,
}: {
  sites: SiteRecord[];
  onCreate?: () => void;
}) {
  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Saha kayıtları</h1>
          <p>Operasyon sahaları ve güncel durumları burada listelenir.</p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {sites.length} saha
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> Yeni saha
            </button>
          )}
        </div>
      </div>
      {sites.length === 0 ? (
        <div className="assignment-no-orders">
          <Building2 size={34} />
          <h2>Saha kaydı bulunmuyor</h2>
          <p>Veritabanından gelen saha kayıtları burada görünecek.</p>
        </div>
      ) : (
        <div className="directory-list">
          {sites.map((site) => (
            <article key={site.id} className="directory-card">
              <span className="metric-icon waiting-icon">
                <Building2 size={20} />
              </span>
              <div>
                <h2>{site.name}</h2>
                <p>
                  {site.address} · {site.province} / {site.region}
                </p>
              </div>
              <span className="status-badge status-active">{site.code}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ManagementResourceDialog({
  resource,
  sites,
  accessToken,
  onClose,
  onCreated,
}: {
  resource: ManagementResource;
  sites: SiteRecord[];
  accessToken: string;
  onClose: () => void;
  onCreated: (
    resource: ManagementResource,
    value: ApiPersonnel | ApiVehicle | SiteRecord,
  ) => void;
}) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const labels = {
    personnel: { eyebrow: "KULLANICI YÖNETİMİ", title: "Yeni personel" },
    vehicle: { eyebrow: "ARAÇ YÖNETİMİ", title: "Yeni araç" },
    site: { eyebrow: "COĞRAFİ YÖNETİM", title: "Yeni saha" },
  }[resource];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let payload: Record<string, unknown>;
    if (resource === "site") {
      payload = {
        code: String(form.get("code")),
        mapPinCode: String(form.get("mapPinCode")),
        name: String(form.get("name")),
        address: String(form.get("address")),
        region: String(form.get("region")),
        regionCode: String(form.get("regionCode")),
        province: String(form.get("province")),
        provinceCode: String(form.get("provinceCode")),
        latitude: Number(form.get("latitude")),
        longitude: Number(form.get("longitude")),
      };
    } else {
      const site = sites.find(
        (candidate) => candidate.id === String(form.get("siteId")),
      );
      if (!site) {
        setError("Geçerli bir saha seçin.");
        return;
      }
      payload =
        resource === "personnel"
          ? {
              fullName: String(form.get("fullName")),
              email: String(form.get("email")),
              initialPassword: String(form.get("initialPassword")),
              role: String(form.get("role")),
              region: site.region,
              province: site.province,
              siteId: site.id,
            }
          : {
              plate: String(form.get("plate")),
              model: String(form.get("model")),
              region: site.region,
              province: site.province,
              siteId: site.id,
              latitude: site.latitude,
              longitude: site.longitude,
            };
    }

    setError("");
    setIsSaving(true);
    try {
      const response = await fetch(
        `${API_URL}/${resource === "personnel" ? "personnel" : resource === "vehicle" ? "vehicles" : "sites"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as
        | ApiPersonnel
        | ApiVehicle
        | SiteRecord
        | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : null;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message || "Kayıt oluşturulamadı.",
        );
      }
      onCreated(resource, result);
      onClose();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Kayıt oluşturulamadı.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="management-resource-title"
      >
        <div className="modal-header">
          <div>
            <span>{labels.eyebrow}</span>
            <h2 id="management-resource-title">{labels.title}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Pencereyi kapat"
            title="Kapat"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          {resource === "personnel" && (
            <>
              <label className="field full-field">
                <span>Ad soyad</span>
                <input name="fullName" required />
              </label>
              <label className="field full-field">
                <span>E-posta</span>
                <input name="email" type="email" required />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Rol</span>
                  <select name="role" defaultValue="personnel" required>
                    <option value="personnel">Saha personeli</option>
                    <option value="field_manager">Saha sorumlusu</option>
                    <option value="province_manager">İl sorumlusu</option>
                    <option value="region_manager">Bölge sorumlusu</option>
                    <option value="superadmin">Süperadmin</option>
                  </select>
                </label>
                <label className="field">
                  <span>İlk parola</span>
                  <input
                    name="initialPassword"
                    type="password"
                    minLength={8}
                    required
                  />
                </label>
              </div>
              <label className="field full-field management-site-field">
                <span>Bağlı saha</span>
                <select name="siteId" defaultValue="" required>
                  <option value="" disabled>
                    Saha seçin
                  </option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.code} — {site.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {resource === "vehicle" && (
            <>
              <div className="form-grid">
                <label className="field">
                  <span>Plaka</span>
                  <input name="plate" required />
                </label>
                <label className="field">
                  <span>Model</span>
                  <input name="model" required />
                </label>
              </div>
              <label className="field full-field management-site-field">
                <span>Bağlı saha</span>
                <select name="siteId" defaultValue="" required>
                  <option value="" disabled>
                    Saha seçin
                  </option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.code} — {site.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {resource === "site" && (
            <>
              <div className="form-grid">
                <label className="field">
                  <span>Saha kodu</span>
                  <input name="code" required />
                </label>
                <label className="field">
                  <span>Map pin kodu</span>
                  <input name="mapPinCode" required />
                </label>
                <label className="field">
                  <span>Saha adı</span>
                  <input name="name" required />
                </label>
                <label className="field">
                  <span>Adres</span>
                  <input name="address" required />
                </label>
                <label className="field">
                  <span>Bölge</span>
                  <input name="region" required />
                </label>
                <label className="field">
                  <span>Bölge kodu</span>
                  <input name="regionCode" required />
                </label>
                <label className="field">
                  <span>İl</span>
                  <input name="province" required />
                </label>
                <label className="field">
                  <span>İl kodu</span>
                  <input name="provinceCode" required />
                </label>
                <label className="field">
                  <span>Enlem</span>
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    required
                  />
                </label>
                <label className="field">
                  <span>Boylam</span>
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    required
                  />
                </label>
              </div>
            </>
          )}
          {error && (
            <p className="login-error management-error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={onClose}
            >
              Vazgeç
            </button>
            <button
              className="primary-button"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? "Kaydediliyor…" : "Kaydı oluştur"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

const outboxStatusLabels: Record<OutboxStatus, string> = {
  pending: "Kuyrukta",
  processing: "İşleniyor",
  completed: "Tamamlandı",
  failed: "Başarısız",
};

const outboxTypeLabels: Record<OutboxEvent["type"], string> = {
  work_order_created: "Grup oluşturma",
  work_order_claimed: "Personel eşitleme",
  work_order_updated: "İş emri güncelleme",
  work_order_reapproval_responded: "Yeniden onay eşitleme",
  work_order_status_changed: "Durum eşitleme",
};

function IntegrationScreen({ accessToken }: { accessToken: string }) {
  const [statusFilter, setStatusFilter] = useState<"all" | OutboxStatus>("all");
  const [data, setData] = useState<OutboxResponse | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadEvents = async () => {
      try {
        const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
        const response = await fetch(
          `${API_URL}/integrations/rotachat/outbox${query}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const result = (await response.json().catch(() => null)) as
          OutboxResponse | { message?: string } | null;
        if (!response.ok || !result || !("items" in result)) {
          throw new Error(
            result && "message" in result
              ? (result.message ?? "Entegrasyon kayıtları alınamadı.")
              : "Entegrasyon kayıtları alınamadı.",
          );
        }
        if (active) {
          setData(result);
          setError("");
        }
      } catch (loadError) {
        if (active)
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Entegrasyon kayıtları alınamadı.",
          );
      } finally {
        if (active) setIsLoading(false);
      }
    };

    setIsLoading(true);
    void loadEvents();
    const refreshTimer = window.setInterval(() => {
      void loadEvents();
    }, 10_000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [accessToken, reloadKey, statusFilter]);

  const retryEvent = async (eventId: string) => {
    setRetryingId(eventId);
    setError("");
    try {
      const response = await fetch(
        `${API_URL}/integrations/rotachat/outbox/${eventId}/retry`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      const result = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!response.ok)
        throw new Error(result?.message ?? "Event yeniden kuyruğa alınamadı.");
      setReloadKey((current) => current + 1);
    } catch (retryError) {
      setError(
        retryError instanceof Error
          ? retryError.message
          : "Event yeniden kuyruğa alınamadı.",
      );
    } finally {
      setRetryingId(null);
    }
  };

  const formatDate = (value: string) => new Date(value).toLocaleString("tr-TR");
  const summary = data?.summary ?? {
    total: 0,
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
  };

  return (
    <section className="assignment-page integration-page">
      <div className="page-heading">
        <div>
          <h1>RotaChat entegrasyonu</h1>
          <p>İş emri olaylarının sohbet sistemine aktarım durumunu izleyin.</p>
        </div>
        <button
          className="secondary-button"
          type="button"
          disabled={isLoading}
          onClick={() => setReloadKey((current) => current + 1)}
        >
          <RefreshCw size={17} /> Yenile
        </button>
      </div>

      <div className="integration-summary" aria-label="Entegrasyon durumu">
        <button
          type="button"
          className={statusFilter === "failed" ? "selected" : ""}
          onClick={() => setStatusFilter("failed")}
        >
          <span>Başarısız</span>
          <strong>{summary.failed}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "pending" ? "selected" : ""}
          onClick={() => setStatusFilter("pending")}
        >
          <span>Kuyrukta</span>
          <strong>{summary.pending}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "processing" ? "selected" : ""}
          onClick={() => setStatusFilter("processing")}
        >
          <span>İşleniyor</span>
          <strong>{summary.processing}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "completed" ? "selected" : ""}
          onClick={() => setStatusFilter("completed")}
        >
          <span>Tamamlandı</span>
          <strong>{summary.completed}</strong>
        </button>
      </div>

      <div className="integration-panel">
        <div className="integration-toolbar">
          <div>
            <h2>Event geçmişi</h2>
            <span>
              Son {data?.items.length ?? 0} / toplam {summary.total} kayıt
            </span>
          </div>
          <div
            className="integration-filters"
            role="tablist"
            aria-label="Event durumu"
          >
            {(
              [
                ["all", "Tümü"],
                ["failed", "Başarısız"],
                ["pending", "Kuyrukta"],
                ["processing", "İşleniyor"],
                ["completed", "Tamamlandı"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={statusFilter === value}
                className={statusFilter === value ? "selected" : ""}
                onClick={() => setStatusFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <div className="integration-error" role="alert">
            {error}
          </div>
        )}
        <div className="table-wrap">
          <table className="integration-table">
            <thead>
              <tr>
                <th>İş emri</th>
                <th>Olay</th>
                <th>Durum</th>
                <th>Deneme</th>
                <th>Zaman</th>
                <th>Son hata</th>
                <th>
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((event) => (
                <tr key={event.id}>
                  <td>
                    <strong className="work-code">
                      {event.workOrder.code}
                    </strong>
                    <span>{event.workOrder.title}</span>
                  </td>
                  <td>{outboxTypeLabels[event.type]}</td>
                  <td>
                    <span
                      className={`status-badge integration-status-${event.status}`}
                    >
                      {outboxStatusLabels[event.status]}
                    </span>
                  </td>
                  <td>{event.attempts}</td>
                  <td>
                    <span>{formatDate(event.createdAt)}</span>
                    {event.status === "failed" && (
                      <small>Sonraki: {formatDate(event.availableAt)}</small>
                    )}
                  </td>
                  <td>
                    <span
                      className="integration-error-message"
                      title={event.lastError ?? ""}
                    >
                      {event.lastError ?? "—"}
                    </span>
                  </td>
                  <td>
                    {event.status === "failed" && (
                      <button
                        className="secondary-button retry-button"
                        type="button"
                        disabled={retryingId === event.id}
                        onClick={() => {
                          void retryEvent(event.id);
                        }}
                      >
                        <RotateCcw size={16} />{" "}
                        {retryingId === event.id
                          ? "Kuyruklanıyor"
                          : "Yeniden dene"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isLoading && !data && (
            <div className="empty-state">
              <RefreshCw className="spin" size={24} />
              <strong>Eventler yükleniyor</strong>
            </div>
          )}
          {!isLoading && data?.items.length === 0 && (
            <div className="empty-state">
              <Workflow size={25} />
              <strong>Bu durumda event bulunmuyor</strong>
              <span>Worker kayıtları burada otomatik güncellenir.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

type ProfileInfo = {
  initials: string;
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  region: string;
};

const roleLabels: Record<string, string> = {
  personnel: "Saha personeli",
  field_manager: "Saha sorumlusu",
  province_manager: "İl sorumlusu",
  region_manager: "Bölge sorumlusu",
  superadmin: "Süperadmin",
};
const personnelStatusLabels: Record<string, string> = {
  available: "Müsait",
  assigned: "Atanmış",
  unavailable: "Müsait değil",
  on_leave: "İzinli",
};
const roleLevels: Record<string, number> = {
  personnel: 0,
  field_manager: 1,
  province_manager: 2,
  region_manager: 3,
  superadmin: 4,
};

function toProfileInfo(user: AuthSession["user"]): ProfileInfo {
  const fallbackName = user.email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR") + part.slice(1))
    .join(" ");
  const fullName =
    user.fullName?.trim() || fallbackName || "RotaTakip kullanıcısı";
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? fullName;
  const lastName = parts.slice(1).join(" ") || "-";
  return {
    initials: parts
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toLocaleUpperCase("tr-TR"),
    fullName,
    firstName,
    lastName,
    email: user.email,
    role: roleLabels[user.role] ?? user.role,
    region:
      [user.region, user.province].filter(Boolean).join(" / ") ||
      "Tüm bölgeler",
  };
}

function ProfileScreen({
  profile,
  onLogout,
}: {
  profile: ProfileInfo;
  onLogout: () => void;
}) {
  return (
    <section className="assignment-page profile-page">
      <div className="page-heading">
        <div>
          <h1>Profilim</h1>
          <p>Hesap bilgilerinizi buradan görüntüleyebilirsiniz.</p>
        </div>
      </div>
      <article className="profile-card">
        <span className="profile-avatar">{profile.initials}</span>
        <div className="profile-card-heading">
          <h2>{profile.fullName}</h2>
          <p>{profile.role}</p>
        </div>
        <dl className="profile-details">
          <div>
            <dt>Ad</dt>
            <dd>{profile.firstName}</dd>
          </div>
          <div>
            <dt>Soyad</dt>
            <dd>{profile.lastName}</dd>
          </div>
          <div>
            <dt>E-posta</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>Rol</dt>
            <dd>{profile.role}</dd>
          </div>
          <div>
            <dt>Sorumlu bölge</dt>
            <dd>{profile.region}</dd>
          </div>
        </dl>
        <button
          className="secondary-button profile-logout"
          type="button"
          onClick={onLogout}
        >
          <LogOut size={17} /> Çıkış yap
        </button>
      </article>
    </section>
  );
}

function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const stored = sessionStorage.getItem("rotatakip:session");
    return stored ? (JSON.parse(stored) as AuthSession) : null;
  });
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | WorkStatus>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [chatWorkOrder, setChatWorkOrder] = useState<WorkOrder | null>(null);
  const [detailWorkOrderId, setDetailWorkOrderId] = useState<string | null>(
    null,
  );
  const [managementResource, setManagementResource] =
    useState<ManagementResource | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState<
    | "overview"
    | "assignment"
    | "active"
    | "personnel"
    | "vehicles"
    | "sites"
    | "archive"
    | "integration"
    | "profile"
  >("overview");
  const detailWorkOrder = useMemo(
    () =>
      workOrders.find((workOrder) => workOrder.id === detailWorkOrderId) ??
      null,
    [detailWorkOrderId, workOrders],
  );

  useEffect(() => {
    if (!session) return;

    const loadWorkOrders = async () => {
      try {
        const response = await fetch(`${API_URL}/work-orders`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) return;
        const result = (await response.json()) as ApiWorkOrder[];
        setWorkOrders(result.map(toUiWorkOrder));
      } catch {
        // Backend geçici olarak kapalıysa mevcut ekran açık kalır.
      }
    };

    void loadWorkOrders();
    const refreshTimer = window.setInterval(() => {
      void loadWorkOrders();
    }, 5000);
    return () => window.clearInterval(refreshTimer);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/sites`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) return;
        setSites((await response.json()) as SiteRecord[]);
      } catch {
        // Saha listesi geçici olarak alınamazsa kayıt alanı boş kalır.
      }
    })();
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const loadVehicles = async () => {
      try {
        const response = await fetch(`${API_URL}/vehicles`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) return;
        const result = (await response.json()) as ApiVehicle[];
        setVehicles(result);
      } catch {
        // Araç listesi geçici olarak alınamazsa atama alanı boş kalır.
      }
    };
    void loadVehicles();
    const refreshTimer = window.setInterval(() => {
      void loadVehicles();
    }, 5000);
    return () => window.clearInterval(refreshTimer);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/personnel`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) return;
        const result = (await response.json()) as ApiPersonnel[];
        setPersonnel(
          result.map((person) => ({
            id: person.id,
            name: person.fullName,
            email: person.email,
            role: person.role,
            region: person.region,
            province: person.province,
            siteId: person.siteId,
            status: person.availabilityStatus,
          })),
        );
      } catch {
        // Personel listesi geçici olarak alınamazsa atama alanı boş kalır.
      }
    })();
  }, [session]);

  const filteredWorkOrders = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("tr-TR");

    return workOrders.filter((workOrder) => {
      const matchesFilter =
        activeFilter === "all" || workOrder.status === activeFilter;
      const matchesSearch =
        query.length === 0 ||
        [
          workOrder.code,
          workOrder.title,
          workOrder.operator,
          workOrder.location,
          workOrder.personnel,
        ].some((value) => value.toLocaleLowerCase("tr-TR").includes(query));

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search, workOrders]);
  const waitingCount = workOrders.filter(
    (workOrder) => workOrder.status === "waiting",
  ).length;
  const activeCount = workOrders.filter(
    (workOrder) =>
      workOrder.status === "active" || workOrder.status === "approval",
  ).length;
  const availablePersonnelCount = personnel.filter(
    (person) => person.status === "available",
  ).length;
  const availableVehicleCount = vehicles.filter(
    (vehicle) => vehicle.status === "available",
  ).length;

  if (!session) return <LoginScreen onLogin={setSession} />;

  const canCreateWorkOrder = [
    "province_manager",
    "region_manager",
    "superadmin",
  ].includes(session.user.role);
  const profile = toProfileInfo(session.user);
  const canCloseWorkOrder = [
    "province_manager",
    "region_manager",
    "superadmin",
  ].includes(session.user.role);
  const canReleaseAnyVehicle = [
    "province_manager",
    "region_manager",
    "superadmin",
  ].includes(session.user.role);
  const canCreatePersonnel = session.user.role === "superadmin";
  const canCreateVehicle = ["region_manager", "superadmin"].includes(
    session.user.role,
  );
  const canCreateSite = session.user.role === "superadmin";
  const canEditDetailWorkOrder = detailWorkOrder
    ? session.user.id === detailWorkOrder.createdBy ||
      (roleLevels[session.user.role] ?? -1) >
        (roleLevels[detailWorkOrder.createdByRole ?? ""] ??
          Number.POSITIVE_INFINITY)
    : false;
  const activePageTitle = {
    overview: "Genel Bakış",
    assignment: "Bekleyen İşler",
    active: "Aktif İşler",
    personnel: "Personel",
    vehicles: "Araçlar",
    sites: "Saha Kayıtları",
    archive: "Arşiv",
    integration: "Entegrasyon",
    profile: "Profilim",
  }[activePage];

  const respondToWorkOrder = async (
    workOrderId: string,
    action: "claim" | "decline",
    vehicleId?: string,
  ) => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/${action}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: action === "claim" ? JSON.stringify({ vehicleId }) : undefined,
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "İş emri güncellenemedi.")
            : "İş emri güncellenemedi.",
        );
      setWorkOrders((current) =>
        action === "decline"
          ? current.filter((workOrder) => workOrder.id !== workOrderId)
          : current.map((workOrder) =>
              workOrder.id === workOrderId ? toUiWorkOrder(result) : workOrder,
            ),
      );
    } catch (responseError) {
      window.alert(
        responseError instanceof Error
          ? responseError.message
          : "İş emri güncellenemedi.",
      );
    }
  };

  const updateWorkOrderProgress = async (
    workOrderId: string,
    status: string,
  ) => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ status }),
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "İş süreci güncellenemedi.")
            : "İş süreci güncellenemedi.",
        );
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId ? toUiWorkOrder(result) : workOrder,
        ),
      );
    } catch (progressError) {
      window.alert(
        progressError instanceof Error
          ? progressError.message
          : "İş süreci güncellenemedi.",
      );
    }
  };

  const respondToReapproval = async (
    workOrderId: string,
    approved: boolean,
  ) => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/reapproval/respond`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ approved }),
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "Değişiklik yanıtı kaydedilemedi.")
            : "Değişiklik yanıtı kaydedilemedi.",
        );
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId ? toUiWorkOrder(result) : workOrder,
        ),
      );
    } catch (responseError) {
      window.alert(
        responseError instanceof Error
          ? responseError.message
          : "Değişiklik yanıtı kaydedilemedi.",
      );
    }
  };

  const releaseVehicle = async (vehicleId: string) => {
    try {
      const response = await fetch(`${API_URL}/vehicles/${vehicleId}/release`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const result = (await response.json()) as
        ApiVehicle | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "Araç bırakılamadı.")
            : "Araç bırakılamadı.",
        );
      setVehicles((current) =>
        current.map((vehicle) => (vehicle.id === vehicleId ? result : vehicle)),
      );
    } catch (releaseError) {
      window.alert(
        releaseError instanceof Error
          ? releaseError.message
          : "Araç bırakılamadı.",
      );
    }
  };

  const handleCreateWorkOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const operator = String(form.get("operator"));
    const operatorCode: Record<string, string> = {
      "Turkcell Mobil": "turkcell_mobile",
      "Vodafone Mobil": "vodafone_mobile",
      "Turkcell Sabit": "turkcell_fixed",
      "Vodafone Sabit": "vodafone_fixed",
    };

    const workType: Record<string, string> = {
      "Arıza müdahalesi": "fault_response",
      "Yakıt takviyesi": "fuel_supply",
      "Periyodik bakım": "periodic_maintenance",
      "Saha kontrolü": "site_inspection",
    };
    const site = sites.find(
      (candidate) => candidate.id === String(form.get("siteId")),
    );
    if (!site) {
      window.alert("Geçerli bir saha seçin.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/work-orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          code: `${site.code}-${Date.now().toString().slice(-6)}`,
          title: String(form.get("title")),
          description: String(form.get("description")),
          operator: operatorCode[operator],
          workType: workType[String(form.get("jobType"))],
          region: site.region,
          province: site.province,
          siteId: site.id,
          mapPinCode: site.mapPinCode,
          address: site.address,
          latitude: site.latitude,
          longitude: site.longitude,
          requiredPersonnelCount: Number(form.get("personnelCount")),
          vehicleRequired: form.get("vehicleRequired") === "on",
          createdBy: session.user.id,
        }),
      });
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ?? "İş emri oluşturulamadı.")
            : "İş emri oluşturulamadı.",
        );
      setWorkOrders((current) => [toUiWorkOrder(result), ...current]);
      setIsModalOpen(false);
      setSelectedSiteId("");
    } catch (createError) {
      window.alert(
        createError instanceof Error
          ? createError.message
          : "İş emri oluşturulamadı.",
      );
    }
  };

  const handleCreatedResource = (
    resource: ManagementResource,
    value: ApiPersonnel | ApiVehicle | SiteRecord,
  ) => {
    if (resource === "personnel") {
      const person = value as ApiPersonnel;
      setPersonnel((current) =>
        [
          ...current,
          {
            id: person.id,
            name: person.fullName,
            email: person.email,
            role: person.role,
            region: person.region,
            province: person.province,
            siteId: person.siteId,
            status: person.availabilityStatus,
          },
        ].sort((left, right) => left.name.localeCompare(right.name, "tr")),
      );
    }
    if (resource === "vehicle") {
      setVehicles((current) =>
        [...current, value as ApiVehicle].sort((left, right) =>
          left.plate.localeCompare(right.plate, "tr"),
        ),
      );
    }
    if (resource === "site") {
      setSites((current) =>
        [...current, value as SiteRecord].sort((left, right) =>
          left.name.localeCompare(right.name, "tr"),
        ),
      );
    }
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${isSidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-logo-frame">
            <img
              className="brand-logo"
              src="/rota-takip-logo.png"
              alt="RotaTakip"
            />
          </span>
          <strong className="brand-title">ROTA TAKİP</strong>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label="Menüyü kapat"
            title="Menüyü kapat"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav className="primary-nav" aria-label="Ana menü">
          <span className="nav-heading">OPERASYON</span>
          {navItems.map(({ label, icon: Icon, active, badge }, index) => {
            const displayedBadge =
              index === 1
                ? String(waitingCount)
                : index === 2
                  ? String(activeCount)
                  : badge;
            return (
              <button
                key={label}
                type="button"
                className={`nav-item ${(index === 1 ? activePage === "assignment" : index === 2 ? activePage === "active" : index === 3 ? activePage === "personnel" : index === 4 ? activePage === "vehicles" : activePage === "overview" && active) ? "active" : ""}`}
                onClick={() => {
                  if (index === 1) setActivePage("assignment");
                  if (index === 2) setActivePage("active");
                  if (index === 3) setActivePage("personnel");
                  if (index === 4) setActivePage("vehicles");
                  if (index === 0) setActivePage("overview");
                  setIsSidebarOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{label}</span>
                {displayedBadge && (
                  <span className="nav-badge">{displayedBadge}</span>
                )}
              </button>
            );
          })}
          <span className="nav-heading management-heading">YÖNETİM</span>
          <button
            className={`nav-item ${activePage === "sites" ? "active" : ""}`}
            type="button"
            onClick={() => {
              setActivePage("sites");
              setIsSidebarOpen(false);
            }}
          >
            <Building2 size={19} />
            <span>Saha Kayıtları</span>
          </button>
          <button
            className={`nav-item ${activePage === "archive" ? "active" : ""}`}
            type="button"
            onClick={() => {
              setActivePage("archive");
              setIsSidebarOpen(false);
            }}
          >
            <ClipboardCheck size={19} />
            <span>Arşiv</span>
          </button>
          {session.user.role === "superadmin" && (
            <button
              className={`nav-item ${activePage === "integration" ? "active" : ""}`}
              type="button"
              onClick={() => {
                setActivePage("integration");
                setIsSidebarOpen(false);
              }}
            >
              <Workflow size={19} />
              <span>Entegrasyon</span>
            </button>
          )}
        </nav>

        <button
          className={`sidebar-user ${activePage === "profile" ? "active" : ""}`}
          type="button"
          onClick={() => {
            setActivePage("profile");
            setIsSidebarOpen(false);
          }}
        >
          <span className="avatar">{profile.initials}</span>
          <div>
            <strong>{profile.fullName}</strong>
            <span>{profile.role}</span>
          </div>
          <ChevronDown size={16} />
        </button>
      </aside>

      {isSidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-label="Menüyü aç"
              title="Menüyü aç"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu size={21} />
            </button>
            <div>
              <span>RotaTakip</span>
              <strong>{activePageTitle}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="global-search">
              <Search size={18} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="İş kodu, saha veya personel ara"
                aria-label="İşlerde ara"
              />
            </div>
          </div>
        </header>

        {activePage === "assignment" && (
          <PendingOrdersScreen
            workOrders={workOrders}
            vehicles={vehicles}
            canRespond={session.user.role === "personnel"}
            canCancel={canCloseWorkOrder}
            currentPersonnelId={session.user.personnelId}
            onAccept={(workOrderId, vehicleId) => {
              void respondToWorkOrder(workOrderId, "claim", vehicleId);
            }}
            onDecline={(workOrderId) => {
              void respondToWorkOrder(workOrderId, "decline");
            }}
            onCancel={(workOrderId) => {
              if (
                window.confirm(
                  "Bu iş emrini iptal etmek istediğinize emin misiniz?",
                )
              )
                void updateWorkOrderProgress(workOrderId, "cancelled");
            }}
          />
        )}
        {activePage === "active" && (
          <ActiveOrdersScreen
            workOrders={workOrders}
            canUpdate={session.user.role === "personnel"}
            canClose={canCloseWorkOrder}
            onUpdate={(workOrderId, status) => {
              void updateWorkOrderProgress(workOrderId, status);
            }}
            onReapproval={(workOrderId, approved) => {
              void respondToReapproval(workOrderId, approved);
            }}
            onOpenChat={setChatWorkOrder}
          />
        )}
        {activePage === "archive" && (
          <ArchiveScreen
            workOrders={workOrders}
            onOpenChat={setChatWorkOrder}
          />
        )}
        {activePage === "personnel" && (
          <PersonnelScreen
            personnel={personnel}
            onCreate={
              canCreatePersonnel
                ? () => setManagementResource("personnel")
                : undefined
            }
          />
        )}
        {activePage === "vehicles" && (
          <VehiclesScreen
            vehicles={vehicles}
            canRelease={canReleaseAnyVehicle}
            currentPersonnelId={session.user.personnelId}
            onRelease={(vehicleId) => {
              void releaseVehicle(vehicleId);
            }}
            onCreate={
              canCreateVehicle
                ? () => setManagementResource("vehicle")
                : undefined
            }
          />
        )}
        {activePage === "sites" && (
          <SitesScreen
            sites={sites}
            onCreate={
              canCreateSite ? () => setManagementResource("site") : undefined
            }
          />
        )}
        {activePage === "integration" && (
          <IntegrationScreen accessToken={session.accessToken} />
        )}
        {activePage === "profile" && (
          <ProfileScreen
            profile={profile}
            onLogout={() => {
              sessionStorage.removeItem("rotatakip:session");
              setSession(null);
            }}
          />
        )}
        <div
          className={`content-area ${activePage === "overview" ? "" : "overview-hidden"}`}
        >
          <section className="page-heading">
            <div>
              <h1>Operasyon özeti</h1>
              <p>
                {new Intl.DateTimeFormat("tr-TR", { dateStyle: "full" }).format(
                  new Date(),
                )}
              </p>
            </div>
            {canCreateWorkOrder && (
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setSelectedSiteId("");
                  setIsModalOpen(true);
                }}
              >
                <Plus size={18} />
                Yeni iş emri
              </button>
            )}
          </section>

          <section className="metric-grid" aria-label="Operasyon metrikleri">
            <button
              className="metric-card metric-card-action"
              type="button"
              onClick={() => setActivePage("assignment")}
            >
              <span className="metric-icon waiting-icon">
                <Clock3 size={20} />
              </span>
              <div>
                <span>Bekleyen işler</span>
                <strong>{waitingCount}</strong>
                <small>
                  {waitingCount === 0 ? "Kayıt bulunmuyor" : "Onay bekliyor"}
                </small>
              </div>
            </button>
            <button
              className="metric-card metric-card-action"
              type="button"
              onClick={() => setActivePage("active")}
            >
              <span className="metric-icon active-icon">
                <BriefcaseBusiness size={20} />
              </span>
              <div>
                <span>Aktif işler</span>
                <strong>{activeCount}</strong>
                <small>
                  {activeCount === 0
                    ? "Kayıt bulunmuyor"
                    : "Sahada işlem görüyor"}
                </small>
              </div>
            </button>
            <button
              className="metric-card metric-card-action"
              type="button"
              onClick={() => setActivePage("personnel")}
            >
              <span className="metric-icon personnel-icon">
                <Users size={20} />
              </span>
              <div>
                <span>Müsait personel</span>
                <strong>{availablePersonnelCount}</strong>
                <small>
                  {availablePersonnelCount === 0
                    ? "Kayıt bulunmuyor"
                    : "Şu anda uygun"}
                </small>
              </div>
            </button>
            <button
              className="metric-card metric-card-action"
              type="button"
              onClick={() => setActivePage("vehicles")}
            >
              <span className="metric-icon vehicle-icon">
                <CarFront size={20} />
              </span>
              <div>
                <span>Boştaki araçlar</span>
                <strong>{availableVehicleCount}</strong>
                <small>
                  {availableVehicleCount === 0
                    ? "Kayıt bulunmuyor"
                    : "Atamaya hazır"}
                </small>
              </div>
            </button>
          </section>

          <section className="workspace-grid">
            <div className="work-panel">
              <div className="panel-header">
                <div>
                  <h2>İş emirleri</h2>
                  <span>{filteredWorkOrders.length} kayıt gösteriliyor</span>
                </div>
              </div>

              <div
                className="status-tabs"
                role="tablist"
                aria-label="İş durumu"
              >
                {(
                  [
                    ["all", "Tümü"],
                    ["waiting", "Bekleyen"],
                    ["active", "Aktif"],
                    ["approval", "Onay bekleyen"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === value}
                    className={activeFilter === value ? "selected" : ""}
                    onClick={() => setActiveFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>İş emri</th>
                      <th>Konum</th>
                      <th>Durum</th>
                      <th>Personel</th>
                      <th>Oluşturma</th>
                      <th>
                        <span className="sr-only">İşlemler</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkOrders.map((workOrder) => (
                      <tr key={workOrder.id}>
                        <td>
                          <strong className="work-code">
                            {workOrder.code}
                          </strong>
                          <span>{workOrder.title}</span>
                          <small>{workOrder.operator}</small>
                        </td>
                        <td>
                          <span className="location-cell">
                            <MapPin size={15} />
                            {workOrder.location}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-badge status-${workOrder.status}`}
                          >
                            {statusLabels[workOrder.status]}
                          </span>
                        </td>
                        <td>{workOrder.personnel}</td>
                        <td>{workOrder.createdAt}</td>
                        <td>
                          <button
                            className="icon-button row-action"
                            type="button"
                            aria-label={`${workOrder.code} detayını aç`}
                            title="İş detayını aç"
                            onClick={() => setDetailWorkOrderId(workOrder.id)}
                          >
                            <MoreHorizontal size={20} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredWorkOrders.length === 0 && (
                  <div className="empty-state">
                    <Search size={24} />
                    <strong>Eşleşen iş emri bulunamadı</strong>
                    <span>Arama metnini veya durum filtresini değiştirin.</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      {chatWorkOrder && (
        <WorkOrderChatDialog
          workOrder={chatWorkOrder}
          accessToken={session.accessToken}
          onClose={() => setChatWorkOrder(null)}
        />
      )}

      {detailWorkOrder && (
        <WorkOrderDetailDialog
          workOrder={detailWorkOrder}
          sites={sites}
          accessToken={session.accessToken}
          canEdit={canEditDetailWorkOrder}
          onClose={() => setDetailWorkOrderId(null)}
          onOpenChat={() => {
            setChatWorkOrder(detailWorkOrder);
            setDetailWorkOrderId(null);
          }}
          onSaved={(updated) =>
            setWorkOrders((current) =>
              current.map((workOrder) =>
                workOrder.id === updated.id
                  ? toUiWorkOrder(updated)
                  : workOrder,
              ),
            )
          }
        />
      )}

      {managementResource && (
        <ManagementResourceDialog
          resource={managementResource}
          sites={sites}
          accessToken={session.accessToken}
          onClose={() => setManagementResource(null)}
          onCreated={handleCreatedResource}
        />
      )}

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-work-title"
          >
            <div className="modal-header">
              <div>
                <span>İŞ EMRİ</span>
                <h2 id="new-work-title">Yeni iş oluştur</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Pencereyi kapat"
                title="Kapat"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateWorkOrder}>
              <label className="field full-field">
                <span>İş başlığı</span>
                <input
                  name="title"
                  required
                  placeholder="Örn. Jeneratör yakıt takviyesi"
                />
              </label>
              <label className="field full-field">
                <span>Açıklama</span>
                <textarea
                  name="description"
                  rows={3}
                  required
                  placeholder="Sahada yapılacak işlemi ve önemli notları yazın"
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Operatör</span>
                  <select
                    name="operator"
                    defaultValue="Turkcell Mobil"
                    required
                  >
                    <option>Turkcell Mobil</option>
                    <option>Vodafone Mobil</option>
                    <option>Turkcell Sabit</option>
                    <option>Vodafone Sabit</option>
                  </select>
                </label>
                <label className="field">
                  <span>İş tipi</span>
                  <select
                    name="jobType"
                    defaultValue="Arıza müdahalesi"
                    required
                  >
                    <option>Arıza müdahalesi</option>
                    <option>Yakıt takviyesi</option>
                    <option>Periyodik bakım</option>
                    <option>Saha kontrolü</option>
                  </select>
                </label>
                <label className="field">
                  <span>Saha</span>
                  <select
                    name="siteId"
                    value={selectedSiteId}
                    onChange={(event) => setSelectedSiteId(event.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Saha seçin
                    </option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.code} — {site.name} — {site.province}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Gerekli personel</span>
                  <input
                    name="personnelCount"
                    type="number"
                    min="1"
                    max="20"
                    defaultValue="1"
                    required
                  />
                </label>
              </div>
              {selectedSiteId && (
                <div className="assigned-vehicle">
                  <span>
                    <MapPin size={17} /> Seçili saha
                  </span>
                  <strong>
                    {sites.find((site) => site.id === selectedSiteId)?.name}
                  </strong>
                  <small>
                    {sites.find((site) => site.id === selectedSiteId)?.address}
                  </small>
                </div>
              )}
              <label className="field vehicle-required-field">
                <span>Araç gereksinimi</span>
                <span className="checkbox-line">
                  <input name="vehicleRequired" type="checkbox" /> Bu iş için
                  araç zorunlu
                </span>
              </label>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                >
                  Vazgeç
                </button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={!selectedSiteId}
                >
                  <Plus size={18} />
                  İş emrini oluştur
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
