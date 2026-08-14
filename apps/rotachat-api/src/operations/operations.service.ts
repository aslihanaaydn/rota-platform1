import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { PrismaService } from "../database/prisma.service";
import { UserRole } from "../users/user-role.enum";
import {
  ClaimRotaWorkOrder,
  RotaSlashCommand,
  RotaSlashCommandResult,
  RotaOperationsContext,
  RotaPersonnel,
  RotaPlatformRole,
  RotaVehicle,
  RotaWorkOrder,
  UpdateRotaWorkOrderStatus,
  UploadedOperationFile,
  RotaWorkOrderArtifact,
} from "./operations.types";

@Injectable()
export class OperationsService {
  private readonly baseUrl: string;
  private readonly activeWorkOrderStatuses = new Set([
    "accepted",
    "staffing",
    "en_route",
    "on_site",
    "completed_pending_approval",
  ]);
  private readonly statusLabels: Record<string, string> = {
    pending: "Bekliyor",
    staffing: "Personel bekleniyor",
    accepted: "Kabul edildi",
    en_route: "Yolda",
    on_site: "Sahada",
    paused: "Ara verildi",
    completed_pending_approval: "Tamamlama onayı bekliyor",
    completed: "Tamamlandı",
    cancelled: "İptal edildi",
    available: "Müsait",
    assigned: "Atandı",
    maintenance: "Bakımda",
  };
  private readonly roleLabels: Record<string, string> = {
    personnel: "Personel",
    field_manager: "Saha sorumlusu",
    province_manager: "İl sorumlusu",
    region_manager: "Bölge sorumlusu",
    superadmin: "Süper yönetici",
  };
  private readonly commandRoles: Record<string, RotaPlatformRole> = {
    "/personel": "field_manager",
    "/durum": "province_manager",
    "/yonetim": "superadmin",
  };
  private readonly slashCommands: RotaSlashCommand[] = [
    {
      name: "/yardim",
      aliases: ["/help"],
      description: "Kullanabileceğiniz komutları listeler.",
      usage: "/yardim",
      category: "read",
    },
    {
      name: "/kimim",
      aliases: ["/whoami"],
      description: "Rol ve coğrafi yetki kapsamınızı gösterir.",
      usage: "/kimim",
      category: "read",
    },
    {
      name: "/yetkinliklerim",
      aliases: ["/yetkinlik"],
      description: "Doğrulanmış mesleki yetkinliklerinizi listeler.",
      usage: "/yetkinliklerim",
      category: "read",
    },
    {
      name: "/isler",
      description: "Yetkinizdeki işleri listeler.",
      usage: "/isler [durum]",
      category: "read",
    },
    {
      name: "/bekleyen",
      description: "Kişisel listenizde kabul bekleyen işleri gösterir.",
      usage: "/bekleyen",
      category: "read",
    },
    {
      name: "/isim",
      description: "Üzerinde çalıştığınız işi gösterir.",
      usage: "/isim",
      category: "read",
    },
    {
      name: "/is",
      description: "İş koduyla iş detayını gösterir.",
      usage: "/is DEMO-WO-001",
      category: "read",
    },
    {
      name: "/araclar",
      description: "Yetkinizdeki araçları listeler.",
      usage: "/araclar [durum]",
      category: "read",
    },
    {
      name: "/sahalar",
      description: "Yetkinizdeki sahaları listeler.",
      usage: "/sahalar",
      category: "read",
    },
    {
      name: "/personel",
      description: "Yetkinizdeki personeli listeler.",
      usage: "/personel",
      category: "management",
    },
    {
      name: "/kabul",
      description: "Aday işi, gerekiyorsa araç plakasıyla kabul eder.",
      usage: "/kabul DEMO-WO-001 [34-RTA-001]",
      category: "personnel",
    },
    {
      name: "/reddet",
      description: "Aday işi reddeder.",
      usage: "/reddet DEMO-WO-001",
      category: "personnel",
    },
    {
      name: "/cekil",
      description: "Ekip tamamlanmadan işten çekilir.",
      usage: "/cekil [DEMO-WO-001]",
      category: "personnel",
    },
    {
      name: "/yola-cik",
      description: "Ortak iş durumunu yola çıktı yapar.",
      usage: "/yola-cik [DEMO-WO-001]",
      category: "personnel",
    },
    {
      name: "/sahadayim",
      description: "Ortak iş durumunu sahada yapar.",
      usage: "/sahadayim [DEMO-WO-001]",
      category: "personnel",
    },
    {
      name: "/duraklat",
      description: "Ortak işi duraklatır.",
      usage: "/duraklat [DEMO-WO-001]",
      category: "personnel",
    },
    {
      name: "/bitir",
      description: "İşin tamamlandığını yönetime bildirir.",
      usage: "/bitir [DEMO-WO-001]",
      category: "personnel",
    },
    {
      name: "/arac-birak",
      description: "Üzerinizdeki aracı bırakır.",
      usage: "/arac-birak 34-RTA-001",
      category: "personnel",
    },
    {
      name: "/kontrol",
      description: "Kontrol listesi maddesini tamamlar veya geri açar.",
      usage: "/kontrol DEMO-WO-001 1 tamam [kanıt notu]",
      category: "personnel",
    },
    {
      name: "/durum",
      description: "Yetkili olarak iş durumunu günceller.",
      usage: "/durum DEMO-WO-001 tamamlandı",
      category: "management",
    },
    {
      name: "/rota",
      description: "Gelişmiş RotaTakip API komutu çalıştırır.",
      usage: "/rota GET /work-orders",
      category: "advanced",
    },
    {
      name: "/sohbetler",
      description: "Sohbetler ekranını açar.",
      usage: "/sohbetler",
      category: "navigation",
      navigationTarget: "chat",
    },
    {
      name: "/kisiler",
      description: "Kişiler ekranını açar.",
      usage: "/kisiler",
      category: "navigation",
      navigationTarget: "contacts",
    },
    {
      name: "/isler-ekrani",
      description: "İşler ekranını açar.",
      usage: "/isler-ekrani",
      category: "navigation",
      navigationTarget: "jobs",
    },
    {
      name: "/kaydedilenler",
      description: "Kaydedilen mesajları açar.",
      usage: "/kaydedilenler",
      category: "navigation",
      navigationTarget: "bookmarks",
    },
    {
      name: "/destek",
      description: "Destek ekranını açar.",
      usage: "/destek",
      category: "navigation",
      navigationTarget: "support",
    },
    {
      name: "/ayarlar",
      description: "Profil ve ayarları açar.",
      usage: "/ayarlar",
      category: "navigation",
      navigationTarget: "settings",
    },
    {
      name: "/yonetim",
      description: "Yönetim merkezini açar.",
      usage: "/yonetim",
      category: "navigation",
      navigationTarget: "admin",
    },
    {
      name: "/arsivle",
      description: "Açık sohbeti arşivler veya arşivden çıkarır.",
      usage: "/arsivle",
      category: "conversation",
      clientAction: "archive",
    },
    {
      name: "/sessize-al",
      description: "Açık sohbetin bildirimlerini sessize alır veya açar.",
      usage: "/sessize-al",
      category: "conversation",
      clientAction: "mute",
    },
    {
      name: "/sabitle",
      description: "Açık sohbeti kaydeder veya kayıtlardan çıkarır.",
      usage: "/sabitle",
      category: "conversation",
      clientAction: "bookmark",
    },
    {
      name: "/gruptan-ayril",
      description: "Açık grup sohbetinden ayrılır.",
      usage: "/gruptan-ayril",
      category: "conversation",
      clientAction: "leave",
    },
    {
      name: "/ara",
      description: "Açık sohbette mesaj aramasını açar.",
      usage: "/ara",
      category: "conversation",
      clientAction: "search",
    },
    {
      name: "/ozet",
      description: "Açık sohbetin yakalama özetini açar.",
      usage: "/ozet",
      category: "conversation",
      clientAction: "catchup",
    },
    {
      name: "/sohbet-bilgisi",
      description: "Açık sohbetin bilgi panelini açar.",
      usage: "/sohbet-bilgisi",
      category: "conversation",
      clientAction: "details",
    },
  ];

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly prismaService: PrismaService,
  ) {
    this.baseUrl = this.configService
      .get<string>("ROTATAKIP_API_URL", "http://localhost:3100/api")
      .replace(/\/$/, "");
  }

  findPendingWorkOrders(user: AuthenticatedUser) {
    return this.request<RotaWorkOrder[]>("/work-orders/pending", user);
  }

  async findCurrentWorkOrder(
    user: AuthenticatedUser,
  ): Promise<RotaWorkOrder | null> {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) return null;
    const workOrders =
      (await this.request<RotaWorkOrder[]>(
        "/work-orders",
        user,
        {},
        identity,
      )) ?? [];
    return (
      workOrders.find(
        (workOrder) =>
          (workOrder.activePersonnelIds?.includes(identity.personnelId!) ??
            workOrder.currentPersonnelId === identity.personnelId) &&
          this.activeWorkOrderStatuses.has(workOrder.status),
      ) ?? null
    );
  }

  async findAvailableVehicles(user: AuthenticatedUser) {
    const identity = await this.resolvePlatformIdentity(user);
    const vehicles = await this.request<RotaVehicle[]>(
      "/vehicles",
      user,
      {},
      identity,
    );
    const currentWorkOrder = await this.findCurrentWorkOrder(user);
    return vehicles.filter(
      (vehicle) =>
        vehicle.status === "available" ||
        vehicle.currentWorkOrderId === currentWorkOrder?.id,
    );
  }

  async getContext(user: AuthenticatedUser): Promise<RotaOperationsContext> {
    const identity = await this.resolvePlatformIdentity(user);
    return {
      platformRole: identity.role,
      canClaim: identity.role === "personnel" && Boolean(identity.personnelId),
      personnelId: identity.personnelId,
      region: identity.region,
      province: identity.province,
      siteId: identity.siteId,
      globalScope: identity.globalScope,
    };
  }

  async claimWorkOrder(
    workOrderId: string,
    input: ClaimRotaWorkOrder,
    user: AuthenticatedUser,
  ) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "İşleri yalnızca personel hesapları kabul edebilir.",
      );
    }

    return this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrderId)}/claim`,
      user,
      {
        method: "POST",
        body: JSON.stringify({ vehicleId: input.vehicleId }),
      },
      identity,
    );
  }

  async getSlashCommands(user: AuthenticatedUser) {
    const identity = await this.resolvePlatformIdentity(user);
    return this.availableCommands(identity.role);
  }

  async executeSlashCommand(
    rawCommand: string,
    user: AuthenticatedUser,
  ): Promise<RotaSlashCommandResult> {
    const input = rawCommand?.trim();
    if (!input?.startsWith("/")) {
      throw new BadRequestException("Komut / işaretiyle başlamalıdır.");
    }
    const tokens = this.tokenize(input);
    const requestedName = tokens.shift()?.toLocaleLowerCase("tr-TR") ?? "";
    const descriptor = this.slashCommands.find(
      (command) =>
        command.name === requestedName ||
        command.aliases?.includes(requestedName),
    );
    if (!descriptor) {
      throw new BadRequestException(
        "Bilinmeyen komut. Komutları görmek için /yardim yazın.",
      );
    }
    const identity = await this.resolvePlatformIdentity(user);
    this.assertCommandRole(descriptor.name, identity.role);

    if (descriptor.navigationTarget) {
      return {
        command: descriptor.name,
        title: descriptor.description,
        message: "Ekran açılıyor.",
        navigationTarget: descriptor.navigationTarget,
      };
    }
    if (descriptor.clientAction) {
      return {
        command: descriptor.name,
        title: descriptor.description,
        message: "Sohbet işlemi uygulanıyor.",
        clientAction: descriptor.clientAction,
      };
    }
    if (descriptor.name === "/yardim") {
      return {
        command: descriptor.name,
        title: "Kullanılabilir komutlar",
        message: "Bir komutu seçin veya örnek kullanımı yazın.",
        lines: this.availableCommands(identity.role).map(
          (command) => `${command.usage} — ${command.description}`,
        ),
      };
    }
    if (descriptor.name === "/kimim") {
      return {
        command: descriptor.name,
        title: "Rota Platform kimliği",
        message: `${identity.email} · ${this.roleLabel(identity.role)}`,
        lines: [
          identity.globalScope
            ? "Kapsam: Tüm coğrafya"
            : `Kapsam: ${[identity.region, identity.province, identity.siteId].filter(Boolean).join(" / ") || "Tanımsız"}`,
        ],
      };
    }

    switch (descriptor.name) {
      case "/isler":
        return this.listWorkOrders(user, identity, tokens[0]);
      case "/yetkinliklerim":
        return this.myQualificationsCommand(user, identity);
      case "/bekleyen":
        return this.listPendingCommand(user, identity);
      case "/isim":
        return this.currentWorkCommand(user);
      case "/is":
        return this.workOrderDetailCommand(tokens[0], user, identity);
      case "/araclar":
        return this.listVehiclesCommand(user, identity, tokens[0]);
      case "/sahalar":
        return this.listSimpleResource(
          "/sites",
          "Sahalar",
          user,
          identity,
          (item) =>
            `${item.code} · ${item.name} · ${item.province?.name ?? item.province ?? ""}`,
        );
      case "/personel":
        return this.listSimpleResource(
          "/personnel",
          "Personel",
          user,
          identity,
          (item) =>
            `${item.fullName} · ${this.roleLabel(item.role)} · ${item.email}`,
        );
      case "/kabul":
        return this.claimCommand(tokens, user, identity);
      case "/reddet":
        return this.workActionCommand(
          tokens[0],
          "/decline",
          "İş reddedildi",
          user,
          identity,
        );
      case "/cekil":
        return this.workActionCommand(
          tokens[0],
          "/withdraw",
          "İşten çekilme kaydedildi",
          user,
          identity,
          true,
        );
      case "/yola-cik":
        return this.progressCommand(tokens[0], "en_route", user, identity);
      case "/sahadayim":
        return this.progressCommand(tokens[0], "on_site", user, identity);
      case "/duraklat":
        return this.progressCommand(tokens[0], "paused", user, identity);
      case "/bitir":
        return this.progressCommand(
          tokens[0],
          "completed_pending_approval",
          user,
          identity,
        );
      case "/arac-birak":
        return this.releaseVehicleCommand(tokens.join(" "), user, identity);
      case "/kontrol":
        return this.checklistCommand(tokens, user, identity);
      case "/durum":
        return this.managementStatusCommand(tokens, user, identity);
      case "/rota":
        return this.advancedCommand(input, user, identity);
      default:
        throw new BadRequestException("Bu komut henüz uygulanmadı.");
    }
  }

  async withdrawFromWorkOrder(workOrderId: string, user: AuthenticatedUser) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "İşten yalnızca personel hesapları çekilebilir.",
      );
    }
    return this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrderId)}/withdraw`,
      user,
      { method: "POST", body: JSON.stringify({}) },
      identity,
    );
  }

  async updateWorkOrderStatus(
    workOrderId: string,
    input: UpdateRotaWorkOrderStatus,
    user: AuthenticatedUser,
  ) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "Saha ilerlemesini yalnızca personel hesapları güncelleyebilir.",
      );
    }

    return this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrderId)}/status`,
      user,
      {
        method: "PATCH",
        body: JSON.stringify({ status: input.status }),
      },
      identity,
    );
  }

  async uploadCompletionFile(
    workOrderId: string,
    file: UploadedOperationFile | undefined,
    user: AuthenticatedUser,
  ) {
    return this.uploadWorkOrderArtifact(
      workOrderId,
      file,
      user,
      "completion_report",
      "İş bitirme dosyası",
      "Bir iş bitirme dosyası seçilmelidir.",
    );
  }

  async uploadCustomerApprovalFile(
    workOrderId: string,
    file: UploadedOperationFile | undefined,
    approvalName: string | undefined,
    user: AuthenticatedUser,
  ) {
    return this.uploadWorkOrderArtifact(
      workOrderId,
      file,
      user,
      "customer_approval_photo",
      "Müşteri onay kanıtı",
      "Bir müşteri onay görseli seçilmelidir.",
      approvalName,
    );
  }

  private async uploadWorkOrderArtifact(
    workOrderId: string,
    file: UploadedOperationFile | undefined,
    user: AuthenticatedUser,
    kind: "completion_report" | "customer_approval_photo",
    title: string,
    missingFileMessage: string,
    approvalName?: string,
  ) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "İş kanıtlarını yalnızca personel hesapları yükleyebilir.",
      );
    }
    if (!file) {
      throw new BadRequestException(missingFileMessage);
    }

    const formData = new FormData();
    formData.append("kind", kind);
    formData.append("title", title);
    if (approvalName?.trim()) {
      formData.append("approvalName", approvalName.trim());
    }
    formData.append(
      "file",
      new Blob([Uint8Array.from(file.buffer)], { type: file.mimetype }),
      file.originalname,
    );

    return this.request<RotaWorkOrderArtifact>(
      `/work-orders/${encodeURIComponent(workOrderId)}/artifacts`,
      user,
      { method: "POST", body: formData },
      identity,
    );
  }

  async releaseVehicle(vehicleId: string, user: AuthenticatedUser) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "Atanmış aracı yalnızca personel hesapları bırakabilir.",
      );
    }

    return this.request<RotaVehicle>(
      `/vehicles/${encodeURIComponent(vehicleId)}/release`,
      user,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
      identity,
    );
  }

  private availableCommands(role: RotaPlatformRole) {
    return this.slashCommands.filter((command) => {
      const requiredRole = this.commandRoles[command.name];
      return !requiredRole || this.hasRole(role, requiredRole);
    });
  }

  private assertCommandRole(command: string, role: RotaPlatformRole) {
    const requiredRole = this.commandRoles[command];
    if (requiredRole && !this.hasRole(role, requiredRole)) {
      throw new ForbiddenException("Bu komut rol yetkinizin dışındadır.");
    }
  }

  private hasRole(role: RotaPlatformRole, required: RotaPlatformRole) {
    const hierarchy: RotaPlatformRole[] = [
      "personnel",
      "field_manager",
      "province_manager",
      "region_manager",
      "superadmin",
    ];
    return hierarchy.indexOf(role) >= hierarchy.indexOf(required);
  }

  private tokenize(input: string): string[] {
    const tokens =
      input.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\S+/g) ?? [];
    return tokens.map((token) => {
      if (
        (token.startsWith('"') && token.endsWith('"')) ||
        (token.startsWith("'") && token.endsWith("'"))
      ) {
        return token.slice(1, -1).replace(/\\([\\"'])/g, "$1");
      }
      return token;
    });
  }

  private async myQualificationsCommand(
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    if (!identity.personnelId) {
      return {
        command: "/yetkinliklerim",
        title: "Yetkinliklerim",
        message: "Bu hesaba bağlı bir personel profili bulunmuyor.",
        lines: [],
      };
    }

    const personnel = await this.request<RotaPersonnel>(
      `/personnel/${encodeURIComponent(identity.personnelId)}`,
      user,
      {},
      identity,
    );
    const now = Date.now();
    const qualifications = (personnel.qualifications ?? []).filter(
      (qualification) =>
        Boolean(qualification.verifiedAt) &&
        (!qualification.expiresAt ||
          new Date(qualification.expiresAt).getTime() > now),
    );

    return {
      command: "/yetkinliklerim",
      title: "Yetkinliklerim",
      message: qualifications.length
        ? `${qualifications.length} geçerli yetkinlik bulundu.`
        : "Geçerli ve doğrulanmış yetkinlik bulunamadı.",
      lines: qualifications
        .sort((left, right) => left.title.localeCompare(right.title, "tr"))
        .map((qualification) =>
          qualification.expiresAt
            ? `${qualification.title} (${qualification.code}) · Geçerlilik: ${new Date(qualification.expiresAt).toLocaleDateString("tr-TR")}`
            : `${qualification.title} (${qualification.code})`,
        ),
    };
  }

  private async listWorkOrders(
    user: AuthenticatedUser,
    identity: PlatformIdentity,
    status?: string,
  ): Promise<RotaSlashCommandResult> {
    const query = status
      ? `?status=${encodeURIComponent(this.normalizeStatus(status))}`
      : "";
    const items = await this.request<RotaWorkOrder[]>(
      `/work-orders${query}`,
      user,
      {},
      identity,
    );
    return {
      command: "/isler",
      title: "İş emirleri",
      message: `${items.length} iş bulundu.`,
      lines: items.slice(0, 25).map((item) => this.workOrderLine(item)),
    };
  }

  private async listPendingCommand(
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    const items = await this.request<RotaWorkOrder[]>(
      "/work-orders/pending",
      user,
      {},
      identity,
    );
    return {
      command: "/bekleyen",
      title: "Kabul bekleyen işler",
      message: `${items.length} aday iş bulundu.`,
      lines: items.slice(0, 25).map((item) => this.workOrderLine(item)),
    };
  }

  private async currentWorkCommand(
    user: AuthenticatedUser,
  ): Promise<RotaSlashCommandResult> {
    const item = await this.findCurrentWorkOrder(user);
    return item
      ? {
          command: "/isim",
          title: item.code,
          message: item.title,
          lines: [this.workOrderLine(item)],
        }
      : {
          command: "/isim",
          title: "Aktif iş",
          message: "Üzerinizde aktif iş bulunmuyor.",
        };
  }

  private async workOrderDetailCommand(
    reference: string | undefined,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    const item = await this.resolveWorkOrder(reference, user, identity);
    return {
      command: "/is",
      title: `${item.code} · ${item.title}`,
      message: `${this.statusLabel(item.status)} · ${item.region} / ${item.province}`,
      lines: [
        item.description,
        `Adres: ${item.address}`,
        `Ekip: ${item.assignedPersonnelCount ?? 0}/${item.requiredPersonnelCount}`,
        `Araç: ${item.vehicleRequired ? (item.hasActiveVehicle ? "Atandı" : "Gerekli") : "Gerekmiyor"}`,
      ],
    };
  }

  private async listVehiclesCommand(
    user: AuthenticatedUser,
    identity: PlatformIdentity,
    status?: string,
  ): Promise<RotaSlashCommandResult> {
    const items = await this.request<RotaVehicle[]>(
      "/vehicles",
      user,
      {},
      identity,
    );
    const filtered = status
      ? items.filter((item) => item.status === this.normalizeStatus(status))
      : items;
    return {
      command: "/araclar",
      title: "Araçlar",
      message: `${filtered.length} araç bulundu.`,
      lines: filtered
        .slice(0, 25)
        .map(
          (item) =>
            `${item.plate} · ${item.model} · ${this.statusLabel(item.status)} · ${item.province ?? item.region}`,
        ),
    };
  }

  private async listSimpleResource(
    path: string,
    title: string,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
    format: (item: any) => string,
  ): Promise<RotaSlashCommandResult> {
    const items = await this.request<any[]>(path, user, {}, identity);
    return {
      command: path,
      title,
      message: `${items.length} kayıt bulundu.`,
      lines: items.slice(0, 25).map(format),
    };
  }

  private async claimCommand(
    tokens: string[],
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    const workOrder = await this.resolveWorkOrder(tokens[0], user, identity);
    let vehicleId: string | undefined;
    if (tokens.length > 1) {
      const reference = tokens.slice(1).join(" ").toLocaleUpperCase("tr-TR");
      const vehicles = await this.request<RotaVehicle[]>(
        "/vehicles",
        user,
        {},
        identity,
      );
      const vehicle = vehicles.find(
        (item) =>
          item.id === reference ||
          item.plate.toLocaleUpperCase("tr-TR") === reference,
      );
      if (!vehicle)
        throw new NotFoundException("Yetki alanınızda bu araç bulunamadı.");
      vehicleId = vehicle.id;
    }
    const updated = await this.claimWorkOrder(
      workOrder.id,
      { vehicleId },
      user,
    );
    return {
      command: "/kabul",
      title: "İş kabul edildi",
      message: this.workOrderLine(updated),
    };
  }

  private async workActionCommand(
    reference: string | undefined,
    suffix: string,
    title: string,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
    allowCurrent = false,
  ): Promise<RotaSlashCommandResult> {
    const workOrder = reference
      ? await this.resolveWorkOrder(reference, user, identity)
      : allowCurrent
        ? await this.findCurrentWorkOrder(user)
        : null;
    if (!workOrder) throw new BadRequestException("İş emri kodu gereklidir.");
    const updated = await this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrder.id)}${suffix}`,
      user,
      { method: "POST", body: JSON.stringify({}) },
      identity,
    );
    return { command: suffix, title, message: this.workOrderLine(updated) };
  }

  private async progressCommand(
    reference: string | undefined,
    status: string,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    const workOrder = reference
      ? await this.resolveWorkOrder(reference, user, identity)
      : await this.findCurrentWorkOrder(user);
    if (!workOrder) throw new BadRequestException("Aktif iş bulunamadı.");
    const updated = await this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrder.id)}/status`,
      user,
      { method: "PATCH", body: JSON.stringify({ status }) },
      identity,
    );
    return {
      command: `/${status}`,
      title: "İş durumu güncellendi",
      message: this.workOrderLine(updated),
    };
  }

  private async releaseVehicleCommand(
    reference: string,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    if (!reference) throw new BadRequestException("Araç plakası gereklidir.");
    const vehicles = await this.request<RotaVehicle[]>(
      "/vehicles",
      user,
      {},
      identity,
    );
    const normalized = reference.toLocaleUpperCase("tr-TR");
    const vehicle = vehicles.find(
      (item) =>
        item.id === reference ||
        item.plate.toLocaleUpperCase("tr-TR") === normalized,
    );
    if (!vehicle)
      throw new NotFoundException("Yetki alanınızda bu araç bulunamadı.");
    const updated = await this.releaseVehicle(vehicle.id, user);
    return {
      command: "/arac-birak",
      title: "Araç bırakıldı",
      message: `${updated.plate} · ${updated.status}`,
    };
  }

  private async checklistCommand(
    tokens: string[],
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    if (tokens.length < 3)
      throw new BadRequestException(
        "Kullanım: /kontrol IS-KODU MADDE tamam|geri [kanıt]",
      );
    const workOrder = await this.resolveWorkOrder(tokens[0], user, identity);
    const itemRef = tokens[1];
    const item = workOrder.checklistItems?.find(
      (candidate) =>
        candidate.id === itemRef || String(candidate.position) === itemRef,
    );
    if (!item)
      throw new NotFoundException("Kontrol listesi maddesi bulunamadı.");
    const action = tokens[2].toLocaleLowerCase("tr-TR");
    if (!["tamam", "geri"].includes(action))
      throw new BadRequestException(
        "Kontrol işlemi tamam veya geri olmalıdır.",
      );
    const updated = await this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrder.id)}/checklist/${encodeURIComponent(item.id)}`,
      user,
      {
        method: "PATCH",
        body: JSON.stringify({
          completed: action === "tamam",
          evidenceNote: tokens.slice(3).join(" ") || undefined,
        }),
      },
      identity,
    );
    return {
      command: "/kontrol",
      title: "Kontrol listesi güncellendi",
      message: `${updated.code} · ${item.title}`,
    };
  }

  private async managementStatusCommand(
    tokens: string[],
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    if (tokens.length < 2)
      throw new BadRequestException("Kullanım: /durum IS-KODU DURUM");
    const workOrder = await this.resolveWorkOrder(tokens[0], user, identity);
    const updated = await this.request<RotaWorkOrder>(
      `/work-orders/${encodeURIComponent(workOrder.id)}/status`,
      user,
      {
        method: "PATCH",
        body: JSON.stringify({ status: this.normalizeStatus(tokens[1]) }),
      },
      identity,
    );
    return {
      command: "/durum",
      title: "İş durumu güncellendi",
      message: this.workOrderLine(updated),
    };
  }

  private async advancedCommand(
    input: string,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaSlashCommandResult> {
    const match = input.match(
      /^\/rota\s+(GET|POST|PATCH)\s+(\/[^\s]+)(?:\s+([\s\S]+))?$/i,
    );
    if (!match)
      throw new BadRequestException(
        "Kullanım: /rota GET|POST|PATCH /uç-nokta [JSON]",
      );
    const method = match[1].toUpperCase();
    const path = match[2];
    if (
      !/^\/(work-orders|vehicles|sites|personnel|integration-events)(?:[/?].*)?$/.test(
        path,
      ) ||
      path.includes("..")
    ) {
      throw new ForbiddenException(
        "Bu RotaTakip uç noktası sohbet komutlarına açık değildir.",
      );
    }
    let body: Record<string, unknown> | undefined;
    if (match[3]) {
      try {
        body = JSON.parse(match[3]);
      } catch {
        throw new BadRequestException(
          "Gelişmiş komut gövdesi geçerli JSON olmalıdır.",
        );
      }
    }
    const result = await this.request<any>(
      path,
      user,
      {
        method,
        ...(method !== "GET" ? { body: JSON.stringify(body ?? {}) } : {}),
      },
      identity,
    );
    const items = Array.isArray(result) ? result : [result];
    return {
      command: "/rota",
      title: `${method} ${path}`,
      message: Array.isArray(result)
        ? `${result.length} kayıt döndü.`
        : "İşlem tamamlandı.",
      lines: items.slice(0, 20).map((item) => JSON.stringify(item)),
    };
  }

  private async resolveWorkOrder(
    reference: string | undefined,
    user: AuthenticatedUser,
    identity: PlatformIdentity,
  ): Promise<RotaWorkOrder> {
    if (!reference) throw new BadRequestException("İş emri kodu gereklidir.");
    const items = await this.request<RotaWorkOrder[]>(
      "/work-orders",
      user,
      {},
      identity,
    );
    const normalized = reference.toLocaleUpperCase("tr-TR");
    const item = items.find(
      (candidate) =>
        candidate.id === reference ||
        candidate.code.toLocaleUpperCase("tr-TR") === normalized,
    );
    if (!item)
      throw new NotFoundException("Yetki alanınızda bu iş emri bulunamadı.");
    return item;
  }

  private workOrderLine(item: RotaWorkOrder) {
    return `${item.code} · ${item.title} · ${this.statusLabel(item.status)} · ${item.province}`;
  }

  private statusLabel(status: string) {
    return this.statusLabels[status] ?? status;
  }

  private roleLabel(role: string) {
    return this.roleLabels[role] ?? role;
  }

  private normalizeStatus(status: string) {
    const normalized = status
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ı/g, "i")
      .replace(/[-\s]+/g, "_");
    const aliases: Record<string, string> = {
      bekliyor: "pending",
      personel_bekleniyor: "staffing",
      kabul_edildi: "accepted",
      yolda: "en_route",
      sahada: "on_site",
      ara_verildi: "paused",
      duraklatildi: "paused",
      tamamlama_onayi_bekliyor: "completed_pending_approval",
      tamamlandi: "completed",
      iptal_edildi: "cancelled",
      musait: "available",
      atandi: "assigned",
      bakimda: "maintenance",
    };
    return aliases[normalized] ?? status;
  }

  private async request<T>(
    path: string,
    user: AuthenticatedUser,
    init: RequestInit = {},
    identity?: PlatformIdentity,
  ): Promise<T> {
    const accessToken = await this.createRotaTakipToken(
      identity ?? (await this.resolvePlatformIdentity(user)),
    );

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(init.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...Object.fromEntries(new Headers(init.headers).entries()),
    };

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        "RotaTakip servisine şu anda ulaşılamıyor.",
      );
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = Array.isArray(payload?.message)
        ? payload.message.join(" ")
        : payload?.message || "RotaTakip isteği başarısız oldu.";
      throw new HttpException(message, response.status);
    }

    return payload as T;
  }

  private async resolvePlatformIdentity(
    user: AuthenticatedUser,
  ): Promise<PlatformIdentity> {
    if (this.prismaService.enabled) {
      const record = await this.prismaService.client.user.findUnique({
        where: { id: user.id },
        include: {
          rotaPersonnelProfile: {
            include: { region: true, province: true },
          },
        },
      });
      if (record) {
        const role = this.toPlatformRole(record.role);
        return {
          id: record.id,
          email: record.email,
          role,
          personnelId: record.rotaPersonnelProfile?.id,
          region: record.rotaPersonnelProfile?.region.name,
          province: record.rotaPersonnelProfile?.province?.name,
          siteId: record.rotaPersonnelProfile?.siteId ?? undefined,
          globalScope:
            role === "superadmin" ||
            (record.rotaPersonnelProfile?.isGlobalScope ?? false),
        };
      }
      throw new ForbiddenException(
        "The RotaChat account is not linked to a Rota Platform identity",
      );
    }

    const isAdmin = user.role === UserRole.Admin;
    const region = this.configService.get<string>(
      "ROTATAKIP_DEFAULT_REGION",
      "Marmara",
    );
    const province = this.configService.get<string>(
      "ROTATAKIP_DEFAULT_PROVINCE",
      "İstanbul",
    );

    return {
      id: user.id,
      email: user.email,
      role: isAdmin ? "superadmin" : "personnel",
      personnelId: isAdmin ? undefined : user.id,
      region: isAdmin ? undefined : region,
      province: isAdmin ? undefined : province,
      globalScope: isAdmin,
    };
  }

  private createRotaTakipToken(identity: PlatformIdentity) {
    const isAdmin = identity.role === "superadmin";

    return this.jwtService.signAsync(
      {
        id: identity.id,
        email: identity.email,
        role: identity.role,
        personnelId: identity.personnelId,
        region: identity.region,
        province: identity.province,
        siteId: identity.siteId,
        globalScope: identity.globalScope,
      },
      { expiresIn: "5m" },
    );
  }

  private toPlatformRole(role: string): RotaPlatformRole {
    if (role === "admin" || role === "superadmin") return "superadmin";
    if (role === "field_manager") return "field_manager";
    if (role === "province_manager") return "province_manager";
    if (role === "region_manager") return "region_manager";
    return "personnel";
  }
}

interface PlatformIdentity {
  id: string;
  email: string;
  role: RotaPlatformRole;
  personnelId?: string;
  region?: string;
  province?: string;
  siteId?: string;
  globalScope?: boolean;
}
