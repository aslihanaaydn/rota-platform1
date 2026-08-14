import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  Eye,
  EyeOff,
  LockKeyhole,
  Languages,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  Upload,
  Users,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import { FieldOperationsPanel } from "./field-operations-panel";
import "./App.css";
import type { UiText } from "./ui-preferences";
import { useUiPreferences } from "./use-ui-preferences";
import {
  getEligibleClaimVehicles,
  getInitialClaimVehicleId,
} from "./claim-selection";
import { canAssignPersonnelToCandidatePool } from "./assignment-eligibility";
import { canEditWorkOrder, getRolePermissions } from "./permissions";
import {
  getPersonnelJobsView,
  matchesWorkOrderSearch,
} from "./work-order-display";
import {
  formatDuration,
  getTotalFieldSeconds,
  getTravelSeconds,
} from "./work-duration-summary";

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
const OFFLINE_WORK_QUEUE_KEY = "rotatakip:offline-work-queue";

type RotaChatWorkDraft = {
  sourceMessageId: string;
  sourceUrl: string;
  title: string;
  description: string;
};

const readRotaChatWorkDraft = (): RotaChatWorkDraft | null => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("draft") !== "rotachat-message") return null;
  return {
    sourceMessageId: params.get("sourceMessageId") ?? "",
    sourceUrl: params.get("sourceUrl") ?? "",
    title: params.get("title") ?? "",
    description: params.get("description") ?? "",
  };
};

const clearRotaChatWorkDraftUrl = () => {
  if (!window.location.search) return;
  window.history.replaceState({}, "", window.location.pathname);
};

function PreferenceControls({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, theme, setTheme, text } = useUiPreferences();
  const nextTheme = theme === "light" ? "dark" : "light";

  return (
    <div className={`preference-controls${compact ? " compact" : ""}`}>
      <div
        className="language-switch"
        role="group"
        aria-label={text("Arayüz dili", "Interface language")}
      >
        <Languages size={compact ? 15 : 17} aria-hidden="true" />
        {(["tr", "en"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={language === value ? "selected" : ""}
            aria-pressed={language === value}
            onClick={() => setLanguage(value)}
          >
            {value.toUpperCase()}
          </button>
        ))}
      </div>
      <button
        className="theme-toggle"
        type="button"
        aria-label={
          nextTheme === "dark"
            ? text("Koyu temaya geç", "Switch to dark theme")
            : text("Açık temaya geç", "Switch to light theme")
        }
        title={
          nextTheme === "dark"
            ? text("Koyu tema", "Dark theme")
            : text("Açık tema", "Light theme")
        }
        onClick={() => setTheme(nextTheme)}
      >
        {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
      </button>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (session: AuthSession) => void }) {
  const { text } = useUiPreferences();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
            ? (result.message ??
                text("Giriş yapılamadı.", "Could not sign in."))
            : text("Giriş yapılamadı.", "Could not sign in."),
        );
      sessionStorage.setItem("rotatakip:session", JSON.stringify(result));
      onLogin(result);
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : text("Giriş yapılamadı.", "Could not sign in."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <main className="login-page">
      <div className="login-preferences">
        <PreferenceControls compact />
      </div>
      <section className="login-hero">
        <div className="login-brand">
          <img src="/rota-takip-logo.png" alt="RotaTakip" />
        </div>
        <p>
          {text(
            "Saha operasyonlarını güvenle planla, takip et ve yönet.",
            "Plan, track and manage field operations with confidence.",
          )}
        </p>
        <span className="login-hero-note">
          {text(
            "İş emirleri · ekipler · araçlar · sahalar",
            "Work orders · teams · vehicles · sites",
          )}
        </span>
      </section>
      <section className="login-card-wrap">
        <form className="login-card" onSubmit={handleSubmit}>
          <div>
            <span className="eyebrow">ROTA TAKİP</span>
            <h1>{text("Hoş geldin", "Welcome")}</h1>
            <p>
              {text(
                "Operasyon paneline erişmek için giriş yap.",
                "Sign in to access the operations dashboard.",
              )}
            </p>
          </div>
          <label className="field">
            <span>{text("E-posta", "Email")}</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>{text("Parola", "Password")}</span>
            <span className="password-input">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={
                  showPassword
                    ? text("Parolayı gizle", "Hide password")
                    : text("Parolayı göster", "Show password")
                }
                title={
                  showPassword
                    ? text("Parolayı gizle", "Hide password")
                    : text("Parolayı göster", "Show password")
                }
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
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
            {isSubmitting
              ? text("Giriş yapılıyor…", "Signing in…")
              : text("Giriş yap", "Sign in")}
          </button>
        </form>
      </section>
    </main>
  );
}

type WorkStatus =
  "waiting" | "staffing" | "active" | "approval" | "completed" | "cancelled";

type SlaStatus =
  | "unscheduled"
  | "on_track"
  | "approaching"
  | "overdue"
  | "breached"
  | "met"
  | "cancelled";

type SlaFilter = "all" | "attention" | "approaching" | "overdue" | "breached";
type WorkPriority = "low" | "medium" | "high" | "critical";

type WorkOrder = {
  id: string;
  code: string;
  title: string;
  description: string;
  operator: string;
  operatorCode: string;
  workType: string;
  workTypeCode: string;
  location: string;
  status: WorkStatus;
  priority: WorkPriority;
  personnel: string;
  createdAt: string;
  createdAtIso: string;
  updatedAt: string;
  region?: TurkeyRegion;
  province: string;
  siteId: string;
  mapPinCode: string;
  latitude: number;
  longitude: number;
  requiredPersonnelCount: number;
  activePersonnelIds: string[];
  assignedPersonnelCount: number;
  staffingComplete: boolean;
  hasActiveVehicle: boolean;
  activeVehicleIds: string[];
  eligibleVehicleIds: string[];
  candidates: Array<{
    personnelId: string;
    personnelName?: string;
    status: "pending" | "accepted" | "declined" | "expired" | "cancelled";
    createdAt: string;
    respondedAt?: string;
  }>;
  assignments: Array<{
    personnelId: string;
    personnelName?: string;
    progressStatus: string;
    progressUpdatedAt: string;
    claimedAt: string;
    enRouteAt?: string;
    onSiteAt?: string;
    completionReportedAt?: string;
    billableSeconds?: number;
    releasedAt?: string;
  }>;
  createdBy: string;
  createdByRole?: string;
  apiStatus?: string;
  enRouteAt?: string;
  onSiteAt?: string;
  completionReportedAt?: string;
  billableSeconds?: number;
  vehicleRequired: boolean;
  requiresReapproval: boolean;
  auditTrail: WorkOrderAuditEntry[];
  checklistItems: WorkOrderChecklistItem[];
  qualificationRequirements: WorkOrderQualification[];
  materials: WorkOrderMaterial[];
  artifacts: WorkOrderArtifact[];
  handovers: WorkOrderHandover[];
  dependencyIds: string[];
  blockedByDependency: boolean;
  safetyApprovedAt?: string;
  customerApprovalName?: string;
  customerApprovalAt?: string;
  customerApprovalRequired?: boolean;
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
  escalationLevel?: string;
  escalationReason?: string;
  escalatedAt?: string;
  plannedStartAt?: string;
  targetCompletionAt?: string;
  slaStatus: SlaStatus;
  minutesUntilDeadline?: number;
};

type WorkOrderChecklistItem = {
  id: string;
  title: string;
  description?: string;
  position: number;
  required: boolean;
  evidenceRequired: boolean;
  stage?: "operational" | "pre_start_safety" | "completion";
  evidenceNote?: string;
  evidenceFileName?: string;
  evidenceMimeType?: string;
  evidenceFileSize?: number;
  evidenceUploadedAt?: string;
  completedAt?: string;
  completedById?: string;
  completedByName?: string;
};

type WorkOrderQualification = {
  code: string;
  title: string;
  scope?: "every_member" | "at_least_one";
};
type WorkOrderMaterial = {
  id: string;
  name: string;
  unit: string;
  plannedAmount: number;
  usedAmount: number;
  shortageNote?: string;
};
type WorkOrderArtifact = {
  id: string;
  kind:
    | "document"
    | "completion_report"
    | "damage_photo"
    | "customer_signature"
    | "customer_approval_photo";
  title: string;
  note?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedById?: string;
  uploadedByName?: string;
  createdAt: string;
};

const artifactKindLabels: Record<
  WorkOrderArtifact["kind"],
  readonly [string, string]
> = {
  document: ["Teknik doküman", "Technical document"],
  completion_report: ["İş bitimi dosyası", "Completion file"],
  damage_photo: ["Hasar fotoğrafı", "Damage photo"],
  customer_signature: ["Müşteri imzası", "Customer signature"],
  customer_approval_photo: ["Teslim fotoğrafı", "Delivery photo"],
};

const getArtifactKindLabel = (
  kind: WorkOrderArtifact["kind"],
  text: UiText,
) => {
  const label = artifactKindLabels[kind];
  return text(label[0], label[1]);
};

