import {
  ForbiddenException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthenticatedUser } from "../auth/authenticated-user.interface";
import { PrismaService } from "../database/prisma.service";
import { UserRole } from "../users/user-role.enum";
import {
  ClaimRotaWorkOrder,
  RotaOperationsContext,
  RotaPlatformRole,
  RotaVehicle,
  RotaWorkOrder,
  UpdateRotaWorkOrderStatus,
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
    };
  }

  async claimWorkOrder(
    workOrderId: string,
    input: ClaimRotaWorkOrder,
    user: AuthenticatedUser,
  ) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException("Only personnel accounts can accept work");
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

  async withdrawFromWorkOrder(
    workOrderId: string,
    user: AuthenticatedUser,
  ) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException("Only personnel accounts can withdraw");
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
        "Only personnel accounts can update field progress",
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

  async releaseVehicle(vehicleId: string, user: AuthenticatedUser) {
    const identity = await this.resolvePlatformIdentity(user);
    if (identity.role !== "personnel" || !identity.personnelId) {
      throw new ForbiddenException(
        "Only personnel accounts can release an assigned vehicle",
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

  private async request<T>(
    path: string,
    user: AuthenticatedUser,
    init: RequestInit = {},
    identity?: PlatformIdentity,
  ): Promise<T> {
    const accessToken = await this.createRotaTakipToken(
      identity ?? (await this.resolvePlatformIdentity(user)),
    );

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...init.headers,
        },
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        "RotaTakip service is currently unavailable",
      );
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = Array.isArray(payload?.message)
        ? payload.message.join(" ")
        : payload?.message || "RotaTakip request failed";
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
}
