import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { useUiPreferences } from "./use-ui-preferences";

type Qualification = { code: string; title: string };
type Material = {
  id: string;
  name: string;
  unit: string;
  plannedAmount: number;
  usedAmount: number;
  shortageNote?: string;
};
type Artifact = {
  id: string;
  kind: string;
  title: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
  uploadedByName?: string;
  createdAt?: string;
};
type Handover = {
  id: string;
  fromPersonnelName: string;
  toPersonnelName: string;
  reason: string;
  status: string;
};
type OperationsWorkOrder = {
  id: string;
  qualificationRequirements: Qualification[];
  materials: Material[];
  artifacts: Artifact[];
  handovers: Handover[];
  dependencyIds: string[];
  blockedByDependency: boolean;
  delayCategory?: string;
  delayReason?: string;
  postponedUntil?: string;
  escalationLevel?: string;
  customerApprovalRequired?: boolean;
  customerApprovalName?: string;
  customerApprovalAt?: string;
  activePersonnelIds: string[];
};
type PersonnelOption = {
  id: string;
  name: string;
  status: string;
};

export function FieldOperationsPanel({
  workOrder,
  personnel,
  apiUrl,
  accessToken,
  actorPersonnelId,
  canManage,
  canAct,
  onSaved,
  onError,
}: {
  workOrder: OperationsWorkOrder;
  personnel: PersonnelOption[];
  apiUrl: string;
  accessToken: string;
  actorPersonnelId?: string;
  canManage: boolean;
  canAct: boolean;
  onSaved: (workOrder: unknown) => void;
  onError: (message: string) => void;
}) {
  const { text, formatDate } = useUiPreferences();
  const [busy, setBusy] = useState(false);

  const request = async (path: string, init: RequestInit) => {
    const response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers: {
        ...(init.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        Authorization: `Bearer ${accessToken}`,
        ...(init.headers ?? {}),
      },
    });
    const result = (await response.json()) as {
      id?: string;
      message?: string | string[];
    };
    if (!response.ok || !result.id) {
      const message = result.message;
      throw new Error(
        Array.isArray(message)
          ? message.join(" ")
          : message || "İşlem tamamlanamadı.",
      );
    }
    return result;
  };

  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    onError("");
    try {
      await operation();
    } catch (error) {
      onError(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    onSaved(await request(`/work-orders/${workOrder.id}`, { method: "GET" }));
  };

  const saveOperations = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const lines = (name: string) =>
      String(form.get(name) ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    void run(async () => {
      const qualificationRequirements = lines("qualifications").map((line) => {
        const [code, ...title] = line.split("|");
        return { code: code.trim(), title: title.join("|").trim() };
      });
      const materials = lines("materials").map((line) => {
        const [name, unit, amount] = line.split("|");
        return {
          name: name.trim(),
          unit: unit.trim(),
          plannedAmount: Number(amount),
        };
      });
      const dependencyIds = String(form.get("dependencies") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      onSaved(
        await request(`/work-orders/${workOrder.id}/operations`, {
          method: "PATCH",
          body: JSON.stringify({
            qualificationRequirements,
            materials,
            dependencyIds,
            delayCategory: String(form.get("delayCategory") ?? ""),
            delayReason: String(form.get("delayReason") ?? ""),
            postponedUntil:
              String(form.get("postponedUntil") ?? "") || undefined,
            customerApprovalRequired:
              form.get("customerApprovalRequired") === "on",
          }),
        }),
      );
    });
  };

  const updateMaterial = (
    event: FormEvent<HTMLFormElement>,
    materialId: string,
  ) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      onSaved(
        await request(`/work-orders/${workOrder.id}/materials/${materialId}`, {
          method: "PATCH",
          body: JSON.stringify({
            usedAmount: Number(form.get("usedAmount")),
            shortageNote: String(form.get("shortageNote") ?? ""),
          }),
        }),
      );
    });
  };

  const submitSimple = (event: FormEvent<HTMLFormElement>, path: string) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    void run(async () => {
      onSaved(
        await request(path, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      );
      event.currentTarget.reset();
    });
  };

  const uploadArtifact = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const response = await fetch(
        `${apiUrl}/work-orders/${workOrder.id}/artifacts`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body: form,
        },
      );
      if (!response.ok) {
        const result = (await response.json()) as {
          message?: string | string[];
        };
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(" ")
            : result.message || "Dosya yüklenemedi.",
        );
      }
      await refresh();
      event.currentTarget.reset();
    });
  };

  const downloadArtifact = (artifact: Artifact) =>
    run(async () => {
      const response = await fetch(
        `${apiUrl}/work-orders/${workOrder.id}/artifacts/${artifact.id}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) throw new Error("Dosya indirilemedi.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });

  const artifactKindLabel = (kind: string) => {
    const labels: Record<string, readonly [string, string]> = {
      document: ["Teknik doküman", "Technical document"],
      completion_report: ["İş bitimi dosyası", "Completion file"],
      damage_photo: ["Hasar fotoğrafı", "Damage photo"],
      customer_signature: ["Müşteri imzası", "Customer signature"],
      customer_approval_photo: ["Teslim fotoğrafı", "Delivery photo"],
    };
    const label = labels[kind] ?? [kind.replaceAll("_", " "), kind];
    return text(label[0], label[1]);
  };

  const artifactSize = (size?: number) => {
    if (!size) return "";
    return size >= 1024 * 1024
      ? `${(size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.ceil(size / 1024))} KB`;
  };

  const resolveHandover = (id: string, approved: boolean) =>
    run(async () => {
      onSaved(
        await request(`/work-orders/${workOrder.id}/handovers/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ approved }),
        }),
      );
    });

  const handoverTargets = personnel.filter(
    (item) => item.id !== actorPersonnelId && item.status === "available",
  );

  return (
    <section className="field-operations-section">
      <div className="field-operations-heading">
        <div>
          <ShieldCheck size={20} />
          <h3>Saha operasyonları</h3>
        </div>
        {workOrder.escalationLevel && (
          <span className="operations-alert">
            Yükseltildi: {workOrder.escalationLevel}
          </span>
        )}
      </div>

      <div className="operations-summary-grid">
        <div>
          <span>Yetkinlikler</span>
          <strong>{workOrder.qualificationRequirements.length}</strong>
        </div>
        <div>
          <span>Malzemeler</span>
          <strong>{workOrder.materials.length}</strong>
        </div>
        <div>
          <span>Dosyalar</span>
          <strong>{workOrder.artifacts.length}</strong>
        </div>
        <div>
          <span>Bağımlılıklar</span>
          <strong>{workOrder.dependencyIds.length}</strong>
        </div>
      </div>

      {workOrder.blockedByDependency && (
        <p className="operations-warning">
          Bağlı işlerden biri tamamlanmadan bu iş kabul edilemez.
        </p>
      )}

      {workOrder.customerApprovalRequired && (
        <p
          className={
            workOrder.customerApprovalAt
              ? "operations-success"
              : "operations-warning"
          }
        >
          {workOrder.customerApprovalAt
            ? `Müşteri onayı alındı${workOrder.customerApprovalName ? `: ${workOrder.customerApprovalName}` : ""}.`
            : "Bu iş kapatılmadan önce müşteri imzası veya teslim fotoğrafı yüklenmelidir."}
        </p>
      )}

      {workOrder.qualificationRequirements.length > 0 && (
        <div className="operations-chip-list">
          {workOrder.qualificationRequirements.map((item) => (
            <span key={item.code}>
              {item.code} · {item.title}
            </span>
          ))}
        </div>
      )}

      {workOrder.materials.length > 0 && (
        <div className="operations-list">
          <h4>Malzeme kullanımı</h4>
          {workOrder.materials.map((material) => (
            <form
              className="material-row"
              key={material.id}
              onSubmit={(event) => updateMaterial(event, material.id)}
            >
              <div>
                <strong>{material.name}</strong>
                <small>
                  {material.usedAmount}/{material.plannedAmount} {material.unit}
                </small>
              </div>
              <input
                name="usedAmount"
                type="number"
                min="0"
                step="0.001"
                defaultValue={material.usedAmount}
                disabled={!canAct || busy}
              />
              <input
                name="shortageNote"
                defaultValue={material.shortageNote}
                placeholder="Eksik malzeme notu"
                disabled={!canAct || busy}
              />
              <button
                className="small-action-button"
                disabled={!canAct || busy}
              >
                Kaydet
              </button>
            </form>
          ))}
        </div>
      )}

      {workOrder.artifacts.length > 0 && (
        <div className="operations-list">
          <h4>{text("Teslim ve kanıt dosyaları", "Closure evidence")}</h4>
          {workOrder.artifacts.map((artifact) => (
            <button
              className="artifact-row"
              type="button"
              key={artifact.id}
              onClick={() => void downloadArtifact(artifact)}
            >
              <i className="bx bx-paperclip" aria-hidden="true" />
              <span>
                <strong>{artifact.title}</strong>
                <small>
                  {artifact.fileName}
                  {artifact.fileSize
                    ? ` · ${artifactSize(artifact.fileSize)}`
                    : ""}
                </small>
                {(artifact.uploadedByName || artifact.createdAt) && (
                  <small>
                    {artifact.uploadedByName ??
                      text("Saha personeli", "Field personnel")}
                    {artifact.createdAt
                      ? ` · ${formatDate(artifact.createdAt)}`
                      : ""}
                  </small>
                )}
              </span>
              <em>{artifactKindLabel(artifact.kind)}</em>
            </button>
          ))}
        </div>
      )}

      {(canAct || canManage) && (
        <form className="operations-form" onSubmit={uploadArtifact}>
          <h4>Dosya veya saha kanıtı ekle</h4>
          <select name="kind" defaultValue="document">
            <option value="document">Teknik doküman</option>
            <option value="damage_photo">Hasar fotoğrafı</option>
            <option value="customer_signature">Müşteri imzası</option>
            <option value="customer_approval_photo">Teslim fotoğrafı</option>
          </select>
          <input name="title" required placeholder="Başlık" />
          <input name="approvalName" placeholder="Saha yetkilisinin adı" />
          <input name="note" placeholder="Not" />
          <input
            name="file"
            type="file"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
          />
          <button className="secondary-button" disabled={busy}>
            Yükle
          </button>
        </form>
      )}

      {canAct && (
        <div className="operations-action-grid">
          <form
            className="operations-form"
            onSubmit={(event) =>
              submitSimple(event, `/work-orders/${workOrder.id}/handovers`)
            }
          >
            <h4>İş devri iste</h4>
            <select name="toPersonnelId" required defaultValue="">
              <option value="" disabled>
                Uygun personel seç
              </option>
              {handoverTargets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <textarea name="reason" required placeholder="Devir gerekçesi" />
            <button
              className="secondary-button"
              disabled={busy || !handoverTargets.length}
            >
              Talep oluştur
            </button>
          </form>
          <form
            className="operations-form"
            onSubmit={(event) =>
              submitSimple(event, `/work-orders/${workOrder.id}/escalations`)
            }
          >
            <h4>Yönetime bildir</h4>
            <select name="level" defaultValue="manager">
              <option value="manager">Yönetici dikkati</option>
              <option value="critical">Kritik</option>
            </select>
            <textarea name="reason" required placeholder="Bildirim gerekçesi" />
            <button className="secondary-button" disabled={busy}>
              Bildir
            </button>
          </form>
        </div>
      )}

      {workOrder.handovers.length > 0 && (
        <div className="operations-list">
          <h4>Devir geçmişi</h4>
          {workOrder.handovers.map((handover) => (
            <div className="handover-row" key={handover.id}>
              <span>
                <strong>
                  {handover.fromPersonnelName} → {handover.toPersonnelName}
                </strong>
                <small>{handover.reason}</small>
              </span>
              <em>{handover.status}</em>
              {canManage && handover.status === "pending" && (
                <div>
                  <button
                    type="button"
                    onClick={() => void resolveHandover(handover.id, true)}
                  >
                    Onayla
                  </button>
                  <button
                    type="button"
                    onClick={() => void resolveHandover(handover.id, false)}
                  >
                    Reddet
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <details className="operations-management">
          <summary>Operasyon planını düzenle</summary>
          <form className="operations-form" onSubmit={saveOperations}>
            <label>
              <span>Yetkinlikler (KOD|Başlık)</span>
              <textarea
                name="qualifications"
                defaultValue={workOrder.qualificationRequirements
                  .map((item) => `${item.code}|${item.title}`)
                  .join("\n")}
              />
            </label>
            <label>
              <span>Malzemeler (Ad|Birim|Miktar)</span>
              <textarea
                name="materials"
                defaultValue={workOrder.materials
                  .map(
                    (item) => `${item.name}|${item.unit}|${item.plannedAmount}`,
                  )
                  .join("\n")}
              />
            </label>
            <label>
              <span>Bağımlı iş kimlikleri</span>
              <input
                name="dependencies"
                defaultValue={workOrder.dependencyIds.join(", ")}
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Gecikme kategorisi</span>
                <select
                  name="delayCategory"
                  defaultValue={workOrder.delayCategory ?? ""}
                >
                  <option value="">Yok</option>
                  <option value="weather">Hava koşulları</option>
                  <option value="material">Malzeme eksikliği</option>
                  <option value="access">Saha erişimi</option>
                  <option value="personnel">Personel</option>
                  <option value="customer">Müşteri</option>
                  <option value="other">Diğer</option>
                </select>
              </label>
              <label className="field">
                <span>Ertelenen tarih</span>
                <input
                  name="postponedUntil"
                  type="datetime-local"
                  defaultValue={workOrder.postponedUntil?.slice(0, 16)}
                />
              </label>
            </div>
            <label>
              <span>Gecikme/erteleme açıklaması</span>
              <textarea
                name="delayReason"
                defaultValue={workOrder.delayReason}
              />
            </label>
            <label className="checkbox-line">
              <input
                name="customerApprovalRequired"
                type="checkbox"
                defaultChecked={workOrder.customerApprovalRequired}
              />
              İş kapanışında müşteri onayı zorunlu
            </label>
            <button className="primary-button" disabled={busy}>
              Operasyon planını kaydet
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