const formatArtifactSize = (size: number) =>
  size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.ceil(size / 1024))} KB`;
type WorkOrderHandover = {
  id: string;
  fromPersonnelId: string;
  fromPersonnelName: string;
  toPersonnelId: string;
  toPersonnelName: string;
  reason: string;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  createdAt: string;
  resolvedAt?: string;
};

type DraftChecklistItem = {
  id: string;
  title: string;
  description: string;
  required: boolean;
  evidenceRequired: boolean;
  stage: "operational" | "pre_start_safety" | "completion";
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
  priority: WorkPriority;
  enRouteAt?: string;
  onSiteAt?: string;
  completionReportedAt?: string;
  billableSeconds?: number;
  createdBy: string;
  createdByRole?: string;
  currentPersonnelId?: string;
  activePersonnelIds?: string[];
  assignedPersonnelCount?: number;
  staffingComplete?: boolean;
  hasActiveVehicle?: boolean;
  activeVehicleIds?: string[];
  eligibleVehicleIds?: string[];
  candidates?: Array<{
    personnelId: string;
    personnelName?: string;
    status: "pending" | "accepted" | "declined" | "expired" | "cancelled";
    createdAt: string;
    respondedAt?: string;
  }>;
  assignments?: Array<{
    personnelId: string;
    personnelName?: string;
    progressStatus: string;
    progressUpdatedAt: string;
    claimedAt: string;
    enRouteAt?: string;
    onSiteAt?: string;
    completionReportedAt?: string;
    billableSeconds?: number;
    releasedAt?: string;
  }>;
  vehicleRequired: boolean;
  requiresReapproval: boolean;
  auditTrail?: WorkOrderAuditEntry[];
  checklistItems?: WorkOrderChecklistItem[];
  qualificationRequirements?: WorkOrderQualification[];
  materials?: WorkOrderMaterial[];
  artifacts?: WorkOrderArtifact[];
  handovers?: WorkOrderHandover[];
  dependencyIds?: string[];
  blockedByDependency?: boolean;
  safetyApprovedAt?: string;
  customerApprovalName?: string;
  customerApprovalAt?: string;
  customerApprovalRequired?: boolean;
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
  escalationLevel?: string;
  escalationReason?: string;
  escalatedAt?: string;
  plannedStartAt?: string;
  targetCompletionAt?: string;
  slaStatus: SlaStatus;
  minutesUntilDeadline?: number;
  createdAt: string;
  updatedAt: string;
};

type ChatEmbedResponse = {
  url: string;
  expiresAt: string;
};

type WorkOrderTemplate = {
  id: string;
  name: string;
  description?: string;
  config: Record<string, unknown>;
};

const apiStatusToUiStatus: Record<string, WorkStatus> = {
  pending: "waiting",
  staffing: "staffing",
  accepted: "active",
  en_route: "active",
  on_site: "active",
  paused: "waiting",
  completed_pending_approval: "approval",
  completed: "completed",
  cancelled: "cancelled",
};

const workOrderStatusLabels: Record<string, readonly [string, string]> = {
  pending: ["Bekliyor", "Pending"],
  staffing: ["Personel bekleniyor", "Waiting for personnel"],
  accepted: ["İş alındı", "Accepted"],
  en_route: ["Yolda", "En route"],
  on_site: ["Sahada", "On site"],
  paused: ["Ara verildi", "Paused"],
  completed_pending_approval: [
    "Tamamlama onayı bekliyor",
    "Completion approval pending",
  ],
  completed: ["Tamamlandı", "Completed"],
  cancelled: ["İptal edildi", "Cancelled"],
};

const getLocalizedWorkOrderStatus = (
  status: string | undefined,
  text: UiText,
) => {
  const label = workOrderStatusLabels[status ?? "pending"];
  return label
    ? text(label[0], label[1])
    : status || text("Bekliyor", "Pending");
};

const operatorLabels: Record<string, string> = {
  turkcell_mobile: "Turkcell Mobil",
  vodafone_mobile: "Vodafone Mobil",
  turkcell_fixed: "Turkcell Sabit",
  vodafone_fixed: "Vodafone Sabit",
};

const workTypeLabels: Record<string, readonly [string, string]> = {
  fault_response: ["Arıza müdahalesi", "Fault response"],
  fuel_supply: ["Yakıt takviyesi", "Fuel supply"],
  periodic_maintenance: ["Periyodik bakım", "Periodic maintenance"],
  site_inspection: ["Saha kontrolü", "Site inspection"],
};

const slaStatusLabels: Record<SlaStatus, readonly [string, string]> = {
  unscheduled: ["Planlanmadı", "Unscheduled"],
  on_track: ["Plan dahilinde", "On track"],
  approaching: ["Hedef yaklaşıyor", "Deadline approaching"],
  overdue: ["Başlangıç gecikti", "Start overdue"],
  breached: ["SLA ihlali", "SLA breached"],
  met: ["SLA karşılandı", "SLA met"],
  cancelled: ["İptal edildi", "Cancelled"],
};
const priorityLabels: Record<WorkPriority, readonly [string, string]> = {
  low: ["Düşük", "Low"],
  medium: ["Orta", "Medium"],
  high: ["Yüksek", "High"],
  critical: ["Kritik", "Critical"],
};

const toDateTimeLocalValue = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

function toUiWorkOrder(
  workOrder: ApiWorkOrder,
  text: UiText,
  formatDate: (value: string | number | Date) => string,
): WorkOrder {
  const activeAssignments = (workOrder.assignments ?? []).filter(
    (assignment) => !assignment.releasedAt,
  );
  const activePersonnelIds =
    workOrder.activePersonnelIds ??
    activeAssignments.map((assignment) => assignment.personnelId);
  const personnelNames = activeAssignments
    .map((assignment) => assignment.personnelName)
    .filter((name): name is string => Boolean(name));
  return {
    id: workOrder.id,
    code: workOrder.code,
    title: workOrder.title,
    description: workOrder.description,
    operator: operatorLabels[workOrder.operator] ?? workOrder.operator,
    operatorCode: workOrder.operator,
    workType: localizedLabel(workTypeLabels, workOrder.workType, text),
    workTypeCode: workOrder.workType,
    location: workOrder.address || workOrder.province,
    status: apiStatusToUiStatus[workOrder.status] ?? "waiting",
    priority: workOrder.priority ?? "medium",
    personnel:
      (personnelNames.length ? personnelNames.join(", ") : undefined) ??
      (workOrder.status === "pending"
        ? text("Atama bekliyor", "Awaiting assignment")
        : text("Personel ataması yapılmadı", "No personnel assigned")),
    createdAt: formatDate(workOrder.createdAt),
    createdAtIso: workOrder.createdAt,
    updatedAt: formatDate(workOrder.updatedAt),
    region: turkeyRegions.includes(workOrder.region as TurkeyRegion)
      ? (workOrder.region as TurkeyRegion)
      : undefined,
    province: workOrder.province,
    siteId: workOrder.siteId,
    mapPinCode: workOrder.mapPinCode,
    latitude: workOrder.latitude,
    longitude: workOrder.longitude,
    requiredPersonnelCount: workOrder.requiredPersonnelCount,
    activePersonnelIds,
    assignedPersonnelCount:
      workOrder.assignedPersonnelCount ?? activePersonnelIds.length,
    staffingComplete:
      workOrder.staffingComplete ??
      activePersonnelIds.length >= workOrder.requiredPersonnelCount,
    hasActiveVehicle: workOrder.hasActiveVehicle ?? false,
    activeVehicleIds: workOrder.activeVehicleIds ?? [],
    eligibleVehicleIds: workOrder.eligibleVehicleIds ?? [],
    candidates: workOrder.candidates ?? [],
    assignments: workOrder.assignments ?? [],
    createdBy: workOrder.createdBy,
    createdByRole: workOrder.createdByRole,
    apiStatus: workOrder.status,
    enRouteAt: workOrder.enRouteAt,
    onSiteAt: workOrder.onSiteAt,
    completionReportedAt: workOrder.completionReportedAt,
    billableSeconds: workOrder.billableSeconds,
    vehicleRequired: workOrder.vehicleRequired,
    requiresReapproval: workOrder.requiresReapproval,
    auditTrail: workOrder.auditTrail ?? [],
    checklistItems: workOrder.checklistItems ?? [],
    qualificationRequirements: workOrder.qualificationRequirements ?? [],
    materials: workOrder.materials ?? [],
    artifacts: workOrder.artifacts ?? [],
    handovers: workOrder.handovers ?? [],
    dependencyIds: workOrder.dependencyIds ?? [],
    blockedByDependency: workOrder.blockedByDependency ?? false,
    safetyApprovedAt: workOrder.safetyApprovedAt,
    customerApprovalName: workOrder.customerApprovalName,
    customerApprovalAt: workOrder.customerApprovalAt,
    customerApprovalRequired: workOrder.customerApprovalRequired ?? false,
    delayCategory: workOrder.delayCategory,
    delayReason: workOrder.delayReason,
    postponedUntil: workOrder.postponedUntil,
    escalationLevel: workOrder.escalationLevel,
    escalationReason: workOrder.escalationReason,
    escalatedAt: workOrder.escalatedAt,
    plannedStartAt: workOrder.plannedStartAt,
    targetCompletionAt: workOrder.targetCompletionAt,
    slaStatus: workOrder.slaStatus,
    minutesUntilDeadline: workOrder.minutesUntilDeadline,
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
  const { text } = useUiPreferences();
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
              text(
                "Sohbet grubu hazırlanıyor. Birkaç saniye sonra yeniden deneyin.",
                "The chat group is being prepared. Try again in a few seconds.",
              ),
            );
          if (response.status === 403)
            throw new Error(
              text(
                "Bu işin sohbetini görüntüleme yetkiniz bulunmuyor.",
                "You do not have permission to view this work chat.",
              ),
            );
          throw new Error(
            message ||
              text("İş sohbeti yüklenemedi.", "Work chat could not be loaded."),
          );
        }

        setEmbedUrl(result.url);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : text("İş sohbeti yüklenemedi.", "Work chat could not be loaded."),
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadEmbed();
    return () => controller.abort();
  }, [accessToken, reloadKey, text, workOrder.id]);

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
              <LockKeyhole size={15} /> {text("Salt okunur", "Read only")}
            </span>
            <button
              className="icon-button"
              type="button"
              aria-label={text(
                "Sohbet bağlantısını yenile",
                "Refresh chat connection",
              )}
              title={text("Sohbeti yenile", "Refresh chat")}
              disabled={isLoading}
              onClick={() => setReloadKey((current) => current + 1)}
            >
              <RefreshCw size={18} />
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label={text("Pencereyi kapat", "Close dialog")}
              title={text("Kapat", "Close")}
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
              <strong>
                {text("İş sohbeti açılıyor", "Opening work chat")}
              </strong>
              <span>
                {text(
                  "Güvenli bağlantı hazırlanıyor.",
                  "Preparing a secure connection.",
                )}
              </span>
            </div>
          )}
          {!isLoading && error && (
            <div className="chat-dialog-state chat-dialog-error" role="alert">
              <XCircle size={30} />
              <strong>
                {text("Sohbet açılamadı", "Chat could not be opened")}
              </strong>
              <span>{error}</span>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
              >
                <RefreshCw size={17} /> {text("Yeniden dene", "Try again")}
              </button>
            </div>
          )}
          {!isLoading && embedUrl && (
            <iframe
              className="work-chat-frame"
              src={embedUrl}
              title={text(
                `${workOrder.code} iş emri sohbeti`,
                `${workOrder.code} work order chat`,
              )}
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
            />
          )}
        </div>
      </section>
    </div>
  );
}

const auditActionLabels: Record<string, readonly [string, string]> = {
  operations_updated: [
    "Operasyon planı güncellendi",
    "Operations plan updated",
  ],
  handover_requested: ["İş devri istendi", "Handover requested"],
  handover_resolved: ["İş devri sonuçlandı", "Handover resolved"],
  escalated: ["İş yönetime yükseltildi", "Work escalated"],
  created: ["İş emri oluşturuldu", "Work order created"],
  updated: ["İş emri güncellendi", "Work order updated"],
  declined: ["Personel işi reddetti", "Personnel declined the work"],
  reapproval_accepted: ["Değişiklikler onaylandı", "Changes approved"],
  reapproval_rejected: ["Değişiklikler reddedildi", "Changes rejected"],
  status_changed: ["İş durumu değişti", "Work status changed"],
};

function WorkOrderDetailDialog({
  workOrder,
  sites,
  personnel,
  vehicles,
  accessToken,
  actorPersonnelId,
  canEdit,
  canUpdateChecklist,
  onClose,
  onOpenChat,
  onSaved,
}: {
  workOrder: WorkOrder;
  sites: SiteRecord[];
  personnel: PersonnelRecord[];
  vehicles: ApiVehicle[];
  accessToken: string;
  actorPersonnelId?: string;
  canEdit: boolean;
  canUpdateChecklist: boolean;
  onClose: () => void;
  onOpenChat: () => void;
  onSaved: (workOrder: ApiWorkOrder) => void;
}) {
  const { text, formatDate } = useUiPreferences();
  const [isEditing, setIsEditing] = useState(false);
  const [siteId, setSiteId] = useState(workOrder.siteId);
  const [editOperator, setEditOperator] = useState(workOrder.operatorCode);
  const [editWorkType, setEditWorkType] = useState(workOrder.workTypeCode);
  const [editRequiredPersonnelCount, setEditRequiredPersonnelCount] = useState(
    workOrder.requiredPersonnelCount,
  );
  const [editVehicleRequired, setEditVehicleRequired] = useState(
    workOrder.vehicleRequired,
  );
  const [editCustomerApprovalRequired, setEditCustomerApprovalRequired] =
    useState(workOrder.customerApprovalRequired ?? false);
  const [editDeadlineEnabled, setEditDeadlineEnabled] = useState(
    Boolean(workOrder.targetCompletionAt),
  );
  const [editCandidatePersonnelIds, setEditCandidatePersonnelIds] = useState<
    string[]
  >(() =>
    Array.from(
      new Set([
        ...workOrder.activePersonnelIds,
        ...workOrder.candidates
          .filter(({ status }) => !["declined", "cancelled"].includes(status))
          .map(({ personnelId }) => personnelId),
      ]),
    ),
  );
  const [editEligibleVehicleIds, setEditEligibleVehicleIds] = useState<
    string[]
  >(() =>
    Array.from(
      new Set([...workOrder.activeVehicleIds, ...workOrder.eligibleVehicleIds]),
    ),
  );
  const [editAssignmentPicker, setEditAssignmentPicker] = useState<
    "personnel" | "vehicle" | null
  >(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [updatingChecklistItemId, setUpdatingChecklistItemId] = useState<
    string | null
  >(null);
  const [evidenceNotes, setEvidenceNotes] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        workOrder.checklistItems.map((item) => [
          item.id,
          item.evidenceNote ?? "",
        ]),
      ),
  );
  const selectedEditSite = sites.find((site) => site.id === siteId);
  const automaticQualificationCodes = new Set([
    "ISG-TEMEL",
    "EHLIYET-B",
    "YANICI-MADDE-GUVENLIK",
    "ELEKTRIK-GUVENLIK",
    "BAKIM-TEKNIK",
  ]);
  const editQualificationRequirements = [
    ...getAutomaticQualifications(editWorkType, editVehicleRequired),
    ...workOrder.qualificationRequirements.filter(
      ({ code }) => !automaticQualificationCodes.has(code),
    ),
  ].filter(
    (item, index, items) =>
      items.findIndex(({ code }) => code === item.code) === index,
  );
  const validQualificationCodes = (person: PersonnelRecord) =>
    new Set(
      (person.qualifications ?? [])
        .filter(
          (qualification) =>
            Boolean(qualification.verifiedAt) &&
            (!qualification.expiresAt ||
              new Date(qualification.expiresAt).getTime() > Date.now()),
        )
        .map(({ code }) => code),
    );
  const editPersonnelItems: AssignmentPickerItem[] = personnel
    .filter(({ role }) => role === "personnel")
    .filter(
      (person) =>
        Boolean(selectedEditSite) &&
        (person.globalScope ||
          (person.region === selectedEditSite?.region &&
            (!person.province ||
              person.province === selectedEditSite.province) &&
            (!person.siteId || person.siteId === selectedEditSite.id))),
    )
    .map((person) => {
      const validCodes = validQualificationCodes(person);
      const missingQualifications = editQualificationRequirements
        .filter(
          ({ code, scope }) =>
            (scope ?? "every_member") === "every_member" &&
            !validCodes.has(code),
        )
        .map(({ title }) => title);
      const isActiveHere = workOrder.activePersonnelIds.includes(person.id);
      return {
        id: person.id,
        title: person.name,
        subtitle: `${person.email} · ${person.province ?? person.region}`,
        statusLabel: isActiveHere
          ? text("Bu işte aktif", "Active in this work")
          : localizedLabel(personnelStatusLabels, person.status, text),
        activeWorkCount: isActiveHere
          ? 1
          : person.status === "available"
            ? 0
            : 1,
        unavailable:
          !isActiveHere &&
          !canAssignPersonnelToCandidatePool(
            person.status,
            missingQualifications.length,
          ),
        qualifications: (person.qualifications ?? []).map(({ title }) => title),
        matchingQualifications: editQualificationRequirements
          .filter(({ code }) => validCodes.has(code))
          .map(({ title }) => title),
        missingQualifications,
      };
    });
  const editVehicleItems: AssignmentPickerItem[] = vehicles
    .filter(
      (vehicle) =>
        Boolean(selectedEditSite) &&
        vehicle.region === selectedEditSite?.region &&
        (!vehicle.province || vehicle.province === selectedEditSite.province) &&
        (!vehicle.siteId || vehicle.siteId === selectedEditSite.id),
    )
    .map((vehicle) => {
      const isActiveHere = workOrder.activeVehicleIds.includes(vehicle.id);
      return {
        id: vehicle.id,
        title: vehicle.plate,
        subtitle: `${vehicle.model} · ${vehicle.province ?? vehicle.region}`,
        statusLabel: isActiveHere
          ? text("Bu işte aktif", "Active in this work")
          : vehicle.status === "available"
            ? text("Müsait", "Available")
            : text("Başka işte", "In another work"),
        activeWorkCount: vehicle.status === "available" ? 0 : 1,
        unavailable: !isActiveHere && vehicle.status !== "available",
      };
    });

  const resetEditForm = () => {
    setSiteId(workOrder.siteId);
    setEditOperator(workOrder.operatorCode);
    setEditWorkType(workOrder.workTypeCode);
    setEditRequiredPersonnelCount(workOrder.requiredPersonnelCount);
    setEditVehicleRequired(workOrder.vehicleRequired);
    setEditCustomerApprovalRequired(
      workOrder.customerApprovalRequired ?? false,
    );
    setEditDeadlineEnabled(Boolean(workOrder.targetCompletionAt));
    setEditCandidatePersonnelIds(
      Array.from(
        new Set([
          ...workOrder.activePersonnelIds,
          ...workOrder.candidates
            .filter(({ status }) => !["declined", "cancelled"].includes(status))
            .map(({ personnelId }) => personnelId),
        ]),
      ),
    );
    setEditEligibleVehicleIds(
      Array.from(
        new Set([
          ...workOrder.activeVehicleIds,
          ...workOrder.eligibleVehicleIds,
        ]),
      ),
    );
    setEditAssignmentPicker(null);
  };

  const updateChecklistItem = async (
    item: WorkOrderChecklistItem,
    completed: boolean,
  ) => {
    const evidenceNote = evidenceNotes[item.id]?.trim();
    if (
      completed &&
      item.evidenceRequired &&
      !evidenceNote &&
      !item.evidenceFileName
    ) {
      setError(
        text(
          "Bu maddeyi tamamlamak için kanıt notu yazın veya dosya yükleyin.",
          "Enter an evidence note or upload a file before completing this item.",
        ),
      );
      return;
    }
    setError("");
    setUpdatingChecklistItemId(item.id);
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrder.id}/checklist/${item.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ completed, evidenceNote }),
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : null;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message ||
                text(
                  "Kontrol listesi güncellenemedi.",
                  "Checklist could not be updated.",
                ),
        );
      }
      onSaved(result);
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : text(
              "Kontrol listesi güncellenemedi.",
              "Checklist could not be updated.",
            ),
      );
    } finally {
      setUpdatingChecklistItemId(null);
    }
  };

  const uploadChecklistEvidence = async (
    item: WorkOrderChecklistItem,
    file: File,
  ) => {
    setError("");
    setUpdatingChecklistItemId(item.id);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(
        `${API_URL}/work-orders/${workOrder.id}/checklist/${item.id}/evidence`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body: form,
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : null;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message || text("Kanıt yüklenemedi.", "Evidence upload failed."),
        );
      }
      onSaved(result);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : text("Kanıt yüklenemedi.", "Evidence upload failed."),
      );
    } finally {
      setUpdatingChecklistItemId(null);
    }
  };

  const downloadChecklistEvidence = async (item: WorkOrderChecklistItem) => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrder.id}/checklist/${item.id}/evidence`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) throw new Error();
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = item.evidenceFileName || "evidence";
      link.click();
      URL.revokeObjectURL(blobUrl);
    } catch {
      setError(text("Kanıt indirilemedi.", "Evidence download failed."));
    }
  };

  const saveChanges = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const site = sites.find((candidate) => candidate.id === siteId);
    if (!site) {
      setError(text("Geçerli bir saha seçin.", "Select a valid site."));
      return;
    }
    const requiredPersonnelCount = editRequiredPersonnelCount;
    const vehicleRequired = editVehicleRequired;
    const targetCompletionValue = editDeadlineEnabled
      ? String(form.get("targetCompletionAt") ?? "")
      : "";
    if (editDeadlineEnabled && !targetCompletionValue) {
      setError(
        text(
          "Hedef bitiş etkinse geçerli bir tarih seçin.",
          "Select a valid target date when the deadline is enabled.",
        ),
      );
      return;
    }
    if (
      targetCompletionValue &&
      new Date(targetCompletionValue) <= new Date()
    ) {
      setError(
        text(
          "Hedef bitiş gelecekte olmalıdır.",
          "Target completion must be in the future.",
        ),
      );
      return;
    }
    if (editCandidatePersonnelIds.length < requiredPersonnelCount) {
      setError(
        text(
          "Gerekli ekip sayısı kadar aday personel seçin.",
          "Select at least as many candidates as the required team size.",
        ),
      );
      return;
    }
    if (vehicleRequired && editEligibleVehicleIds.length === 0) {
      setError(
        text(
          "Araç zorunlu iş için en az bir uygun araç seçin.",
          "Select at least one eligible vehicle for a vehicle-required work order.",
        ),
      );
      return;
    }
    const selectedEditPersonnel = personnel.filter(({ id }) =>
      editCandidatePersonnelIds.includes(id),
    );
    const uncoveredTeamRequirements = editQualificationRequirements
      .filter(({ scope }) => scope === "at_least_one")
      .filter(({ code }) =>
        selectedEditPersonnel.every(
          (person) => !validQualificationCodes(person).has(code),
        ),
      );
    if (uncoveredTeamRequirements.length) {
      setError(
        text(
          `Seçilen ekip şu yetkinlikleri kapsamıyor: ${uncoveredTeamRequirements
            .map(({ title }) => title)
            .join(", ")}`,
          `The selected team does not cover: ${uncoveredTeamRequirements
            .map(({ title }) => title)
            .join(", ")}`,
        ),
      );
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
          operator: editOperator,
          workType: editWorkType,
          priority: String(form.get("priority") || "medium"),
          region: site.region,
          province: site.province,
          siteId: site.id,
          mapPinCode: site.mapPinCode,
          address: site.address,
          latitude: site.latitude,
          longitude: site.longitude,
          requiredPersonnelCount,
          vehicleRequired,
          customerApprovalRequired: editCustomerApprovalRequired,
          candidatePersonnelIds: editCandidatePersonnelIds,
          eligibleVehicleIds: editEligibleVehicleIds,
          qualificationRequirements: editQualificationRequirements,
          ...(editDeadlineEnabled && targetCompletionValue
            ? {
                plannedStartAt:
                  workOrder.plannedStartAt ?? new Date().toISOString(),
                targetCompletionAt: new Date(
                  targetCompletionValue,
                ).toISOString(),
              }
            : { plannedStartAt: null, targetCompletionAt: null }),
        }),
      });
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : null;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message ||
                text(
                  "İş emri güncellenemedi.",
                  "Work order could not be updated.",
                ),
        );
      }
      onSaved(result);
      setIsEditing(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : text("İş emri güncellenemedi.", "Work order could not be updated."),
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
            aria-label={text("Pencereyi kapat", "Close dialog")}
            title={text("Kapat", "Close")}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {isEditing ? (
          <form onSubmit={saveChanges}>
            <label className="field full-field">
              <span>{text("İş başlığı", "Work title")}</span>
              <input name="title" defaultValue={workOrder.title} required />
            </label>
            <label className="field full-field">
              <span>{text("Açıklama", "Description")}</span>
              <textarea
                name="description"
                rows={4}
                defaultValue={workOrder.description}
                required
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>{text("Operatör", "Operator")}</span>
                <select
                  value={editOperator}
                  onChange={(event) => setEditOperator(event.target.value)}
                >
                  {Object.entries(operatorLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{text("İş tipi", "Work type")}</span>
                <select
                  value={editWorkType}
                  onChange={(event) => setEditWorkType(event.target.value)}
                >
                  {Object.entries(workTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {text(label[0], label[1])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{text("Saha", "Site")}</span>
                <select
                  name="siteId"
                  value={siteId}
                  disabled={
                    workOrder.activePersonnelIds.length > 0 ||
                    workOrder.activeVehicleIds.length > 0
                  }
                  onChange={(event) => {
                    setSiteId(event.target.value);
                    setEditCandidatePersonnelIds([]);
                    setEditEligibleVehicleIds([]);
                  }}
                >
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.code} — {site.name} — {site.province}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{text("Öncelik", "Priority")}</span>
                <select name="priority" defaultValue={workOrder.priority}>
                  {(Object.keys(priorityLabels) as WorkPriority[]).map(
                    (priority) => (
                      <option key={priority} value={priority}>
                        {localizedLabel(priorityLabels, priority, text)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="field">
                <span>{text("Gerekli personel", "Required personnel")}</span>
                <input
                  name="personnelCount"
                  type="number"
                  min={Math.max(1, workOrder.activePersonnelIds.length)}
                  max="20"
                  value={editRequiredPersonnelCount}
                  onChange={(event) =>
                    setEditRequiredPersonnelCount(Number(event.target.value))
                  }
                  required
                />
              </label>
            </div>
            {(workOrder.activePersonnelIds.length > 0 ||
              workOrder.activeVehicleIds.length > 0) && (
              <div className="work-detail-warning">
                {text(
                  "Aktif personel ve kullanılan araç seçimde kilitlidir. Bunları kaldırmak için önce iş devri veya araç bırakma akışını tamamlayın.",
                  "Active personnel and the current vehicle are locked. Complete the handover or vehicle-release flow before removing them.",
                )}
              </div>
            )}
            <section className="form-option-panel schedule-option-panel">
              <label className="checkbox-line schedule-toggle">
                <input
                  type="checkbox"
                  checked={editDeadlineEnabled}
                  onChange={(event) =>
                    setEditDeadlineEnabled(event.target.checked)
                  }
                />
                <span>
                  <strong>
                    {text("Hedef bitiş tarihi ekle", "Add target date")}
                  </strong>
                  <small>
                    {text(
                      "Tarih kullanılmayacaksa kapatabilirsiniz.",
                      "Turn this off when no deadline is needed.",
                    )}
                  </small>
                </span>
              </label>
              {editDeadlineEnabled && (
                <label className="field schedule-fields">
                  <span>{text("Hedef bitiş", "Target completion")}</span>
                  <input
                    name="targetCompletionAt"
                    type="datetime-local"
                    defaultValue={toDateTimeLocalValue(
                      workOrder.targetCompletionAt,
                    )}
                    required
                  />
                </label>
              )}
            </section>
            <div className="assignment-launch-grid">
              <section className="assignment-launch-card">
                <span className="assignment-launch-icon">
                  <Users size={21} />
                </span>
                <div>
                  <strong>
                    {text("Personel adayları", "Personnel candidates")}
                  </strong>
                  <p>
                    {text(
                      `${editCandidatePersonnelIds.length} personel seçildi; ${workOrder.activePersonnelIds.length} kişi bu işte aktif.`,
                      `${editCandidatePersonnelIds.length} selected; ${workOrder.activePersonnelIds.length} currently active.`,
                    )}
                  </p>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setEditAssignmentPicker("personnel")}
                >
                  <Users size={17} />{" "}
                  {text("Personeli değiştir", "Change personnel")}
                </button>
              </section>
              <section className="assignment-launch-card">
                <span className="assignment-launch-icon vehicle">
                  <CarFront size={21} />
                </span>
                <div>
                  <strong>
                    {text(
                      "İşte kullanılabilecek araçlar",
                      "Eligible work vehicles",
                    )}
                  </strong>
                  <p>
                    {text(
                      `${editEligibleVehicleIds.length} araç seçildi; ${workOrder.activeVehicleIds.length} araç kullanımda.`,
                      `${editEligibleVehicleIds.length} selected; ${workOrder.activeVehicleIds.length} currently in use.`,
                    )}
                  </p>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setEditAssignmentPicker("vehicle")}
                >
                  <CarFront size={17} />{" "}
                  {text("Araçları değiştir", "Change vehicles")}
                </button>
              </section>
            </div>
            <section className="form-option-panel">
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={editVehicleRequired}
                  onChange={(event) =>
                    setEditVehicleRequired(event.target.checked)
                  }
                />
                <span>
                  <strong>
                    {text(
                      "Bu iş için araç zorunlu",
                      "A vehicle is required for this work",
                    )}
                  </strong>
                </span>
              </label>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={editCustomerApprovalRequired}
                  onChange={(event) =>
                    setEditCustomerApprovalRequired(event.target.checked)
                  }
                />
                <span>
                  <strong>
                    {text(
                      "Kapatmadan önce müşteri onayı gerekli",
                      "Customer approval is required before closure",
                    )}
                  </strong>
                </span>
              </label>
            </section>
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
                  resetEditForm();
                }}
              >
                {text("Vazgeç", "Cancel")}
              </button>
              <button
                className="primary-button"
                type="submit"
                disabled={isSaving}
              >
                {isSaving
                  ? text("Kaydediliyor…", "Saving…")
                  : text("Değişiklikleri kaydet", "Save changes")}
              </button>
            </div>
          </form>
        ) : (
          <div className="work-detail-content">
            <div className="work-detail-grid">
              <div>
                <span>{text("Durum", "Status")}</span>
                <strong>
                  {getLocalizedWorkOrderStatus(workOrder.apiStatus, text)}
                </strong>
              </div>
              <div>
                <span>{text("Operatör", "Operator")}</span>
                <strong>{workOrder.operator}</strong>
              </div>
              <div>
                <span>{text("İş tipi", "Work type")}</span>
                <strong>{workOrder.workType}</strong>
              </div>
              <div>
                <span>{text("Personel", "Personnel")}</span>
                <strong>{workOrder.personnel}</strong>
              </div>
              <div>
                <span>{text("Konum", "Location")}</span>
                <strong>{workOrder.location}</strong>
              </div>
              <div>
                <span>Map pin</span>
                <strong>{workOrder.mapPinCode}</strong>
              </div>
              <div>
                <span>{text("Gerekli personel", "Required personnel")}</span>
                <strong>
                  {workOrder.assignedPersonnelCount}/
                  {workOrder.requiredPersonnelCount}
                </strong>
              </div>
              <div>
                <span>{text("Araç", "Vehicle")}</span>
                <strong>
                  {workOrder.vehicleRequired
                    ? text("Zorunlu", "Required")
                    : text("İsteğe bağlı", "Optional")}
                </strong>
              </div>
              <div>
                <span>{text("Hedef bitiş", "Target completion")}</span>
                <strong>
                  {workOrder.targetCompletionAt
                    ? formatDate(workOrder.targetCompletionAt)
                    : text("Planlanmadı", "Unscheduled")}
                </strong>
              </div>
              <div>
                <span>{text("SLA durumu", "SLA status")}</span>
                <strong>
                  <span className={`sla-badge sla-${workOrder.slaStatus}`}>
                    {localizedLabel(slaStatusLabels, workOrder.slaStatus, text)}
                  </span>
                </strong>
              </div>
              <div>
                <span>{text("Öncelik", "Priority")}</span>
                <strong>
                  {localizedLabel(priorityLabels, workOrder.priority, text)}
                </strong>
              </div>
            </div>
            <div className="work-detail-description">
              <span>{text("Açıklama", "Description")}</span>
              <p>{workOrder.description}</p>
            </div>
            {workOrder.checklistItems.length > 0 && (
              <section className="work-checklist-section">
                <div className="work-checklist-heading">
                  <div>
                    <ListChecks size={20} />
                    <h3>{text("Saha kontrol listesi", "Field checklist")}</h3>
                  </div>
                  <span>
                    {
                      workOrder.checklistItems.filter(
                        (item) => item.completedAt,
                      ).length
                    }
                    /{workOrder.checklistItems.length}
                  </span>
                </div>
                <ol className="work-checklist-list">
                  {workOrder.checklistItems.map((item) => (
                    <li
                      key={item.id}
                      className={item.completedAt ? "completed" : ""}
                    >
                      <label className="work-checklist-main">
                        <input
                          type="checkbox"
                          checked={Boolean(item.completedAt)}
                          disabled={
                            !canUpdateChecklist ||
                            updatingChecklistItemId === item.id
                          }
                          onChange={(event) =>
                            void updateChecklistItem(item, event.target.checked)
                          }
                        />
                        <span>
                          <strong>{item.title}</strong>
                          {item.description && (
                            <small>{item.description}</small>
                          )}
                        </span>
                        {item.required && (
                          <em>{text("Zorunlu", "Required")}</em>
                        )}
                      </label>
                      {!item.completedAt && canUpdateChecklist && (
                        <div className="work-checklist-evidence">
                          {item.evidenceRequired && (
                            <label>
                              <span>{text("Kanıt notu", "Evidence note")}</span>
                              <input
                                value={evidenceNotes[item.id] ?? ""}
                                maxLength={500}
                                onChange={(event) =>
                                  setEvidenceNotes((current) => ({
                                    ...current,
                                    [item.id]: event.target.value,
                                  }))
                                }
                                placeholder={text(
                                  "Yapılan kontrolü kısaca açıklayın",
                                  "Briefly describe the completed check",
                                )}
                              />
                            </label>
                          )}
                          <label>
                            <span>
                              {text("Fotoğraf veya dosya", "Photo or file")}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                              disabled={updatingChecklistItemId === item.id}
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file)
                                  void uploadChecklistEvidence(item, file);
                              }}
                            />
                          </label>
                        </div>
                      )}
                      {item.evidenceFileName && (
                        <button
                          className="checklist-evidence-file"
                          type="button"
                          onClick={() => void downloadChecklistEvidence(item)}
                        >
                          <i className="bx bx-paperclip" aria-hidden="true" />
                          <span>{item.evidenceFileName}</span>
                          <small>
                            {item.evidenceFileSize
                              ? `${Math.ceil(item.evidenceFileSize / 1024)} KB`
                              : ""}
                          </small>
                        </button>
                      )}
                      {item.completedAt && (
                        <small className="work-checklist-meta">
                          {item.completedByName ??
                            text("Personel", "Personnel")}{" "}
                          · {formatDate(item.completedAt)}
                          {item.evidenceNote ? ` · ${item.evidenceNote}` : ""}
                        </small>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {workOrder.requiresReapproval && (
              <div className="work-detail-warning">
                {text(
                  "Bu işteki değişiklikler aktif personelin yeniden onayını bekliyor.",
                  "Changes to this work are waiting for the active personnel to approve them again.",
                )}
              </div>
            )}
            <FieldOperationsPanel
              workOrder={workOrder}
              personnel={personnel}
              apiUrl={API_URL}
              accessToken={accessToken}
              actorPersonnelId={actorPersonnelId}
              canManage={canEdit}
              canAct={canUpdateChecklist}
              onError={setError}
              onSaved={(updated) => onSaved(updated as ApiWorkOrder)}
            />
            <section className="audit-section">
              <div className="audit-heading">
                <h3>{text("Değişiklik geçmişi", "Change history")}</h3>
                <span>
                  {text("{{count}} kayıt", "{{count}} records", {
                    count: workOrder.auditTrail.length,
                  })}
                </span>
              </div>
              {workOrder.auditTrail.length === 0 ? (
                <p className="audit-empty">
                  {text("Henüz denetim kaydı yok.", "No audit records yet.")}
                </p>
              ) : (
                <ol className="audit-list">
                  {[...workOrder.auditTrail].reverse().map((entry) => (
                    <li key={entry.id}>
                      <span className="audit-dot" />
                      <div>
                        <strong>
                          {localizedLabel(
                            auditActionLabels,
                            entry.action,
                            text,
                          )}
                        </strong>
                        <p>
                          {entry.actorRole} · {formatDate(entry.createdAt)}
                        </p>
                        {entry.changes && (
                          <small>
                            {Object.entries(entry.changes)
                              .map(
                                ([field, change]) =>
                                  `${field}: ${String(change.previous ?? text("boş", "empty"))} → ${String(change.next ?? text("boş", "empty"))}`,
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
                onClick={() => window.print()}
              >
                <i className="bx bx-printer" aria-hidden="true" />
                PDF / Yazdır
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={onOpenChat}
              >
                <MessageSquareText size={17} />{" "}
                {text("Sohbeti aç", "Open chat")}
              </button>
              {canEdit && (
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => {
                    resetEditForm();
                    setError("");
                    setIsEditing(true);
                  }}
                >
                  <Pencil size={17} /> {text("Düzenle", "Edit")}
                </button>
              )}
            </div>
          </div>
        )}
      </section>
      {editAssignmentPicker && (
        <AssignmentPickerDialog
          kind={editAssignmentPicker}
          items={
            editAssignmentPicker === "personnel"
              ? editPersonnelItems
              : editVehicleItems
          }
          selectedIds={
            editAssignmentPicker === "personnel"
              ? editCandidatePersonnelIds
              : editEligibleVehicleIds
          }
          lockedIds={
            editAssignmentPicker === "personnel"
              ? workOrder.activePersonnelIds
              : workOrder.activeVehicleIds
          }
          suggestedCount={
            editAssignmentPicker === "personnel"
              ? editRequiredPersonnelCount
              : 1
          }
          requirements={
            editAssignmentPicker === "personnel"
              ? editQualificationRequirements
              : []
          }
          onChange={
            editAssignmentPicker === "personnel"
              ? setEditCandidatePersonnelIds
              : setEditEligibleVehicleIds
          }
          onClose={() => setEditAssignmentPicker(null)}
        />
      )}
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

type PersonnelRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  region: string;
  province?: string;
  siteId?: string;
  globalScope?: boolean;
  status: string;
  qualifications?: PersonnelQualification[];
};
type ApiPersonnel = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  region: string;
  province?: string;
  siteId?: string;
  globalScope?: boolean;
  availabilityStatus: string;
  qualifications?: PersonnelQualification[];
};
type PersonnelQualification = {
  id: string;
  code: string;
  title: string;
  expiresAt?: string;
  verifiedAt?: string;
};

const getAutomaticQualifications = (
  workType: string,
  vehicleRequired: boolean,
): WorkOrderQualification[] => {
  const requirements: WorkOrderQualification[] = [
    { code: "ISG-TEMEL", title: "Temel ISG", scope: "every_member" },
  ];
  const technical: Record<string, WorkOrderQualification> = {
    fault_response: {
      code: "ELEKTRIK-GUVENLIK",
      title: "Elektrik güvenliği",
      scope: "at_least_one",
    },
    fuel_supply: {
      code: "YANICI-MADDE-GUVENLIK",
      title: "Yanıcı madde güvenliği",
      scope: "at_least_one",
    },
    periodic_maintenance: {
      code: "BAKIM-TEKNIK",
      title: "Teknik bakım yetkinliği",
      scope: "at_least_one",
    },
  };
  if (technical[workType]) requirements.push(technical[workType]);
  if (vehicleRequired) {
    requirements.push({
      code: "EHLIYET-B",
      title: "B sınıfı sürücü belgesi",
      scope: "at_least_one",
    });
  }
  return requirements;
};
type VehicleRecord = {
  id: string;
  plate: string;
  model: string;
  region: string;
  province?: string;
  siteId?: string;
  latitude?: number;
  longitude?: number;
  status: string;
  claimedByPersonnelId?: string;
  currentWorkOrderId?: string;
  assignedAt?: string;
};
type ApiVehicle = VehicleRecord;
type VehicleAssignmentHistory = {
  id: string;
  vehicleId: string;
  claimedByPersonnelId: string;
  claimedByPersonnelName?: string;
  workOrderId: string;
  workOrderCode?: string;
  workOrderTitle?: string;
  assignedAt: string;
  releasedAt?: string;
  releaseReason?: string;
  releaseNote?: string;
  releasedById?: string;
  releasedByRole?: string;
  releasedByName?: string;
};

type AssignmentPickerItem = {
  id: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  activeWorkCount: number;
  unavailable: boolean;
  qualifications?: string[];
  matchingQualifications?: string[];
  missingQualifications?: string[];
};

function AssignmentPickerDialog({
  kind,
  items,
  selectedIds,
  lockedIds = [],
  suggestedCount,
  requirements = [],
  onChange,
  onClose,
}: {
  kind: "personnel" | "vehicle";
  items: AssignmentPickerItem[];
  selectedIds: string[];
  lockedIds?: string[];
  suggestedCount: number;
  requirements?: WorkOrderQualification[];
  onChange: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { text } = useUiPreferences();
  const [query, setQuery] = useState("");
  const [hideUnavailable, setHideUnavailable] = useState(false);
  const [sortByWorkload, setSortByWorkload] = useState(true);
  const [randomCount, setRandomCount] = useState(
    Math.max(1, Math.min(suggestedCount, items.length || 1)),
  );
  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = items.filter(
      (item) =>
        (!hideUnavailable || !item.unavailable) &&
        (!normalizedQuery ||
          `${item.title} ${item.subtitle}`
            .toLocaleLowerCase()
            .includes(normalizedQuery)),
    );
    return [...filtered].sort((left, right) => {
      if (sortByWorkload && left.activeWorkCount !== right.activeWorkCount) {
        return left.activeWorkCount - right.activeWorkCount;
      }
      return left.title.localeCompare(right.title, "tr");
    });
  }, [hideUnavailable, items, query, sortByWorkload]);
  const selectableVisibleItems = visibleItems.filter(
    (item) => !item.unavailable && !lockedIds.includes(item.id),
  );
  const noun =
    kind === "personnel"
      ? text("personel", "personnel")
      : text("araç", "vehicle");
  const toggleSelection = (id: string) => {
    if (lockedIds.includes(id)) return;
    const item = items.find((candidate) => candidate.id === id);
    if (item?.unavailable && !selectedIds.includes(id)) return;
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((candidateId) => candidateId !== id)
        : [...selectedIds, id],
    );
  };
  const selectAllVisible = () => {
    onChange(
      Array.from(
        new Set([
          ...selectedIds,
          ...selectableVisibleItems.map(({ id }) => id),
        ]),
      ),
    );
  };
  const clearVisible = () => {
    const visibleIds = new Set(visibleItems.map(({ id }) => id));
    onChange(
      selectedIds.filter((id) => lockedIds.includes(id) || !visibleIds.has(id)),
    );
  };
  const selectRandom = () => {
    const shuffled = [...selectableVisibleItems].sort(
      () => Math.random() - 0.5,
    );
    const count = Math.max(1, Math.min(randomCount, shuffled.length));
    const visibleIds = new Set(visibleItems.map(({ id }) => id));
    onChange(
      [
        ...selectedIds.filter(
          (id) => lockedIds.includes(id) || !visibleIds.has(id),
        ),
        ...shuffled.slice(0, count).map(({ id }) => id),
      ].filter((id, index, ids) => ids.indexOf(id) === index),
    );
  };

  return (
    <div className="resource-picker-backdrop" role="presentation">
      <section
        className="resource-picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${kind}-picker-title`}
      >
        <header className="resource-picker-header">
          <div>
            <span>{text("ATAMA MERKEZİ", "ASSIGNMENT CENTER")}</span>
            <h2 id={`${kind}-picker-title`}>
              {kind === "personnel"
                ? text("Personel ata", "Assign personnel")
                : text(
                    "Kullanılabilecek araçları belirle",
                    "Choose eligible vehicles",
                  )}
            </h2>
            <p>
              {text(
                `${selectedIds.length} ${noun} seçildi. Liste seçili sahanın yetki alanına göre hazırlandı.`,
                `${selectedIds.length} ${noun} selected. The list is scoped to the selected site.`,
              )}
            </p>
            {kind === "personnel" && requirements.length > 0 && (
              <div className="resource-picker-requirements">
                <strong>
                  {text("İşin yetkinlik şartları", "Job requirements")}
                </strong>
                <div>
                  {requirements.map((requirement) => (
                    <span key={requirement.code}>
                      {requirement.title}
                      <small>
                        {requirement.scope === "at_least_one"
                          ? text(
                              "ekipten en az bir kişi",
                              "at least one team member",
                            )
                          : text("her personel", "every assignee")}
                      </small>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            className="icon-button"
            type="button"
            title={text("Kapat", "Close")}
            aria-label={text("Seçim ekranını kapat", "Close picker")}
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </header>

        <div className="resource-picker-toolbar">
          <label className="resource-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={text(`${noun} ara`, `Search ${noun}`)}
            />
          </label>
          <label className="picker-toggle">
            <input
              type="checkbox"
              checked={hideUnavailable}
              onChange={(event) => setHideUnavailable(event.target.checked)}
            />
            {kind === "personnel"
              ? text(
                  "Atanamayacak personeli gizle",
                  "Hide ineligible personnel",
                )
              : text(
                  "Aktif işteki araçları gizle",
                  "Hide vehicles in active work",
                )}
          </label>
          <button
            className={`secondary-button${sortByWorkload ? " active" : ""}`}
            type="button"
            aria-pressed={sortByWorkload}
            onClick={() => setSortByWorkload((current) => !current)}
          >
            <SlidersHorizontal size={17} />
            {kind === "personnel"
              ? text("En az iş atanandan başla", "Least assigned first")
              : text("En az kullanılandan başla", "Least used first")}
          </button>
        </div>

        <div className="resource-picker-bulk-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={selectAllVisible}
          >
            <CheckCircle2 size={17} />{" "}
            {text("Görünenlerin hepsini seç", "Select all visible")}
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={clearVisible}
          >
            <XCircle size={17} />{" "}
            {text("Görünen seçimleri temizle", "Clear visible")}
          </button>
          <div className="random-selection-control">
            <Shuffle size={17} />
            <input
              type="number"
              min="1"
              max={Math.max(1, visibleItems.length)}
              value={randomCount}
              aria-label={text(
                "Rastgele seçim adedi",
                "Random selection count",
              )}
              onChange={(event) => setRandomCount(Number(event.target.value))}
            />
            <button
              type="button"
              onClick={selectRandom}
              disabled={visibleItems.length === 0}
            >
              {text("Rastgele seç", "Select randomly")}
            </button>
          </div>
        </div>

        <div className="resource-picker-list">
          {visibleItems.length === 0 ? (
            <div className="resource-picker-empty">
              {text(
                "Filtrelere uygun kayıt bulunamadı.",
                "No matching records found.",
              )}
            </div>
          ) : (
            visibleItems.map((item) => (
              <label
                className={`resource-picker-row${selectedIds.includes(item.id) ? " selected" : ""}${item.unavailable ? " unavailable" : ""}${lockedIds.includes(item.id) ? " locked" : ""}`}
                key={item.id}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  disabled={
                    lockedIds.includes(item.id) ||
                    (item.unavailable && !selectedIds.includes(item.id))
                  }
                  onChange={() => toggleSelection(item.id)}
                />
                <span className="resource-picker-avatar" aria-hidden="true">
                  {kind === "personnel" ? (
                    <Users size={20} />
                  ) : (
                    <CarFront size={20} />
                  )}
                </span>
                <span className="resource-picker-identity">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                  {kind === "personnel" && (
                    <span className="personnel-qualification-summary">
                      {(item.matchingQualifications ?? []).map((title) => (
                        <span
                          className="qualification-match"
                          key={`match-${title}`}
                        >
                          {text("Uygun", "Match")}: {title}
                        </span>
                      ))}
                      {(item.missingQualifications ?? []).map((title) => (
                        <span
                          className="qualification-missing"
                          key={`missing-${title}`}
                        >
                          {text("Eksik", "Missing")}: {title}
                        </span>
                      ))}
                      {(item.qualifications ?? []).length > 0 && (
                        <small>
                          {text("Tüm yetkinlikler", "All qualifications")}:{" "}
                          {item.qualifications?.join(", ")}
                        </small>
                      )}
                    </span>
                  )}
                </span>
                <span
                  className={`status-badge ${item.unavailable ? "status-paused" : "status-active"}`}
                >
                  {item.statusLabel}
                </span>
              </label>
            ))
          )}
        </div>

        <footer className="resource-picker-footer">
          <span>
            {text(
              `${visibleItems.length} kayıt gösteriliyor, ${selectedIds.length} seçim yapıldı.`,
              `${visibleItems.length} records shown, ${selectedIds.length} selected.`,
            )}
          </span>
          <button className="primary-button" type="button" onClick={onClose}>
            <CheckCircle2 size={18} />{" "}
            {text("Seçimi uygula", "Apply selection")}
          </button>
        </footer>
      </section>
    </div>
  );
}
type SiteRecord = {
  id: string;
  code: string;
  mapPinCode: string;
  name: string;
  address: string;
  region: string;
  regionCode?: string;
  province: string;
  provinceCode?: string;
  latitude: number;
  longitude: number;
};
type ManagementResource = "personnel" | "vehicle" | "site";
type ManagementRecord = PersonnelRecord | VehicleRecord | SiteRecord;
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
  {
    label: ["Genel Bakış", "Overview"] as const,
    icon: LayoutDashboard,
    active: true,
  },
  {
    label: ["Bekleyen İşler", "Pending Work"] as const,
    icon: Clock3,
    badge: "0",
  },
  {
    label: ["Aktif İşler", "Active Work"] as const,
    icon: BriefcaseBusiness,
    badge: "0",
  },
  { label: ["Personel", "Personnel"] as const, icon: Users },
  { label: ["Araçlar", "Vehicles"] as const, icon: CarFront },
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
  onAccept: (workOrderId: string, vehicleId?: string) => Promise<string | null>;
  onDecline: (workOrderId: string) => Promise<string | null>;
  onCancel: (workOrderId: string) => void;
}) {
  const { text } = useUiPreferences();
  const waitingOrders = [...workOrders]
    .filter(
      (workOrder) =>
        workOrder.status === "waiting" || workOrder.status === "staffing",
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const selectedOrder = waitingOrders.find(
    (workOrder) => workOrder.id === selectedOrderId,
  );
  const eligibleVehicles = getEligibleClaimVehicles(
    selectedOrder,
    vehicles,
    currentPersonnelId,
  );
  const selectedOrderVehicle = selectedOrder?.activeVehicleIds
    .map((vehicleId) => vehicles.find((vehicle) => vehicle.id === vehicleId))
    .find((vehicle): vehicle is VehicleRecord => Boolean(vehicle));

  const submitResponse = async (
    action: "claim" | "decline",
    workOrderId: string,
    vehicleId?: string,
  ) => {
    setIsSubmitting(true);
    setFeedback(null);
    const error =
      action === "claim"
        ? await onAccept(workOrderId, vehicleId)
        : await onDecline(workOrderId);
    setIsSubmitting(false);
    if (error) {
      setFeedback({ type: "error", message: error });
      return;
    }
    setFeedback({
      type: "success",
      message:
        action === "claim"
          ? text("İş başarıyla kabul edildi.", "Work accepted successfully.")
          : text("İş reddedildi.", "Work declined."),
    });
    setSelectedOrderId(null);
    setSelectedVehicleId("");
  };

  if (waitingOrders.length === 0) {
    return (
      <section className="assignment-page">
        <div className="page-heading">
          <div>
            <h1>{text("Bekleyen işler", "Pending work")}</h1>
            <p>
              {text(
                "İşleri incele ve yanıtını ver.",
                "Review work and respond.",
              )}
            </p>
          </div>
          <span className="assignment-count">
            {text("0 bekleyen iş", "0 pending work orders")}
          </span>
        </div>
        {feedback && (
          <div className={`assignment-feedback ${feedback.type}`} role="status">
            {feedback.message}
          </div>
        )}
        <div className="assignment-no-orders">
          <ClipboardCheck size={34} />
          <h2>{text("Bekleyen iş bulunmuyor", "No pending work")}</h2>
          <p>
            {text(
              "Yeni bir iş emri oluşturulduğunda burada listelenecek.",
              "New work orders will appear here when they are created.",
            )}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>{text("Bekleyen işler", "Pending work")}</h1>
          <p>
            {text("İşleri incele ve yanıtını ver.", "Review work and respond.")}
          </p>
        </div>
        <span className="assignment-count">
          {text("{{count}} bekleyen iş", "{{count}} pending work orders", {
            count: waitingOrders.length,
          })}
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
                const nextEligibleVehicles = getEligibleClaimVehicles(
                  order,
                  vehicles,
                  currentPersonnelId,
                );
                setSelectedVehicleId(
                  getInitialClaimVehicleId(
                    order,
                    nextEligibleVehicles,
                    currentPersonnelId,
                  ),
                );
                setFeedback(null);
              }}
            >
              <strong>{order.code}</strong>
              <span>{order.title}</span>
              <small>
                <MapPin size={14} /> {order.location}
              </small>
              {order.apiStatus === "paused" && (
                <small className="assignment-paused">
                  <Clock3 size={14} /> {text("Ara verildi", "Paused")} ·{" "}
                  {order.updatedAt}
                </small>
              )}
              {order.apiStatus === "staffing" && (
                <small className="assignment-paused">
                  <Users size={14} />
                  {text("Ekip doluluğu", "Team staffing")} ·{" "}
                  {order.assignedPersonnelCount}/{order.requiredPersonnelCount}
                </small>
              )}
            </button>
          ))}
        </div>
        <aside className="assignment-detail">
          {selectedOrder ? (
            <>
              <span className="eyebrow">{text("İŞ ONAYI", "WORK CLAIM")}</span>
              <h2>{selectedOrder.title}</h2>
              <p>
                {selectedOrder.code} · {selectedOrder.operator} ·{" "}
                {selectedOrder.location}
              </p>
              {canRespond ? (
                <>
                  {selectedOrder.hasActiveVehicle ? (
                    <div className="existing-work-vehicle" role="status">
                      <CarFront size={22} />
                      <div>
                        <span>
                          {text(
                            "Bu iş için araç zaten seçildi",
                            "A vehicle has already been selected for this work",
                          )}
                        </span>
                        <strong>
                          {selectedOrderVehicle
                            ? `${selectedOrderVehicle.plate} · ${selectedOrderVehicle.model}`
                            : text(
                                "Seçilen araç bilgisi yenileniyor",
                                "Selected vehicle details are refreshing",
                              )}
                        </strong>
                        <small>
                          {text(
                            "Ekibe bu araçla katılacaksın; ikinci bir araç seçilemez.",
                            "You will join the team with this vehicle; a second vehicle cannot be selected.",
                          )}
                        </small>
                      </div>
                    </div>
                  ) : (
                    <label className="field">
                      <span>
                        {selectedOrder.vehicleRequired
                          ? text(
                              "Araç seçimi (zorunlu)",
                              "Vehicle selection (required)",
                            )
                          : text(
                              "Araç seçimi (isteğe bağlı)",
                              "Vehicle selection (optional)",
                            )}
                      </span>
                      <select
                        value={selectedVehicleId}
                        onChange={(event) =>
                          setSelectedVehicleId(event.target.value)
                        }
                      >
                        <option value="">
                          {selectedOrder.vehicleRequired
                            ? text("Araç seçin", "Select a vehicle")
                            : text(
                                "Araç kullanmadan devam et",
                                "Continue without a vehicle",
                              )}
                        </option>
                        {eligibleVehicles.map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.plate} — {vehicle.model}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="approval-actions">
                    <button
                      className="secondary-button reject-button"
                      disabled={isSubmitting}
                      onClick={() => {
                        void submitResponse("decline", selectedOrder.id);
                      }}
                    >
                      <XCircle size={18} /> {text("Reddet", "Decline")}
                    </button>
                    <button
                      className="primary-button assignment-claim"
                      disabled={
                        selectedOrder.vehicleRequired &&
                        !selectedOrder.hasActiveVehicle &&
                        !selectedVehicleId
                          ? true
                          : isSubmitting
                      }
                      onClick={() => {
                        void submitResponse(
                          "claim",
                          selectedOrder.id,
                          selectedVehicleId || undefined,
                        );
                      }}
                    >
                      <CheckCircle2 size={18} />
                      {isSubmitting
                        ? text("İşleniyor...", "Processing...")
                        : text("İşi kabul et", "Accept work")}
                    </button>
                  </div>
                  <small className="assignment-note">
                    {selectedOrder.vehicleRequired &&
                    !selectedOrder.hasActiveVehicle &&
                    !selectedVehicleId
                      ? eligibleVehicles.length === 0
                        ? text(
                            "Bu iş için uygun araç bulunmadığından kabul işlemi yapılamıyor.",
                            "This work cannot be accepted because no eligible vehicle is available.",
                          )
                        : text(
                            "Devam etmek için uygun bir araç seçmelisin.",
                            "Select an eligible vehicle to continue.",
                          )
                      : selectedOrder.staffingComplete
                        ? text(
                            "Ekip tamamlandığında saha süreci açılır.",
                            "Field progress opens when the team is complete.",
                          )
                        : text(
                            "Katılımın kaydedilir; ekip tamamlanana kadar iş beklemede kalır.",
                            "Your place is reserved; the work waits until the team is complete.",
                          )}
                  </small>
                  {feedback && (
                    <div
                      className={`assignment-feedback ${feedback.type}`}
                      role="status"
                    >
                      {feedback.message}
                    </div>
                  )}
                </>
              ) : (
                <div className="assignment-empty">
                  <Users size={30} />
                  <strong>
                    {text(
                      "Personel kabulü bekleniyor",
                      "Waiting for personnel",
                    )}
                  </strong>
                  <span>
                    {text(
                      "Bu iş, uygun saha personeli tarafından havuzdan alınır.",
                      "Eligible field personnel can claim this work from the pool.",
                    )}
                  </span>
                  {canCancel && (
                    <button
                      className="secondary-button reject-button"
                      type="button"
                      onClick={() => onCancel(selectedOrder.id)}
                    >
                      {text("İşi iptal et", "Cancel work")}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="assignment-empty">
              <ClipboardCheck size={30} />
              <strong>{text("Bir iş seç", "Select a work order")}</strong>
              <span>
                {text(
                  "Kabul veya ret kararını burada verebilirsin.",
                  "Accept or decline the selected work here.",
                )}
              </span>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function ActiveOrdersScreen({
  workOrders,
  accessToken,
  canUpdate,
  canClose,
  currentPersonnelId,
  onUpdate,
  onUploadCompletion,
  onUploadCustomerApproval,
  onWithdraw,
  onReapproval,
  onOpenChat,
  onOpenDetail,
}: {
  workOrders: WorkOrder[];
  accessToken: string;
  canUpdate: boolean;
  canClose: boolean;
  currentPersonnelId?: string;
  onUpdate: (
    workOrderId: string,
    status: string,
    details?: { category?: string; reason?: string },
  ) => Promise<string | null>;
  onUploadCompletion: (
    workOrderId: string,
    file: File,
  ) => Promise<string | null>;
  onUploadCustomerApproval: (
    workOrderId: string,
    file: File,
  ) => Promise<string | null>;
  onWithdraw: (workOrderId: string) => Promise<string | null>;
  onReapproval: (workOrderId: string, approved: boolean) => void;
  onOpenChat: (workOrder: WorkOrder) => void;
  onOpenDetail: (workOrderId: string) => void;
}) {
  const { text, formatDate } = useUiPreferences();
  const [progressFeedback, setProgressFeedback] = useState<{
    workOrderId: string;
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [updatingWorkOrderId, setUpdatingWorkOrderId] = useState<string | null>(
    null,
  );
  const [uploadingWorkOrderId, setUploadingWorkOrderId] = useState<
    string | null
  >(null);
  const [openingArtifactId, setOpeningArtifactId] = useState<string | null>(
    null,
  );
  const [cancellingOrder, setCancellingOrder] = useState<WorkOrder | null>(
    null,
  );
  const hasCompletionReport = (workOrder: WorkOrder) =>
    workOrder.artifacts.some(
      (artifact) => artifact.kind === "completion_report",
    );
  const hasCustomerApprovalEvidence = (workOrder: WorkOrder) =>
    workOrder.artifacts.some((artifact) =>
      ["customer_signature", "customer_approval_photo"].includes(artifact.kind),
    );
  const activeOrders = [...workOrders]
    .filter(
      (workOrder) =>
        (workOrder.status === "staffing" &&
          (!canUpdate ||
            Boolean(
              currentPersonnelId &&
              workOrder.activePersonnelIds.includes(currentPersonnelId),
            ))) ||
        workOrder.status === "active" ||
        workOrder.status === "approval",
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  const submitProgress = async (
    workOrderId: string,
    status: string,
    details?: { category?: string; reason?: string },
  ) => {
    setUpdatingWorkOrderId(workOrderId);
    setProgressFeedback(null);
    const error = await onUpdate(workOrderId, status, details);
    setUpdatingWorkOrderId(null);
    setProgressFeedback({
      workOrderId,
      type: error ? "error" : "success",
      message: error ?? text("İş durumu güncellendi.", "Work status updated."),
    });
    return error;
  };

  const openArtifact = async (
    workOrderId: string,
    artifact: WorkOrderArtifact,
  ) => {
    setOpeningArtifactId(artifact.id);
    setProgressFeedback(null);
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/artifacts/${artifact.id}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) {
        throw new Error(
          text(
            "Dosya açılamadı. Lütfen tekrar deneyin.",
            "File could not be opened.",
          ),
        );
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = objectUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (artifactError) {
      setProgressFeedback({
        workOrderId,
        type: "error",
        message:
          artifactError instanceof Error
            ? artifactError.message
            : text("Dosya açılamadı.", "File could not be opened."),
      });
    } finally {
      setOpeningArtifactId(null);
    }
  };

  return (
    <>
      <section className="assignment-page">
        <div className="page-heading">
          <div>
            <h1>{text("Aktif işler", "Active work")}</h1>
            <p>
              {text(
                "Sahada işlem gören iş emirlerini buradan takip edebilirsin.",
                "Track work orders currently being handled in the field.",
              )}
            </p>
          </div>
          <span className="assignment-count active-count">
            {text("{{count}} aktif iş", "{{count}} active work orders", {
              count: activeOrders.length,
            })}
          </span>
        </div>
        {activeOrders.length === 0 ? (
          <div className="assignment-no-orders">
            <BriefcaseBusiness size={34} />
            <h2>{text("Aktif iş bulunmuyor", "No active work")}</h2>
            <p>
              {text(
                "Onaylanan işler burada listelenecek.",
                "Accepted work will appear here.",
              )}
            </p>
          </div>
        ) : (
          <div className="active-orders-list">
            {activeOrders.map((order) => {
              const personnelStatus = order.apiStatus;
              const closureEvidenceReady =
                hasCompletionReport(order) &&
                (!order.customerApprovalRequired ||
                  hasCustomerApprovalEvidence(order));

              return (
                <article key={order.id} className="active-order-card">
                  {progressFeedback?.workOrderId === order.id && (
                    <div
                      className={`assignment-feedback ${progressFeedback.type}`}
                      role="status"
                    >
                      {progressFeedback.message}
                    </div>
                  )}
                  <span className={`status-badge status-${order.status}`}>
                    {getLocalizedWorkOrderStatus(
                      canUpdate ? personnelStatus : order.apiStatus,
                      text,
                    )}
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
                    <span>{text("Ekip", "Team")}</span>
                    <strong>
                      {order.assignedPersonnelCount}/
                      {order.requiredPersonnelCount}
                      {order.personnel ? ` · ${order.personnel}` : ""}
                    </strong>
                    {order.assignments
                      ?.filter(
                        (assignment, index, assignments) =>
                          assignments.findIndex(
                            (candidate) =>
                              candidate.personnelId === assignment.personnelId,
                          ) === index,
                      )
                      .map((assignment) => (
                        <div
                          className="active-order-member-progress"
                          key={assignment.personnelId}
                        >
                          <span>
                            {assignment.personnelName ?? assignment.personnelId}
                          </span>
                        </div>
                      ))}
                  </div>
                  <div className="work-progress-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => onOpenChat(order)}
                    >
                      <MessageSquareText size={17} /> {text("Sohbet", "Chat")}
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => onOpenDetail(order.id)}
                    >
                      <ClipboardCheck size={17} />
                      {text("İş emri detayları", "Work order details")}
                    </button>
                    {canUpdate && order.requiresReapproval && (
                      <>
                        <button
                          className="secondary-button reject-button"
                          type="button"
                          onClick={() => onReapproval(order.id, false)}
                        >
                          {text("Değişikliği reddet", "Reject changes")}
                        </button>
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => onReapproval(order.id, true)}
                        >
                          {text("Değişikliği onayla", "Approve changes")}
                        </button>
                      </>
                    )}
                    {canUpdate && !order.requiresReapproval && (
                      <>
                        {order.apiStatus === "staffing" && (
                          <>
                            <span className="staffing-lock-note">
                              {text(
                                "Gerekli ekip tamamlanmadan saha süreci başlatılamaz.",
                                "Field progress is locked until the required team is complete.",
                              )}
                            </span>
                            <button
                              className="secondary-button reject-button"
                              type="button"
                              disabled={updatingWorkOrderId === order.id}
                              onClick={async () => {
                                setUpdatingWorkOrderId(order.id);
                                const error = await onWithdraw(order.id);
                                setUpdatingWorkOrderId(null);
                                setProgressFeedback({
                                  workOrderId: order.id,
                                  type: error ? "error" : "success",
                                  message:
                                    error ??
                                    text(
                                      "İşten geri çekildin.",
                                      "You withdrew from the work order.",
                                    ),
                                });
                              }}
                            >
                              {text("Katılımı geri çek", "Withdraw")}
                            </button>
                          </>
                        )}
                        {personnelStatus === "accepted" && (
                          <>
                            {order.requiredPersonnelCount === 1 && (
                              <button
                                className="secondary-button"
                                type="button"
                                disabled={updatingWorkOrderId === order.id}
                                onClick={() =>
                                  void submitProgress(order.id, "paused")
                                }
                              >
                                {text("Ara ver", "Pause")}
                              </button>
                            )}
                            <button
                              className="primary-button"
                              type="button"
                              disabled={updatingWorkOrderId === order.id}
                              onClick={() =>
                                void submitProgress(order.id, "en_route")
                              }
                            >
                              {text("Yola çık", "Start route")}
                            </button>
                          </>
                        )}
                        {personnelStatus === "en_route" && (
                          <>
                            {order.requiredPersonnelCount === 1 && (
                              <button
                                className="secondary-button"
                                type="button"
                                disabled={updatingWorkOrderId === order.id}
                                onClick={() =>
                                  void submitProgress(order.id, "paused")
                                }
                              >
                                {text("Ara ver", "Pause")}
                              </button>
                            )}
                            <button
                              className="primary-button"
                              type="button"
                              disabled={
                                updatingWorkOrderId === order.id ||
                                order.checklistItems.some(
                                  (item) => item.required && !item.completedAt,
                                )
                              }
                              title={
                                order.checklistItems.some(
                                  (item) => item.required && !item.completedAt,
                                )
                                  ? text(
                                      "Önce zorunlu kontrol maddelerini tamamlayın.",
                                      "Complete the required checklist items first.",
                                    )
                                  : undefined
                              }
                              onClick={() =>
                                void submitProgress(order.id, "on_site")
                              }
                            >
                              {text("Sahaya ulaştım", "Arrived on site")}
                            </button>
                          </>
                        )}
                        {personnelStatus === "on_site" && (
                          <>
                            {order.requiredPersonnelCount === 1 && (
                              <button
                                className="secondary-button"
                                type="button"
                                disabled={updatingWorkOrderId === order.id}
                                onClick={() =>
                                  void submitProgress(order.id, "paused")
                                }
                              >
                                {text("Ara ver", "Pause")}
                              </button>
                            )}
                            {order.customerApprovalRequired && (
                              <>
                                <label className="secondary-button completion-file-button">
                                  <Upload size={17} />
                                  {hasCustomerApprovalEvidence(order)
                                    ? text(
                                        "Müşteri onayı kanıtını değiştir",
                                        "Replace customer approval evidence",
                                      )
                                    : text(
                                        "Müşteri onayı kanıtı yükle",
                                        "Upload customer approval evidence",
                                      )}
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    disabled={uploadingWorkOrderId === order.id}
                                    onChange={async (event) => {
                                      const file = event.target.files?.[0];
                                      event.target.value = "";
                                      if (!file) return;
                                      setUploadingWorkOrderId(order.id);
                                      const error =
                                        await onUploadCustomerApproval(
                                          order.id,
                                          file,
                                        );
                                      setUploadingWorkOrderId(null);
                                      setProgressFeedback({
                                        workOrderId: order.id,
                                        type: error ? "error" : "success",
                                        message:
                                          error ??
                                          text(
                                            "Müşteri onayı kanıtı yüklendi.",
                                            "Customer approval evidence uploaded.",
                                          ),
                                      });
                                    }}
                                  />
                                </label>
                                {!hasCustomerApprovalEvidence(order) && (
                                  <span className="staffing-lock-note">
                                    {text(
                                      "Bu iş için müşteri imzası veya teslim fotoğrafı zorunlu.",
                                      "A customer signature or delivery photo is required for this work.",
                                    )}
                                  </span>
                                )}
                              </>
                            )}
                            <label className="secondary-button completion-file-button">
                              <Upload size={17} />
                              {hasCompletionReport(order)
                                ? text(
                                    "İş bitimi dosyasını değiştir",
                                    "Replace completion file",
                                  )
                                : text(
                                    "İş bitimi dosyası yükle",
                                    "Upload completion file",
                                  )}
                              <input
                                type="file"
                                accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
                                disabled={uploadingWorkOrderId === order.id}
                                onChange={async (event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = "";
                                  if (!file) return;
                                  setUploadingWorkOrderId(order.id);
                                  const error = await onUploadCompletion(
                                    order.id,
                                    file,
                                  );
                                  setUploadingWorkOrderId(null);
                                  setProgressFeedback({
                                    workOrderId: order.id,
                                    type: error ? "error" : "success",
                                    message:
                                      error ??
                                      text(
                                        "İş bitimi dosyası yüklendi.",
                                        "Completion file uploaded.",
                                      ),
                                  });
                                }}
                              />
                            </label>
                            {!hasCompletionReport(order) && (
                              <span className="staffing-lock-note">
                                {text(
                                  "Bitirme onayı istemeden önce bir iş bitimi dosyası yüklemelisin.",
                                  "Upload a completion file before reporting completion.",
                                )}
                              </span>
                            )}
                            <button
                              className="primary-button"
                              type="button"
                              disabled={
                                updatingWorkOrderId === order.id ||
                                uploadingWorkOrderId === order.id ||
                                !hasCompletionReport(order) ||
                                (order.customerApprovalRequired &&
                                  !hasCustomerApprovalEvidence(order))
                              }
                              onClick={() =>
                                void submitProgress(
                                  order.id,
                                  "completed_pending_approval",
                                )
                              }
                            >
                              {text("Bitirdiğimi bildir", "Report completion")}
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
                          disabled={
                            updatingWorkOrderId === order.id ||
                            !closureEvidenceReady
                          }
                          title={
                            closureEvidenceReady
                              ? undefined
                              : text(
                                  "Kapatmadan önce zorunlu teslim dosyalarını kontrol edin.",
                                  "Required closure evidence is missing.",
                                )
                          }
                          onClick={() =>
                            void submitProgress(order.id, "completed")
                          }
                        >
                          {text("Onayla ve kapat", "Approve and close")}
                        </button>
                      )}
                    {canClose && (
                      <button
                        className="secondary-button reject-button"
                        type="button"
                        onClick={() => setCancellingOrder(order)}
                      >
                        {text("İşi iptal et", "Cancel work")}
                      </button>
                    )}
                  </div>
                  {canClose &&
                    order.apiStatus === "completed_pending_approval" && (
                      <section className="closure-evidence-panel">
                        <div className="closure-evidence-heading">
                          <div>
                            <ClipboardCheck size={19} />
                            <span>
                              <strong>
                                {text(
                                  "Teslim ve kanıt dosyaları",
                                  "Closure evidence",
                                )}
                              </strong>
                              <small>
                                {text(
                                  "İş emrini kapatmadan önce dosyaları inceleyin.",
                                  "Review the files before closing the work order.",
                                )}
                              </small>
                            </span>
                          </div>
                          <em>
                            {text("{{count}} dosya", "{{count}} files", {
                              count: order.artifacts.length,
                            })}
                          </em>
                        </div>
                        {order.artifacts.length === 0 ? (
                          <p className="closure-evidence-empty">
                            {text(
                              "Henüz teslim veya kanıt dosyası yüklenmedi.",
                              "No closure evidence has been uploaded yet.",
                            )}
                          </p>
                        ) : (
                          <div className="closure-evidence-list">
                            {order.artifacts.map((artifact) => (
                              <button
                                className="closure-evidence-row"
                                type="button"
                                key={artifact.id}
                                disabled={openingArtifactId === artifact.id}
                                onClick={() =>
                                  void openArtifact(order.id, artifact)
                                }
                              >
                                <span className="closure-evidence-icon">
                                  <Eye size={18} />
                                </span>
                                <span className="closure-evidence-copy">
                                  <strong>{artifact.title}</strong>
                                  <small>
                                    {artifact.fileName} ·{" "}
                                    {formatArtifactSize(artifact.fileSize)}
                                  </small>
                                  <small>
                                    {artifact.uploadedByName ??
                                      text(
                                        "Saha personeli",
                                        "Field personnel",
                                      )}{" "}
                                    · {formatDate(artifact.createdAt)}
                                  </small>
                                </span>
                                <em>
                                  {getArtifactKindLabel(artifact.kind, text)}
                                </em>
                              </button>
                            ))}
                          </div>
                        )}
                        {!closureEvidenceReady && (
                          <p className="closure-evidence-warning">
                            {text(
                              "Zorunlu iş bitimi dosyası veya müşteri onay kanıtı eksik.",
                              "A required completion file or customer approval is missing.",
                            )}
                          </p>
                        )}
                      </section>
                    )}
                </article>
              );
            })}
          </div>
        )}
      </section>
      {cancellingOrder && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal compact-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <div>
                <span>{text("İŞ EMRİ", "WORK ORDER")}</span>
                <h2>{text("İptal gerekçesi", "Cancellation reason")}</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={() => setCancellingOrder(null)}
              >
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void submitProgress(cancellingOrder.id, "cancelled", {
                  category: String(form.get("category")),
                  reason: String(form.get("reason")),
                }).then((error) => {
                  if (!error) setCancellingOrder(null);
                });
              }}
            >
              <label className="field full-field">
                <span>{text("Kategori", "Category")}</span>
                <select name="category" required defaultValue="customer">
                  <option value="customer">
                    {text("Müşteri talebi", "Customer request")}
                  </option>
                  <option value="access">
                    {text("Saha erişimi", "Site access")}
                  </option>
                  <option value="material">
                    {text("Malzeme", "Material")}
                  </option>
                  <option value="safety">
                    {text("İş güvenliği", "Safety")}
                  </option>
                  <option value="duplicate">
                    {text("Mükerrer iş", "Duplicate work")}
                  </option>
                  <option value="other">{text("Diğer", "Other")}</option>
                </select>
              </label>
              <label className="field full-field">
                <span>{text("Açıklama", "Explanation")}</span>
                <textarea name="reason" required maxLength={1000} rows={4} />
              </label>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                >
                  {text("Vazgeç", "Back")}
                </button>
                <button className="primary-button reject-button" type="submit">
                  {text("İşi iptal et", "Cancel work")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function ArchiveScreen({
  workOrders,
  onOpenChat,
}: {
  workOrders: WorkOrder[];
  onOpenChat: (workOrder: WorkOrder) => void;
}) {
  const { text } = useUiPreferences();
  const completedOrders = [...workOrders]
    .filter((workOrder) =>
      ["completed", "cancelled"].includes(workOrder.apiStatus ?? ""),
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>{text("Arşiv", "Archive")}</h1>
          <p>
            {text(
              "Tamamlanan ve iptal edilen iş emirleri burada saklanır.",
              "Completed and cancelled work orders are kept here.",
            )}
          </p>
        </div>
        <span className="assignment-count active-count">
          {text("{{count}} arşivlenmiş iş", "{{count}} archived work orders", {
            count: completedOrders.length,
          })}
        </span>
      </div>
      {completedOrders.length === 0 ? (
        <div className="assignment-no-orders">
          <ClipboardCheck size={34} />
          <h2>{text("Arşivde iş bulunmuyor", "Archive is empty")}</h2>
          <p>
            {text(
              "Tamamlanan ve iptal edilen iş emirleri burada görünecek.",
              "Completed and cancelled work orders will appear here.",
            )}
          </p>
        </div>
      ) : (
        <div className="active-orders-list">
          {completedOrders.map((order) => (
            <article key={order.id} className="active-order-card">
              <span className={`status-badge status-${order.status}`}>
                {getLocalizedWorkOrderStatus(order.apiStatus, text)}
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
                  <span>{text("Personel", "Personnel")}</span>
                  <strong>{order.personnel}</strong>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => onOpenChat(order)}
                >
                  <MessageSquareText size={17} /> {text("Sohbet", "Chat")}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function WorkSummaryScreen({
  workOrders,
  currentPersonnelId,
}: {
  workOrders: WorkOrder[];
  currentPersonnelId?: string;
}) {
  const { language, text, formatDate } = useUiPreferences();
  const records = workOrders
    .filter(
      (workOrder) =>
        Boolean(workOrder.completionReportedAt) &&
        workOrder.assignments.some(
          (assignment) => assignment.personnelId === currentPersonnelId,
        ),
    )
    .map((workOrder) => ({ workOrder, assignment: workOrder }))
    .sort((left, right) =>
      (right.assignment.completionReportedAt ?? "").localeCompare(
        left.assignment.completionReportedAt ?? "",
      ),
    );
  const totalFieldSeconds = getTotalFieldSeconds(
    records.map(({ assignment }) => assignment),
  );
  const totalTravelSeconds = records.reduce(
    (total, { assignment }) => total + (getTravelSeconds(assignment) ?? 0),
    0,
  );

  return (
    <section className="assignment-page work-summary-page">
      <div className="page-heading">
        <div>
          <h1>{text("Çalışma özeti", "Work summary")}</h1>
          <p>
            {text(
              "Katıldığın işlerin saha ve yol sürelerini incele.",
              "Review field and travel time for work you joined.",
            )}
          </p>
        </div>
        <span className="assignment-count active-count">
          {text("{{count}} süre kaydı", "{{count}} time records", {
            count: records.length,
          })}
        </span>
      </div>

      <div className="work-summary-metrics">
        <article>
          <Timer size={19} />
          <span>{text("Toplam saha süresi", "Total field time")}</span>
          <strong>{formatDuration(totalFieldSeconds, language)}</strong>
        </article>
        <article>
          <Clock3 size={19} />
          <span>{text("Toplam yol süresi", "Total travel time")}</span>
          <strong>{formatDuration(totalTravelSeconds, language)}</strong>
        </article>
        <article>
          <ClipboardCheck size={19} />
          <span>{text("Tamamlanan kayıt", "Completed records")}</span>
          <strong>{records.length}</strong>
        </article>
      </div>

      {records.length === 0 ? (
        <div className="assignment-no-orders">
          <Timer size={34} />
          <h2>{text("Süre kaydı bulunmuyor", "No time records")}</h2>
          <p>
            {text(
              "Bitirdiğini bildirdiğin işler burada görünecek.",
              "Work you report as finished will appear here.",
            )}
          </p>
        </div>
      ) : (
        <div className="work-summary-list">
          {records.map(({ workOrder, assignment }) => (
            <article className="work-summary-record" key={workOrder.id}>
              <div>
                <strong>{workOrder.code}</strong>
                <h2>{workOrder.title}</h2>
                <p>
                  {assignment.completionReportedAt
                    ? formatDate(assignment.completionReportedAt)
                    : "-"}
                </p>
              </div>
              <dl>
                <div>
                  <dt>{text("Saha süresi", "Field time")}</dt>
                  <dd>
                    {formatDuration(assignment.billableSeconds ?? 0, language)}
                  </dd>
                </div>
                <div>
                  <dt>{text("Yol süresi", "Travel time")}</dt>
                  <dd>
                    {formatDuration(getTravelSeconds(assignment), language)}
                  </dd>
                </div>
                <div>
                  <dt>{text("İş durumu", "Work status")}</dt>
                  <dd>
                    {getLocalizedWorkOrderStatus(workOrder.apiStatus, text)}
                  </dd>
                </div>
              </dl>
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
  onEdit,
}: {
  personnel: PersonnelRecord[];
  onCreate?: () => void;
  onEdit?: (person: PersonnelRecord) => void;
}) {
  const { text } = useUiPreferences();
  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>{text("Personel", "Personnel")}</h1>
          <p>
            {text(
              "Saha ekipleri ve çalışma durumları burada listelenir.",
              "Field teams and their availability are listed here.",
            )}
          </p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {text("{{count}} personel", "{{count}} personnel", {
              count: personnel.length,
            })}
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> {text("Yeni personel", "New personnel")}
            </button>
          )}
        </div>
      </div>
      {personnel.length === 0 ? (
        <div className="assignment-no-orders">
          <Users size={34} />
          <h2>{text("Personel kaydı bulunmuyor", "No personnel records")}</h2>
          <p>
            {text(
              "Veritabanından gelen personel kayıtları burada görünecek.",
              "Personnel records from the database will appear here.",
            )}
          </p>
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
                  {localizedLabel(roleLabels, person.role, text)} ·{" "}
                  {person.email} · {person.province ?? person.region}
                </p>
              </div>
              <span className="status-badge status-active">
                {localizedLabel(personnelStatusLabels, person.status, text)}
              </span>
              {onEdit && (
                <button
                  className="icon-button"
                  type="button"
                  aria-label={text(
                    `${person.name} kaydını düzenle`,
                    `Edit ${person.name}`,
                  )}
                  title={text("Düzenle", "Edit")}
                  onClick={() => onEdit(person)}
                >
                  <Pencil size={17} />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function VehiclesScreen({
  vehicles,
  personnel,
  workOrders,
  canRelease,
  canViewHistory,
  currentPersonnelId,
  onRelease,
  onLoadHistory,
  onCreate,
  onEdit,
}: {
  vehicles: VehicleRecord[];
  personnel: PersonnelRecord[];
  workOrders: WorkOrder[];
  canRelease: boolean;
  canViewHistory: boolean;
  currentPersonnelId?: string;
  onRelease: (vehicleId: string, forced: boolean) => Promise<boolean>;
  onLoadHistory: (vehicleId: string) => Promise<VehicleAssignmentHistory[]>;
  onCreate?: () => void;
  onEdit?: (vehicle: VehicleRecord) => void;
}) {
  const { text, formatDate } = useUiPreferences();
  const [expandedVehicleId, setExpandedVehicleId] = useState<string | null>(
    null,
  );
  const [historyByVehicle, setHistoryByVehicle] = useState<
    Record<string, VehicleAssignmentHistory[]>
  >({});
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [historyErrors, setHistoryErrors] = useState<Record<string, string>>(
    {},
  );

  const loadHistory = async (vehicleId: string) => {
    setHistoryLoadingId(vehicleId);
    setHistoryErrors((current) => ({ ...current, [vehicleId]: "" }));
    try {
      const history = await onLoadHistory(vehicleId);
      setHistoryByVehicle((current) => ({
        ...current,
        [vehicleId]: history,
      }));
    } catch (historyError) {
      setHistoryErrors((current) => ({
        ...current,
        [vehicleId]:
          historyError instanceof Error
            ? historyError.message
            : text(
                "Araç geçmişi yüklenemedi.",
                "Vehicle history could not be loaded.",
              ),
      }));
    } finally {
      setHistoryLoadingId((current) =>
        current === vehicleId ? null : current,
      );
    }
  };

  const toggleHistory = (vehicleId: string) => {
    if (expandedVehicleId === vehicleId) {
      setExpandedVehicleId(null);
      return;
    }
    setExpandedVehicleId(vehicleId);
    if (!historyByVehicle[vehicleId]) void loadHistory(vehicleId);
  };

  const handleRelease = async (vehicleId: string, forced: boolean) => {
    const released = await onRelease(vehicleId, forced);
    if (released && historyByVehicle[vehicleId]) {
      await loadHistory(vehicleId);
    }
  };

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>{text("Araçlar", "Vehicles")}</h1>
          <p>
            {text(
              "Saha araçları ve kullanım durumları burada listelenir.",
              "Field vehicles and their assignment status are listed here.",
            )}
          </p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {text("{{count}} araç", "{{count}} vehicles", {
              count: vehicles.length,
            })}
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> {text("Yeni araç", "New vehicle")}
            </button>
          )}
        </div>
      </div>
      {vehicles.length === 0 ? (
        <div className="assignment-no-orders">
          <CarFront size={34} />
          <h2>{text("Araç kaydı bulunmuyor", "No vehicle records")}</h2>
          <p>
            {text(
              "Veritabanından gelen araç kayıtları burada görünecek.",
              "Vehicle records from the database will appear here.",
            )}
          </p>
        </div>
      ) : (
        <div className="directory-list">
          {vehicles.map((vehicle) => {
            const claimedByPersonnel = personnel.find(
              (person) => person.id === vehicle.claimedByPersonnelId,
            );
            const activeWorkOrder = workOrders.find(
              (workOrder) => workOrder.id === vehicle.currentWorkOrderId,
            );
            const history = historyByVehicle[vehicle.id];
            const isExpanded = expandedVehicleId === vehicle.id;
            const isLoadingHistory = historyLoadingId === vehicle.id;

            return (
              <article
                key={vehicle.id}
                className={`directory-card vehicle-directory-card ${
                  isExpanded ? "history-expanded" : ""
                }`}
              >
                <span className="metric-icon vehicle-icon">
                  <CarFront size={20} />
                </span>
                <div className="vehicle-directory-copy">
                  <h2>{vehicle.plate}</h2>
                  <p>
                    {vehicle.model} · {vehicle.province ?? vehicle.region}
                  </p>
                  {canViewHistory && vehicle.status === "assigned" && (
                    <div className="vehicle-current-assignment">
                      <span>
                        <strong>{text("İşe bağlayan:", "Attached by:")}</strong>{" "}
                        {claimedByPersonnel?.name ??
                          vehicle.claimedByPersonnelId}
                      </span>
                      {vehicle.assignedAt && (
                        <span>
                          <strong>{text("Alınma:", "Assigned:")}</strong>{" "}
                          {formatDate(vehicle.assignedAt)}
                        </span>
                      )}
                      {vehicle.currentWorkOrderId && (
                        <span>
                          <strong>{text("İş:", "Work:")}</strong>{" "}
                          {activeWorkOrder
                            ? `${activeWorkOrder.code} · ${activeWorkOrder.title}`
                            : vehicle.currentWorkOrderId}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="directory-actions">
                  <span
                    className={`status-badge ${vehicle.status === "available" ? "status-active" : "status-approval"}`}
                  >
                    {vehicle.status === "available"
                      ? text("Müsait", "Available")
                      : vehicle.status === "assigned"
                        ? text("İşte kullanımda", "Attached to work")
                        : vehicle.status}
                  </span>
                  {canViewHistory && (
                    <button
                      className="secondary-button vehicle-history-toggle"
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleHistory(vehicle.id)}
                    >
                      <ChevronDown size={16} aria-hidden="true" />
                      {text("Geçmiş", "History")}
                    </button>
                  )}
                  {vehicle.status === "assigned" &&
                    activeWorkOrder?.vehicleRequired && (
                      <span className="status-badge status-approval">
                        {text("Araç zorunlu", "Vehicle required")}
                      </span>
                    )}
                  {vehicle.status === "assigned" &&
                    (canRelease ||
                      Boolean(
                        !activeWorkOrder?.vehicleRequired &&
                        currentPersonnelId &&
                        activeWorkOrder?.activePersonnelIds.includes(
                          currentPersonnelId,
                        ),
                      )) && (
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() =>
                          void handleRelease(vehicle.id, canRelease)
                        }
                      >
                        {canRelease
                          ? text("Zorla bırak", "Force release")
                          : text("Aracı bırak", "Release vehicle")}
                      </button>
                    )}
                  {onEdit && (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={text(
                        `${vehicle.plate} kaydını düzenle`,
                        `Edit ${vehicle.plate}`,
                      )}
                      title={text("Düzenle", "Edit")}
                      onClick={() => onEdit(vehicle)}
                    >
                      <Pencil size={17} />
                    </button>
                  )}
                </div>
                {canViewHistory && isExpanded && (
                  <div className="vehicle-history-panel">
                    <div className="vehicle-history-heading">
                      <div>
                        <h3>{text("Kullanım geçmişi", "Usage history")}</h3>
                        <p>
                          {text(
                            "Personel, iş ve zimmet zamanları",
                            "Personnel, work and assignment times",
                          )}
                        </p>
                      </div>
                      {history && (
                        <span>
                          {text("{{count}} kayıt", "{{count}} records", {
                            count: history.length,
                          })}
                        </span>
                      )}
                    </div>
                    {isLoadingHistory ? (
                      <div className="vehicle-history-state">
                        <RefreshCw className="spin" size={18} />
                        {text("Geçmiş yükleniyor...", "Loading history...")}
                      </div>
                    ) : historyErrors[vehicle.id] ? (
                      <div className="vehicle-history-state vehicle-history-error">
                        <span>{historyErrors[vehicle.id]}</span>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => void loadHistory(vehicle.id)}
                        >
                          {text("Tekrar dene", "Try again")}
                        </button>
                      </div>
                    ) : !history || history.length === 0 ? (
                      <div className="vehicle-history-state">
                        {text(
                          "Bu araç için henüz kullanım kaydı yok.",
                          "This vehicle has no usage records yet.",
                        )}
                      </div>
                    ) : (
                      <ol className="vehicle-history-list">
                        {history.map((assignment) => (
                          <li key={assignment.id}>
                            <span className="vehicle-history-marker" />
                            <div className="vehicle-history-main">
                              <strong>
                                {assignment.workOrderCode ??
                                  assignment.workOrderId}
                              </strong>
                              <span>
                                {assignment.workOrderTitle ??
                                  text(
                                    "İş başlığı bulunamadı",
                                    "Work title unavailable",
                                  )}
                              </span>
                              <small>
                                {text("Bağlayan:", "Attached by:")}{" "}
                                {assignment.claimedByPersonnelName ??
                                  assignment.claimedByPersonnelId}
                              </small>
                            </div>
                            <div className="vehicle-history-dates">
                              <span>
                                {text("Alındı:", "Assigned:")}{" "}
                                {formatDate(assignment.assignedAt)}
                              </span>
                              <span>
                                {assignment.releasedAt
                                  ? text(
                                      "Bırakıldı: {{date}}",
                                      "Released: {{date}}",
                                      {
                                        date: formatDate(assignment.releasedAt),
                                      },
                                    )
                                  : text(
                                      "Halen zimmetli",
                                      "Currently assigned",
                                    )}
                              </span>
                              {assignment.releasedByName && (
                                <small>
                                  {text("Bırakan:", "Released by:")}{" "}
                                  {assignment.releasedByName}
                                </small>
                              )}
                              {assignment.releaseNote && (
                                <small>
                                  {text("Not:", "Note:")}{" "}
                                  {assignment.releaseNote}
                                </small>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function SitesScreen({
  sites,
  onCreate,
  onEdit,
}: {
  sites: SiteRecord[];
  onCreate?: () => void;
  onEdit?: (site: SiteRecord) => void;
}) {
  const { text } = useUiPreferences();
  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>{text("Saha kayıtları", "Sites")}</h1>
          <p>
            {text(
              "Operasyon sahaları ve güncel durumları burada listelenir.",
              "Operational sites and their current details are listed here.",
            )}
          </p>
        </div>
        <div className="page-heading-actions">
          <span className="assignment-count active-count">
            {text("{{count}} saha", "{{count}} sites", { count: sites.length })}
          </span>
          {onCreate && (
            <button className="primary-button" type="button" onClick={onCreate}>
              <Plus size={17} /> {text("Yeni saha", "New site")}
            </button>
          )}
        </div>
      </div>
      {sites.length === 0 ? (
        <div className="assignment-no-orders">
          <Building2 size={34} />
          <h2>{text("Saha kaydı bulunmuyor", "No site records")}</h2>
          <p>
            {text(
              "Veritabanından gelen saha kayıtları burada görünecek.",
              "Site records from the database will appear here.",
            )}
          </p>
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
              {onEdit && (
                <button
                  className="icon-button"
                  type="button"
                  aria-label={text(
                    `${site.name} kaydını düzenle`,
                    `Edit ${site.name}`,
                  )}
                  title={text("Düzenle", "Edit")}
                  onClick={() => onEdit(site)}
                >
                  <Pencil size={17} />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ManagementResourceDialog({
  resource,
  record,
  sites,
  accessToken,
  onClose,
  onSaved,
}: {
  resource: ManagementResource;
  record?: ManagementRecord;
  sites: SiteRecord[];
  accessToken: string;
  onClose: () => void;
  onSaved: (
    resource: ManagementResource,
    value: ApiPersonnel | ApiVehicle | SiteRecord,
    isEditing: boolean,
  ) => void;
}) {
  const { text } = useUiPreferences();
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [qualifications, setQualifications] = useState<
    PersonnelQualification[]
  >([]);
  const [qualificationError, setQualificationError] = useState("");
  const [isQualificationSaving, setIsQualificationSaving] = useState(false);
  const isEditing = Boolean(record);
  const labels = {
    personnel: {
      eyebrow: text("KULLANICI YÖNETİMİ", "USER MANAGEMENT"),
      title: isEditing
        ? text("Personeli düzenle", "Edit personnel")
        : text("Yeni personel", "New personnel"),
    },
    vehicle: {
      eyebrow: text("ARAÇ YÖNETİMİ", "VEHICLE MANAGEMENT"),
      title: isEditing
        ? text("Aracı düzenle", "Edit vehicle")
        : text("Yeni araç", "New vehicle"),
    },
    site: {
      eyebrow: text("COĞRAFİ YÖNETİM", "GEOGRAPHIC MANAGEMENT"),
      title: isEditing
        ? text("Sahayı düzenle", "Edit site")
        : text("Yeni saha", "New site"),
    },
  }[resource];
  const personnelRecord =
    resource === "personnel"
      ? (record as PersonnelRecord | undefined)
      : undefined;
  const vehicleRecord =
    resource === "vehicle" ? (record as VehicleRecord | undefined) : undefined;
  const siteRecord =
    resource === "site" ? (record as SiteRecord | undefined) : undefined;

  useEffect(() => {
    if (resource !== "personnel" || !record?.id) return;
    let cancelled = false;
    void fetch(`${API_URL}/personnel/${record.id}/qualifications`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (response) => {
        const result = (await response.json()) as
          PersonnelQualification[] | { message?: string };
        if (!response.ok || !Array.isArray(result))
          throw new Error(
            !Array.isArray(result)
              ? result.message
              : text(
                  "Yeterlilikler yüklenemedi.",
                  "Qualifications could not be loaded.",
                ),
          );
        if (!cancelled) setQualifications(result);
      })
      .catch((loadError: unknown) => {
        if (!cancelled)
          setQualificationError(
            loadError instanceof Error
              ? loadError.message
              : text(
                  "Yeterlilikler yüklenemedi.",
                  "Qualifications could not be loaded.",
                ),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, record?.id, resource, text]);

  const saveQualification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!record?.id) return;
    const form = new FormData(event.currentTarget);
    setQualificationError("");
    setIsQualificationSaving(true);
    try {
      const response = await fetch(
        `${API_URL}/personnel/${record.id}/qualifications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            code: String(form.get("qualificationCode")),
            title: String(form.get("qualificationTitle")),
            expiresAt:
              String(form.get("qualificationExpiresAt") ?? "") || undefined,
            verified: true,
          }),
        },
      );
      const result = (await response.json()) as
        PersonnelQualification | { message?: string | string[] };
      if (!response.ok || !("id" in result)) {
        const message = "message" in result ? result.message : undefined;
        throw new Error(
          Array.isArray(message)
            ? message.join(" ")
            : message ||
                text(
                  "Yeterlilik kaydedilemedi.",
                  "Qualification could not be saved.",
                ),
        );
      }
      setQualifications((current) =>
        [...current.filter((item) => item.code !== result.code), result].sort(
          (left, right) => left.code.localeCompare(right.code),
        ),
      );
      event.currentTarget.reset();
    } catch (saveError) {
      setQualificationError(
        saveError instanceof Error
          ? saveError.message
          : text(
              "Yeterlilik kaydedilemedi.",
              "Qualification could not be saved.",
            ),
      );
    } finally {
      setIsQualificationSaving(false);
    }
  };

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
    } else if (resource === "personnel") {
      const site = sites.find(
        (candidate) => candidate.id === String(form.get("siteId")),
      );
      if (!site && !isEditing) {
        setError(text("Geçerli bir saha seçin.", "Select a valid site."));
        return;
      }
      payload = {
        fullName: String(form.get("fullName")),
        email: String(form.get("email")),
        ...(isEditing
          ? {}
          : { initialPassword: String(form.get("initialPassword")) }),
        role: String(form.get("role")),
        region: site?.region ?? personnelRecord?.region,
        province: site?.province ?? personnelRecord?.province,
        ...(site ? { siteId: site.id } : {}),
      };
    } else {
      const site = sites.find(
        (candidate) => candidate.id === String(form.get("siteId")),
      );
      if (!site) {
        setError(text("Geçerli bir saha seçin.", "Select a valid site."));
        return;
      }
      payload = {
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
        `${API_URL}/${resource === "personnel" ? "personnel" : resource === "vehicle" ? "vehicles" : "sites"}${record ? `/${record.id}` : ""}`,
        {
          method: isEditing ? "PATCH" : "POST",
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
            : message ||
                text("Kayıt oluşturulamadı.", "Record could not be saved."),
        );
      }
      onSaved(resource, result, isEditing);
      onClose();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : text("Kayıt oluşturulamadı.", "Record could not be saved."),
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
            aria-label={text("Pencereyi kapat", "Close dialog")}
            title={text("Kapat", "Close")}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          {resource === "personnel" && (
            <>
              <label className="field full-field">
                <span>{text("Ad soyad", "Full name")}</span>
                <input
                  name="fullName"
                  defaultValue={personnelRecord?.name}
                  required
                />
              </label>
              <label className="field full-field">
                <span>{text("E-posta", "Email")}</span>
                <input
                  name="email"
                  type="email"
                  defaultValue={personnelRecord?.email}
                  required
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>{text("Rol", "Role")}</span>
                  <select
                    name="role"
                    defaultValue={personnelRecord?.role ?? "personnel"}
                    required
                  >
                    <option value="personnel">
                      {text("Saha personeli", "Field personnel")}
                    </option>
                    <option value="field_manager">
                      {text("Saha sorumlusu", "Site manager")}
                    </option>
                    <option value="province_manager">
                      {text("İl sorumlusu", "Province manager")}
                    </option>
                    <option value="region_manager">
                      {text("Bölge sorumlusu", "Region manager")}
                    </option>
                    <option value="superadmin">
                      {text("Süperadmin", "Superadmin")}
                    </option>
                  </select>
                </label>
                {!isEditing && (
                  <label className="field">
                    <span>{text("İlk parola", "Initial password")}</span>
                    <input
                      name="initialPassword"
                      type="password"
                      minLength={8}
                      required
                    />
                  </label>
                )}
              </div>
              <label className="field full-field management-site-field">
                <span>{text("Bağlı saha", "Assigned site")}</span>
                <select
                  name="siteId"
                  defaultValue={personnelRecord?.siteId ?? ""}
                  required={!isEditing}
                >
                  <option value="" disabled={!isEditing}>
                    {isEditing
                      ? text("Saha ataması yok", "No site assignment")
                      : text("Saha seçin", "Select a site")}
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
                  <span>{text("Plaka", "Plate")}</span>
                  <input
                    name="plate"
                    defaultValue={vehicleRecord?.plate}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Model", "Model")}</span>
                  <input
                    name="model"
                    defaultValue={vehicleRecord?.model}
                    required
                  />
                </label>
              </div>
              <label className="field full-field management-site-field">
                <span>{text("Bağlı saha", "Assigned site")}</span>
                <select
                  name="siteId"
                  defaultValue={vehicleRecord?.siteId ?? ""}
                  required
                >
                  <option value="" disabled>
                    {text("Saha seçin", "Select a site")}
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
                  <span>{text("Saha kodu", "Site code")}</span>
                  <input name="code" defaultValue={siteRecord?.code} required />
                </label>
                <label className="field">
                  <span>{text("Map pin kodu", "Map pin code")}</span>
                  <input
                    name="mapPinCode"
                    defaultValue={siteRecord?.mapPinCode}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Saha adı", "Site name")}</span>
                  <input name="name" defaultValue={siteRecord?.name} required />
                </label>
                <label className="field">
                  <span>{text("Adres", "Address")}</span>
                  <input
                    name="address"
                    defaultValue={siteRecord?.address}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Bölge", "Region")}</span>
                  <input
                    name="region"
                    defaultValue={siteRecord?.region}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Bölge kodu", "Region code")}</span>
                  <input
                    name="regionCode"
                    defaultValue={siteRecord?.regionCode}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("İl", "Province")}</span>
                  <input
                    name="province"
                    defaultValue={siteRecord?.province}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("İl kodu", "Province code")}</span>
                  <input
                    name="provinceCode"
                    defaultValue={siteRecord?.provinceCode}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Enlem", "Latitude")}</span>
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    defaultValue={siteRecord?.latitude}
                    required
                  />
                </label>
                <label className="field">
                  <span>{text("Boylam", "Longitude")}</span>
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    defaultValue={siteRecord?.longitude}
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
              {text("Vazgeç", "Cancel")}
            </button>
            <button
              className="primary-button"
              type="submit"
              disabled={isSaving}
            >
              {isSaving
                ? text("Kaydediliyor…", "Saving…")
                : isEditing
                  ? text("Değişiklikleri kaydet", "Save changes")
                  : text("Kaydı oluştur", "Create record")}
            </button>
          </div>
        </form>
        {resource === "personnel" && isEditing && (
          <section className="qualification-manager">
            <div>
              <strong>
                {text("Yetkinlik ve sertifikalar", "Qualifications")}
              </strong>
              <small>
                {text(
                  "Doğrulanmış ve süresi geçmemiş kayıtlar iş uygunluğunda kullanılır.",
                  "Verified, non-expired records are used for work eligibility.",
                )}
              </small>
            </div>
            {qualifications.length > 0 && (
              <div className="operations-chip-list">
                {qualifications.map((qualification) => (
                  <span key={qualification.id}>
                    {qualification.code} · {qualification.title}
                    {qualification.expiresAt
                      ? ` · ${new Date(qualification.expiresAt).toLocaleDateString()}`
                      : ""}
                  </span>
                ))}
              </div>
            )}
            <form className="qualification-form" onSubmit={saveQualification}>
              <input
                name="qualificationCode"
                required
                maxLength={40}
                placeholder={text("Kod (örn. İSG-A)", "Code (e.g. HSE-A)")}
              />
              <input
                name="qualificationTitle"
                required
                maxLength={160}
                placeholder={text("Yeterlilik adı", "Qualification title")}
              />
              <input name="qualificationExpiresAt" type="date" />
              <button
                className="secondary-button"
                disabled={isQualificationSaving}
              >
                {text("Doğrula ve kaydet", "Verify and save")}
              </button>
            </form>
            {qualificationError && (
              <p className="login-error management-error" role="alert">
                {qualificationError}
              </p>
            )}
          </section>
        )}
      </section>
    </div>
  );
}

const outboxStatusLabels: Record<OutboxStatus, readonly [string, string]> = {
  pending: ["Kuyrukta", "Queued"],
  processing: ["İşleniyor", "Processing"],
  completed: ["Tamamlandı", "Completed"],
  failed: ["Başarısız", "Failed"],
};

const outboxTypeLabels: Record<OutboxEvent["type"], readonly [string, string]> =
  {
    work_order_created: ["Grup oluşturma", "Group creation"],
    work_order_claimed: ["Personel eşitleme", "Personnel sync"],
    work_order_updated: ["İş emri güncelleme", "Work order update"],
    work_order_reapproval_responded: [
      "Yeniden onay eşitleme",
      "Reapproval sync",
    ],
    work_order_status_changed: ["Durum eşitleme", "Status sync"],
  };

function IntegrationScreen({ accessToken }: { accessToken: string }) {
  const { text, formatDate } = useUiPreferences();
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
              ? (result.message ??
                  text(
                    "Entegrasyon kayıtları alınamadı.",
                    "Integration records could not be loaded.",
                  ))
              : text(
                  "Entegrasyon kayıtları alınamadı.",
                  "Integration records could not be loaded.",
                ),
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
              : text(
                  "Entegrasyon kayıtları alınamadı.",
                  "Integration records could not be loaded.",
                ),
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
  }, [accessToken, reloadKey, statusFilter, text]);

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
        throw new Error(
          result?.message ??
            text(
              "Event yeniden kuyruğa alınamadı.",
              "Event could not be requeued.",
            ),
        );
      setReloadKey((current) => current + 1);
    } catch (retryError) {
      setError(
        retryError instanceof Error
          ? retryError.message
          : text(
              "Event yeniden kuyruğa alınamadı.",
              "Event could not be requeued.",
            ),
      );
    } finally {
      setRetryingId(null);
    }
  };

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
          <h1>{text("RotaChat entegrasyonu", "RotaChat integration")}</h1>
          <p>
            {text(
              "İş emri olaylarının sohbet sistemine aktarım durumunu izleyin.",
              "Monitor work order events as they are transferred to the chat system.",
            )}
          </p>
        </div>
        <button
          className="secondary-button"
          type="button"
          disabled={isLoading}
          onClick={() => setReloadKey((current) => current + 1)}
        >
          <RefreshCw size={17} /> {text("Yenile", "Refresh")}
        </button>
      </div>

      <div
        className="integration-summary"
        aria-label={text("Entegrasyon durumu", "Integration status")}
      >
        <button
          type="button"
          className={statusFilter === "failed" ? "selected" : ""}
          onClick={() => setStatusFilter("failed")}
        >
          <span>{text("Başarısız", "Failed")}</span>
          <strong>{summary.failed}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "pending" ? "selected" : ""}
          onClick={() => setStatusFilter("pending")}
        >
          <span>{text("Kuyrukta", "Queued")}</span>
          <strong>{summary.pending}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "processing" ? "selected" : ""}
          onClick={() => setStatusFilter("processing")}
        >
          <span>{text("İşleniyor", "Processing")}</span>
          <strong>{summary.processing}</strong>
        </button>
        <button
          type="button"
          className={statusFilter === "completed" ? "selected" : ""}
          onClick={() => setStatusFilter("completed")}
        >
          <span>{text("Tamamlandı", "Completed")}</span>
          <strong>{summary.completed}</strong>
        </button>
      </div>

      <div className="integration-panel">
        <div className="integration-toolbar">
          <div>
            <h2>{text("Olay geçmişi", "Event history")}</h2>
            <span>
              {text(
                "Son {{visible}} / toplam {{total}} kayıt",
                "Latest {{visible}} / {{total}} records",
                { visible: data?.items.length ?? 0, total: summary.total },
              )}
            </span>
          </div>
          <div
            className="integration-filters"
            role="tablist"
            aria-label={text("Olay durumu", "Event status")}
          >
            {(
              [
                ["all", text("Tümü", "All")],
                ["failed", text("Başarısız", "Failed")],
                ["pending", text("Kuyrukta", "Queued")],
                ["processing", text("İşleniyor", "Processing")],
                ["completed", text("Tamamlandı", "Completed")],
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
                <th>{text("İş emri", "Work order")}</th>
                <th>{text("Olay", "Event")}</th>
                <th>{text("Durum", "Status")}</th>
                <th>{text("Deneme", "Attempts")}</th>
                <th>{text("Zaman", "Time")}</th>
                <th>{text("Son hata", "Last error")}</th>
                <th>
                  <span className="sr-only">{text("İşlem", "Action")}</span>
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
                  <td>{localizedLabel(outboxTypeLabels, event.type, text)}</td>
                  <td>
                    <span
                      className={`status-badge integration-status-${event.status}`}
                    >
                      {localizedLabel(outboxStatusLabels, event.status, text)}
                    </span>
                  </td>
                  <td>{event.attempts}</td>
                  <td>
                    <span>{formatDate(event.createdAt)}</span>
                    {event.status === "failed" && (
                      <small>
                        {text("Sonraki: {{date}}", "Next: {{date}}", {
                          date: formatDate(event.availableAt),
                        })}
                      </small>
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
                          ? text("Kuyruklanıyor", "Requeuing")
                          : text("Yeniden dene", "Try again")}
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
              <strong>{text("Olaylar yükleniyor", "Loading events")}</strong>
            </div>
          )}
          {!isLoading && data?.items.length === 0 && (
            <div className="empty-state">
              <Workflow size={25} />
              <strong>
                {text(
                  "Bu durumda olay bulunmuyor",
                  "No events with this status",
                )}
              </strong>
              <span>
                {text(
                  "Worker kayıtları burada otomatik güncellenir.",
                  "Worker records update here automatically.",
                )}
              </span>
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
  accountId: string;
  personnelId?: string;
  email: string;
  role: string;
  region: string;
  province: string;
  site: string;
  status: string;
  accessScope: string;
};

const roleLabels: Record<string, readonly [string, string]> = {
  personnel: ["Saha personeli", "Field personnel"],
  field_manager: ["Saha sorumlusu", "Site manager"],
  province_manager: ["İl sorumlusu", "Province manager"],
  region_manager: ["Bölge sorumlusu", "Region manager"],
  superadmin: ["Süperadmin", "Superadmin"],
};
const personnelStatusLabels: Record<string, readonly [string, string]> = {
  available: ["Müsait", "Available"],
  busy: ["Meşgul", "Busy"],
  paused: ["Molada", "Paused"],
  offline: ["Çevrim dışı", "Offline"],
  assigned: ["Atanmış", "Assigned"],
  unavailable: ["Müsait değil", "Unavailable"],
  on_leave: ["İzinli", "On leave"],
};
const localizedLabel = (
  labels: Record<string, readonly [string, string]>,
  value: string,
  text: UiText,
) => {
  const label = labels[value];
  return label ? text(label[0], label[1]) : value;
};

function toProfileInfo(
  user: AuthSession["user"],
  personnelRecord: PersonnelRecord | undefined,
  sites: SiteRecord[],
  text: UiText,
  language: "tr" | "en",
): ProfileInfo {
  const fallbackName = user.email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map(
      (part) =>
        part
          .charAt(0)
          .toLocaleUpperCase(language === "tr" ? "tr-TR" : "en-GB") +
        part.slice(1),
    )
    .join(" ");
  const fullName =
    user.fullName?.trim() ||
    fallbackName ||
    text("RotaTakip kullanıcısı", "RotaTakip user");
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? fullName;
  const lastName = parts.slice(1).join(" ") || "-";
  const site = sites.find(
    (candidate) => candidate.id === (personnelRecord?.siteId ?? user.siteId),
  );
  return {
    initials: parts
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toLocaleUpperCase(language === "tr" ? "tr-TR" : "en-GB"),
    fullName,
    firstName,
    lastName,
    accountId: user.id,
    personnelId: personnelRecord?.id ?? user.personnelId,
    email: user.email,
    role: localizedLabel(roleLabels, user.role, text),
    province:
      personnelRecord?.province ||
      user.province ||
      text("Tüm iller", "All provinces"),
    site: site
      ? `${site.code} · ${site.name}`
      : text("Tüm sahalar", "All sites"),
    status: personnelRecord
      ? localizedLabel(personnelStatusLabels, personnelRecord.status, text)
      : text("Hesap etkin", "Account active"),
    accessScope:
      user.role === "superadmin" || personnelRecord?.globalScope
        ? text("Global erişim", "Global access")
        : text("Atanmış operasyon alanı", "Assigned operational scope"),
    region:
      [user.region, user.province].filter(Boolean).join(" / ") ||
      text("Tüm bölgeler", "All regions"),
  };
}

function ProfileScreen({
  profile,
  onLogout,
}: {
  profile: ProfileInfo;
  onLogout: () => void;
}) {
  const { language, setLanguage, theme, setTheme, text } = useUiPreferences();
  return (
    <section className="assignment-page profile-page">
      <div className="page-heading">
        <div>
          <h1>{text("Profilim", "My profile")}</h1>
          <p>
            {text(
              "Hesap, operasyon kapsamı ve arayüz tercihlerinizi yönetin.",
              "Manage your account information and interface preferences.",
            )}
          </p>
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
            <dt>{text("Ad", "First name")}</dt>
            <dd>{profile.firstName}</dd>
          </div>
          <div>
            <dt>{text("Soyad", "Last name")}</dt>
            <dd>{profile.lastName}</dd>
          </div>
          <div>
            <dt>{text("E-posta", "Email")}</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>{text("Rol", "Role")}</dt>
            <dd>{profile.role}</dd>
          </div>
          <div>
            <dt>{text("Hesap kimliği", "Account ID")}</dt>
            <dd className="profile-code">{profile.accountId}</dd>
          </div>
          {profile.personnelId && (
            <div>
              <dt>{text("Personel kimliği", "Personnel ID")}</dt>
              <dd className="profile-code">{profile.personnelId}</dd>
            </div>
          )}
          <div>
            <dt>{text("Sorumlu bölge", "Area of responsibility")}</dt>
            <dd>{profile.region}</dd>
          </div>
          <div>
            <dt>{text("Sorumlu il", "Province")}</dt>
            <dd>{profile.province}</dd>
          </div>
          <div>
            <dt>{text("Saha", "Site")}</dt>
            <dd>{profile.site}</dd>
          </div>
          <div>
            <dt>{text("Personel durumu", "Personnel status")}</dt>
            <dd>{profile.status}</dd>
          </div>
          <div>
            <dt>{text("Erişim kapsamı", "Access scope")}</dt>
            <dd>{profile.accessScope}</dd>
          </div>
        </dl>
        <section
          className="profile-preferences"
          aria-labelledby="profile-preferences-title"
        >
          <div>
            <h3 id="profile-preferences-title">
              {text("Görünüm ve dil", "Appearance and language")}
            </h3>
            <p>
              {text(
                "Seçimleriniz bu cihazda otomatik olarak saklanır.",
                "Your choices are saved automatically on this device.",
              )}
            </p>
          </div>
          <div className="preference-setting-row">
            <span>{text("Dil", "Language")}</span>
            <div className="settings-segmented" role="radiogroup">
              {(["tr", "en"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={language === value}
                  className={language === value ? "selected" : ""}
                  onClick={() => setLanguage(value)}
                >
                  {value === "tr" ? "Türkçe" : "English"}
                </button>
              ))}
            </div>
          </div>
          <div className="preference-setting-row">
            <span>{text("Tema", "Theme")}</span>
            <div className="settings-segmented" role="radiogroup">
              {(["light", "dark"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme === value}
                  className={theme === value ? "selected" : ""}
                  onClick={() => setTheme(value)}
                >
                  {value === "light" ? <Sun size={16} /> : <Moon size={16} />}
                  {value === "light"
                    ? text("Açık", "Light")
                    : text("Koyu", "Dark")}
                </button>
              ))}
            </div>
          </div>
        </section>
        <button
          className="secondary-button profile-logout"
          type="button"
          onClick={onLogout}
        >
          <LogOut size={17} /> {text("Çıkış yap", "Sign out")}
        </button>
      </article>
    </section>
  );
}

type AgendaEvent = {
  id: string;
  at: string;
  kind: "start" | "deadline";
  workOrder: WorkOrder;
};

function OperationsAgendaScreen({
  workOrders,
  onOpenDetail,
}: {
  workOrders: WorkOrder[];
  onOpenDetail: (workOrderId: string) => void;
}) {
  const { text, formatDate } = useUiPreferences();
  const events = useMemo(() => {
    const result: AgendaEvent[] = [];
    for (const workOrder of workOrders) {
      if (workOrder.plannedStartAt) {
        result.push({
          id: `${workOrder.id}-start`,
          at: workOrder.plannedStartAt,
          kind: "start",
          workOrder,
        });
      }
      if (workOrder.targetCompletionAt) {
        result.push({
          id: `${workOrder.id}-deadline`,
          at: workOrder.targetCompletionAt,
          kind: "deadline",
          workOrder,
        });
      }
    }
    return result.sort((left, right) => left.at.localeCompare(right.at));
  }, [workOrders]);
  const groups = useMemo(() => {
    const grouped = new Map<string, AgendaEvent[]>();
    for (const event of events) {
      const day = event.at.slice(0, 10);
      grouped.set(day, [...(grouped.get(day) ?? []), event]);
    }
    return [...grouped.entries()];
  }, [events]);

  return (
    <section className="assignment-page agenda-page">
      <div className="page-heading">
        <div>
          <h1>{text("Operasyon ajandası", "Operations agenda")}</h1>
          <p>
            {text(
              "Hedef bitişleri ve SLA durumlarını takip edin.",
              "Track target completion dates and SLA status.",
            )}
          </p>
        </div>
        <span className="count-pill">
          {text("{{count}} olay", "{{count}} events", {
            count: events.length,
          })}
        </span>
      </div>
      {groups.length === 0 ? (
        <div className="empty-state agenda-empty">
          <CalendarDays size={28} />
          <strong>
            {text("Planlanmış iş bulunmuyor", "No scheduled work")}
          </strong>
          <span>
            {text(
              "Hedef bitiş tarihi verilen işler burada görünecek.",
              "Work with target completion dates appears here.",
            )}
          </span>
        </div>
      ) : (
        <div className="agenda-groups">
          {groups.map(([day, dayEvents]) => (
            <section className="agenda-day" key={day}>
              <header>
                <CalendarDays size={18} />
                <h2>{formatDate(`${day}T12:00:00`, { dateStyle: "full" })}</h2>
                <span>{dayEvents.length}</span>
              </header>
              <ol>
                {dayEvents.map((event) => (
                  <li key={event.id}>
                    <time dateTime={event.at}>
                      {formatDate(event.at, { timeStyle: "short" })}
                    </time>
                    <span
                      className={`agenda-event-kind agenda-event-${event.kind}`}
                    >
                      {event.kind === "start"
                        ? text("Başlangıç", "Start")
                        : text("Hedef bitiş", "Deadline")}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(event.workOrder.id)}
                    >
                      <strong>{event.workOrder.code}</strong>
                      <span>{event.workOrder.title}</span>
                      <small>
                        {event.workOrder.province} · {event.workOrder.location}
                      </small>
                    </button>
                    <span
                      className={`priority-badge priority-${event.workOrder.priority}`}
                    >
                      {localizedLabel(
                        priorityLabels,
                        event.workOrder.priority,
                        text,
                      )}
                    </span>
                    <span
                      className={`sla-badge sla-${event.workOrder.slaStatus}`}
                    >
                      {localizedLabel(
                        slaStatusLabels,
                        event.workOrder.slaStatus,
                        text,
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

function App() {
  const { language, text, formatDate } = useUiPreferences();
  const [session, setSession] = useState<AuthSession | null>(() => {
    const stored = sessionStorage.getItem("rotatakip:session");
    return stored ? (JSON.parse(stored) as AuthSession) : null;
  });
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [workOrderTemplates, setWorkOrderTemplates] = useState<
    WorkOrderTemplate[]
  >([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | WorkStatus>("all");
  const [slaFilter, setSlaFilter] = useState<SlaFilter>("all");
  const [regionFilter, setRegionFilter] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const [workTypeFilter, setWorkTypeFilter] = useState("");
  const [rotaChatDraft] = useState<RotaChatWorkDraft | null>(
    readRotaChatWorkDraft,
  );
  const [isModalOpen, setIsModalOpen] = useState(Boolean(rotaChatDraft));
  const [offlineQueueCount, setOfflineQueueCount] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_WORK_QUEUE_KEY) ?? "[]")
        .length as number;
    } catch {
      return 0;
    }
  });
  const [chatWorkOrder, setChatWorkOrder] = useState<WorkOrder | null>(null);
  const [detailWorkOrderId, setDetailWorkOrderId] = useState<string | null>(
    null,
  );
  const [managementResource, setManagementResource] =
    useState<ManagementResource | null>(null);
  const [managementRecord, setManagementRecord] =
    useState<ManagementRecord | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [selectedCandidatePersonnelIds, setSelectedCandidatePersonnelIds] =
    useState<string[]>([]);
  const [selectedEligibleVehicleIds, setSelectedEligibleVehicleIds] = useState<
    string[]
  >([]);
  const [requiredPersonnelCount, setRequiredPersonnelCount] = useState(1);
  const [selectedWorkType, setSelectedWorkType] = useState("fault_response");
  const [isVehicleRequired, setIsVehicleRequired] = useState(false);
  const [draftQualifications, setDraftQualifications] = useState<
    WorkOrderQualification[]
  >([]);
  const [isDeadlineEnabled, setIsDeadlineEnabled] = useState(false);
  const [assignmentPicker, setAssignmentPicker] = useState<
    "personnel" | "vehicle" | null
  >(null);
  const [draftChecklist, setDraftChecklist] = useState<DraftChecklistItem[]>(
    [],
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState<
    | "overview"
    | "assignment"
    | "active"
    | "personnel"
    | "vehicles"
    | "sites"
    | "archive"
    | "agenda"
    | "workSummary"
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
        setWorkOrders(
          result.map((workOrder) => toUiWorkOrder(workOrder, text, formatDate)),
        );
      } catch {
        // Backend geçici olarak kapalıysa mevcut ekran açık kalır.
      }
    };

    void loadWorkOrders();
    const refreshTimer = window.setInterval(() => {
      void loadWorkOrders();
    }, 5000);
    return () => window.clearInterval(refreshTimer);
  }, [formatDate, session, text]);

  useEffect(() => {
    if (!session || !navigator.onLine) return;
    const synchronizeOfflineQueue = async () => {
      let queue: Array<Record<string, unknown>> = [];
      try {
        queue = JSON.parse(
          localStorage.getItem(OFFLINE_WORK_QUEUE_KEY) ?? "[]",
        ) as Array<Record<string, unknown>>;
      } catch {
        localStorage.removeItem(OFFLINE_WORK_QUEUE_KEY);
      }
      if (!queue.length) return;
      const pending: Array<Record<string, unknown>> = [];
      for (const payload of queue) {
        try {
          const response = await fetch(`${API_URL}/work-orders`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
            body: JSON.stringify(payload),
          });
          if (!response.ok) pending.push(payload);
        } catch {
          pending.push(payload);
        }
      }
      localStorage.setItem(OFFLINE_WORK_QUEUE_KEY, JSON.stringify(pending));
      setOfflineQueueCount(pending.length);
    };
    void synchronizeOfflineQueue();
    window.addEventListener("online", synchronizeOfflineQueue);
    return () => window.removeEventListener("online", synchronizeOfflineQueue);
  }, [session]);

  useEffect(() => {
    if (!session || !getRolePermissions(session.user.role).canCreateWorkOrder)
      return;
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/work-order-templates`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (response.ok)
          setWorkOrderTemplates((await response.json()) as WorkOrderTemplate[]);
      } catch {
        // Şablonlar alınamazsa normal iş oluşturma akışı kullanılabilir.
      }
    })();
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
            globalScope: person.globalScope,
            status: person.availabilityStatus,
            qualifications: person.qualifications,
          })),
        );
      } catch {
        // Personel listesi geçici olarak alınamazsa atama alanı boş kalır.
      }
    })();
  }, [session]);

  const filteredWorkOrders = useMemo(() => {
    return workOrders.filter((workOrder) => {
      const matchesFilter =
        activeFilter === "all" || workOrder.status === activeFilter;
      const matchesSla =
        slaFilter === "all" ||
        (slaFilter === "attention"
          ? ["approaching", "overdue", "breached"].includes(workOrder.slaStatus)
          : workOrder.slaStatus === slaFilter);
      return (
        matchesFilter &&
        matchesSla &&
        (!regionFilter || workOrder.region === regionFilter) &&
        (!provinceFilter || workOrder.province === provinceFilter) &&
        (!siteFilter || workOrder.siteId === siteFilter) &&
        (!workTypeFilter || workOrder.workType === workTypeFilter) &&
        matchesWorkOrderSearch(workOrder, search)
      );
    });
  }, [
    activeFilter,
    provinceFilter,
    regionFilter,
    search,
    siteFilter,
    slaFilter,
    workOrders,
    workTypeFilter,
  ]);
  const waitingCount = workOrders.filter(
    (workOrder) =>
      workOrder.status === "waiting" || workOrder.status === "staffing",
  ).length;
  const activeCount = workOrders.filter(
    (workOrder) =>
      workOrder.status === "active" ||
      workOrder.status === "approval" ||
      (workOrder.status === "staffing" &&
        Boolean(
          session?.user.personnelId &&
          workOrder.activePersonnelIds.includes(session.user.personnelId),
        )),
  ).length;
  const personnelJobsView = getPersonnelJobsView(activeCount);
  const availablePersonnelCount = personnel.filter(
    (person) => person.status === "available",
  ).length;
  const availableVehicleCount = vehicles.filter(
    (vehicle) => vehicle.status === "available",
  ).length;
  const slaAttentionCount = workOrders.filter((workOrder) =>
    ["approaching", "overdue", "breached"].includes(workOrder.slaStatus),
  ).length;
  const slaScopeOptions = useMemo(
    () => ({
      regions: [
        ...new Set(
          workOrders
            .map((workOrder) => workOrder.region)
            .filter((value): value is TurkeyRegion => Boolean(value)),
        ),
      ].sort(),
      provinces: [
        ...new Set(workOrders.map((workOrder) => workOrder.province)),
      ].sort(),
      workTypes: [
        ...new Set(workOrders.map((workOrder) => workOrder.workType)),
      ].sort(),
    }),
    [workOrders],
  );

  useEffect(() => {
    if (
      session &&
      rotaChatDraft &&
      getRolePermissions(session.user.role).canCreateWorkOrder
    ) {
      setIsModalOpen(true);
    }
  }, [rotaChatDraft, session]);

  if (!session) return <LoginScreen onLogin={setSession} />;

  const permissions = getRolePermissions(session.user.role);
  const { canCreateWorkOrder } = permissions;
  const currentPersonnel = personnel.find(
    (person) =>
      person.id === session.user.personnelId ||
      person.email.toLocaleLowerCase() ===
        session.user.email.toLocaleLowerCase(),
  );
  const profile = toProfileInfo(
    session.user,
    currentPersonnel,
    sites,
    text,
    language,
  );
  const automaticQualifications = getAutomaticQualifications(
    selectedWorkType,
    isVehicleRequired,
  );
  const qualificationRequirements = [
    ...automaticQualifications,
    ...draftQualifications,
  ].filter(
    (item, index, items) =>
      items.findIndex((candidate) => candidate.code === item.code) === index,
  );
  const validQualificationCodes = (person: PersonnelRecord) =>
    new Set(
      (person.qualifications ?? [])
        .filter(
          (qualification) =>
            Boolean(qualification.verifiedAt) &&
            (!qualification.expiresAt ||
              new Date(qualification.expiresAt).getTime() > Date.now()),
        )
        .map((qualification) => qualification.code),
    );
  const selectedSite = sites.find((site) => site.id === selectedSiteId);
  const eligibleCandidatePersonnel = personnel
    .filter((person) => person.role === "personnel")
    .filter(
      (person) =>
        Boolean(selectedSite) &&
        (person.globalScope ||
          (person.region === selectedSite?.region &&
            (!person.province || person.province === selectedSite.province) &&
            (!person.siteId || person.siteId === selectedSite.id))),
    );
  const eligibleVehicles = vehicles.filter((vehicle) =>
    Boolean(
      selectedSite &&
      vehicle.region === selectedSite.region &&
      (!vehicle.province || vehicle.province === selectedSite.province) &&
      (!vehicle.siteId || vehicle.siteId === selectedSite.id) &&
      vehicle.status === "available" &&
      !vehicle.currentWorkOrderId,
    ),
  );
  const eligibleVehicleIdSet = new Set(
    eligibleVehicles.map((vehicle) => vehicle.id),
  );
  const validSelectedEligibleVehicleIds = selectedEligibleVehicleIds.filter(
    (vehicleId) => eligibleVehicleIdSet.has(vehicleId),
  );
  const personnelActiveWorkCounts = new Map<string, number>();
  const vehicleActiveWorkCounts = new Map<string, number>();
  workOrders
    .filter(
      (workOrder) =>
        workOrder.status !== "completed" && workOrder.status !== "cancelled",
    )
    .forEach((workOrder) => {
      workOrder.activePersonnelIds.forEach((personnelId) =>
        personnelActiveWorkCounts.set(
          personnelId,
          (personnelActiveWorkCounts.get(personnelId) ?? 0) + 1,
        ),
      );
      workOrder.activeVehicleIds.forEach((vehicleId) =>
        vehicleActiveWorkCounts.set(
          vehicleId,
          (vehicleActiveWorkCounts.get(vehicleId) ?? 0) + 1,
        ),
      );
    });
  const personnelPickerItems: AssignmentPickerItem[] =
    eligibleCandidatePersonnel.map((person) => {
      const validQualifications = (person.qualifications ?? []).filter(
        (qualification) =>
          Boolean(qualification.verifiedAt) &&
          (!qualification.expiresAt ||
            new Date(qualification.expiresAt).getTime() > Date.now()),
      );
      const validCodes = validQualificationCodes(person);
      const matchingQualifications = qualificationRequirements
        .filter(({ code }) => validCodes.has(code))
        .map(({ title }) => title);
      const missingQualifications = qualificationRequirements
        .filter(
          ({ code, scope }) =>
            (scope ?? "every_member") === "every_member" &&
            !validCodes.has(code),
        )
        .map(({ title }) => title);
      return {
        id: person.id,
        title: person.name,
        subtitle: `${person.email} · ${person.province ?? person.region}`,
        statusLabel: localizedLabel(personnelStatusLabels, person.status, text),
        activeWorkCount: personnelActiveWorkCounts.get(person.id) ?? 0,
        unavailable: !canAssignPersonnelToCandidatePool(
          person.status,
          missingQualifications.length,
        ),
        qualifications: validQualifications.map(
          (qualification) => qualification.title,
        ),
        matchingQualifications,
        missingQualifications,
      };
    });
  const vehiclePickerItems: AssignmentPickerItem[] = eligibleVehicles.map(
    (vehicle) => ({
      id: vehicle.id,
      title: vehicle.plate,
      subtitle: `${vehicle.model} · ${vehicle.province ?? vehicle.region}`,
      statusLabel:
        vehicle.status === "available"
          ? text("Müsait", "Available")
          : text("Aktif işte", "In active work"),
      activeWorkCount: vehicleActiveWorkCounts.get(vehicle.id) ?? 0,
      unavailable:
        vehicle.status !== "available" ||
        (vehicleActiveWorkCounts.get(vehicle.id) ?? 0) > 0,
    }),
  );
  const {
    canCloseWorkOrder,
    canReleaseAnyVehicle,
    canViewVehicleHistory,
    canCreatePersonnel,
    canCreateVehicle,
    canCreateSite,
  } = permissions;
  const canEditDetailWorkOrder = detailWorkOrder
    ? canEditWorkOrder(session.user, detailWorkOrder)
    : false;
  const activePageTitle = {
    overview: text("Genel Bakış", "Overview"),
    assignment:
      session.user.role === "personnel"
        ? text("İşler", "Work")
        : text("Bekleyen İşler", "Pending Work"),
    active: text("Aktif İşler", "Active Work"),
    personnel: text("Personel", "Personnel"),
    vehicles: text("Araçlar", "Vehicles"),
    sites: text("Saha Kayıtları", "Sites"),
    archive: text("Arşiv", "Archive"),
    agenda: text("Operasyon ajandası", "Operations Agenda"),
    workSummary: text("Çalışma özeti", "Work Summary"),
    integration: text("Entegrasyon", "Integration"),
    profile: text("Profilim", "My Profile"),
  }[activePage];
  const showWorkOrderSearch = [
    "overview",
    "assignment",
    "active",
    "archive",
  ].includes(activePage);

  const respondToWorkOrder = async (
    workOrderId: string,
    action: "claim" | "decline",
    vehicleId?: string,
  ): Promise<string | null> => {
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
      if (!response.ok || !("id" in result)) {
        const responseMessage =
          "message" in result ? (result.message ?? "") : "";
        if (responseMessage.includes("only one active vehicle")) {
          throw new Error(
            text(
              "Bu iş için başka bir ekip üyesi araç seçti. İş listesini yenileyip mevcut araçla katılın.",
              "Another team member selected a vehicle for this work. Refresh the list and join with the existing vehicle.",
            ),
          );
        }
        throw new Error(
          "message" in result
            ? (result.message ??
                text(
                  "İş emri güncellenemedi.",
                  "Work order could not be updated.",
                ))
            : text(
                "İş emri güncellenemedi.",
                "Work order could not be updated.",
              ),
        );
      }
      setWorkOrders((current) =>
        action === "decline"
          ? current.filter((workOrder) => workOrder.id !== workOrderId)
          : current.map((workOrder) =>
              workOrder.id === workOrderId
                ? toUiWorkOrder(result, text, formatDate)
                : workOrder,
            ),
      );
      if (action === "claim")
        setActivePage(
          session.user.role === "personnel" ? "assignment" : "active",
        );
      return null;
    } catch (responseError) {
      return responseError instanceof Error
        ? responseError.message
        : text("İş emri güncellenemedi.", "Work order could not be updated.");
    }
  };

  const updateWorkOrderProgress = async (
    workOrderId: string,
    status: string,
    details?: { category?: string; reason?: string },
  ): Promise<string | null> => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify({ status, ...details }),
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ??
                text(
                  "İş süreci güncellenemedi.",
                  "Work progress could not be updated.",
                ))
            : text(
                "İş süreci güncellenemedi.",
                "Work progress could not be updated.",
              ),
        );
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId
            ? toUiWorkOrder(result, text, formatDate)
            : workOrder,
        ),
      );
      return null;
    } catch (progressError) {
      return progressError instanceof Error
        ? progressError.message
        : text(
            "İş süreci güncellenemedi.",
            "Work progress could not be updated.",
          );
    }
  };

  const uploadWorkOrderArtifact = async (
    workOrderId: string,
    file: File,
    kind: "completion_report" | "customer_approval_photo",
    title: string,
  ): Promise<string | null> => {
    try {
      const body = new FormData();
      body.set("kind", kind);
      body.set("title", title);
      if (kind === "customer_approval_photo") {
        body.set("approvalName", "Saha müşterisi");
      }
      body.set("file", file);
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/artifacts`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${session.accessToken}` },
          body,
        },
      );
      const result = (await response.json()) as
        WorkOrderArtifact | { message?: string };
      if (!response.ok || !("id" in result)) {
        throw new Error(
          "message" in result
            ? (result.message ??
                text("Dosya yüklenemedi.", "File could not be uploaded."))
            : text("Dosya yüklenemedi.", "File could not be uploaded."),
        );
      }
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId
            ? {
                ...workOrder,
                artifacts: [...workOrder.artifacts, result],
                ...(kind === "customer_approval_photo"
                  ? {
                      customerApprovalName: "Saha müşterisi",
                      customerApprovalAt: new Date().toISOString(),
                    }
                  : {}),
              }
            : workOrder,
        ),
      );
      return null;
    } catch (uploadError) {
      return uploadError instanceof Error
        ? uploadError.message
        : text("Dosya yüklenemedi.", "File could not be uploaded.");
    }
  };

  const uploadCompletionFile = (workOrderId: string, file: File) =>
    uploadWorkOrderArtifact(
      workOrderId,
      file,
      "completion_report",
      "İş bitimi dosyası",
    );

  const uploadCustomerApproval = (workOrderId: string, file: File) =>
    uploadWorkOrderArtifact(
      workOrderId,
      file,
      "customer_approval_photo",
      "Müşteri onayı kanıtı",
    );

  const withdrawFromWorkOrder = async (
    workOrderId: string,
  ): Promise<string | null> => {
    try {
      const response = await fetch(
        `${API_URL}/work-orders/${workOrderId}/withdraw`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result)) {
        throw new Error(
          "message" in result
            ? (result.message ??
                text("Katılım geri çekilemedi.", "Could not withdraw."))
            : text("Katılım geri çekilemedi.", "Could not withdraw."),
        );
      }
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId
            ? toUiWorkOrder(result, text, formatDate)
            : workOrder,
        ),
      );
      return null;
    } catch (withdrawError) {
      return withdrawError instanceof Error
        ? withdrawError.message
        : text("Katılım geri çekilemedi.", "Could not withdraw.");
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
            ? (result.message ??
                text(
                  "Değişiklik yanıtı kaydedilemedi.",
                  "The change response could not be saved.",
                ))
            : text(
                "Değişiklik yanıtı kaydedilemedi.",
                "The change response could not be saved.",
              ),
        );
      setWorkOrders((current) =>
        current.map((workOrder) =>
          workOrder.id === workOrderId
            ? toUiWorkOrder(result, text, formatDate)
            : workOrder,
        ),
      );
    } catch (responseError) {
      window.alert(
        responseError instanceof Error
          ? responseError.message
          : text(
              "Değişiklik yanıtı kaydedilemedi.",
              "The change response could not be saved.",
            ),
      );
    }
  };

  const releaseVehicle = async (vehicleId: string, forced: boolean) => {
    const reason = forced
      ? window
          .prompt(
            text(
              "Aracı zorla bırakma gerekçesi",
              "Reason for force releasing the vehicle",
            ),
          )
          ?.trim()
      : undefined;
    if (forced && !reason) {
      window.alert(
        text(
          "Yetkili araç bırakma işlemi için gerekçe zorunludur.",
          "A reason is required to force release a vehicle.",
        ),
      );
      return false;
    }
    try {
      const response = await fetch(`${API_URL}/vehicles/${vehicleId}/release`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason }),
      });
      const result = (await response.json()) as
        ApiVehicle | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ??
                text("Araç bırakılamadı.", "Vehicle could not be released."))
            : text("Araç bırakılamadı.", "Vehicle could not be released."),
        );
      setVehicles((current) =>
        current.map((vehicle) => (vehicle.id === vehicleId ? result : vehicle)),
      );
      return true;
    } catch (releaseError) {
      window.alert(
        releaseError instanceof Error
          ? releaseError.message
          : text("Araç bırakılamadı.", "Vehicle could not be released."),
      );
      return false;
    }
  };

  const loadVehicleHistory = async (vehicleId: string) => {
    const response = await fetch(
      `${API_URL}/vehicles/${vehicleId}/assignments`,
      {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      },
    );
    const result = (await response.json()) as
      VehicleAssignmentHistory[] | { message?: string };
    if (!response.ok || !Array.isArray(result)) {
      throw new Error(
        !Array.isArray(result)
          ? (result.message ??
              text(
                "Araç geçmişi yüklenemedi.",
                "Vehicle history could not be loaded.",
              ))
          : text(
              "Araç geçmişi yüklenemedi.",
              "Vehicle history could not be loaded.",
            ),
      );
    }
    return result;
  };

  const handleCreateWorkOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const site = sites.find(
      (candidate) => candidate.id === String(form.get("siteId")),
    );
    if (!site) {
      window.alert(text("Geçerli bir saha seçin.", "Select a valid site."));
      return;
    }
    const candidatePersonnelIds = selectedCandidatePersonnelIds;
    const eligibleVehicleIds = validSelectedEligibleVehicleIds;
    const vehicleRequired = form.get("vehicleRequired") === "on";
    const deadlineEnabled = form.get("deadlineEnabled") === "on";
    const targetCompletionAt = deadlineEnabled
      ? new Date(String(form.get("targetCompletionAt")))
      : undefined;
    if (
      deadlineEnabled &&
      (!targetCompletionAt || Number.isNaN(targetCompletionAt.getTime()))
    ) {
      window.alert(
        text(
          "Hedef bitiş kullanılıyorsa geçerli bir tarih girin.",
          "Enter a valid target completion date when a deadline is enabled.",
        ),
      );
      return;
    }
    if (targetCompletionAt && targetCompletionAt <= new Date()) {
      window.alert(
        text(
          "Hedef bitiş gelecekte olmalıdır.",
          "Target completion must be in the future.",
        ),
      );
      return;
    }
    if (candidatePersonnelIds.length < requiredPersonnelCount) {
      window.alert(
        text(
          "Gerekli ekip sayısı kadar aday personel seçin.",
          "Select at least as many candidates as the required team size.",
        ),
      );
      return;
    }
    if (vehicleRequired && eligibleVehicleIds.length === 0) {
      window.alert(
        text(
          "Araç zorunlu iş için en az bir uygun araç seçin.",
          "Select at least one eligible vehicle for a vehicle-required work order.",
        ),
      );
      return;
    }
    const selectedPersonnel = eligibleCandidatePersonnel.filter((person) =>
      candidatePersonnelIds.includes(person.id),
    );
    const uncoveredTeamRequirements = qualificationRequirements
      .filter(({ scope }) => scope === "at_least_one")
      .filter(({ code }) =>
        selectedPersonnel.every(
          (person) => !validQualificationCodes(person).has(code),
        ),
      );
    if (uncoveredTeamRequirements.length) {
      window.alert(
        text(
          `Seçilen ekip şu yetkinlikleri kapsamıyor: ${uncoveredTeamRequirements
            .map(({ title }) => title)
            .join(", ")}`,
          `The selected team does not cover: ${uncoveredTeamRequirements
            .map(({ title }) => title)
            .join(", ")}`,
        ),
      );
      return;
    }

    const payload = {
      code: `${site.code}-${Date.now().toString().slice(-6)}`,
      title: String(form.get("title")),
      description: String(form.get("description")),
      operator: String(form.get("operator")),
      workType: String(form.get("jobType")),
      region: site.region,
      province: site.province,
      siteId: site.id,
      mapPinCode: site.mapPinCode,
      address: site.address,
      latitude: site.latitude,
      longitude: site.longitude,
      requiredPersonnelCount,
      vehicleRequired,
      customerApprovalRequired: form.get("customerApprovalRequired") === "on",
      candidatePersonnelIds,
      eligibleVehicleIds,
      targetCompletionAt: targetCompletionAt?.toISOString(),
      priority: String(form.get("priority") || "medium"),
      templateId: String(form.get("templateId") || "") || undefined,
      checklistItems: draftChecklist.map((item) => ({
        title: item.title.trim(),
        description: item.description.trim() || undefined,
        required: item.required,
        evidenceRequired: item.evidenceRequired,
        stage: item.stage,
      })),
      qualificationRequirements,
      createdBy: session.user.id,
    };
    try {
      const response = await fetch(`${API_URL}/work-orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as
        ApiWorkOrder | { message?: string };
      if (!response.ok || !("id" in result))
        throw new Error(
          "message" in result
            ? (result.message ??
                text(
                  "İş emri oluşturulamadı.",
                  "Work order could not be created.",
                ))
            : text(
                "İş emri oluşturulamadı.",
                "Work order could not be created.",
              ),
        );
      setWorkOrders((current) => [
        toUiWorkOrder(result, text, formatDate),
        ...current,
      ]);
      const templateName = String(form.get("templateName") ?? "").trim();
      if (form.get("saveAsTemplate") === "on" && templateName) {
        const templateResponse = await fetch(
          `${API_URL}/work-order-templates`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.accessToken}`,
            },
            body: JSON.stringify({
              name: templateName,
              description: `İş emri oluşturma ekranından kaydedildi: ${payload.title}`,
              config: {
                title: payload.title,
                description: payload.description,
                operator: payload.operator,
                workType: payload.workType,
                priority: payload.priority,
                requiredPersonnelCount: payload.requiredPersonnelCount,
                vehicleRequired: payload.vehicleRequired,
                customerApprovalRequired: payload.customerApprovalRequired,
                checklistItems: payload.checklistItems,
                qualificationRequirements: payload.qualificationRequirements,
              },
            }),
          },
        );
        if (templateResponse.ok) {
          const template = (await templateResponse.json()) as WorkOrderTemplate;
          setWorkOrderTemplates((current) => [template, ...current]);
        }
      }
      setIsModalOpen(false);
      clearRotaChatWorkDraftUrl();
      setSelectedSiteId("");
      setSelectedCandidatePersonnelIds([]);
      setSelectedEligibleVehicleIds([]);
      setRequiredPersonnelCount(1);
      setSelectedWorkType("fault_response");
      setIsVehicleRequired(false);
      setDraftQualifications([]);
      setIsDeadlineEnabled(false);
      setDraftChecklist([]);
    } catch (createError) {
      if (!navigator.onLine || createError instanceof TypeError) {
        let queue: Array<Record<string, unknown>> = [];
        try {
          queue = JSON.parse(
            localStorage.getItem(OFFLINE_WORK_QUEUE_KEY) ?? "[]",
          ) as Array<Record<string, unknown>>;
        } catch {
          queue = [];
        }
        queue.push(payload);
        localStorage.setItem(OFFLINE_WORK_QUEUE_KEY, JSON.stringify(queue));
        setOfflineQueueCount(queue.length);
        setIsModalOpen(false);
        window.alert(
          text(
            "BaÄŸlantÄ± yok. Ä°ÅŸ emri taslak kuyruÄŸuna alÄ±ndÄ± ve internet gelince gÃ¶nderilecek.",
            "You are offline. The work order was queued and will be sent when the connection returns.",
          ),
        );
        return;
      }
      window.alert(
        createError instanceof Error
          ? createError.message
          : text("İş emri oluşturulamadı.", "Work order could not be created."),
      );
    }
  };

  const applyWorkOrderTemplate = (
    template: WorkOrderTemplate,
    form: HTMLFormElement,
  ) => {
    const setValue = (name: string, value: unknown) => {
      const field = form.elements.namedItem(name) as
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (field && value !== undefined) field.value = String(value);
    };
    setValue("templateId", template.id);
    setValue("title", template.config.title);
    setValue("description", template.config.description);
    setValue("operator", template.config.operator);
    setValue("jobType", template.config.workType);
    setSelectedWorkType(String(template.config.workType ?? "fault_response"));
    setValue("priority", template.config.priority);

    const personnelCount = Number(template.config.requiredPersonnelCount);
    if (Number.isFinite(personnelCount) && personnelCount > 0) {
      setRequiredPersonnelCount(personnelCount);
    }
    const vehicleRequired = form.elements.namedItem(
      "vehicleRequired",
    ) as HTMLInputElement | null;
    if (vehicleRequired) {
      vehicleRequired.checked = Boolean(template.config.vehicleRequired);
      setIsVehicleRequired(Boolean(template.config.vehicleRequired));
    }
    const customerApprovalRequired = form.elements.namedItem(
      "customerApprovalRequired",
    ) as HTMLInputElement | null;
    if (customerApprovalRequired) {
      customerApprovalRequired.checked = Boolean(
        template.config.customerApprovalRequired,
      );
    }
    if (Array.isArray(template.config.checklistItems)) {
      setDraftChecklist(
        template.config.checklistItems.map((item, index) => {
          const value = item as Record<string, unknown>;
          return {
            id: `template-${template.id}-${index}`,
            title: String(value.title ?? ""),
            description: String(value.description ?? ""),
            required: value.required !== false,
            evidenceRequired: value.evidenceRequired === true,
            stage:
              value.stage === "pre_start_safety" || value.stage === "completion"
                ? value.stage
                : "operational",
          };
        }),
      );
    }
    if (Array.isArray(template.config.qualificationRequirements)) {
      setDraftQualifications(
        (template.config.qualificationRequirements as WorkOrderQualification[])
          .filter(
            ({ code }) =>
              !getAutomaticQualifications(
                String(template.config.workType ?? "fault_response"),
                Boolean(template.config.vehicleRequired),
              ).some((automatic) => automatic.code === code),
          )
          .map((item) => ({
            code: item.code,
            title: item.title,
            scope: item.scope ?? "every_member",
          })),
      );
    }
  };

  const exportWorkOrders = async () => {
    try {
      const { downloadWorkOrdersExcel } = await import("./work-order-excel");
      await downloadWorkOrdersExcel({
        rows: filteredWorkOrders.map((workOrder) => {
          const activeVehicles = workOrder.activeVehicleIds
            .map((vehicleId) =>
              vehicles.find((vehicle) => vehicle.id === vehicleId),
            )
            .filter((vehicle): vehicle is VehicleRecord => Boolean(vehicle));
          return {
            code: workOrder.code,
            title: workOrder.title,
            status: getLocalizedWorkOrderStatus(workOrder.apiStatus, text),
            priority: localizedLabel(priorityLabels, workOrder.priority, text),
            operator: workOrder.operator,
            workType: workOrder.workType,
            region: workOrder.region ?? "-",
            province: workOrder.province,
            location: workOrder.location,
            requiredPersonnel: workOrder.requiredPersonnelCount,
            assignedPersonnel: workOrder.assignedPersonnelCount,
            vehicleStatus: activeVehicles.length
              ? activeVehicles
                  .map((vehicle) => `${vehicle.plate} · ${vehicle.model}`)
                  .join(", ")
              : workOrder.vehicleRequired
                ? text("Henüz seçilmedi", "Not selected yet")
                : text("Araçsız", "No vehicle"),
            targetCompletion: workOrder.targetCompletionAt
              ? new Date(workOrder.targetCompletionAt)
              : null,
            createdAt: new Date(workOrder.createdAtIso),
          };
        }),
        generatedBy: session.user.fullName?.trim() || session.user.email,
        generatedAt: new Date(),
      });
    } catch {
      window.alert(
        text("İş listesi dışa aktarılamadı.", "Work list export failed."),
      );
    }
  };

  const handleSavedResource = (
    resource: ManagementResource,
    value: ApiPersonnel | ApiVehicle | SiteRecord,
    isEditing: boolean,
  ) => {
    if (resource === "personnel") {
      const person = value as ApiPersonnel;
      const mappedPerson: PersonnelRecord = {
        id: person.id,
        name: person.fullName,
        email: person.email,
        role: person.role,
        region: person.region,
        province: person.province,
        siteId: person.siteId,
        globalScope: person.globalScope,
        status: person.availabilityStatus,
        qualifications: person.qualifications,
      };
      setPersonnel((current) =>
        (isEditing
          ? current.map((item) =>
              item.id === mappedPerson.id ? mappedPerson : item,
            )
          : [...current, mappedPerson]
        ).sort((left, right) =>
          left.name.localeCompare(right.name, language === "tr" ? "tr" : "en"),
        ),
      );
    }
    if (resource === "vehicle") {
      setVehicles((current) =>
        (isEditing
          ? current.map((item) =>
              item.id === value.id ? (value as ApiVehicle) : item,
            )
          : [...current, value as ApiVehicle]
        ).sort((left, right) =>
          left.plate.localeCompare(
            right.plate,
            language === "tr" ? "tr" : "en",
          ),
        ),
      );
    }
    if (resource === "site") {
      setSites((current) =>
        (isEditing
          ? current.map((item) =>
              item.id === value.id ? (value as SiteRecord) : item,
            )
          : [...current, value as SiteRecord]
        ).sort((left, right) =>
          left.name.localeCompare(right.name, language === "tr" ? "tr" : "en"),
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
            aria-label={text("Menüyü kapat", "Close menu")}
            title={text("Menüyü kapat", "Close menu")}
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav className="primary-nav" aria-label={text("Ana menü", "Main menu")}>
          <span className="nav-heading">{text("OPERASYON", "OPERATIONS")}</span>
          {navItems.map(({ label, icon: Icon, active, badge }, index) => {
            if (session.user.role === "personnel" && index === 2) return null;
            const displayedLabel =
              session.user.role === "personnel" && index === 1
                ? text("İşler", "Work")
                : text(label[0], label[1]);
            const displayedBadge =
              index === 1
                ? String(
                    session.user.role === "personnel" && activeCount > 0
                      ? activeCount
                      : waitingCount,
                  )
                : index === 2
                  ? String(activeCount)
                  : badge;
            return (
              <button
                key={label[0]}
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
                <span>{displayedLabel}</span>
                {displayedBadge && (
                  <span className="nav-badge">{displayedBadge}</span>
                )}
              </button>
            );
          })}
          {session.user.role === "personnel" && (
            <button
              className={`nav-item ${activePage === "workSummary" ? "active" : ""}`}
              type="button"
              onClick={() => {
                setActivePage("workSummary");
                setIsSidebarOpen(false);
              }}
            >
              <Timer size={19} />
              <span>{text("Çalışma özeti", "Work summary")}</span>
            </button>
          )}
          <button
            className={`nav-item ${activePage === "agenda" ? "active" : ""}`}
            type="button"
            onClick={() => {
              setActivePage("agenda");
              setIsSidebarOpen(false);
            }}
          >
            <CalendarDays size={19} />
            <span>{text("Ajanda", "Agenda")}</span>
          </button>
          <span className="nav-heading management-heading">
            {text("YÖNETİM", "MANAGEMENT")}
          </span>
          <button
            className={`nav-item ${activePage === "sites" ? "active" : ""}`}
            type="button"
            onClick={() => {
              setActivePage("sites");
              setIsSidebarOpen(false);
            }}
          >
            <Building2 size={19} />
            <span>{text("Saha Kayıtları", "Sites")}</span>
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
            <span>{text("Arşiv", "Archive")}</span>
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
              <span>{text("Entegrasyon", "Integration")}</span>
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
          aria-label={text("Menüyü kapat", "Close menu")}
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-label={text("Menüyü aç", "Open menu")}
              title={text("Menüyü aç", "Open menu")}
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
            {showWorkOrderSearch && (
              <div className="global-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={text(
                    "İş kodu, saha veya personel ara",
                    "Search code, site or personnel",
                  )}
                  aria-label={text("İşlerde ara", "Search work orders")}
                />
                {search && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label={text("Aramayı temizle", "Clear search")}
                    title={text("Aramayı temizle", "Clear search")}
                    onClick={() => setSearch("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            )}
            <PreferenceControls compact />
          </div>
        </header>

        {activePage === "assignment" &&
          (session.user.role === "personnel" &&
          personnelJobsView === "active" ? (
            <ActiveOrdersScreen
              workOrders={filteredWorkOrders}
              accessToken={session.accessToken}
              canUpdate
              canClose={false}
              currentPersonnelId={session.user.personnelId}
              onUpdate={updateWorkOrderProgress}
              onUploadCompletion={uploadCompletionFile}
              onUploadCustomerApproval={uploadCustomerApproval}
              onWithdraw={withdrawFromWorkOrder}
              onReapproval={(workOrderId, approved) => {
                void respondToReapproval(workOrderId, approved);
              }}
              onOpenChat={setChatWorkOrder}
              onOpenDetail={setDetailWorkOrderId}
            />
          ) : (
            <PendingOrdersScreen
              workOrders={filteredWorkOrders}
              vehicles={vehicles}
              canRespond={session.user.role === "personnel"}
              canCancel={canCloseWorkOrder}
              currentPersonnelId={session.user.personnelId}
              onAccept={(workOrderId, vehicleId) =>
                respondToWorkOrder(workOrderId, "claim", vehicleId)
              }
              onDecline={(workOrderId) =>
                respondToWorkOrder(workOrderId, "decline")
              }
              onCancel={(workOrderId) => {
                if (
                  window.confirm(
                    text(
                      "Bu iş emrini iptal etmek istediğinize emin misiniz?",
                      "Are you sure you want to cancel this work order?",
                    ),
                  )
                )
                  void updateWorkOrderProgress(workOrderId, "cancelled");
              }}
            />
          ))}
        {activePage === "active" && (
          <ActiveOrdersScreen
            workOrders={filteredWorkOrders}
            accessToken={session.accessToken}
            canUpdate={session.user.role === "personnel"}
            canClose={canCloseWorkOrder}
            currentPersonnelId={session.user.personnelId}
            onUpdate={updateWorkOrderProgress}
            onUploadCompletion={uploadCompletionFile}
            onUploadCustomerApproval={uploadCustomerApproval}
            onWithdraw={withdrawFromWorkOrder}
            onReapproval={(workOrderId, approved) => {
              void respondToReapproval(workOrderId, approved);
            }}
            onOpenChat={setChatWorkOrder}
            onOpenDetail={setDetailWorkOrderId}
          />
        )}
        {activePage === "archive" && (
          <ArchiveScreen
            workOrders={workOrders}
            onOpenChat={setChatWorkOrder}
          />
        )}
        {activePage === "agenda" && (
          <OperationsAgendaScreen
            workOrders={workOrders}
            onOpenDetail={setDetailWorkOrderId}
          />
        )}
        {activePage === "workSummary" && session.user.role === "personnel" && (
          <WorkSummaryScreen
            workOrders={workOrders}
            currentPersonnelId={session.user.personnelId}
          />
        )}
        {activePage === "personnel" && (
          <PersonnelScreen
            personnel={personnel}
            onCreate={
              canCreatePersonnel
                ? () => {
                    setManagementRecord(null);
                    setManagementResource("personnel");
                  }
                : undefined
            }
            onEdit={
              canCreatePersonnel
                ? (person) => {
                    setManagementRecord(person);
                    setManagementResource("personnel");
                  }
                : undefined
            }
          />
        )}
        {activePage === "vehicles" && (
          <VehiclesScreen
            vehicles={vehicles}
            personnel={personnel}
            workOrders={workOrders}
            canRelease={canReleaseAnyVehicle}
            canViewHistory={canViewVehicleHistory}
            currentPersonnelId={session.user.personnelId}
            onRelease={releaseVehicle}
            onLoadHistory={loadVehicleHistory}
            onCreate={
              canCreateVehicle
                ? () => {
                    setManagementRecord(null);
                    setManagementResource("vehicle");
                  }
                : undefined
            }
            onEdit={
              canCreateVehicle
                ? (vehicle) => {
                    setManagementRecord(vehicle);
                    setManagementResource("vehicle");
                  }
                : undefined
            }
          />
        )}
        {activePage === "sites" && (
          <SitesScreen
            sites={sites}
            onCreate={
              canCreateSite
                ? () => {
                    setManagementRecord(null);
                    setManagementResource("site");
                  }
                : undefined
            }
            onEdit={
              canCreateSite
                ? (site) => {
                    setManagementRecord(site);
                    setManagementResource("site");
                  }
                : undefined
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
              <h1>{text("Operasyon özeti", "Operations overview")}</h1>
              <p>{formatDate(new Date(), { dateStyle: "full" })}</p>
            </div>
            {offlineQueueCount > 0 && (
              <span className="offline-queue-badge">
                Bekleyen taslak: {offlineQueueCount}
              </span>
            )}
            <button
              className="secondary-button"
              type="button"
              onClick={() => void exportWorkOrders()}
            >
              <i className="bx bx-download" aria-hidden="true" />
              Dışa aktar
            </button>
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
                {text("Yeni iş emri", "New work order")}
              </button>
            )}
          </section>

          <section
            className="metric-grid"
            aria-label={text("Operasyon metrikleri", "Operations metrics")}
          >
            <button
              className="metric-card metric-card-action"
              type="button"
              onClick={() => setActivePage("assignment")}
            >
              <span className="metric-icon waiting-icon">
                <Clock3 size={20} />
              </span>
              <div>
                <span>{text("Bekleyen işler", "Pending work")}</span>
                <strong>{waitingCount}</strong>
                <small>
                  {waitingCount === 0
                    ? text("Kayıt bulunmuyor", "No records")
                    : text("Onay bekliyor", "Awaiting acceptance")}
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
                <span>{text("Aktif işler", "Active work")}</span>
                <strong>{activeCount}</strong>
                <small>
                  {activeCount === 0
                    ? text("Kayıt bulunmuyor", "No records")
                    : text("Sahada işlem görüyor", "In progress in the field")}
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
                <span>{text("Müsait personel", "Available personnel")}</span>
                <strong>{availablePersonnelCount}</strong>
                <small>
                  {availablePersonnelCount === 0
                    ? text("Kayıt bulunmuyor", "No records")
                    : text("Şu anda uygun", "Available now")}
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
                <span>{text("Boştaki araçlar", "Available vehicles")}</span>
                <strong>{availableVehicleCount}</strong>
                <small>
                  {availableVehicleCount === 0
                    ? text("Kayıt bulunmuyor", "No records")
                    : text("Atamaya hazır", "Ready for assignment")}
                </small>
              </div>
            </button>
            <button
              className="metric-card metric-card-action sla-metric"
              type="button"
              onClick={() => {
                setActiveFilter("all");
                setSlaFilter("attention");
              }}
            >
              <span className="metric-icon sla-icon">
                <Clock3 size={20} />
              </span>
              <div>
                <span>{text("SLA dikkati", "SLA attention")}</span>
                <strong>{slaAttentionCount}</strong>
                <small>
                  {text(
                    "Yaklaşan veya geciken hedefler",
                    "Approaching or delayed targets",
                  )}
                </small>
              </div>
            </button>
          </section>

          <section className="workspace-grid">
            <div className="work-panel">
              <div className="panel-header">
                <div>
                  <h2>{text("İş emirleri", "Work orders")}</h2>
                  <span>
                    {text(
                      "{{count}} kayıt gösteriliyor",
                      "Showing {{count}} records",
                      {
                        count: filteredWorkOrders.length,
                      },
                    )}
                  </span>
                </div>
              </div>

              <div
                className="status-tabs"
                role="tablist"
                aria-label={text("İş durumu", "Work status")}
              >
                {(
                  [
                    ["all", text("Tümü", "All")],
                    ["waiting", text("Bekleyen", "Pending")],
                    ["active", text("Aktif", "Active")],
                    ["approval", text("Onay bekleyen", "Awaiting approval")],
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

              <div
                className="sla-filter-panel"
                aria-label={text("SLA filtreleri", "SLA filters")}
              >
                <label>
                  <span>{text("SLA", "SLA")}</span>
                  <select
                    value={slaFilter}
                    onChange={(event) =>
                      setSlaFilter(event.target.value as SlaFilter)
                    }
                  >
                    <option value="all">{text("Tümü", "All")}</option>
                    <option value="attention">
                      {text("Dikkat gereken", "Needs attention")}
                    </option>
                    <option value="approaching">
                      {text("Yaklaşıyor", "Approaching")}
                    </option>
                    <option value="overdue">
                      {text("Başlangıç gecikti", "Start overdue")}
                    </option>
                    <option value="breached">
                      {text("İhlal", "Breached")}
                    </option>
                  </select>
                </label>
                <label>
                  <span>{text("Bölge", "Region")}</span>
                  <select
                    value={regionFilter}
                    onChange={(event) => {
                      setRegionFilter(event.target.value);
                      setProvinceFilter("");
                      setSiteFilter("");
                    }}
                  >
                    <option value="">{text("Tümü", "All")}</option>
                    {slaScopeOptions.regions.map((region) => (
                      <option key={region} value={region}>
                        {region}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{text("İl", "Province")}</span>
                  <select
                    value={provinceFilter}
                    onChange={(event) => {
                      setProvinceFilter(event.target.value);
                      setSiteFilter("");
                    }}
                  >
                    <option value="">{text("Tümü", "All")}</option>
                    {slaScopeOptions.provinces.map((province) => (
                      <option key={province} value={province}>
                        {province}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{text("Saha", "Site")}</span>
                  <select
                    value={siteFilter}
                    onChange={(event) => setSiteFilter(event.target.value)}
                  >
                    <option value="">{text("Tümü", "All")}</option>
                    {sites
                      .filter(
                        (site) =>
                          (!regionFilter || site.region === regionFilter) &&
                          (!provinceFilter || site.province === provinceFilter),
                      )
                      .map((site) => (
                        <option key={site.id} value={site.id}>
                          {site.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  <span>{text("İş tipi", "Work type")}</span>
                  <select
                    value={workTypeFilter}
                    onChange={(event) => setWorkTypeFilter(event.target.value)}
                  >
                    <option value="">{text("Tümü", "All")}</option>
                    {slaScopeOptions.workTypes.map((workType) => (
                      <option key={workType} value={workType}>
                        {workType}
                      </option>
                    ))}
                  </select>
                </label>
                {(slaFilter !== "all" ||
                  regionFilter ||
                  provinceFilter ||
                  siteFilter ||
                  workTypeFilter) && (
                  <button
                    className="icon-button"
                    type="button"
                    title={text("Filtreleri temizle", "Clear filters")}
                    aria-label={text("Filtreleri temizle", "Clear filters")}
                    onClick={() => {
                      setSlaFilter("all");
                      setRegionFilter("");
                      setProvinceFilter("");
                      setSiteFilter("");
                      setWorkTypeFilter("");
                    }}
                  >
                    <RotateCcw size={17} />
                  </button>
                )}
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{text("İş emri", "Work order")}</th>
                      <th>{text("Konum", "Location")}</th>
                      <th>{text("Durum", "Status")}</th>
                      <th>SLA</th>
                      <th>{text("Personel", "Personnel")}</th>
                      <th>{text("Oluşturma", "Created")}</th>
                      <th>
                        <span className="sr-only">
                          {text("İşlemler", "Actions")}
                        </span>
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
                            {getLocalizedWorkOrderStatus(
                              workOrder.apiStatus,
                              text,
                            )}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`sla-badge sla-${workOrder.slaStatus}`}
                          >
                            {localizedLabel(
                              slaStatusLabels,
                              workOrder.slaStatus,
                              text,
                            )}
                          </span>
                        </td>
                        <td>{workOrder.personnel}</td>
                        <td>{workOrder.createdAt}</td>
                        <td>
                          <button
                            className="icon-button row-action"
                            type="button"
                            aria-label={text(
                              `${workOrder.code} detayını aç`,
                              `Open ${workOrder.code} details`,
                            )}
                            title={text("İş detayını aç", "Open work details")}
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
                    <strong>
                      {text(
                        "Eşleşen iş emri bulunamadı",
                        "No matching work orders",
                      )}
                    </strong>
                    <span>
                      {text(
                        "Arama metnini veya durum filtresini değiştirin.",
                        "Change the search text or status filter.",
                      )}
                    </span>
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
          personnel={personnel}
          vehicles={vehicles}
          accessToken={session.accessToken}
          actorPersonnelId={session.user.personnelId}
          canEdit={canEditDetailWorkOrder}
          canUpdateChecklist={Boolean(
            session.user.role === "personnel" &&
            session.user.personnelId &&
            detailWorkOrder.activePersonnelIds.includes(
              session.user.personnelId,
            ) &&
            ["accepted", "en_route", "on_site"].includes(
              detailWorkOrder.apiStatus ?? "",
            ),
          )}
          onClose={() => setDetailWorkOrderId(null)}
          onOpenChat={() => {
            setChatWorkOrder(detailWorkOrder);
            setDetailWorkOrderId(null);
          }}
          onSaved={(updated) =>
            setWorkOrders((current) =>
              current.map((workOrder) =>
                workOrder.id === updated.id
                  ? toUiWorkOrder(updated, text, formatDate)
                  : workOrder,
              ),
            )
          }
        />
      )}

      {managementResource && (
        <ManagementResourceDialog
          resource={managementResource}
          record={managementRecord ?? undefined}
          sites={sites}
          accessToken={session.accessToken}
          onClose={() => {
            setManagementResource(null);
            setManagementRecord(null);
          }}
          onSaved={handleSavedResource}
        />
      )}

      {isModalOpen && canCreateWorkOrder && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal work-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-work-title"
          >
            <div className="modal-header">
              <div>
                <span>{text("İŞ EMRİ", "WORK ORDER")}</span>
                <h2 id="new-work-title">
                  {text("Yeni iş oluştur", "Create work order")}
                </h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label={text("Pencereyi kapat", "Close dialog")}
                title={text("Kapat", "Close")}
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateWorkOrder}>
              <div className="template-library full-field">
                <div className="template-library-heading">
                  <div>
                    <strong>{text("Şablonlarım", "My templates")}</strong>
                    <small>
                      {text(
                        "Yalnız sizin kaydettiğiniz yönetici şablonları gösterilir.",
                        "Only manager templates saved by you are shown.",
                      )}
                    </small>
                  </div>
                  <span>{workOrderTemplates.length}</span>
                </div>
                <label className="field template-selector">
                  <span>{text("İş emri şablonu", "Work-order template")}</span>
                  <select
                    name="templateId"
                    defaultValue=""
                    disabled={workOrderTemplates.length === 0}
                    onChange={(event) => {
                      const template = workOrderTemplates.find(
                        (item) => item.id === event.target.value,
                      );
                      const form = event.currentTarget.form;
                      if (!template || !form) return;
                      applyWorkOrderTemplate(template, form);
                    }}
                  >
                    <option value="">
                      {workOrderTemplates.length
                        ? text("Şablon seçin", "Select a template")
                        : text(
                            "Henüz kaydedilmiş şablonunuz yok",
                            "You have no saved templates yet",
                          )}
                    </option>
                    {workOrderTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {rotaChatDraft && (
                <div className="work-draft-source" role="status">
                  <MessageSquareText size={18} />
                  <div>
                    <strong>
                      {text(
                        "RotaChat mesajından oluşturulan taslak",
                        "Draft created from a RotaChat message",
                      )}
                    </strong>
                    <span>
                      {text(
                        "Kaynak mesaj: #{{id}}",
                        "Source message: #{{id}}",
                        {
                          id: rotaChatDraft.sourceMessageId,
                        },
                      )}
                    </span>
                  </div>
                  {rotaChatDraft.sourceUrl && (
                    <a
                      href={rotaChatDraft.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {text("Mesajı aç", "Open message")}
                    </a>
                  )}
                </div>
              )}
              <label className="field full-field">
                <span>{text("İş başlığı", "Work title")}</span>
                <input
                  name="title"
                  defaultValue={rotaChatDraft?.title}
                  required
                  placeholder={text(
                    "Örn. Jeneratör yakıt takviyesi",
                    "e.g. Generator fuel supply",
                  )}
                />
              </label>
              <label className="field full-field">
                <span>{text("Açıklama", "Description")}</span>
                <textarea
                  name="description"
                  defaultValue={
                    rotaChatDraft
                      ? `${rotaChatDraft.description}\n\nRotaChat kaynak mesajı: #${rotaChatDraft.sourceMessageId}\n${rotaChatDraft.sourceUrl}`
                      : undefined
                  }
                  rows={3}
                  required
                  placeholder={text(
                    "Sahada yapılacak işlemi ve önemli notları yazın",
                    "Describe the field work and important notes",
                  )}
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>{text("Operatör", "Operator")}</span>
                  <select
                    name="operator"
                    defaultValue="turkcell_mobile"
                    required
                  >
                    <option value="turkcell_mobile">Turkcell Mobil</option>
                    <option value="vodafone_mobile">Vodafone Mobil</option>
                    <option value="turkcell_fixed">Turkcell Sabit</option>
                    <option value="vodafone_fixed">Vodafone Sabit</option>
                  </select>
                </label>
                <label className="field">
                  <span>{text("İş tipi", "Work type")}</span>
                  <select
                    name="jobType"
                    value={selectedWorkType}
                    onChange={(event) =>
                      setSelectedWorkType(event.target.value)
                    }
                    required
                  >
                    <option value="fault_response">
                      {text("Arıza müdahalesi", "Fault response")}
                    </option>
                    <option value="fuel_supply">
                      {text("Yakıt takviyesi", "Fuel supply")}
                    </option>
                    <option value="periodic_maintenance">
                      {text("Periyodik bakım", "Periodic maintenance")}
                    </option>
                    <option value="site_inspection">
                      {text("Saha kontrolü", "Site inspection")}
                    </option>
                  </select>
                </label>
                <label className="field">
                  <span>{text("Öncelik", "Priority")}</span>
                  <select name="priority" defaultValue="medium" required>
                    {(Object.keys(priorityLabels) as WorkPriority[]).map(
                      (priority) => (
                        <option key={priority} value={priority}>
                          {localizedLabel(priorityLabels, priority, text)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="field">
                  <span>{text("Saha", "Site")}</span>
                  <select
                    name="siteId"
                    value={selectedSiteId}
                    onChange={(event) => {
                      setSelectedSiteId(event.target.value);
                      setSelectedCandidatePersonnelIds([]);
                      setSelectedEligibleVehicleIds([]);
                    }}
                    required
                  >
                    <option value="" disabled>
                      {text("Saha seçin", "Select a site")}
                    </option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.code} — {site.name} — {site.province}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>{text("Gerekli personel", "Required personnel")}</span>
                  <input
                    name="personnelCount"
                    type="number"
                    min="1"
                    max="20"
                    value={requiredPersonnelCount}
                    onChange={(event) =>
                      setRequiredPersonnelCount(Number(event.target.value))
                    }
                    required
                  />
                </label>
              </div>
              <section className="form-option-panel schedule-option-panel">
                <label className="checkbox-line schedule-toggle">
                  <input
                    name="deadlineEnabled"
                    type="checkbox"
                    checked={isDeadlineEnabled}
                    onChange={(event) =>
                      setIsDeadlineEnabled(event.target.checked)
                    }
                  />
                  <span>
                    <strong>
                      {text(
                        "Hedef bitiş tarihi ekle",
                        "Add target completion date",
                      )}
                    </strong>
                    <small>
                      {text(
                        "İş için son tarih belirlemek isteğe bağlıdır.",
                        "Setting a deadline for the work order is optional.",
                      )}
                    </small>
                  </span>
                </label>
                {isDeadlineEnabled && (
                  <label className="field schedule-fields">
                    <span>{text("Hedef bitiş", "Target completion")}</span>
                    <input
                      name="targetCompletionAt"
                      type="datetime-local"
                      required
                    />
                  </label>
                )}
              </section>
              <div className="assignment-launch-grid">
                <section className="assignment-launch-card">
                  <span className="assignment-launch-icon">
                    <Users size={21} />
                  </span>
                  <div>
                    <strong>
                      {text("Personel adayları", "Personnel candidates")}
                    </strong>
                    <p>
                      {selectedSiteId
                        ? text(
                            `${eligibleCandidatePersonnel.length} uygun personelden ${selectedCandidatePersonnelIds.length} kişi seçildi.`,
                            `${selectedCandidatePersonnelIds.length} of ${eligibleCandidatePersonnel.length} eligible personnel selected.`,
                          )
                        : text("Önce saha seçin.", "Select a site first.")}
                    </p>
                  </div>
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!selectedSiteId}
                    onClick={() => setAssignmentPicker("personnel")}
                  >
                    <Users size={17} />{" "}
                    {text("Personel ata", "Assign personnel")}
                  </button>
                </section>
                <section className="assignment-launch-card">
                  <span className="assignment-launch-icon vehicle">
                    <CarFront size={21} />
                  </span>
                  <div>
                    <strong>
                      {text(
                        "İşte kullanılabilecek araçlar",
                        "Eligible work vehicles",
                      )}
                    </strong>
                    <p>
                      {selectedSiteId
                        ? text(
                            `${eligibleVehicles.length} uygun araçtan ${validSelectedEligibleVehicleIds.length} araç seçildi.`,
                            `${validSelectedEligibleVehicleIds.length} of ${eligibleVehicles.length} eligible vehicles selected.`,
                          )
                        : text("Önce saha seçin.", "Select a site first.")}
                    </p>
                  </div>
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!selectedSiteId}
                    onClick={() => setAssignmentPicker("vehicle")}
                  >
                    <CarFront size={17} />{" "}
                    {text("Araç belirle", "Choose vehicles")}
                  </button>
                </section>
              </div>
              {selectedSiteId && (
                <div className="assigned-vehicle">
                  <span>
                    <MapPin size={17} /> {text("Seçili saha", "Selected site")}
                  </span>
                  <strong>
                    {sites.find((site) => site.id === selectedSiteId)?.name}
                  </strong>
                  <small>
                    {sites.find((site) => site.id === selectedSiteId)?.address}
                  </small>
                </div>
              )}
              <section
                className="checklist-editor"
                aria-labelledby="new-work-checklist-title"
              >
                <div className="checklist-editor-heading">
                  <div>
                    <ListChecks size={19} />
                    <span id="new-work-checklist-title">
                      {text("Saha kontrol listesi", "Field checklist")}
                    </span>
                  </div>
                  <button
                    className="icon-button"
                    type="button"
                    title={text("Madde ekle", "Add item")}
                    aria-label={text(
                      "Kontrol listesine madde ekle",
                      "Add checklist item",
                    )}
                    onClick={() =>
                      setDraftChecklist((current) => [
                        ...current,
                        {
                          id: crypto.randomUUID(),
                          title: "",
                          description: "",
                          required: true,
                          evidenceRequired: false,
                          stage: "operational",
                        },
                      ])
                    }
                  >
                    <Plus size={18} />
                  </button>
                </div>
                {draftChecklist.length === 0 ? (
                  <p className="checklist-editor-empty">
                    {text(
                      "Bu iş için henüz kontrol maddesi eklenmedi.",
                      "No checklist items have been added for this work.",
                    )}
                  </p>
                ) : (
                  <div className="checklist-editor-list">
                    {draftChecklist.map((item, index) => (
                      <div className="checklist-editor-row" key={item.id}>
                        <span className="checklist-editor-index">
                          {index + 1}
                        </span>
                        <div className="checklist-editor-fields">
                          <input
                            value={item.title}
                            maxLength={160}
                            required
                            placeholder={text(
                              "Kontrol maddesi",
                              "Checklist item",
                            )}
                            aria-label={text(
                              `Kontrol maddesi ${index + 1}`,
                              `Checklist item ${index + 1}`,
                            )}
                            onChange={(event) =>
                              setDraftChecklist((current) =>
                                current.map((candidate) =>
                                  candidate.id === item.id
                                    ? {
                                        ...candidate,
                                        title: event.target.value,
                                      }
                                    : candidate,
                                ),
                              )
                            }
                          />
                          <input
                            value={item.description}
                            maxLength={1000}
                            placeholder={text(
                              "Kısa açıklama (isteğe bağlı)",
                              "Short description (optional)",
                            )}
                            aria-label={text(
                              "Madde açıklaması",
                              "Item description",
                            )}
                            onChange={(event) =>
                              setDraftChecklist((current) =>
                                current.map((candidate) =>
                                  candidate.id === item.id
                                    ? {
                                        ...candidate,
                                        description: event.target.value,
                                      }
                                    : candidate,
                                ),
                              )
                            }
                          />
                          <select
                            value={item.stage}
                            aria-label="Kontrol aşaması"
                            onChange={(event) =>
                              setDraftChecklist((current) =>
                                current.map((candidate) =>
                                  candidate.id === item.id
                                    ? {
                                        ...candidate,
                                        stage: event.target.value as
                                          | "operational"
                                          | "pre_start_safety"
                                          | "completion",
                                      }
                                    : candidate,
                                ),
                              )
                            }
                          >
                            <option value="operational">
                              Operasyon kontrolü
                            </option>
                            <option value="pre_start_safety">
                              İş güvenliği kontrolü
                            </option>
                            <option value="completion">
                              Tamamlama kontrolü
                            </option>
                          </select>
                          <div className="checklist-editor-options">
                            <label>
                              <input
                                type="checkbox"
                                checked={item.required}
                                onChange={(event) =>
                                  setDraftChecklist((current) =>
                                    current.map((candidate) =>
                                      candidate.id === item.id
                                        ? {
                                            ...candidate,
                                            required: event.target.checked,
                                          }
                                        : candidate,
                                    ),
                                  )
                                }
                              />
                              {text("Zorunlu", "Required")}
                            </label>
                            <label>
                              <input
                                type="checkbox"
                                checked={item.evidenceRequired}
                                onChange={(event) =>
                                  setDraftChecklist((current) =>
                                    current.map((candidate) =>
                                      candidate.id === item.id
                                        ? {
                                            ...candidate,
                                            evidenceRequired:
                                              event.target.checked,
                                          }
                                        : candidate,
                                    ),
                                  )
                                }
                              />
                              {text("Kanıt notu iste", "Require evidence note")}
                            </label>
                          </div>
                        </div>
                        <button
                          className="icon-button checklist-remove"
                          type="button"
                          title={text("Maddeyi sil", "Remove item")}
                          aria-label={text(
                            "Kontrol maddesini sil",
                            "Remove checklist item",
                          )}
                          onClick={() =>
                            setDraftChecklist((current) =>
                              current.filter(
                                (candidate) => candidate.id !== item.id,
                              ),
                            )
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <section className="qualification-requirements-editor">
                <div className="checklist-editor-heading">
                  <div>
                    <ShieldCheck size={19} />
                    <span>
                      {text(
                        "Yetkinlik ve İSG kuralları",
                        "Qualification and safety rules",
                      )}
                    </span>
                  </div>
                  <button
                    className="icon-button"
                    type="button"
                    title={text(
                      "Özel yetkinlik ekle",
                      "Add custom qualification",
                    )}
                    onClick={() =>
                      setDraftQualifications((current) => [
                        ...current,
                        {
                          code: `OZEL-${current.length + 1}`,
                          title: "",
                          scope: "every_member",
                        },
                      ])
                    }
                  >
                    <Plus size={18} />
                  </button>
                </div>
                <p className="qualification-help">
                  {text(
                    "Hazır kurallar iş tipine göre otomatik uygulanır. Araçlı işlerde ekipten en az bir kişinin ehliyeti olmalıdır.",
                    "Mandatory rules are derived from work type. Vehicle work requires at least one licensed team member.",
                  )}
                </p>
                <div className="qualification-rule-list">
                  {automaticQualifications.map((item) => (
                    <div className="qualification-rule locked" key={item.code}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {item.code} · {text("Otomatik", "Automatic")}
                        </small>
                      </div>
                      <span>
                        {item.scope === "every_member"
                          ? text("Her ekip üyesinde", "Every team member")
                          : text(
                              "Ekipten en az birinde",
                              "At least one member",
                            )}
                      </span>
                    </div>
                  ))}
                  {draftQualifications.map((item, index) => (
                    <div
                      className="qualification-rule custom"
                      key={`${item.code}-${index}`}
                    >
                      <input
                        aria-label={text(
                          "Yetkinlik kodu",
                          "Qualification code",
                        )}
                        value={item.code}
                        maxLength={40}
                        onChange={(event) =>
                          setDraftQualifications((current) =>
                            current.map((candidate, candidateIndex) =>
                              candidateIndex === index
                                ? {
                                    ...candidate,
                                    code: event.target.value
                                      .toUpperCase()
                                      .replace(/[^A-Z0-9_-]/g, ""),
                                  }
                                : candidate,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={text("Yetkinlik adı", "Qualification name")}
                        placeholder={text(
                          "Örn. Yüksekte çalışma",
                          "e.g. Working at height",
                        )}
                        value={item.title}
                        required
                        onChange={(event) =>
                          setDraftQualifications((current) =>
                            current.map((candidate, candidateIndex) =>
                              candidateIndex === index
                                ? { ...candidate, title: event.target.value }
                                : candidate,
                            ),
                          )
                        }
                      />
                      <select
                        value={item.scope ?? "every_member"}
                        onChange={(event) =>
                          setDraftQualifications((current) =>
                            current.map((candidate, candidateIndex) =>
                              candidateIndex === index
                                ? {
                                    ...candidate,
                                    scope: event.target.value as
                                      "every_member" | "at_least_one",
                                  }
                                : candidate,
                            ),
                          )
                        }
                      >
                        <option value="every_member">
                          {text("Her ekip üyesinde", "Every member")}
                        </option>
                        <option value="at_least_one">
                          {text("Ekipten en az birinde", "At least one")}
                        </option>
                      </select>
                      <button
                        className="icon-button"
                        type="button"
                        title={text(
                          "Yetkinliği kaldır",
                          "Remove qualification",
                        )}
                        onClick={() =>
                          setDraftQualifications((current) =>
                            current.filter(
                              (_, candidateIndex) => candidateIndex !== index,
                            ),
                          )
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
              <label className="field vehicle-required-field">
                <span>{text("Araç gereksinimi", "Vehicle requirement")}</span>
                <span className="checkbox-line">
                  <input
                    name="vehicleRequired"
                    type="checkbox"
                    checked={isVehicleRequired}
                    onChange={(event) =>
                      setIsVehicleRequired(event.target.checked)
                    }
                  />{" "}
                  {text(
                    "Bu iş için araç zorunlu",
                    "A vehicle is required for this work",
                  )}
                </span>
              </label>
              <label className="field vehicle-required-field">
                <span>{text("Müşteri onayı", "Customer approval")}</span>
                <span className="checkbox-line">
                  <input name="customerApprovalRequired" type="checkbox" />{" "}
                  {text(
                    "İş kapatılmadan önce müşteri imzası veya teslim fotoğrafı zorunlu",
                    "Require a customer signature or delivery photo before closing",
                  )}
                </span>
              </label>
              <div className="template-save-row">
                <label className="checkbox-line">
                  <input name="saveAsTemplate" type="checkbox" />
                  {text(
                    "Bu ayarları yalnız bana özel yönetici şablonu olarak kaydet",
                    "Save these settings as a private manager template",
                  )}
                </label>
                <input
                  name="templateName"
                  placeholder={text("Şablon adı", "Template name")}
                  maxLength={120}
                />
              </div>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                >
                  {text("Vazgeç", "Cancel")}
                </button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={!selectedSiteId}
                >
                  <Plus size={18} />
                  {text("İş emrini oluştur", "Create work order")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {assignmentPicker && (
        <AssignmentPickerDialog
          kind={assignmentPicker}
          items={
            assignmentPicker === "personnel"
              ? personnelPickerItems
              : vehiclePickerItems
          }
          selectedIds={
            assignmentPicker === "personnel"
              ? selectedCandidatePersonnelIds
              : validSelectedEligibleVehicleIds
          }
          suggestedCount={
            assignmentPicker === "personnel" ? requiredPersonnelCount : 1
          }
          requirements={
            assignmentPicker === "personnel" ? qualificationRequirements : []
          }
          onChange={
            assignmentPicker === "personnel"
              ? setSelectedCandidatePersonnelIds
              : setSelectedEligibleVehicleIds
          }
          onClose={() => setAssignmentPicker(null)}
        />
      )}
    </div>
  );
}

export default App;
